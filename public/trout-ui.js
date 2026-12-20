// trout-ui.js: Shared rendering for all Michigan Trout Report pages
// One file, one standard. Every stream page, modal, and detail view
// uses these functions for consistent presentation.

const RATINGS = {
  UNRATED: {label:'Not rated', emoji:'○', color:'#666666', bg:'#f1f1f1', tagline:'We’re short a reading. Check the gauge again before you go.'},
  PRIME:        { label: 'Prime',        emoji: '', color: '#235e32', bg: '#e8f5e9', tagline: 'The readings line up well. Check your stretch.' },
  FISHING_WELL: { label: 'Fishing Well', emoji: '', color: '#395d25', bg: '#f1f8e9', tagline: 'Worth a closer look at your stretch.' },
  FAIR:         { label: 'Fair',         emoji: '', color: '#79471a', bg: '#fffde7', tagline: 'It pays to pick your stretch carefully.' },
  TOUGH:        { label: 'Tough',        emoji: '', color: '#973913', bg: '#fff3e0', tagline: 'I’d think twice about a long drive.' },
  BLOWN_OUT:    { label: 'Blown Out',    emoji: '', color: '#b71c1c', bg: '#ffebee', tagline: 'Stay home.' },
};

function flowBarColor(pct) {
  if (!pct) return '#ccc';
  if (pct > 200) return '#b71c1c'; if (pct > 150) return '#e65100';
  if (pct > 120) return '#f9a825'; if (pct > 80) return '#2e7d32';
  if (pct > 50) return '#558b2f'; return '#999';
}

function flyToAmazon(name, size) {
  return `https://www.amazon.com/s?k=${encodeURIComponent(name + ' ' + (size||'') + ' fly fishing flies')}&tag=michigantrout-20`;
}

function lureToAmazon(query) {
  return `https://www.amazon.com/s?k=${encodeURIComponent(query)}&tag=michigantrout-20`;
}

// ── Section label (consistent across all pages) ─────────────────────────────
function sectionLabel(icon, text) {
  return `<div style="font:650 12px/1.4 system-ui;text-transform:uppercase;letter-spacing:.8px;color:#77401d;margin-bottom:6px">${icon} ${text}</div>`;
}

function sectionDivider() {
  return `<div style="margin-top:12px;padding-top:10px;border-top:1px solid #e8e4dc">`;
}

// ── Rating badge ────────────────────────────────────────────────────────────
function renderRating(c) {
  const rat = RATINGS[c.ratingKey] || RATINGS.UNRATED;
  return `<div style="display:flex;align-items:center;gap:10px;background:${rat.bg};border:1px solid ${rat.color}25;padding:10px 14px;border-radius:5px;margin-bottom:12px">
    <span style="font-size:24px">${rat.emoji}</span>
    <div>
      <div style="font-size:18px;font-weight:bold;color:${rat.color}">${rat.label}</div>
      <div style="font-size:13px;color:${rat.color}">${rat.tagline}${c.evidenceState==='partial' && c.ratingKey!=='UNRATED'?' Partial evidence; not a complete assessment.':''}</div>
    </div>
  </div>`;
}

// ── Conditions stats (flow, temp, gage) ─────────────────────────────────────
function renderConditionStats(c) {
  return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin-bottom:10px">
    <div style="background:#fff;border-radius:4px;padding:8px 10px;border:1px solid #e8e4dc">
      <div style="font:600 12px/1.4 system-ui;color:#425b4f;text-transform:uppercase;letter-spacing:.4px;margin-bottom:2px">Flow</div>
      <div style="font-size:15px;color:#2c2c2c">${c.flow !== null && c.flow !== undefined ? c.flow.toLocaleString() + ' cfs' : '-'}</div>
      ${c.flowLabel ? `<div style="font:13px/1.45 system-ui;color:#475d51">${c.flowLabel}</div>` : ''}
    </div>
    <div style="background:#fff;border-radius:4px;padding:8px 10px;border:1px solid #e8e4dc">
      <div style="font:600 12px/1.4 system-ui;color:#425b4f;text-transform:uppercase;letter-spacing:.4px;margin-bottom:2px">Water Temp</div>
      <div style="font-size:15px;color:#2c2c2c">${c.tempF !== null && c.tempF !== undefined ? c.tempF + '°F' : '-'}</div>
      ${c.tempLabel ? `<div style="font:13px/1.45 system-ui;color:#475d51">${c.tempLabel}</div>` : ''}
    </div>
    <div style="background:#fff;border-radius:4px;padding:8px 10px;border:1px solid #e8e4dc">
      <div style="font:600 12px/1.4 system-ui;color:#425b4f;text-transform:uppercase;letter-spacing:.4px;margin-bottom:2px">Gauge height</div>
      <div style="font-size:15px;color:#2c2c2c">${c.gage !== null && c.gage !== undefined ? c.gage + ' ft' : '-'}</div>
      ${c.stats?.p50 ? `<div style="font:13px/1.45 system-ui;color:#475d51">Median: ${c.stats.p50} cfs</div>` : ''}
    </div>
  </div>`;
}

// ── Flow bar ────────────────────────────────────────────────────────────────
function renderFlowBar(pct) {
  if (!pct) return '';
  return `<div style="background:#e8e4dc;border-radius:3px;height:5px;margin:4px 0 2px;overflow:hidden">
    <div style="height:100%;border-radius:3px;width:${Math.min(pct/2,100)}%;background:${flowBarColor(pct)}"></div>
  </div>
  <div style="font:13px/1.45 system-ui;color:#475d51">${pct}% of seasonal median</div>`;
}

// ── Weather forecast ────────────────────────────────────────────────────────
function renderWeather(wx, supported = false) {
  if (!wx?.today) return '';
  const t = wx.today;
  return `${sectionDivider()}
    ${sectionLabel('🌤', 'Weather Forecast')}
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">
      <span style="font-size:12px;background:#f0f4ff;padding:3px 8px;border-radius:3px;color:#444">${t.tempF || '?'}°F air</span>
      <span style="font-size:12px;background:#f0f4ff;padding:3px 8px;border-radius:3px;color:#444">${t.forecast || ''}</span>
      ${t.wind ? `<span style="font-size:12px;background:#f0f4ff;padding:3px 8px;border-radius:3px;color:#444">Wind: ${t.wind}</span>` : ''}
      ${t.rain > 15 ? `<span style="font-size:12px;background:#fff5f2;padding:3px 8px;border-radius:3px;color:#c62828">Rain: ${t.rain}%</span>` : ''}
    </div>
    ${supported && t.cloud?.hatchTip ? `<div style="font-size:11px;color:#666;margin-bottom:3px">${t.cloud.hatchTip}</div>` : ''}
    ${supported && t.wind_int?.tip ? `<div style="font-size:11px;color:#666;margin-bottom:3px">${t.wind_int.tip}</div>` : ''}
    ${supported && wx.flowTrend && wx.flowTrend !== 'stable' ? `<div style="font-size:11px;color:#c62828;margin-bottom:3px">⚠ Rain incoming. Flow may rise in 12-24h.</div>` : ''}
    ${supported && wx.bestWindow && wx.bestWindow.name !== t.name ? `<div style="font-size:11px;color:#2e7d32;margin-top:3px">Best window: <strong>${wx.bestWindow.name}</strong> (${wx.bestWindow.tempF}°F, ${wx.bestWindow.rain}% rain)</div>` : ''}
    ${wx.week?.length ? renderWeekForecast(wx.week) : ''}
  </div>`;
}

function renderWeekForecast(week) {
  const days = (week || []).slice(0, 5);
  if (!days.length) return '';
  return `<div style="display:flex;gap:6px;overflow-x:auto;padding:8px 0 2px;margin-top:6px">
    ${days.map(d => `<div style="background:#fff;border:1px solid #dde3f0;border-radius:4px;padding:6px 8px;min-width:72px;text-align:center;flex-shrink:0">
      <div style="font-size:10px;color:#8899bb;text-transform:uppercase;letter-spacing:.3px;margin-bottom:3px">${(d.name||'').replace(' Night','').slice(0,3)}</div>
      <div style="font-size:13px;color:#2c2c2c">${d.tempF}°</div>
      ${d.rain > 10 ? `<div style="font-size:10px;color:#6680cc;margin-top:2px">💧${d.rain}%</div>` : ''}
      <div style="font:13px/1.45 system-ui;color:#475d51;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:64px">${d.forecast||''}</div>
    </div>`).join('')}
  </div>`;
}

// ── Fly recommendations ─────────────────────────────────────────────────────
function renderFlies(recData) {
  if (!recData?.recommendation) return '';
  const flies = (recData.staticRec?.topFlies || []).slice(0, 4);
  const flyTags = flies.map(f =>
    `<a href="${flyToAmazon(f.name, f.sizes[0])}" target="_blank" rel="noopener sponsored" style="display:inline-block;background:#e8f5e9;color:#1a3a1a;font-size:11px;padding:3px 8px;border-radius:3px;margin:2px;text-decoration:none;border:1px solid #c8e6c9;cursor:pointer" title="Buy ${f.name} on Amazon">${f.name} #${f.sizes[0]}</a>`
  ).join('');

  return `${sectionDivider()}
    ${sectionLabel('', flies.length?'What to look for in the box':'Before you tie on')}
    <div style="font-size:13px;color:#3a3a3a;margin-bottom:6px;line-height:1.6">${recData.recommendation}</div>
    ${flyTags ? `<p class="field-sizes">${flies.map(f=>f.name+' #'+f.sizes[0]).join(' · ')}</p>
      <nav class="field-links" aria-label="Flies for the river"><a href="/#my-fly-box" aria-haspopup="dialog">Check My Fly Box →</a>
      <a data-rise-key href="/technique/dry-fly-presentation.html" aria-haspopup="dialog">Reading a rise</a></nav>
      <details class="field-spares"><summary>Short a pattern? See paid links</summary><div>${flyTags}</div></details>` : ''}
  </div>`;
}

// ── Lure recommendations ────────────────────────────────────────────────────
function renderLures(lureRec) {
  if (!lureRec) return '';
  if (!lureRec.allowed) {
    return `${sectionDivider()}
      <div style="font:13px/1.45 system-ui;color:#475d51;font-style:italic">⚠ ${lureRec.reason}</div>
    </div>`;
  }
  if (!lureRec.lures?.length) return '';

  const tags = lureRec.lures.map(l => {
    const colorStr = l.colors?.length ? ` (${l.colors.join(', ')})` : '';
    return `<a href="${lureToAmazon(l.amazonQuery)}" target="_blank" rel="noopener sponsored" style="display:inline-block;background:#fff3e0;color:#bf360c;font-size:11px;padding:3px 8px;border-radius:3px;margin:2px;text-decoration:none;border:1px solid #ffcc80;cursor:pointer" title="Buy ${l.name} on Amazon">${l.category}: ${l.name} ${l.size}${colorStr}</a>`;
  }).join('');

  return `${sectionDivider()}
    ${sectionLabel('🎣', 'Lure Recommendations')}
    <div style="font-size:12px;color:#666;margin-bottom:6px">${lureRec.advice}</div>
    ${tags}
  </div>`;
}

// ── Sun times + Spinner fall ────────────────────────────────────────────────
function renderSunTimes(recData, supported = false) {
  const sun = recData?.sun;
  if (!sun?.sunrise) return '';

  const spinner = supported ? sun.spinner : null;
  const spinnerHtml = spinner?.start ? `
    <div style="margin-top:8px;padding:8px 10px;background:#fff8e1;border-radius:4px;border:1px solid #ffe082">
      <div style="font-size:11px;color:#f57f17;font-weight:bold;margin-bottom:2px">🪰 Estimated Spinner Fall</div>
      <div style="font-size:12px;color:#555">Starts ~${spinner.start}, peak ~${spinner.peak}</div>
      <div style="font:13px/1.45 system-ui;color:#475d51;margin-top:2px">${spinner.advice}</div>
    </div>` : (spinner?.advice ? `<div style="font:13px/1.45 system-ui;color:#475d51;margin-top:4px">${spinner.advice}</div>` : '');

  return `${sectionDivider()}
    ${sectionLabel('☀️', supported ? 'Sun & Fishing Windows' : 'Daylight')}
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px">
      <span style="font-size:12px;background:#fff8e1;padding:3px 8px;border-radius:3px;color:#e65100">🌅 ${sun.sunrise}</span>
      <span style="font-size:12px;background:#e8eaf6;padding:3px 8px;border-radius:3px;color:#283593">🌇 ${sun.sunset}</span>
      <span style="font-size:12px;background:#f5f5f5;padding:3px 8px;border-radius:3px;color:#666">${sun.dayLength} daylight</span>
    </div>
    ${supported && sun.goldenMorning ? `<div style="font-size:11px;color:#666;margin-bottom:2px">🎣 Morning window: <strong>${sun.goldenMorning}</strong></div>` : ''}
    ${supported && sun.goldenEvening ? `<div style="font-size:11px;color:#666;margin-bottom:2px">🎣 Evening window: <strong>${sun.goldenEvening}</strong></div>` : ''}
    ${spinnerHtml}
  </div>`;
}

// ── Affiliate disclosure ────────────────────────────────────────────────────
function renderDisclosure() {
  return `<div style="font-size:13px;color:#515c53;margin-top:8px;padding-top:6px;border-top:1px solid #f0ece4">Paid links. As an Amazon Associate I earn from qualifying purchases.</div>`;
}

// ── Regulation badge ────────────────────────────────────────────────────────
function renderRegulationBadge(recData) {
  const gt = recData?.river?.gearType;
  if (!gt || gt === 'general') return '';
  
  const badges = {
    'artificial': { label: 'Artificial Lures Only', bg: '#fffde7', color: '#f9a825', icon: '⚠', desc: 'No live bait allowed on this water. Flies, spinners, and hard lures only.' },
    'flies_only': { label: 'Flies Only', bg: '#ffebee', color: '#c62828', icon: '🪰', desc: 'Artificial flies only. No spinning gear, no bait.' },
    'gear_restricted': { label: 'Gear Restricted', bg: '#ffebee', color: '#c62828', icon: '⚠', desc: 'DNR gear restricted water. Artificial flies only, no scented lures.' },
  };
  
  const b = badges[gt];
  if (!b) return '';
  
  return `<div style="margin-bottom:10px;padding:8px 12px;background:${b.bg};border-left:3px solid ${b.color};border-radius:0 4px 4px 0">
    <div style="font-size:12px;color:${b.color};font-weight:bold">${b.icon} ${b.label}</div>
    <div style="font-size:11px;color:#666;margin-top:2px">${b.desc} Check the <a href="https://www.michigan.gov/dnr/things-to-do/fishing/maps" target="_blank" rel="noopener" style="color:#2c5f2d">DNR Fishing Guide</a> for boundaries.</div>
  </div>`;
}

// ── Full conditions widget (used by stream pages) ───────────────────────────
// Call this with conditions data + recommend API data
function renderFullWidget(c, recData, riverId) {
  if (!c?.ratingKey) {
    return '<span style="color:#41574f;font-size:15px">We haven’t got a reading here today. Check again later or <a href="https://waterdata.usgs.gov/mi/nwis/current/?type=flow" target="_blank" rel="noopener" style="color:#4a7c4a">check USGS directly</a>.</span>';
  }

  const pct = c.flowPct;
  const wx = recData?.weather;
  const supported = c.evidenceState === 'complete' && ['PRIME','FISHING_WELL','FAIR'].includes(c.ratingKey) && recData?.conditions?.adviceSupported === true;
  const lr = supported ? recData?.lureRec : null;
  const advice = supported ? recData : {recommendation:'I’d wait for a better read on the river before picking a fly or lure.'};

  return [
    renderRating(c),
    renderRegulationBadge(recData),
    renderConditionStats(c),
    renderFlowBar(pct),
    renderWeather(wx, supported),
    renderSunTimes(recData, supported),
    renderFlies(advice),
    renderLures(lr),
    supported ? renderDisclosure() : '',
    `<div style="display:flex;gap:10px;margin-top:12px;padding-top:10px;border-top:1px solid #e8e4dc;flex-wrap:wrap">
      <a href="/river.html?id=${riverId}" style="font-family:Georgia,serif;font-size:12px;padding:10px 14px;border-radius:4px;text-decoration:none;background:#1a3a1a;color:#fff;min-height:44px;display:inline-flex;align-items:center">All gauges &amp; river report →</a>
      <a href="/map.html?river=${riverId}" style="font-family:Georgia,serif;font-size:12px;padding:10px 14px;border-radius:4px;text-decoration:none;background:#e3f2fd;color:#1565c0;border:1px solid #90caf9;font-weight:bold;min-height:44px;display:inline-flex;align-items:center">Stream map</a>
    </div>`,
  ].join('');
}
