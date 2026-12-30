// A closed historical sample. Independent of the report's live readings and advice.
const header = 'date,north_cfs,north_status,north_qualifier,mio_cfs,mio_status,mio_qualifier';
const start = Date.UTC(2019, 11, 31);
const dateFor = i => new Date(start + i * 86400000).toISOString().slice(0, 10);

function value(raw, status, qualifier) {
  if (!raw && !status && !qualifier) return null;
  if (!/^\d+(\.\d+)?$/.test(raw) || !Number.isFinite(+raw) || +raw <= 0 ||
      !['Approved', 'Provisional'].includes(status) ||
      !['', 'ESTIMATED', 'EQUIP,ESTIMATED'].includes(qualifier)) throw Error('Unexpected reading');
  return { flow: +raw, status, qualifier };
}

export function parse(text) {
  const [first, ...lines] = text.trimEnd().split(/\r?\n/);
  if (first !== header || lines.length !== 2193) throw Error('Incomplete file');
  return lines.map((line, i) => {
    // The only quoted field in this fixed export is the equipment/estimate pair.
    const f = line.replaceAll('"EQUIP,ESTIMATED"', 'EQUIP|ESTIMATED').split(',');
    if (f.length !== 7 || f[0] !== dateFor(i)) throw Error('Calendar gap');
    return { date:f[0], north:value(f[1], f[2], f[3].replace('|', ',')),
      mio:value(f[4], f[5], f[6].replace('|', ',')) };
  });
}

export function pair(before, after) {
  const readings = [before.north, before.mio, after.north, after.mio];
  const day = { before, after, date:after.date };
  if (readings.includes(null)) return { ...day, reason:'A daily mean is missing.' };
  if (readings.some(v => v.status !== 'Approved')) return { ...day, reason:'One or more values are provisional.' };
  if (readings.some(v => v.qualifier)) return { ...day, reason:'One or more values have a USGS qualifier.' };
  const change = name => (after[name].flow - before[name].flow) * 100 / before[name].flow;
  const north = change('north'), mio = change('mio');
  const mode = north * mio < 0 ? 'opposite' : north * mio > 0 ? 'same' : 'flat';
  return { ...day, north, mio, mode, minimum:Math.min(Math.abs(north), Math.abs(mio)) };
}

export function select(pairs, year, cutoff) {
  const dates = pairs.filter(d => !year || d.date.startsWith(year));
  const kept = dates.filter(d => d.mode && d.minimum >= cutoff);
  const opposite = kept.filter(d => d.mode === 'opposite');
  const flat = kept.filter(d => d.mode === 'flat').length;
  return { total:dates.length, kept, opposite, flat, same:kept.length-opposite.length-flat };
}
