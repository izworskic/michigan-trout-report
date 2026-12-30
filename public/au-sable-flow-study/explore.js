import { parse, pair, select } from './flow.js';
const get = id => document.getElementById(id);
const put = (id, s) => { get(id).textContent = s; };
const count = n => n.toLocaleString('en-US');
const label = iso => new Date(iso+'T12:00Z').toLocaleDateString('en-US', {
  timeZone:'UTC', month:'short', day:'numeric', year:'numeric'
});
const signed = (x, digits) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(digits);
const format = v => v ? count(v.flow) + (v.status !== 'Approved' ? ' (provisional)' : '') +
  (v.qualifier ? ' (flagged)' : '') : 'Missing';

function draw(d, cutoff) {
  put('period', label(d.before.date)+' to '+label(d.date));
  const axis = d.mode ? Math.ceil(Math.max(5, Math.abs(d.north), Math.abs(d.mio)) / 5)*5 : 0;
  const reason = d.reason || (d.minimum < cutoff ? 'Below the selected minimum change.' : '');
  const titles = { opposite:'Opposite directions', same:'Same direction', flat:'At least one unchanged' };
  put('outcome', reason ? 'Excluded from this count' : titles[d.mode]);
  put('reason', reason || (d.mode === 'opposite'
    ? (d.north > 0 ? 'The North Branch rose and the main stem fell.' : 'The main stem rose and the North Branch fell.')
    : d.mode === 'flat' ? 'At least one daily mean held steady.' : d.north > 0 ? 'Both rose.' : 'Both fell.'));
  for (const k of ['north','mio']) {
    const from = d.before[k], to = d.after[k];
    put(k+'Flow', format(from)+' → '+format(to)+' cfs');
    put(k+'Diff', d.mode ? signed(to.flow-from.flow, 0)+' cfs' : '—');
    put(k+'Pct', d.mode ? signed(d[k], 1)+'%' : '—');
    const bar = get(k+'Bar');
    bar.style.width = (axis ? 50*Math.abs(d[k])/axis : 0)+'%';
    bar.style.left = (axis ? 50+Math.min(0, 50*d[k]/axis) : 50)+'%';
  }
  get('scale').hidden = !axis;
  get('day').value = d.date;
  put('low','−'+axis+'%');
  put('high','+'+axis+'%');
}

function start(text) {
  const rows = parse(text);
  const pairs = rows.slice(1).map((row,i) => pair(rows[i],row));
  const calendar = new Map(pairs.map(d => [d.date,d]));
  let current = calendar.get('2025-09-23'), matches = [];
  const year = get('year'), floor = get('cutoff');
  function show(d) {
    current = d;
    draw(d, +floor.value);
    get('permalink').href = '#day-'+d.date;
    const i = matches.indexOf(d);
    put('index', !matches.length ? 'No opposite days' : i < 0 ? 'Browse opposite days' :
      'Day '+(i+1)+' of '+matches.length);
    for (const id of ['earlier','later']) get(id).disabled = !matches.length || (i === 0 && matches.length === 1);
  }
  function refresh(preferCurrent=false) {
    const r = select(pairs, year.value, +floor.value);
    const n = r.kept.length, opposite = r.opposite.length;
    matches = r.opposite;
    put('summary', !n ? 'No qualifying comparisons' :
      count(opposite)+' of '+count(n)+' moved in opposite directions ('+(100*opposite/n).toFixed(1)+'%).');
    put('breakdown', n ? count(r.same)+' moved together · '+count(r.flat)+' had at least one unchanged · '+
      count(r.total-n)+' excluded' : year.value === '2024' ?
      'All 366 comparisons included a flagged reading. There is no rate for this year.' : 'Try a lower minimum change or a different year.');
    const inYear = current.date.startsWith(year.value);
    show(inYear && (preferCurrent || matches.includes(current)) ? current :
      matches.at(-1) || r.kept.at(-1) || calendar.get((year.value || '2025')+'-01-01'));
  }
  function move(direction) {
    const options = direction > 0 ? matches : [...matches].reverse();
    const d = options.find(item => direction > 0 ? item.date > current.date : item.date < current.date);
    if (options.length) show(d || options[0]);
  }
  get('earlier').onclick = () => move(-1);
  get('later').onclick = () => move(1);
  for (const control of [year,floor]) control.onchange = () => refresh();
  get('day').onchange = event => {
    const d = calendar.get(event.target.value);
    if (!d) { event.target.value = current.date; return; }
    current = d;
    if (year.value) year.value = d.date.slice(0,4);
    refresh(true);
  };
  document.querySelectorAll('[data-example]').forEach(button => {
    button.onclick = () => {
      year.value = '';
      floor.value = button.dataset.cutoff || '0';
      current = calendar.get(button.dataset.example);
      refresh(true);
    };
  });
  function openDay() {
    if (!location.hash.startsWith('#day-')) return false;
    const d = calendar.get(location.hash.slice(5));
    if (!d) return false;
    year.value = '';
    floor.value = '0';
    current = d;
    refresh(true);
    get('explorer').scrollIntoView();
    return true;
  }
  get('controls').hidden = false;
  if (!openDay()) refresh();
  window.addEventListener('hashchange', openDay);
  get('fallback').hidden = true;
}
fetch('./daily.csv').then(r => {
  if (!r.ok) throw Error('Archive missing');
  return r.text();
}).then(start).catch(() => {
  put('fallback','The daily file could not be read. The examples and yearly table below are still available.');
});
