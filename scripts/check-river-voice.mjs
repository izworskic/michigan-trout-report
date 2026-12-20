// Publication checks cover shared structure and a few high-cost regressions.
// Editorial judgment and phone review remain essential. See docs/river-voice.md.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { RIVERS } from '../lib/rivers.js';
import { RIVER_VOICE } from '../lib/editorial.js';

const read = path => readFileSync(path, 'utf8');
function htmlUnder(dir) {
  return readdirSync(dir, {withFileTypes:true}).flatMap(entry=>{
    const path = dir + '/' + entry.name;
    return entry.isDirectory() ? htmlUnder(path) : path.endsWith('.html') ? [path] : [];
  });
}
const pages = htmlUnder('public');
const template = 'api/river/[id].js';
const openings = new Set();
const sw = read('public/sw.js');
const badAdvice = /Drop everything and go|Fish are off\.|Every gauged river gets fly recommendations|Green means go, amber means workable/i;
const masthead = read('public/index.html').match(/<div class="river-press".*?<\/details>/)?.[0];
assert.ok(masthead);
assert.match(read('AGENTS.md'), /docs\/river-voice\.md/);
assert.ok(read('docs/river-voice.md').length > 0);
assert.match(read('public/brook-trout.svg'), /<svg/);
assert.match(read('public/river-press.css'), /\.river-press/);
assert.ok(read('public/river-press.js').includes('Escape'));

for (const file of [...pages,template]) {
  const s = read(file);
  const streamGuide=file.startsWith('public/stream/')&&file!=='public/stream/index.html';
  assert.doesNotMatch(s,badAdvice,file);
  assert.match(s,/<body data-river-edition="/,file);
  const map = file === 'public/map.html';
  for (const asset of map ? ['css'] : ['css','js']) {
    const url = s.match(new RegExp('"/river-press\\.'+asset+'\\?v=[^"]+"'))?.[0].slice(1,-1);
    assert.ok(url && sw.includes("'"+url+"'"),file+' needs the current publication '+asset);
  }
  if (file!=='public/index.html') {
    for (const asset of ['css','js']) {
      const url='/river-pages.'+asset+'?v=20261220-3';
      assert.ok(s.includes('"'+url+'"') && sw.includes("'"+url+"'"),file+' needs '+url);
    }
    if(!map) assert.ok(s.includes('class="field-end"'),file+' needs a way back to the field tools');
    if(file===template||file==='public/river.html'||streamGuide){
      assert.ok(s.includes('data-field-water='),file+' missing its stretch slot');
    }
    if(streamGuide&&s.includes('id="widgetContent"')){
      assert.match(s,/id="widgetContent" data-river="[a-z0-9-]+" data-station="\d{8}"/,file);
      assert.ok(s.includes('trout-observation-evidence.js')&&s.includes('trout-guide-gauge.js'),file);
    }
    if(/^public\/(technique|hatches)\//.test(file)||file==='public/hex.html'){
      assert.match(s,/data-pattern="[^"]+" href="\/#my-fly-box"/,file);
    }
  }
  for (const [,river,station] of s.matchAll(/data-river="([a-z0-9-]+)" data-station="(\d{8})"/g)) {
    const system=RIVERS.find(r=>r.id===river);
    assert.ok(system?.gauges.some(g=>g.id===station),file+' needs a station on '+river);
    if(station!==system.primaryGauge)assert.ok(s.includes('data-tributary='),file+' must withhold main-stem advice');
  }
  if (map) {
    assert.match(read('public/trout-river-view.js'),/class="maker" href="\/"><img src="\/brook-trout\.svg"/);
    continue;
  }
  const header = s.match(/<div class="river-press".*?<\/details>/)?.[0];
  assert.ok(header?.includes('/brook-trout.svg'), file+' needs the masthead');
  for (const route of ['#today','/map.html','/michigan-mayfly-hatches.html','#my-fly-box','#my-water','#riverYear']) {
    assert.ok(header.includes(route),file+' missing '+route);
  }
  for (const [,link] of header.matchAll(/href="(\/[^"#?]+)"/g)) {
    const path = 'public'+link+(link.endsWith('/')?'index.html':'');
    assert.ok(pages.includes(path), file+' broken menu link '+link);
  }
  if (streamGuide) {
    const lead = s.match(/<p class="river-opening">([^<]+)<\/p>/)?.[1];
    assert.ok(lead && !openings.has(lead),file+' needs a distinct opening about this water');
    openings.add(lead);
  }
  if (/^public\/(technique|hatches)\//.test(file)) assert.match(s,/<p class="lead">[^<]+/,file);
  if (file.startsWith('public/salmon-run/')) assert.match(s,/<p class="lede">[^<]+/,file);
}
for(const file of ['lib/generator.js','lib/synthesizer.js','api/recommend.js']){
  const src=read(file);
  assert.match(src,/import \{ RIVER_VOICE \} from .*editorial\.js/,file);
  assert.ok(src.includes('$'+'{RIVER_VOICE}'), file+' missing shared prompt');
}
for(const art of ['river-bend','river-fly','river-run']){
  assert.match(read('public/'+art+'.svg'),/<svg/);
  assert.ok(sw.includes('/'+art+'.svg'));
}
const pagesScript=read('public/river-pages.js');
for(const [,path] of pagesScript.matchAll(/'(trout-[a-z-]+\.(?:js|css)\?v=[\d-]+)'/g)){
  assert.ok(sw.includes('/'+path),path+' missing from service worker');
  assert.ok(read('public/index.html').includes('/'+path),path+' must match homepage');
}
assert.match(RIVER_VOICE,/Never invent firsthand experience/);
for (const path of ['public/trout-ui.js','lib/rater.js']) assert.doesNotMatch(read(path),badAdvice,path);
console.log('Publication checks passed for '+pages.length+' pages, '+openings.size+' stream openings, the river template and three report generators.');
