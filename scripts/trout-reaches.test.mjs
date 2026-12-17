import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../public/trout-observation-evidence.js';
import '../public/trout-map.js';
import '../public/trout-reaches.js';
import '../public/trout-river-chart.js';
import {RIVERS} from '../lib/rivers.js';
const {branches,day,rules,link,select,station,comparison}=globalThis.TroutReaches;
const read=p=>readFileSync('public/'+p,'utf8');
const json=p=>JSON.parse(read(p+'.json'));
const all=json('trout-access-points'),geo=json('trout-corridors'),registry=json('trout-stations');
const n='north-branch',j='jordan',winter='2026-12-17',now=Date.parse(winter+'T14:00:00Z');
const project=globalThis.TroutRiverChart.project;

test('both pilots match the existing site IDs, station identities and exact water groups',()=>{
  for(const [key,b] of Object.entries(branches)){
    const rows=all.filter(s=>s.waterId===b.water);
    assert.equal(rows.length,key===n?13:3);
    assert.deepEqual(rows.map(r=>r.id).sort(),b.stops.map(r=>r[0]).sort());
    for(const {id,locationStatus,s} of rows){
      assert.equal(locationStatus,'catalog');
      assert.ok(s.includes('brook')&&s.includes('brown'));
      assert.equal(select(key,id)[0],id);
      assert.equal(link(b.water,id),'/map.html?reach='+key+'&site='+id);
    }
    assert.ok(RIVERS.find(r=>r.id===b.river).gauges.some(g=>g.id===b.station));
    const point=all.find(p=>p.id===b.stationPlace),g=registry.find(g=>g.id===b.station);
    assert.ok(Math.hypot((g.lat-point.lat)*111200,(g.lon-point.lon)*79000)<30);
  }
  assert.equal(select(n,null)[0],247);
  assert.equal(select(n,'45'),null);
  assert.equal(select('constructor','247'),null);
  assert.equal(link('south-branch-au-sable-river',247),'');
  assert.equal(link('jordan-river',247),'');
});

test('order follows the DNR stream paths and both ends meet at the reviewed change',()=>{
  for(const [key,b] of Object.entries(branches)){
    const {lines,streets}=geo[key];
    assert.deepEqual(lines[0].at(-1),lines[1][0]);
    const [x,y]=project(b.change),[a,c]=project(lines[1][0]);
    assert.ok(Math.hypot(x-a,y-c)<5);
    assert.ok(streets.some(s=>s[1]===(key===n?'E North Down River Rd':'Graves Crossing Rd')));
    const points=lines.flat().map(project);
    let prev=-1;
    for(const [id,,side] of b.stops){
      const p=all.find(r=>r.id===id);
      const [x,y]=project([p.lon,p.lat]);
      const ds=points.map(([a,b])=>Math.hypot(a-x,b-y));
      const index=ds.indexOf(Math.min(...ds));
      assert.ok(index>prev,'Out of sequence at '+id);
      if(side!=null)assert.equal(Number(index>=lines[0].length),side);
      prev=index;
    }
  }
  assert.ok(select(n,237)[2]===null && select(n,243)[2]===null);
  assert.equal(select(n,240)[2],null);
  assert.equal(select(j,45)[2],null);
  assert.equal(select(j,47)[2],1);
});

test('unselected banks, other dates and expired sources cannot give a fishing answer',()=>{
  for(const key of [j,n])for(const side of [null,undefined,-1,2,'1'])assert.equal(rules(key,side,winter,now),null);
  for(const date of ['2026-03-31','2027-04-01','2026-06-31','x'])assert.equal(rules(n,1,date,now),null);
  assert.equal(day(Date.parse('2027-04-01T03:59Z')),'2027-03-31');
  assert.equal(day(Date.parse('2027-04-01T04:00Z')),'2027-04-01');
  assert.ok(rules(n,1,'2027-03-31',Date.parse('2027-04-01T03:59Z')));
  assert.equal(rules(n,1,winter,Date.parse('2027-04-01T04:00Z')),null);
});

test('date and reach keep fishing, tackle and possession separate at both boundaries',()=>{
  for(const key of [j,n]){
    for(const [date,open] of [['2026-04-24',false],['2026-04-25',true],['2026-09-30',true],['2026-10-01',false],[winter,false]]){
      assert.equal(rules(key,0,date,now).fishing,open);
      const down=rules(key,1,date,now);
      assert.equal(down.fishing,true);
      assert.equal(down.season,open);
      assert.equal(down.kind,key===n?'flies':'type4');
    }
  }
});

test('Mio, the wrong river and expired measurements cannot fill the North Branch',()=>{
  const c={flow:192,stats:{p50:150},observationStates:{flow:'fresh'},observationTimes:{flow:new Date(now-3600000).toISOString()}};
  const report=(id,gauge,conditions=c)=>({id,conditions:c,allGauges:[{id:gauge,conditions}]});
  const get=(rows,when=now)=>station(n,globalThis.TroutMapData.assemble([],registry,rows,when));
  const good=report('ausable','04135800');
  assert.equal(get([report('ausable','04136500'),report('jordan','04135800')]).flow,null);
  assert.equal(comparison(get([good])),'28% above the daily median of 150 cfs');
  assert.equal(comparison(get([good],now+24*3600000)),'');
  assert.equal(comparison({flow:0,median:150}),'100% below the daily median of 150 cfs');
  assert.equal(comparison({flow:140,median:0}),'');
});

test('the river view stays routeless and every local asset is available to the worker',()=>{
  const sw=read('sw.js');
  for(const path of ['trout-reaches.js','trout-river.css','trout-river-view.js','trout-river-chart.js','trout-corridors.json']){
    assert.ok(sw.includes('/'+path+'?v=20261217-2'));
  }
  assert.doesNotMatch(read('trout-river-view.js')+read('trout-reaches.js'),/maps\.google|google\.com\/maps|maps\.apple|\/maps\/dir|navigator\.geolocation/);
  assert.match(read('stream/ausable-river.html'),/reach=north-branch&amp;site=247/);
  assert.match(read('stream/jordan-river-michigan.html'),/reach=jordan&amp;site=45/);
});
