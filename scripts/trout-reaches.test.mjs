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
const south='south-branch',main='main-stem';
const {boundary,reference}=globalThis.TroutReaches;
const counts={[n]:13,[j]:3,[south]:20,[main]:37};
const road={[n]:'E North Down River Rd',[j]:'Graves Crossing Rd',[south]:'Chase Bridge Rd',[main]:'S Wakeley Bridge Rd'};
for(const key of [south,main])geo[key]=json('trout-'+key);

test('all four maps match the existing site IDs, station identities and exact water groups',()=>{
  for(const [key,b] of Object.entries(branches)){
    const rows=all.filter(s=>s.waterId===b.water);
    assert.equal(rows.length,counts[key]);
    assert.deepEqual(rows.map(r=>r.id).sort(),b.stops.map(r=>r[0]).sort());
    for(const {id,locationStatus,s} of rows){
      assert.equal(locationStatus,[206,210,226].includes(id)?'review':'catalog');
      assert.ok(s.includes('brown'));
      if(key!==main)assert.ok(s.includes('brook'));
      const ref=reference(key,id);
      assert.ok(registry.some(g=>g.id===ref.station && g.rivers.includes(b.river)));
      assert.ok(RIVERS.find(r=>r.id===b.river).gauges.some(g=>g.id===ref.station));
      assert.equal(select(key,id)[0],id);
      assert.equal(link(b.water,id),'/map.html?reach='+key+'&site='+id);
    }
    assert.ok(RIVERS.find(r=>r.id===b.river).gauges.some(g=>g.id===b.station));
    assert.deepEqual(b.mapped.map(r=>r[0]).sort(),rows.filter(r=>r.locationStatus==='catalog').map(r=>r.id).sort());
    if(key===main||key===south){assert.equal(b.stationPlace,undefined);continue;}
    const point=all.find(p=>p.id===b.stationPlace),g=registry.find(g=>g.id===b.station);
    assert.ok(Math.hypot((g.lat-point.lat)*111200,(g.lon-point.lon)*79000)<30);
  }
  const auSable=[n,south,main].map(k=>branches[k]);
  assert.equal(new Set(auSable.flatMap(b=>b.stops.map(r=>r[0]))).size,70);
  assert.equal(auSable.flatMap(b=>b.mapped).length,67);
  assert.equal(select(n,null)[0],247);
  assert.equal(select(n,'45'),null);
  assert.equal(select('constructor','247'),null);
  assert.equal(link('south-branch-au-sable-river',247),'');
  assert.equal(link('jordan-river',247),'');
});

test('order follows the DNR stream paths and each path meets the next at its reviewed change',()=>{
  for(const [key,b] of Object.entries(branches)){
    const {lines,streets}=geo[key];
    assert.equal(lines.length,b.classes.length);
    assert.equal(lines.length,b.segments.length);
    assert.equal(lines.length,b.changes.length+1);
    for(let i=1;i<lines.length;i++)assert.deepEqual(lines[i-1].at(-1),lines[i][0]);
    if(b.change){
      const [x,y]=project(b.change),[a,c]=project(lines[1][0]);
      assert.ok(Math.hypot(x-a,y-c)<5);
    }
    assert.ok(streets.some(s=>s[1]===road[key]));
    const indices=lines.flatMap((line,i)=>line.map(()=>i));
    const points=lines.flat().map(project);
    let prev=-1;
    for(const [id,,side] of b.mapped){
      const p=all.find(r=>r.id===id);
      const [x,y]=project([p.lon,p.lat]);
      const ds=points.map(([a,b])=>Math.hypot(a-x,b-y));
      const index=ds.indexOf(Math.min(...ds));
      assert.ok(index>prev,'Out of sequence at '+id);
      if(side!=null)assert.equal(indices[index],side,'Reach mismatch for '+id);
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
  for(const path of ['trout-reaches.js','trout-river.css','trout-river-view.js','trout-river-chart.js','trout-corridors.json','trout-south-branch.json','trout-main-stem.json']){
    assert.ok(sw.includes('/'+path+'?v=20261218-1'));
  }
  assert.doesNotMatch(read('trout-river-view.js')+read('trout-reaches.js'),/maps\.google|google\.com\/maps|maps\.apple|\/maps\/dir|navigator\.geolocation/);
  const guide=read('stream/ausable-river.html');
  assert.match(guide,/reach=north-branch&amp;site=247/);
  assert.match(guide,/reach=south-branch&amp;site=208/);
  assert.match(guide,/reach=main-stem&amp;site=252/);
  assert.match(guide,/nine miles of Holy Water from Burton’s Landing to Wakeley Bridge/);
  assert.doesNotMatch(guide,/roughly twelve miles/);
  assert.match(RIVERS.find(r=>r.id==='ausable').notes,/Burton’s Landing to Wakeley Bridge/);
  assert.match(read('stream/jordan-river-michigan.html'),/reach=jordan&amp;site=45/);
});

test('crossings are explicit, including the disputed boundary and the unclassified water',()=>{
  for(const [key,id,up,down] of [[south,208,0,1],[south,223,1,2],[main,252,1,2],[main,262,2,3],
    [main,267,3,4],[main,269,4,5],[main,295,5,6],[main,273,7,8],[main,291,8,9]]){
    assert.equal(select(key,id)[2],null);
    assert.equal(boundary(key,id).up,up);
    assert.equal(boundary(key,id).down,down);
  }
  for(const id of [206,210,226,230]){
    assert.equal(boundary(south,id),null);
    assert.equal(select(south,id)[2],null);
  }
  for(const id of [215,221,223])assert.match(boundary(south,id).caution,/disagree/);
  assert.equal(branches[south].changes[1],null);
  for(const side of [5,9,null,'1',1.5,10])assert.equal(rules(main,side,winter,now),null);
  assert.equal(rules('constructor',1,winter,now),null);
});

test('named reaches keep possession exceptions, gear, size limits and season dates separate',()=>{
  const get=(key,i,date=winter)=>rules(key,i,date,now);
  for(const [k,i] of [[main,1],[main,8],[south,0]]){
    assert.equal(get(k,i).fishing,false);
    assert.equal(get(k,i,'2026-04-25').fishing,true);
    assert.equal(get(k,i,'2026-09-30').fishing,true);
    assert.equal(get(k,i,'2026-10-01').fishing,false);
  }
  for(const [k,i] of [[main,2],[south,1]]){
    assert.match(get(k,i).note,/under 12.*8–12/);
    assert.match(get(k,i,'2026-07-01').note,/Release all/);
    assert.match(get(k,i).tackle,/scented/);
    assert.match(get(k,i).headline,/flies/);
  }
  assert.match(get(south,2).note,/Release brook and brown/);
  for(const [i,min] of [[3,10],[7,7]]){
    assert.equal(get(main,i).headline,'Artificial lures only');
    assert.ok(get(main,i).note.includes(min+' inches for brook'));
    assert.equal(get(main,i).tackle,'');
  }
  for(const i of [4,6])assert.equal(get(main,i).kind,'type4');
  for(const key of [main,south])assert.equal(rules(key,1,winter,Date.parse('2027-04-01T04:00Z')),null);
});

test('four independent reference stations cannot fill one another’s missing observations',()=>{
  const readings=[[south,208,'04135700'],[main,252,'04136000'],[main,274,'04136500'],[main,291,'04136900']];
  for(const [key,id,number] of readings){
    const conditions={flow:431,observationStates:{flow:'fresh'},observationTimes:{flow:new Date(now).toISOString()}};
    const data=[{id:'ausable',conditions,allGauges:[{id:number,conditions}]}];
    const entries=globalThis.TroutMapData.assemble([],registry,data,now);
    assert.equal(reference(key,id).station,number);
    for(const [k,otherId,stationId] of readings){
      const g=station(k,entries,otherId);
      assert.equal(g.id,stationId);
      assert.equal(g.flow,number===stationId?431:null);
    }
  }
});
