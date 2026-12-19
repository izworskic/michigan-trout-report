import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../public/trout-observation-evidence.js';
import '../public/trout-map.js';
import '../public/trout-west-places.js';
import '../public/trout-west.js';
import '../public/trout-north.js';
import '../public/trout-system-places.js';
import '../public/trout-systems.js';
import '../public/trout-reaches.js';
import '../public/trout-river-chart.js';
import {RIVERS,seriesKey,reconcileDaily} from '../lib/rivers.js';
const {branches,day,rules,link,select,station,comparison}=globalThis.TroutReaches;
const read=p=>readFileSync('public/'+p,'utf8');
const json=p=>JSON.parse(read(p+'.json'));
const all=json('trout-access-points').concat(globalThis.TroutWestPlaces,globalThis.TroutSystemPlaces),geo=json('trout-corridors'),registry=json('trout-stations');
const n='north-branch',j='jordan',winter='2026-12-17',now=Date.parse(winter+'T14:00:00Z');
const project=globalThis.TroutRiverChart.project;
const south='south-branch',main='main-stem';
const {boundary,reference}=globalThis.TroutReaches;
const counts={rifle:9,boardman:6,sturgeon:6,'sturgeon-delta':4,'sturgeon-west':1,gamble:1,wilkins:1,houghton:1,klacking:1,eddy:1,'rifle-west':1,'black-main':17,'black-east':5,pigeon:11,muskegon:14,manistee:34,'little-manistee':8,'pere-marquette':15,[n]:13,[j]:3,[south]:20,[main]:37};
const road={rifle:'E Sage Lake Rd',boardman:'Beitner Rd',sturgeon:'E Main St','sturgeon-west':'Real Water Rd','sturgeon-delta':'33rd Rd','black-main':'Tin Shanty Rd','black-east':'East Branch Rd',pigeon:'Old Vanderbilt Rd',muskegon:'M-120',manistee:'W County Road 612','little-manistee':'Nine Mile Bridge Rd','pere-marquette':'M-37',[n]:'E North Down River Rd',[j]:'Graves Crossing Rd',[south]:'Chase Bridge Rd',[main]:'S Wakeley Bridge Rd'};
for(const key of [south,main,...Object.keys(globalThis.TroutWest.branches)])geo[key]=json('trout-'+key);

for(const [key,b] of Object.entries({...globalThis.TroutSystems.branches,...globalThis.TroutNorth.branches})){
  geo[key]=globalThis.TroutReaches.geography(key,json(b.file.slice(0,-5)));
}
test('all river maps and tributaries match the existing site IDs, station identities and exact water groups',()=>{
  for(const [key,b] of Object.entries(branches)){
    const rows=all.filter(s=>s.waterId===b.water);
    assert.equal(rows.length,counts[key]);
    assert.deepEqual(rows.map(r=>r.id).sort(),b.stops.map(r=>r[0]).sort());
    for(const {id,locationStatus,s,source} of rows){
      assert.equal(locationStatus,[146,175,206,210,226].includes(id)?'review':'catalog');
      if(source)assert.deepEqual(s,[]);
      else if(b.sibling)assert.deepEqual(s,['brook']);
      else if(key==='muskegon'&&id===163)assert.deepEqual(s,[]);
      else{
        assert.ok(s.includes('brown'));
        if(![main,'manistee','muskegon','pigeon','rifle','sturgeon-delta'].includes(key))assert.ok(s.includes('brook'));
      }
      const ref=reference(key,id);
      if(b.sibling||b.tributary||key==='sturgeon-west'){
        assert.equal(ref.station,undefined);
        assert.equal(station(key,registry,id),undefined);
      }else{
        const river=ref.river||b.river;
        assert.ok(registry.some(g=>g.id===ref.station && g.rivers.includes(river)));
        assert.ok(RIVERS.find(r=>r.id===river).gauges.some(g=>g.id===ref.station));
      }
      assert.equal(select(key,id)[0],id);
      assert.equal(link(b.water,id),'/map.html?reach='+key+'&site='+id);
    }
    if(b.station)assert.ok(RIVERS.find(r=>r.id===b.river).gauges.some(g=>g.id===b.station));
    assert.deepEqual(b.mapped.map(r=>r[0]).sort(),rows.filter(r=>r.locationStatus==='catalog').map(r=>r.id).sort());
    if(key===main||key===south||b.reviewed){assert.equal(b.stationPlace,undefined);continue;}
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
    assert.ok(streets.some(s=>s[1]===road[b.tributary?'rifle':key]),key);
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
  for(const path of ['trout-system-places.js','trout-systems.js','trout-rifle.json','trout-boardman.json','trout-sturgeon.json','trout-sturgeon-delta.json','trout-north.js','trout-black.json','trout-muskegon.json','trout-pigeon.json','trout-west-places.js','trout-west.js','trout-manistee.json','trout-little-manistee.json','trout-pere-marquette.json','trout-reaches.js','trout-river.css','trout-river-view.js','trout-river-chart.js','trout-corridors.json','trout-south-branch.json','trout-main-stem.json']){
    const release=path==='trout-river-view.js'?'20261219-13':path==='trout-river.css'?'20261219-8':'20261219-3';
    assert.ok(sw.includes('/'+path+'?v='+release));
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

const big='manistee',little='little-manistee',pm='pere-marquette';
const rule=(key,i,date=winter)=>rules(key,i,date,now);
test('western places keep agency identifiers and never borrow species or claim a route',()=>{
  const t=globalThis.TroutWestPlaces;
  assert.equal(new Set(t.map(p=>p.id)).size,54);
  assert.deepEqual(['launch','forest','rule'].map(k=>t.filter(p=>p.source===k).length),[31,18,5]);
  for(const p of t){
    assert.equal(p.s.length,0);
    if(p.source==='forest')assert.ok(p.url.startsWith('https://www.fs.usda.gov/r09/huron-manistee/'));
    if(p.source==='rule')assert.match(globalThis.TroutWest.warning(p),/orientation only/);
    if(p.closure)assert.match(globalThis.TroutWest.warning(p),/Check the site notice/);
  }
  for(const [id,[key,place]] of Object.entries(globalThis.TroutWest.stationLinks)){
    assert.ok(select(key,place));
    assert.equal(reference(key,place).station,id);
  }
  assert.equal(select(little,'bas-659'),null);
  assert.equal(select(pm,'__proto__'),null);
  assert.deepEqual(branches[big].held,[175]);
  assert.equal(select(big,'175')[2],null);
  assert.equal(rule(big,select(big,'bas-657')[2]),null);
  assert.match(rule(big,select(big,'bas-659')[2]).note,/One rainbow/);
  assert.equal(rule(big,1).headline,'Artificial lures only');
  assert.equal(rule(big,2).headline,'Artificial flies only');
  assert.equal(rule(big,4),null);
  assert.equal(rule(big,7,'2026-11-15').hook,true);
  assert.equal(rule(big,7,'2026-11-16').hook,false);
  assert.equal(rule(big,2,'2026-08-01').hook,false);
});
test('weir exclusion stays closed, each neighboring stretch has its own calendar',()=>{
  const {up,center,down}=boundary(little,'rule-weir');
  assert.deepEqual([up,center,down],[2,3,4]);
  for(const day of ['2026-04-01','2026-08-31','2026-09-01','2026-11-14','2026-11-15','2026-12-31']){
    assert.equal(rule(little,center,day).fishing,false);
    assert.equal(rule(little,up,day).fishing,true);
    assert.equal(rule(little,down,day).fishing,day<'2026-09-01'||day>'2026-11-14');
  }
  for(const i of [1,2,3,4])for(const day of ['2027-01-01','2027-03-31']){
    assert.equal(rule(little,i,day).headline,'Closed to fishing');
    assert.equal(rule(little,i,day).tackle,'');
  }
  assert.equal(rule(little,1).headline,'Artificial flies only');
  assert.equal(rule(little,4,'2026-11-15').hook,true);
  assert.equal(rule(little,3,'2027-04-01'),null);
});
test('Gleason’s downstream ramp edge ends the fly water, Rainbow Rapids starts ordinary Type 4',()=>{
  const {up,down}=boundary(pm,'fs-47661');
  assert.equal(rule(pm,up).headline,'Artificial flies only');
  assert.match(rule(pm,up).note,/under 12/);
  assert.equal(rule(pm,down,'2026-04-24').label,'Type 4 with exceptions');
  for(const day of ['2026-04-25','2026-08-31']){
    assert.equal(rule(pm,down,day).headline,'Artificial lures only');
    assert.match(rule(pm,down,day).note,/over 14 and under 18/);
  }
  assert.match(rule(pm,down,'2026-09-01').note,/Release all brook and brown/);
  assert.equal(rule(pm,down,'2026-09-01').hook,true);
  assert.equal(rule(pm,boundary(pm,'fs-47665').down,'2026-09-01').label,'Type 4');
  assert.equal(rule(pm,boundary(pm,'fs-47663').down).label,'Type 3');
  assert.equal(rules(pm,up,winter,Date.parse('2027-04-02')),null);
});

const black='black-main',east='black-east';
test('Upper Black branch junction matches and other Black Rivers cannot lend gauges',()=>{
  assert.deepEqual(geo[black].lines[2][299],geo[east].lines[0].at(-1));
  assert.deepEqual(geo[black].context,geo[east].lines);
  assert.deepEqual(geo[east].context,geo[black].lines);
  const entries=globalThis.TroutMapData.assemble(all,registry,[],now);
  for(const k of [black,east]){
    assert.equal(station(k,entries,branches[k].start),undefined);
    assert.equal(select(k,207),null);
    assert.equal(select(k,242),null);
  }
  assert.equal(link(branches[east].water,71),'');
  assert.equal(select(black,31),null);
  const matches=(q)=>entries.filter(r=>globalThis.TroutMapData.matches(r,{mode:'sites',query:q}));
  assert.equal(matches('Upper Black River').length,22);
  assert.deepEqual(matches('Agnes Andreae').map(r=>r.id),[87]);
  assert.equal(matches('Newaygo Riverfront')[0].id,165);
});
test('Black River uses the two-trout brook cap only between Tin Shanty and Town Corner',()=>{
  const a=boundary(black,71),z=boundary(black,72);
  assert.equal(a.down,z.up);
  assert.equal(rule(black,a.up).fishing,false);
  assert.equal(rule(black,z.down).fishing,false);
  const mid=rule(black,a.down);
  assert.equal(mid.headline,'Artificial lures only');
  assert.match(mid.note,/Release all brook trout/);
  assert.match(mid.note,/Brown and rainbow trout possession is open year-round/);
  assert.match(rule(black,z.up,'2026-04-25').note,/at most two brook/);
  assert.equal(rule(east,0,'2026-04-24').fishing,false);
  assert.equal(rule(east,0,'2026-04-25').fishing,true);
  assert.equal(rule(east,0,'2026-09-30').fishing,true);
  assert.equal(rule(east,0,'2026-10-01').fishing,false);
  assert.equal(rule(east,0,'2027-04-01'),null);
});
test('northern Pigeon leaves the disputed reach unclassified and changes limits at both camps',()=>{
  const d=boundary('pigeon',94);
  assert.match(d.caution,/540 m/);
  assert.equal(rule('pigeon',1),null);
  assert.equal(rule('pigeon',d.up).label,'Type 1');
  assert.equal(rule('pigeon',d.down).label,'Type 2');
  assert.equal(rule('pigeon',boundary('pigeon',90).up).fishing,false);
  assert.match(rule('pigeon',3).note,/at most one brown/);
  assert.match(rule('pigeon',3,'2026-09-30').note,/12 inches for brown/);
  assert.equal(rule('pigeon',boundary('pigeon',95).down).label,'Type 4');
  assert.equal(station('pigeon',[{id:'04108862',station:true,rivers:['pigeon-river-olive']}],96),undefined);
});
test('Croton, Newaygo and Bridgeton are distinct and subject to the Muskegon exception',()=>{
  const r=rule('muskegon',0);
  assert.equal(r.label,'Type 3');
  assert.match(r.note,/only one rainbow .*20 inches/);
  assert.match(r.note,/three trout measuring 15/);
  assert.equal(rule('muskegon',0,'2026-07-31').hook,false);
  assert.equal(rule('muskegon',0,'2026-08-01').hook,true);
  assert.equal(rule('muskegon',0,'2026-11-15').hook,true);
  assert.equal(rule('muskegon',0,'2026-11-16').hook,false);
  const entries=globalThis.TroutMapData.assemble([],registry,[],now);
  for(const [id,gauge] of [[156,'04121970'],[165,'04122001'],[168,'04122025']]){
    assert.equal(station('muskegon',entries,id).id,gauge);
    assert.equal(station('muskegon',entries.filter(r=>r.id!==gauge),id),undefined);
  }
  for(const [gauge,[k,id]] of Object.entries(globalThis.TroutNorth.stationLinks)){
    assert.equal(station(k,entries,id).id,gauge);
  }
});

test('Sage Lake separates the seasonal upper Rifle from Type 3 and the Sterling gauge stays on the main stem',()=>{
  assert.equal(boundary('rifle',205).name,'Sage Lake Road');
  assert.equal(rule('rifle',0,winter).fishing,false);
  assert.equal(rule('rifle',1,winter).fishing,true);
  assert.equal(rule('rifle',1,winter).label,'Type 3');
  assert.doesNotMatch(rule('rifle',1,winter).note,/Release|one rainbow/);
  assert.equal(rule('rifle',0,'2026-04-25').fishing,true);
  const rifle=json('trout-rifle'), mouths=globalThis.TroutSystemPlaces.filter(p=>p.source==='junction');
  assert.equal(mouths.length,6);
  for(const row of mouths){
    const key=row.id.slice(6),p=rifle.streams[key].at(-1);
    assert.deepEqual(p,[row.lon,row.lat]);
    const parent=key==='wilkins'?rifle.streams.houghton:rifle.lines.flat();
    assert.ok(parent.some(t=>t[0]===p[0]&&t[1]===p[1]));
    assert.equal(rule(key,0,winter).fishing,false);
    assert.equal(rule(key,0,'2027-04-01'),null);
    assert.equal(reference(key,row.id).station,undefined);
    assert.match(globalThis.TroutWest.warning(row),/junction/);
    if(key!=='rifle-west')assert.ok(read('stream/'+key+'-creek-michigan.html').includes('reach='+key));
  }
});
test('Boardman separates the disputed catalog pin, rule crossing, lake and two USGS references',()=>{
  assert.equal(select('boardman',146)[2],null);
  assert.deepEqual(branches.boardman.held,[146]);
  assert.deepEqual(geo.boardman.lines[1][0],[-85.630667,44.674978]);
  assert.ok(geo.boardman.lines[1].every(([,y])=>y<44.73));
  assert.equal(reference('boardman',147).station,'04126970');
  assert.equal(reference('boardman','rule-beitner').station,'04127200');
  assert.equal(RIVERS.find(r=>r.id==='boardman').primaryGauge,'04126970');
  const entries=globalThis.TroutMapData.assemble(all,registry,[],now);
  for(const q of ['Bitner Road','Beitner Road']){
    const rows=entries.filter(r=>globalThis.TroutMapData.matches(r,{mode:'sites',query:q}));
    assert.deepEqual(rows.map(r=>r.id).sort(),[146,'rule-beitner']);
    assert.equal(rows.find(r=>r.id===146).point,null);
  }
  assert.match(read('trout-river-view.js'),/while the weir is in place/);
});
test('two Sturgeons and the West Branch preserve distinct station and reach identities',()=>{
  assert.equal(geo.sturgeon.lines[0].some(p=>String(p)===String(geo['sturgeon-west'].lines[0].at(-1))),true);
  assert.equal(rule('sturgeon-west',0,winter).fishing,false);
  assert.equal(reference('sturgeon-west',114).station,undefined);
  assert.equal(select('sturgeon',183),null);
  assert.equal(select('sturgeon-delta',116),null);
  for(const [key,id,gauge] of [['sturgeon','rule-webb','04127997'],['sturgeon-delta',183,'04057510'],['boardman','rule-beitner','04127200']]){
    assert.equal(reference(key,id).station,gauge);
    assert.equal(rule(key,boundary(key,id).up,winter).fishing,false);
    assert.match(rule(key,boundary(key,id).down,winter).note,/Release brook/);
    assert.equal(rule(key,1,'2027-04-01'),null);
  }
});
test('new government records, titles, links and coordinates are distinct and searchable',()=>{
  assert.equal(new Set(all.map(r=>r.id)).size,all.length);
  const entries=globalThis.TroutMapData.assemble(all,registry,[],now);
  for(const [id,[key,site]] of Object.entries(globalThis.TroutSystems.stationLinks)){
    assert.equal(station(key,entries,site).id,id);
  }
  const launches=globalThis.TroutSystemPlaces.filter(r=>r.source==='launch');
  assert.equal(launches.length,10);
  assert.equal(new Set(launches.map(r=>r.globalId)).size,10);
  for(const p of globalThis.TroutSystemPlaces)assert.deepEqual(p.s,[]);
});

test('Mayfield starts a separate series and old daily caches cannot masquerade as the new primary',()=>{
  const old={id:'boardman',conditions:{flow:400},trend:'rising',
    allGauges:[{id:'04127200',conditions:{flow:400}},{id:'04126970',conditions:{flow:90}}]};
  const rifle={id:'rifle-river',conditions:{flow:223}};
  const result=reconcileDaily({rivers:[old,rifle]}).rivers;
  assert.equal(result[0].conditions.flow,90);
  assert.equal(result[0].primaryGauge,'04126970');
  assert.equal(result[0].trend,null);
  assert.equal(old.conditions.flow,400);
  assert.equal(result[1],rifle);
  assert.equal(reconcileDaily({rivers:[{...old,allGauges:[]}]}).rivers[0].conditions,null);
  assert.equal(seriesKey('boardman'),'boardman:04126970');
  for(const r of RIVERS.filter(r=>r.id!=='boardman'))assert.equal(seriesKey(r.id),r.id);
});
