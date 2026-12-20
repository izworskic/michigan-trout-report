import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../public/trout-observation-evidence.js';
import '../public/trout-west-places.js';
import '../public/trout-west.js';
import '../public/trout-north.js';
import '../public/trout-system-places.js';
import '../public/trout-systems.js';
import '../public/trout-reaches.js';
import '../public/trout-flow.js';
import '../public/trout-temperature.js';
import '../public/trout-response.js';
import '../public/trout-weather.js';
import '../public/trout-today.js';
import '../public/trout-drive.js';
import '../public/trout-field.js';
import '../public/trout-box.js';
import '../public/trout-flies.js';
import handler,{snapshot,hatchWindows} from '../api/trout-today.js';
import {parseFlowHistory,parseTemperatureHistory,parseLiveObservations,flowTrace,temperatureTrace} from '../lib/usgs.js';
import {temperatureEvidence,fahrenheit} from '../lib/trout-temperature.js';
import {hourlyGrid,attachWeather} from '../lib/trout-weather.js';
import {monitors,parseMonitor,instrument} from '../lib/trout-monitors.js';
import '../public/trout-monitors.js';

const {TroutToday:T,TroutReaches:M}=globalThis;
const now=Date.parse('2026-12-19T13:00:00Z'),H=3600000;
const date=t=>new Date(t).toISOString();

function metadata(site){
  return {samplingfeaturecode:site.code,samplingfeaturename:site.name,resultid:monitors.indexOf(site)+1,
    resultuuid:site.uuid,variablecode:site.sensor,variablenamecv:'Temperature',
    sampledmediumcv:'Liquid aqueous',unitsname:'Degree Fahrenheit',unitsabbreviation:'degF'};
}
function observations(end=now,offset=-5){
  return Array.from({length:9},(_,i)=>({valuedatetime:end+offset*H-(8-i)*900000,
    valuedatetimeutcoffset:offset,datavalue:38+i/10}));
}
test('independent temperature monitors match the mapped river and published instrument',()=>{
  const {groups}=globalThis.TroutMonitors;
  assert.equal(Object.values(groups).flatMap(g=>g.sites).length,monitors.length);
  for(const site of monitors){
    const links=groups[site.river].sites.filter(([code])=>code===site.code);
    assert.equal(links.length,1);
    const place=links[0][2];
    if(place)assert.ok(M.link(M.branches[site.river].water,place).includes('site='+place));
    if(site.code==='Whirlpool')assert.equal(place,undefined);
    const {lines}=JSON.parse(readFileSync('public/'+M.branches[site.river].file));
    assert.ok(lines.flat().some(([x,y])=>Math.hypot((x-site.lon)*79000,(y-site.lat)*111000)<50));
    assert.deepEqual(parseMonitor(observations(),site,now),{code:site.code,at:date(now),tempF:38.8,change2h:0.8});
  }
});
test('time series checks identity, medium, units, UTC, last point and uninterrupted trend',()=>{
  const site=monitors[0],sensor=metadata(site),parse=x=>parseMonitor(x,site,now);
  assert.equal(instrument([sensor],site),sensor);
  assert.equal(instrument([{...sensor,resultid:42}],site).resultid,42);
  assert.equal(instrument([{...sensor,resultuuid:monitors[1].uuid}],site),null);
  assert.equal(instrument([sensor,sensor],site),null);
  for(const key of Object.keys(sensor))assert.equal(instrument([{...sensor,[key]:'wrong'}],site),null,key);
  assert.equal(parse(observations(now-2*H-1000)),null);
  assert.equal(parse(observations(now+1000)),null);
  assert.equal(parse(observations(now,-4)).at,date(now));
  assert.equal(parse(observations(now,0)),null);
  const rows=observations();
  assert.equal(parse([...rows,rows.at(-1)]),null);
  for(const value of [-9999,undefined,103,null,'38.8'])assert.equal(parse([...rows.slice(0,-1),{...rows.at(-1),datavalue:value}]),null);
  assert.equal(parse(rows.map((r,i)=>i===3?{...r,datavalue:-9999}:r)).change2h,null);
  const gap=parse(rows.filter((_,i)=>i!==3));
  assert.equal(gap.tempF,38.8);assert.equal(gap.change2h,null);
  const {recent}=globalThis.TroutMonitors;
  const data={river:site.river,checkedAt:date(now),readings:[gap]};
  assert.equal(recent(data,site.river,site.code,now),gap);
  assert.equal(recent(data,'manistee',site.code,now),null);
  assert.equal(recent(data,site.river,site.code,now+H),null);
  assert.equal(recent({...data,readings:[gap,gap]},site.river,site.code,now),null);
  assert.equal(recent({...data,readings:[{...gap,at:date(now-3*H)}]},site.river,site.code,now),null);
});
test('monitor requests are allowlisted, isolated from the USGS snapshot and coalesced by river',async t=>{
  const urls=[],end=Math.floor(Date.now()/900000)*900000;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    const q=JSON.parse(options.body.get('request_data'));
    urls.push([url,q]);
    if(q.method==='get_sampling_feature_metadata'){
      const site=monitors.find(s=>s.code===q.sampling_feature_code);
      if(site.code==='PMTU60-1')throw Error('timeout');
      return Response.json(JSON.stringify([metadata(site)]));
    }
    return Response.json(JSON.stringify(observations(end)));
  });
  const call=async river=>{
    const res={setHeader(k,v){this[k]=v;},status(x){this.code=x;return this;},json(x){this.payload=x;}};
    await handler({method:'GET',query:{monitors:river,station:'777777'}},res);return res;
  };
  assert.equal((await call('constructor')).code,400);
  const [a,b]=await Promise.all([call('pere-marquette'),call('pere-marquette')]);
  assert.equal(a.code,200);assert.equal(b.code,200);
  assert.equal(urls.length,5);
  assert.ok(urls.every(([url,q])=>url==='https://monitormywatershed.org/dataloader/ajax/'&&!JSON.stringify(q).includes('777777')));
  assert.deepEqual(urls.filter(([,q])=>q.method==='get_result_timeseries').map(([,q])=>q.resultid),[1,3]);
  assert.deepEqual(a.payload.readings.map(r=>r.code),['PMTU37-1','Maple Leaf']);
  assert.deepEqual(a.payload.unavailable,[{code:'PMTU60-1',reason:'network'}]);
  assert.ok(!a.payload.rivers&&!a.payload.windows);
  assert.match(a.payload.license,/by-sa/);
  assert.match(a['Cache-Control'],/s-maxage=/);
});
const sample=(t=now,tempF=42,flow=105)=>({flow,tempF,stats:{p25:80,p50:100,p75:130},
  observationTimes:{flow:date(t-30*60000),temp_c:date(t-25*60000)},
  observationStates:{flow:'fresh',temp_c:'fresh'}});
function feed(t=now){
  return {version:1,checkedAt:date(t),day:M.day(t),windows:hatchWindows(new Date(t)),rivers:[
    {id:'muskegon',allGauges:[{id:'04121970',conditions:sample(t)}]},
    {id:'manistee',allGauges:[{id:'04124200',conditions:sample(t,39)}]},
    {id:'ausable',allGauges:[{id:'04135800',conditions:sample(t,44)},{id:'04136500',conditions:sample(t,45)}]},
    {id:'pigeon',allGauges:[{id:'04128990',conditions:sample(t,54)}]}
  ]};
}
const croton=(data,t=now,method='any')=>T.assess(data,'muskegon',156,0,method,t);
const gauges=JSON.parse(readFileSync('public/trout-stations.json'));
const sites=[...JSON.parse(readFileSync('public/trout-access-points.json')),...globalThis.TroutWestPlaces,...globalThis.TroutSystemPlaces];

test('each comparison opens the reviewed place and correct bank-to-bank rule segment',()=>{
  assert.equal(T.places.length,40);
  assert.equal(new Set(T.places.map(p=>p.key)).size,22);
  assert.equal(new Set(T.places.map(p=>String(p.id))).size,T.places.length);
  for(const p of T.places){
    const url=new URL(p.link,'https://example.org');
    assert.equal(url.searchParams.get('reach'),p.key);
    assert.equal(url.searchParams.get('site'),String(p.id));
    const side=url.searchParams.get('side');
    assert.equal(p.side,side?M.boundary(p.key,p.id)[side]:M.select(p.key,p.id)[2]);
    for(const id of [p.id,...p.near]){
      const site=sites.find(s=>s.id===id);
      assert.equal(site.locationStatus,'catalog');
      assert.equal(site.waterId,M.branches[p.key].water);
      assert.ok(!site.closure);
      if(!p.station)continue;
      const ref=M.reference(p.key,id),g=gauges.find(g=>g.id===p.station);
      assert.equal(p.station,ref.station);
      assert.ok(g.rivers.includes(ref.river||M.branches[p.key].river));
      assert.equal(M.select(p.key,id)[2],p.side);
      const gap=Math.hypot((site.lat-g.lat)*69.1,(site.lon-g.lon)*69.1*Math.cos((site.lat+g.lat)*Math.PI/360));
      assert.ok(gap<=5,id+' too far from station');
      assert.ok(!['junction','rule'].includes(site.source));
    }
  }
});
test('winter uses the local station, historical range, remaining hatch clock and presentation',()=>{
  const x=croton(feed());
  assert.ok(x.eligible&&x.normal);assert.equal(x.pct,5);assert.equal(x.hatch.id,'midge');
  assert.match(x.hatch.period,/11 am–3 pm/);
  assert.equal(T.tactic(x),'');
  assert.equal(globalThis.TroutFlies.choose(x,feed().windows),null);
  const later=now+4*H;
  assert.ok(croton(feed(later),later).hatch.active);
  const evening=now+8*H;
  assert.equal(croton(feed(evening),evening).hatch,null);
  assert.doesNotMatch(T.tactic(croton(feed(evening),evening)),/Zebra/);
  assert.match(T.tactic(croton(feed(),now,'lure')),/spinner/);
  assert.doesNotMatch(T.tactic(croton(feed(),now,'bait')),/Midge/);
});
test('changing temperature, flow range or hatch timing can change the order of real alternatives',()=>{
  const data=feed(),m=data.rivers[1].allGauges[0].conditions;
  data.rivers=data.rivers.slice(0,2);
  const first=()=>T.compare(data,{now,method:'bait'}).find(p=>p.eligible)?.id;
  assert.equal(first(),156);
  m.tempF=51;assert.equal(first(),176);
  m.flow=160;assert.equal(first(),156);
  m.tempF=42;m.flow=100;assert.equal(first(),176);
  m.stats.p25=105;m.stats.p50=110;assert.equal(first(),156);
  const april=Date.parse('2026-04-22T17:00Z'),spring=feed(april);
  spring.rivers[1].allGauges[0].conditions.tempF=53;
  const afternoon=T.compare(spring,{now:april,water:'manistee'})[0];
  assert.equal(afternoon.hatch.id,'hendrickson');
  const earlier=Date.parse('2026-04-03T17:00Z');
  assert.ok(!hatchWindows(new Date(earlier)).some(h=>h.id==='hendrickson'));
  const same=feed();
  const a=same.rivers[0].allGauges[0].conditions,b=same.rivers[1].allGauges[0].conditions;
  a.tempF=55;b.tempF=56;b.flow=100;
  const pick=()=>T.compare(same,{now,method:'bait'})[0].id;
  assert.equal(pick(),156);
  same.windows=[];
  assert.equal(pick(),176);
});
test('a missing, stale or disjoint observation cannot be repaired by a neighboring value',()=>{
  for(const [change,state] of [
    [c=>{c.tempF=null;},'missing'],[c=>{c.flow=null;},'missing'],
    [c=>{c.observationTimes.flow=date(now-6*H-1);},'missing'],
    [c=>{c.observationTimes.temp_c=date(now+100);},'missing'],
    [c=>{c.observationTimes.temp_c=date(now-3*H);},'gap'],
    [c=>{c.observationStates.flow='seasonal';},'missing'],
    [c=>{c.stats.p25=0;c.stats.p50=0;},'baseline'],
    [c=>{c.stats.p75=50;},'baseline'],[c=>{c.stats=null;},'baseline'],
    [c=>{c.flow=0;},'flow'],[c=>{c.flow=49;},'flow'],[c=>{c.flow=151;},'flow'],
    [c=>{c.tempF=37;},'cold'],[c=>{c.tempF=65;},'warm'],[c=>{c.tempF=68;c.flow=null;},'hot'],
    [c=>{c.do_mgl=3;c.observationTimes.do_mgl=date(now);c.observationStates.do_mgl='fresh';},'oxygen']
  ]){
    const d=feed();change(d.rivers[0].allGauges[0].conditions);
    const r=croton(d);assert.equal(r.state,state);assert.equal(T.tactic(r),'');assert.ok(!r.eligible);
  }
  const d=feed();d.rivers[0].allGauges.push(d.rivers[0].allGauges[0]);
  assert.equal(croton(d).state,'unavailable');
  const wrong=feed();wrong.rivers[0].id='muskegon-bridgeton';
  assert.equal(croton(wrong).state,'unavailable');
});
test('season, tackle, disputes, impoundments, withheld markers and distance precede any score',()=>{
  const check=(key,id,side,method='any')=>T.assess(feed(),key,id,side,method,now);
  assert.equal(check('pigeon',96,2).state,'closed');
  assert.equal(check('pigeon',94,3).state,'unknown');
  assert.equal(check('pigeon',90,3,'bait').state,'gear');
  assert.equal(check('main-stem',272,7,'bait').state,'gear');
  assert.ok(check('main-stem',272,7,'lure').eligible);
  assert.equal(check('north-branch',247,1,'lure').state,'gear');
  assert.ok(check('north-branch',247,1,'fly').eligible);
  assert.equal(check('main-stem',254,2).state,'remote');
  assert.equal(check('south-branch',229,2).state,'review');
  assert.equal(check('boardman',146,1).state,'review');
  assert.equal(check('manistee','bas-657',6).state,'unknown');
  assert.equal(check('manistee','fs-49179',7).state,'access');
  assert.equal(check('black-main',67,1).state,'unmeasured');
  assert.equal(check('little-manistee','rule-weir',3).state,'closed');
  assert.equal(check('muskegon',165,0).state,'unavailable');
  assert.equal(check('muskegon',166,0).state,'remote');
  const jan=Date.parse('2027-01-03T12:01Z');
  assert.equal(T.assess(feed(jan),'little-manistee','bas-652',2,'any',jan).state,'closed');
});
test('Detroit date, guide cutoff, old snapshot, season and gear exceptions update independently',()=>{
  const midnight=Date.parse('2026-12-20T05:00Z');
  assert.equal(croton(feed(midnight-30000),midnight).state,'unavailable');
  assert.equal(croton(feed(),now+H+1).state,'unavailable');
  const end=Date.parse('2027-04-01T04:00Z');
  assert.ok(!T.compare(feed(end),{now:end}).some(r=>r.eligible));
  assert.ok(croton(feed(end-60000),end-60000).eligible);
  const aug=Date.parse('2026-08-12T15:00Z');
  assert.ok(croton(feed(aug),aug).rule.hook);
  assert.ok(T.assess(feed(aug),'pigeon',96,2,'fly',aug).eligible);
  assert.ok(!T.compare(null,{now:aug}).some(x=>x.eligible));
});
test('live endpoint shares four USGS batches and looks up weather only at a qualifying gauge',async t=>{
  const requests=[],dt=new Date();
  let missingSensor=null;
  t.mock.method(globalThis,'fetch',async url=>{
    requests.push(url);
    if(url.includes('api.weather.gov')){
      const properties=url.includes('/points/')?point:gridData(+dt);
      return {ok:true,json:async()=>({properties})};
    }
    const normal=url.includes('observationNormals');
    const properties={monitoring_location_id:'USGS-04121970'};
    if(url.includes('/continuous/items')){
      const code=new URL(url).searchParams.get('parameter_code');
      if(missingSensor===code)throw Error('History offline');
      const make=code==='00010'?thermometer:observation;
      const records=Array.from({length:97},(_,i)=>make(i,{time:date(+dt-H-i*H/4)}));
      return {ok:true,json:async()=>collection(records)};
    }
    const data=normal?{...properties,data:[{parameter_code:'00060',unit_of_measure:'ft^3/s',parent_statistic_id:'00003',
      values:[{time_of_year:M.day(+dt).slice(5),time_of_year_type:'day_of_year',approval_status:'approved',sample_count:4,computation:'percentile',
        percentiles:[10,25,50,75,90],values:['nan',80,100,120,'nan']}]}]}:null;
    const values=normal?[data]:[['00060','ft^3/s','105'],['00010','degC','10']].map(([parameter_code,unit_of_measure,value])=>({
      ...properties,parameter_code,unit_of_measure,value,time:date(+dt-H),statistic_id:'00011',time_series_id:'croton'}));
    return {ok:true,json:async()=>({type:'FeatureCollection',next:null,links:[],numberReturned:values.length,
      features:values.map(properties=>({type:'Feature',properties,geometry:{type:'Point',coordinates:[-85.66,43.45]}}))})};
  });
  const call=async()=>{
    const res={setHeader(k,v){this[k]=v;},status(x){this.code=x;return this;},json(x){this.payload=x;}};
    await handler({method:'GET',query:{station:'99999999'}},res);return res;
  };
  const [a,b]=await Promise.all([call(),call()]);await call();
  assert.equal(a.code,200);assert.equal(b.code,200);assert.equal(requests.length,6);
  assert.deepEqual(requests.slice(4),['https://api.weather.gov/points/43.4500,-85.6600',point.forecastGridData]);
  const usgs=requests.slice(0,4);
  assert.ok(usgs.every(s=>s.startsWith('https://api.waterdata.usgs.gov/')&&!s.includes('99999999')));
  assert.match(a['Cache-Control'],/s-maxage=/);
  for(const p of T.places.filter(p=>p.station))assert.ok(usgs.every(url=>url.includes(p.station)));
  const d=a.payload;
  assert.equal(croton(d,Date.now()).water.temp,50);
  assert.equal(croton(d,Date.now()).water.sampleCount,4);
  for(const [code,hours] of [['00060',26],['00010',90]]){
    const url=new URL(requests.find(s=>s.includes('/continuous/items')&&s.includes('parameter_code='+code+'&')));
    const [from,to]=url.searchParams.get('datetime').split('/').map(Date.parse);
    assert.equal(to-from,hours*H);
  }
  assert.equal(croton(d,Date.now()).water.trend.dayText,'−31.4%');
  assert.equal(croton(d,Date.now()).water.thermal.full,0);
  assert.equal(croton(d,Date.now()).water.forecast.hours[0].air,41);
  assert.ok(croton(d,Date.now()).water.thermal.light.sunriseMin>0);
  assert.equal(d.rivers.find(r=>r.id==='boardman').allGauges[0].conditions.tempF,null);
  missingSensor='00060';
  const partial=croton(await snapshot(),Date.now());
  assert.ok(partial.eligible);assert.equal(partial.water.trend,null);
  assert.equal(partial.water.thermal.kind,'steady');assert.equal(partial.window.kind,'check');
  missingSensor='00010';
  const noTemp=croton(await snapshot(),Date.now());
  assert.ok(noTemp.eligible&&noTemp.water.trend);assert.equal(noTemp.water.thermal,null);
  assert.equal(noTemp.window.kind,'check');
  assert.equal(requests.filter(u=>u.includes('api.weather.gov')).length,2);
  t.mock.method(globalThis,'fetch',async()=>{throw Error('Outage');});
  const failure=await snapshot();
  assert.ok(!T.compare(failure).some(p=>p.eligible));
  assert.match(T.coverage(failure),/paused/);
  assert.match(T.coverage({...failure,rivers:[]}),/No recent/);
});

test('a missing historical service pauses picks without treating a poor rating as an outage',()=>{
  const d=feed();
  for(const g of d.rivers.flatMap(r=>r.allGauges))g.conditions.tempF=70;
  assert.equal(T.coverage(d,now),'');
  assert.ok(!T.compare(d,{now}).some(r=>r.eligible));
  for(const g of d.rivers.flatMap(r=>r.allGauges))g.conditions.stats=null;
  assert.match(T.coverage(d,now),/Historical/);
  for(const g of d.rivers.flatMap(r=>r.allGauges))g.conditions.tempF=null;
  assert.match(T.coverage(d,now),/temperatures/);
});

test('an after-dark Hex window stays on the Au Sable and uses Michigan dates',()=>{
  const evening=Date.parse('2026-06-28T02:30Z'),d=feed(evening);
  for(const g of d.rivers.flatMap(r=>r.allGauges))g.conditions.tempF=63;
  assert.equal(M.day(evening),'2026-06-27');
  assert.equal(T.assess(d,'main-stem',274,6,'fly',evening).hatch.id,'hex');
  assert.equal(croton(d,evening).hatch,null);
});

// Deterministic 15-minute USGS fixtures. No comparison depends on today's network.
const station='04121970',end=now-H/2;
const observation=(i,extra={})=>({type:'Feature',properties:{
  monitoring_location_id:'USGS-'+station,parameter_code:'00060',unit_of_measure:'ft^3/s',
  time_series_id:'croton',statistic_id:'00011',time:date(end-i*H/4),value:String(105+i*.5),
  qualifier:null,approval_status:'Provisional',...extra}});
const thermometer=(i,extra={})=>observation(i,{parameter_code:'00010',unit_of_measure:'degC',value:'10',...extra});
const collection=features=>({type:'FeatureCollection',features,numberReturned:features.length,links:[]});
const history=()=>Array.from({length:97},(_,i)=>observation(i));
const current=parseLiveObservations(collection([observation(0)]),[station],now)[station];
const trace=(features,live=current,at=now)=>flowTrace(live,parseFlowHistory(collection(features),[station],now),at);
test('discharge history aligns the full day to the gauge time, in either order, with no rounding',()=>{
  const rows=history();
  const t=trace(rows);
  assert.equal(t.station,station);assert.equal(t.end,date(end));
  assert.equal(t.values.length,97);assert.equal(t.values[0],153);
  assert.equal(t.values.at(-25),117);assert.equal(t.values.at(-2),105.5);assert.equal(t.values.at(-1),105);
  assert.deepEqual(t,trace([...rows.reverse(),observation(1),observation(-1)]));
  assert.equal(trace(rows,current,end+2*H+1),null);
  assert.equal(trace(rows,{...current,flow:105.1}),null);
  assert.equal(trace(rows,{...current,flowSeriesId:'another'}),null);
  assert.equal(trace(rows,{...current,observationQualifiers:{flow:['ICE']}}),null);
});
test('gaps, qualifiers or mixed series break the affected window, never interpolating a flat river',()=>{
  for(const extra of [{value:null},{value:0},{value:-9999},{value:'Ice'},{qualifier:'ESTIMATED'},
    {qualifier:['SEASONAL']},{qualifier:['ICE']},{time_series_id:'another'}, {statistic_id:'00003'},
    {unit_of_measure:'ft'},{parameter_code:'00065'},{approval_status:'Rejected'},{time:'2026-12-19T04:00:00'}]){
    const rows=history();rows[19]=observation(19,extra);
    assert.equal(trace(rows),null,JSON.stringify(extra));
    const early=history();early[89]=observation(89,extra);
    assert.equal(trace(early).values.length,25);
  }
  assert.equal(trace(history().slice(0,24)),null);
  assert.equal(trace([...history(),observation(1,{value:'200'})]),null);
  assert.equal(trace([observation(1,{value:'200'}),...history()]),null);
  const batch=collection(history());
  for(const partial of [{numberReturned:96},{numberMatched:98},{links:[{rel:'next'}]},{next:'page'}])
    assert.throws(()=>parseFlowHistory({...batch,...partial},[station],now),/Incomplete/);
  assert.throws(()=>trace([observation(0,{monitoring_location_id:'USGS-04124200'})]),/Unexpected/);
});
function withFlow(values){
  const d=feed(),c=d.rivers[0].allGauges[0].conditions;
  c.flow=values.at(-1);c.trace={station,end:c.observationTimes.flow,values};
  return d;
}
const ramp=(a,b,steps=24)=>Array.from({length:steps+1},(_,i)=>a+(b-a)*i/steps);
const trendOf=values=>croton(withFlow(values)).water.trend;
test('same 20% above the median distinguishes a rapid rise, a plateau and a return to usual flow',()=>{
  const rising=ramp(100,120),level=[...ramp(90,120,16),...Array(8).fill(120)],falling=ramp(135,120);
  for(const v of [rising,level,falling])assert.equal(croton(withFlow(v)).pct,20);
  assert.equal(trendOf(rising).label,'Rising rapidly');
  assert.equal(trendOf(level).label,'Leveling off');
  assert.equal(trendOf(falling).label,'Falling');
  assert.match(croton(withFlow(falling)).reason,/returned to today’s usual range/);
  assert.match(trendOf(ramp(150,135)).note,/dropping toward/);
  assert.match(trendOf(ramp(110,105)).note,/closer to today’s median/);
  assert.equal(trendOf(ramp(150,120)).label,'Falling rapidly');
  assert.equal(trendOf(ramp(100,115)).label,'Rising rapidly');
  assert.equal(trendOf(ramp(100,103)).label,'Rising');
  assert.equal(trendOf(ramp(100,102)).label,'Steady');
  assert.equal(trendOf(ramp(100,100)).day,null);
  assert.equal(trendOf(ramp(100,100)).dayText,'unavailable');
});
test('reversals, pulses and a last-point jump have distinct readings even with equal endpoints',()=>{
  const turn=trendOf([...ramp(130,100,16),...ramp(100,110,8).slice(1)]);
  assert.equal(turn.label,'Rising rapidly');assert.ok(turn.six<0);
  assert.equal(turn.two,10);assert.match(turn.short,/\+10% in 2h/);
  const spike=ramp(100,100);spike[8]=120;
  assert.equal(trendOf(spike).label,'Fluctuating');
  const jump=ramp(100,100);jump[24]=110;
  assert.equal(trendOf(jump).label,'Sudden change');
  const level=trendOf([...ramp(130,100,72),...Array(24).fill(100)]);
  assert.equal(level.six,0);assert.equal(level.dayText,'−23.1%');assert.equal(level.label,'Leveling off');
});
test('unverified history and late samples leave otherwise valid picks and weights untouched',()=>{
  const base=croton(feed());
  for(const invalid of [{station:'04124200'},{end:date(end-1)},{values:Array(25).fill(106)},
    {values:Array(24).fill(105)},{values:[null,...Array(24).fill(105)]},{values:['105',...Array(24).fill(105)]}]){
    const d=withFlow(ramp(80,105));Object.assign(d.rivers[0].allGauges[0].conditions.trace,invalid);
    const row=croton(d);assert.equal(row.water.trend,null);assert.equal(row.score,base.score);
  }
  const d=withFlow(ramp(80,105)),c=d.rivers[0].allGauges[0].conditions;
  c.trace.end=c.observationTimes.flow=date(now-2*H);
  assert.equal(croton(d).water.trend.label,'Rising rapidly');
  assert.equal(croton(d,now+1).water.trend,null);
  assert.equal(croton(d,now+1).score,base.score);
  c.tempF=70;assert.equal(croton(d).state,'hot');assert.equal(croton(d).eligible,false);
  const high=croton(withFlow(ramp(195,165)));assert.equal(high.state,'flow');assert.ok(!high.eligible);
});
test('sharp movement can break a close call without inventing a better rating for a drop',()=>{
  const d=withFlow(ramp(85,105));d.rivers=d.rivers.slice(0,2);
  const first=()=>T.compare(d,{now})[0].id;
  assert.equal(first(),176);
  d.rivers[0].allGauges[0].conditions.trace.values=ramp(110,105);
  assert.equal(first(),156);assert.equal(croton(d).score,croton(feed()).score);
});

test('temperature requires its own exact series, valid units and a continuous record including zero Celsius',()=>{
  const rows=Array.from({length:97},(_,i)=>thermometer(i,{value:'0'}));
  const live=parseLiveObservations(collection([rows[0]]),[station],now)[station];
  const series=xs=>parseTemperatureHistory(collection(xs),[station],now);
  const evidence=temperatureEvidence(live,series(rows),now,M.day(now));
  assert.deepEqual(evidence.values,Array(97).fill(32));
  assert.equal(evidence.light,null);
  assert.equal(fahrenheit(null),null);assert.equal(fahrenheit(5.4),41.7);
  for(const extra of [{parameter_code:'00060'},{unit_of_measure:'degF'},{statistic_id:'00003'},
    {time_series_id:'another'},{value:null},{value:-2},{value:36},{qualifier:'ICE'},{approval_status:'Rejected'}]){
    const xs=rows.slice();xs[3]=thermometer(3,{value:'0',...extra});
    assert.equal(temperatureTrace(live,series(xs),now),null);
  }
  assert.equal(temperatureTrace(live,series([...rows,thermometer(4)]),now),null);
  assert.equal(temperatureTrace({...live,temp_c:.001},series(rows),now),null);
  assert.equal(temperatureTrace(live,series(rows),end+2*H+1),null);
  assert.equal(temperatureTrace(live,series(rows.slice(0,96)),now).values.length,25);
  assert.throws(()=>parseTemperatureHistory({...collection(rows),next:'page'},[station],now),/Incomplete/);
});

test('morning and afternoon use complete paired Michigan hours across both daylight changes',()=>{
  for(const [stamp,start] of [['2026-03-09T14:00Z',12],['2026-11-02T15:00Z',13]]){
    const t=Date.parse(stamp),day=M.day(t),prior=M.day(t-24*H);
    const morning=Date.parse(prior+'T00:00Z')+start*H;
    const rows=Array.from({length:360},(_,i)=>{
      const at=t-i*H/4,offset=(at-morning)/H;
      const value=offset>=0&&offset<2?(offset<1?3:5):offset>=5&&offset<7?6:10;
      return thermometer(i,{time:date(at),value});
    });
    const live=parseLiveObservations(collection([rows[0]]),[station],t)[station];
    const records=()=>temperatureEvidence(live,parseTemperatureHistory(collection(rows),[station],t),t,day);
    assert.deepEqual(records().days[0],{day:prior,morning:39.2,afternoon:42.8});
    assert.equal(records().days.length,3);
    rows.find(row=>row.properties.time===date(morning)).properties.qualifier='ESTIMATED';
    assert.equal(records().days.length,2);
    assert.equal(records().values.length,97);
  }
});

const ten=now+2*H;
const warmDays=[18,17,16].map((d,i)=>({day:'2026-12-'+d,morning:40,afternoon:[40.5,41,39][i]}));
function setTraces(g,values,days=[]){
  const c=g.conditions,station=g.id;
  c.tempF=values.at(-1);
  c.forecast=calm(station,Date.parse(c.observationTimes.temp_c)+25*60000);
  c.trace={station,end:c.observationTimes.flow,values:Array(97).fill(c.flow)};
  c.temperature={station,end:c.observationTimes.temp_c,values,days,light:{sunriseMin:490,sunsetMin:1020}};
  return c;
}
function withWater(values,days=[],time=ten){
  const d=feed(time);
  setTraces(d.rivers[0].allGauges[0],values,days);
  return d;
}
const waterRow=(values,days,time=ten)=>croton(withWater(values,days,time),time);
test('same cold reading can mean leave now, wait for a warmer afternoon, check again or change rivers',()=>{
  const steady=Array(97).fill(42),go=waterRow(steady);
  assert.equal(go.window.kind,'go');assert.equal(go.water.thermal.full,0);
  const wait=waterRow(steady,warmDays);
  assert.match(wait.window.title,/1–3 pm/);assert.match(wait.window.reason,/2 of 3/);
  for(const days of [[warmDays[0]],[warmDays[0],warmDays[0],warmDays[1]],
    [warmDays[0],{day:'2026-12-19',morning:40,afternoon:47}]]){
    assert.equal(waterRow(steady,days).window.kind,'go');
  }
  const rising=waterRow(ramp(40,42));
  assert.equal(rising.water.thermal.full,null);assert.equal(rising.water.thermal.two,.7);
  assert.equal(rising.water.thermal.kind,'warming');assert.match(rising.window.title,/11 am/);
  const afternoon=waterRow(ramp(40,42),warmDays,ten+2*H);
  assert.ok(afternoon.hatch.active);assert.equal(afternoon.window.kind,'go');
  const cooling=[...ramp(39,43,16),...ramp(43,42,8).slice(1)];
  assert.equal(waterRow(cooling).water.thermal.kind,'cooling');
  assert.match(waterRow(cooling,warmDays).window.title,/noon/);
  assert.equal(waterRow(cooling,warmDays,ten+3*H).window.kind,'switch');
  const noon=ten+2*H,d=withWater(steady,warmDays,noon);
  d.windows=[];
  assert.equal(croton(d,noon).window.kind,'later');assert.doesNotMatch(croton(d,noon).window.reason,/at noon/);
});
test('daylight, unstable water, fast flow, stale or mismatched traces prevent a go-now window',()=>{
  const steady=Array(25).fill(52);
  assert.match(waterRow(steady,[],now).window.title,/sunrise/);
  assert.equal(waterRow(steady,[],ten+6.5*H).window.kind,'late');
  assert.match(waterRow(steady,[],ten+8*H).window.title,/ended/);
  for(const bad of [{light:null},{light:{sunriseMin:600,sunsetMin:400}},{station:'04124200'},
    {end:date(ten)},{values:Array(25).fill(53)},{values:[null,...steady.slice(1)]},{values:steady.slice(1)}]){
    const d=withWater(steady);Object.assign(d.rivers[0].allGauges[0].conditions.temperature,bad);
    assert.equal(croton(d,ten).window.kind,'check');
  }
  const d=withWater(steady),c=d.rivers[0].allGauges[0].conditions;
  c.temperature.end=c.observationTimes.temp_c=date(ten-2*H);
  assert.equal(croton(d,ten).window.kind,'go');
  assert.equal(croton(d,ten+1).window.kind,'check');
  c.trace.values=ramp(80,105);assert.equal(croton(d,ten).window.kind,'check');
  const spike=steady.slice();spike[19]=54;
  assert.equal(waterRow(spike).window.kind,'check');
  assert.equal(waterRow(ramp(60,63)).state,'warming');
  assert.equal(waterRow(ramp(65,63)).window.kind,'go');
  assert.equal(waterRow(ramp(66,64.5)).state,'warm');
  assert.equal(waterRow(ramp(70,68)).state,'hot');
  assert.equal(waterRow(ramp(35,37.9)).state,'cold');
});
test('a replacement needs a different river, compatible temperature, open season, method and go-now evidence',()=>{
  const d=withWater(ramp(61,64));
  const pick=method=>T.otherRiver(d,croton(d,ten,method),ten);
  setTraces(d.rivers[3].allGauges[0],Array(25).fill(54)); // Pigeon is closed
  setTraces(d.rivers[2].allGauges[0],Array(25).fill(53)); // flies only
  assert.equal(pick('bait'),null);
  assert.equal(pick('fly').key,'north-branch');
  const alt=setTraces(d.rivers[1].allGauges[0],Array(25).fill(48));
  assert.equal(pick('bait').id,176);assert.equal(pick('bait').method,'bait');
  setTraces(d.rivers[0].allGauges[0],Array(25).fill(36));
  assert.equal(pick('bait').id,176);
  setTraces(d.rivers[0].allGauges[0],Array(25).fill(42),warmDays);
  assert.equal(pick('bait').id,176);
  alt.temperature=null;
  assert.equal(pick('bait'),null);
  assert.equal(T.otherRiver(d,croton(d,ten,'fly'),ten+H+1),null);
});

const point={gridId:'GRR',gridX:40,gridY:69,forecastGridData:'https://api.weather.gov/gridpoints/GRR/40,69'};
function gridData(t=ten){
  const top=Math.floor(t/H)*H;
  const layer=(value,unit)=>({uom:unit?'wmoUnit:'+unit:null,values:[{validTime:date(top-6*H)+'/P1DT6H',value}]});
  return {...point,updateTime:date(t-H),temperature:layer(5,'degC'),skyCover:layer(80,'percent'),
    windSpeed:layer(11.112,'km_h-1'),windGust:layer(22.224,'km_h-1'),probabilityOfPrecipitation:layer(12,'percent'),
    weather:layer([{weather:null,coverage:null}])};
}
function calm(id,t=ten){
  return {station:id,point:'43.4347,-85.6653',...hourlyGrid(gridData(t),'GRR/40,69',t)};
}

test('NWS merged intervals retain real missing values and distinguish snow, rain, thunder and unspecified precipitation',()=>{
  const g=gridData(),get=()=>hourlyGrid(g,'GRR/40,69',ten+15*60000);
  assert.deepEqual(get().hours[0],{at:date(ten),air:41,sky:80,pop:12,wind:7,gust:14,type:'unspecified'});
  assert.equal(get().hours.length,14);
  for(const [weather,intensity,type] of [['snow_showers','light','snow'],['rain_showers','light','rain'],
    ['thunderstorms',null,'thunder'],['rain','heavy','heavy'],['freezing_drizzle','light','ice']]){
    g.weather.values[0].value=[{weather,intensity}];assert.equal(get().hours[0].type,type);
  }
  g.weather.values[0].value=[{weather:'rain'},{weather:'snow'}];
  assert.equal(get().hours[0].type,'mix');
  g.windGust.values[0].value=null;
  assert.equal(get().hours[0].gust,null);
  g.skyCover.values=[{validTime:date(ten)+'/PT2H',value:0},{validTime:date(ten+3*H)+'/PT5H',value:70}];
  assert.equal(get().hours.length,2);assert.equal(get().hours[0].sky,0);
  g.skyCover.values.push({validTime:date(ten+H)+'/PT2H',value:50});
  assert.equal(get().hours.length,1);
  g.probabilityOfPrecipitation.values[0].value=null;
  assert.equal(get(),null);
});
test('reject the wrong grid, units, invalid issue times and partial hours, including across Michigan midnight and DST',()=>{
  const get=(g,t=ten)=>hourlyGrid(g,'GRR/40,69',t);
  for(const change of [{gridX:41},{updateTime:date(ten+1)},{updateTime:date(ten-12*H-1)},
    {updateTime:'2026-12-19T14:00:00'}, {skyCover:null},{weather:null}]){
    assert.equal(get({...gridData(),...change}),null);
  }
  for(const prop of ['windSpeed','temperature','skyCover','probabilityOfPrecipitation']){
    const g=gridData();g[prop].uom='unknown';assert.equal(get(g),null);
  }
  for(const validTime of [date(ten+1)+'/PT2H',date(ten)+'/PT30M',date(ten)+'/P1W']){
    const g=gridData();g.windSpeed.values[0].validTime=validTime;
    assert.equal(get(g),null);
  }
  for(const [at,count] of [['2026-12-20T04:29Z',1],['2026-03-08T05:01Z',23],['2026-11-01T04:01Z',25]]){
    const t=Date.parse(at),g=gridData(t);
    for(const layer of Object.values(g))if(layer?.values)layer.values[0].validTime=date(Math.floor(t/H)*H)+'/P2D';
    const rows=get(g,t).hours;
    assert.equal(rows.length,count);assert.ok(rows.every(h=>M.day(Date.parse(h.at))===M.day(t)));
  }
});
test('only a validated point can select a grid and an office failure stays local',async t=>{
  const d=withWater(Array(25).fill(42)),a=d.rivers[0].allGauges[0],b=d.rivers[1].allGauges[0];
  setTraces(b,Array(25).fill(42));a.conditions.forecast=b.conditions.forecast=null;
  const live={[a.id]:{tempLocation:[-85.6653,43.4347]},[b.id]:{tempLocation:[-85.8209,44.3631]}};
  const requests=[];
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    requests.push(url);assert.ok(opts.signal);
    let properties;
    if(url.endsWith('43.4347,-85.6653'))properties=point;
    else if(url.endsWith('44.3631,-85.8209'))properties={...point,forecastGridData:'https://example.com/gridpoints/GRR/40,69'};
    else if(url===point.forecastGridData)properties=gridData();
    return {ok:true,json:async()=>({properties})};
  });
  await attachWeather([a,b],live,ten,200);
  assert.equal(requests.length,0);
  await attachWeather([a,b],live,ten,2000);
  assert.equal(a.conditions.forecast.station,a.id);assert.equal(b.conditions.forecast,null);
  assert.equal(requests.length,3);assert.ok(requests.every(q=>q.startsWith('https://api.weather.gov/')));
  a.conditions.forecast=null;
  t.mock.method(globalThis,'fetch',async()=>{throw Error('NWS outage');});
  await attachWeather([a],live,ten,2000);
  assert.equal(a.conditions.forecast,null);assert.ok(a.conditions.trace&&a.conditions.temperature);
});

function weatherTrip(edit,temp=49,at=ten,days=[]){
  const d=withWater(Array(97).fill(temp),days,at);
  const c=d.rivers[0].allGauges[0].conditions;
  edit(c.forecast.hours,c,d);
  return croton(d,at);
}
const period=(rows,lo,hi,patch)=>rows.slice(lo,hi).forEach(h=>Object.assign(h,patch));
const flies=globalThis.TroutFlies;
const box=globalThis.TroutBox;
test('fly inventory ranks exact ties, named substitutes and other useful patterns deterministically',()=>{
  const pick=flies.choose(weatherTrip(()=>{},43),feed(ten).windows);
  const match=(...ids)=>box.match(pick,box.decode(ids));
  const spare='black-midge-pupa:20';
  assert.equal(match().kind,'empty');
  assert.equal(match('parachute-adams:20').kind,'gap');
  assert.equal(match('zebra-midge:16').kind,'gap');
  assert.equal(match('pheasant-tail:20').kind,'substitute');
  assert.equal(match('zebra-midge:18','pheasant-tail:20').kind,'near');
  assert.equal(match('zebra-midge:18',spare).fly.name,'Black Midge Pupa');
  assert.equal(match(spare,'zebra-midge:18','zebra-midge:20').kind,'exact');
  assert.deepEqual(match('zebra-midge:18',spare),match(spare,'zebra-midge:18'));
  const adjacent=box.decode(['zebra-midge:18','zebra-midge:22']);
  assert.equal(box.match({...pick,clarity:'clear'},adjacent).fly.size,22);
  assert.equal(box.match({...pick,clarity:'stained'},adjacent).fly.size,18);
  assert.equal(box.match(null,adjacent).kind,'empty');
});
test('a close specialty or personal fly prompts inspection, never an inferred pattern match',()=>{
  const pick=flies.choose(weatherTrip(()=>{},43),feed(ten).windows,'surface');
  const match=(...ids)=>box.match(pick,box.decode(ids));
  assert.equal(match('trico-spinner:20').kind,'review');
  assert.equal(match('~2:21:My gnat').kind,'review');
  assert.equal(match('~1:20:My pupa').kind,'gap');
  assert.equal(match('~2:21:My gnat','parachute-adams:18').kind,'substitute');
  assert.equal(box.decode({}).size,0);
  assert.deepEqual([...box.decode(['~0:29:Test','~4:12:Test','~0:18:<b>','__proto__',{},null,'fake:16',
    'zebra-midge:2','zebra-midge:18','zebra-midge:18'])],['zebra-midge:18']);
});
test('every primary and substitute size can be saved and a wrong stage never fills a gap',()=>{
  const d=feed(ten);
  for(const id of ['midge','bwo','hendrickson','march-brown','sulphur','trico','isonychia','brown-drake',
    'light-cahill','mahogany-dun','stone','grannom','caddis','hex',null]){
    const row={...weatherTrip(()=>{}),key:'main-stem'};
    const windows=id?[{id,hours:[9,11],water:[38,64],name:id,fly:'test'}]:[];
    for(const seen of ['quiet','bulges','surface','chase'])for(const clarity of ['clear','unknown','stained']){
      const p=flies.choose(row,windows,seen,clarity);
      const save=name=>box.decode([box.stamp(name,p.size)]);
      assert.equal(box.match(p,save(p.name)).kind,'exact',p.name);
      assert.equal(box.match(p,save(p.backup)).kind,'substitute',p.backup);
      if(p.next)assert.equal(box.match(p.next,save(p.name)).kind,'gap');
    }
  }
  assert.equal(box.match(flies.choose(croton(d,ten),d.windows),box.decode(['zebra-midge:20'])).kind,'empty');
});
test('tie-on advice follows reported feeding depth and clarity, independent of storefronts',()=>{
  const time=ten+2*H,d=withWater(Array(97).fill(43),[],time),row=croton(d,time,'fly');
  const pick=(seen,clarity)=>flies.choose(row,d.windows,seen,clarity);
  const start=pick();
  assert.equal(start.title,'Tie on now');assert.equal(start.name,'Zebra Midge');assert.equal(start.size,20);
  assert.match(start.how,/slow edge of the main current.*near bottom/);
  assert.match(start.why,/possible/);assert.doesNotMatch(JSON.stringify(start),/amazon|michigantrout-20/i);
  const wet=pick('bulges','clear'),dry=pick('surface'),chase=pick('chase','stained');
  assert.equal(wet.name,'RS2');assert.equal(wet.size,22);assert.match(wet.how,/surface film/);
  assert.match(dry.name,/Griffith/);assert.match(dry.how,/bubbles/);
  assert.equal(chase.name,'Black Woolly Bugger');assert.equal(chase.size,6);
  assert.match(chase.how,/long pauses/);assert.doesNotMatch(chase.why,/midge/i);
  assert.equal(pick('quiet','stained').size,18);
  assert.equal(pick('quiet','muddy').name,undefined);
  assert.equal(pick('__proto__','clear'),null);assert.equal(pick('surface','constructor'),null);
  assert.equal(pick().size,20);
});
test('the selected fishing hour, local thermal range and river control the hatch match',()=>{
  const row=weatherTrip(()=>{}),later=weatherTrip(h=>period(h,0,2,{type:'rain',pop:75}));
  const windows=feed(ten).windows;
  assert.equal(flies.choose(row,windows).hatch,null);
  assert.equal(flies.choose(row,windows).name,'Pheasant Tail');
  const pack=flies.choose(later,windows);
  assert.match(pack.title,/Pack for 12 pm ET/);assert.equal(pack.hatch,'midge');
  const may={id:'hendrickson',hours:[12,15],water:[45,54],name:'Hendrickson',fly:'Dun'};
  assert.equal(flies.choose(later,[may]).hatch,null);
  const branch={...later,key:'manistee'};
  assert.equal(flies.choose(branch,[may],'surface').name,'Hendrickson Dry');
  assert.equal(flies.choose(branch,[{...may,water:[52,57]}]).hatch,null);
  assert.equal(flies.choose(branch,[{...may,hours:[10,12]}]).hatch,null);
  assert.equal(flies.choose(branch,[{...may,id:'constructor'}]).hatch,null);
});
test('all seasonal insect families have a distinct spare and three depth choices',()=>{
  const families=new Map();
  for(let m=0;m<12;m++)for(const day of [3,14,24]){
    for(const h of hatchWindows(new Date(Date.UTC(2026,m,day,16))))families.set(h.id,h);
  }
  assert.equal(families.size,14);
  const sample={...weatherTrip(()=>{}),key:'main-stem'};
  for(const [id,h] of families){
    const window={...h,water:[34,65],hours:[9,11]};
    const names=new Set();
    for(const seen of ['quiet','bulges','surface'])for(const clarity of ['unknown','clear','stained']){
      const p=flies.choose(sample,[window],seen,clarity);
      assert.equal(p.hatch,id);assert.ok(p.backup&&p.name!==p.backup);assert.ok(Number.isInteger(p.size));
      names.add(p.name);
    }
    assert.equal(names.size,3,id);
  }
});
test('no fly or purchase prompt without an open, current, compatible, timed recommendation',()=>{
  const d=withWater(Array(97).fill(49)),ok=croton(d,ten);
  for(const r of [null,croton(feed(ten),ten),croton(d,ten+H+1),croton(d,ten,'bait'),croton(d,ten,'lure'),
    waterRow(Array(97).fill(68)),weatherTrip(h=>{h[1].type='thunder';}),
    weatherTrip((h,c)=>{c.forecast=null;}),weatherTrip((h,c)=>{c.stats=null;}),
    {...ok,rule:{fishing:false}},{...ok,window:{kind:'later'}},{...ok,window:{kind:'check',start:0}},
    {...ok,window:{kind:'go',start:0,postpone:true}}]){
    assert.equal(flies.choose(r,d.windows,'surface','clear'),null);
    assert.equal(flies.placeholder(r),'');
  }
});
test('wind, flow and the local channel affect presentation without inferring water clarity',()=>{
  const row=weatherTrip(h=>period(h,0,7,{wind:12,gust:21}),49);
  const w=row.water,pick=patch=>flies.choose({...row,water:{...w,...patch}},[]);
  assert.match(pick({}).how,/short in the wind/);
  assert.match(pick({station:'04123500'}).how,/shaded side/);
  assert.match(pick({flow:w.high+1}).how,/near bank/);
  assert.match(pick({flow:w.low-1}).how,/pool/);
  assert.equal(pick({flow:w.high+1}).size,pick({flow:w.low-1}).size);
});
test('the same water can favor now, two hours later, or a recheck as weather changes',()=>{
  const wet={type:'rain',pop:75};
  const earlier=weatherTrip(h=>period(h,2,7,wet));
  assert.equal(earlier.window.kind,'go');assert.match(earlier.window.title,/before 12 pm/);
  assert.match(earlier.window.reason,/Rain possible/);
  const closing=weatherTrip(h=>period(h,1,7,wet),49,ten+30*60000);
  assert.equal(closing.window.kind,'check');assert.match(closing.window.reason,/Little time/);
  assert.match(closing.window.reason,/Below Croton Dam.*steady.*Rain possible/);
  const later=weatherTrip(h=>period(h,0,2,wet));
  assert.equal(later.window.kind,'later');assert.equal(later.window.start,2);
  assert.match(later.window.reason,/75% to 12%/);
  const windy=weatherTrip(h=>period(h,0,2,{wind:16,gust:28}));
  assert.equal(windy.window.start,2);assert.match(windy.window.reason,/Gusts ease/);
  const cold=weatherTrip(h=>period(h,2,7,{air:48}),42);
  assert.equal(cold.window.start,0);assert.match(cold.window.reason,/Croton Dam.*Warmer air alone/);
  assert.equal(cold.water.temp,42);
  assert.equal(weatherTrip(h=>period(h,2,7,{air:48}),54).window.kind,'go');
  const snow=weatherTrip(h=>period(h,2,7,{pop:36,type:'snow'}));
  assert.match(snow.window.reason,/Snow/);assert.doesNotMatch(snow.window.reason,/Rain/);
});
test('cloud cover and rising flow can break close weather comparisons',()=>{
  const candidate=(clouds,rising=false)=>weatherTrip((h,c,d)=>{
    d.windows=[];
    period(h,0,2,{sky:10,pop:40,type:'unspecified'});
    period(h,2,7,{sky:clouds});
    if(rising)c.trace.values=ramp(101,105);
  });
  assert.equal(candidate(10).window.kind,'go');
  assert.equal(candidate(90).window.start,2);
  assert.equal(candidate(10,true).window.start,2);
});
test('storm, ice, heavy rain and strong wind can suppress timing without erasing the gauges',()=>{
  for(const type of ['thunder','ice','heavy']){
    const row=weatherTrip(h=>{h[2].type=type;});
    assert.equal(row.window.kind,'check');assert.match(row.window.title,/Postpone/);
    assert.ok(row.water.thermal&&row.water.trend);assert.equal(row.window.start,undefined);
    assert.doesNotMatch(globalThis.TroutTemperature.verdict(row),/Go now/);
  }
  for(const patch of [{wind:21,gust:33},{wind:14,gust:30}]){
    assert.equal(weatherTrip(h=>period(h,0,7,patch)).window.kind,'check');
  }
  const hot=weatherTrip(()=>{},68);
  assert.equal(hot.state,'hot');assert.equal(hot.window,undefined);
  const fast=weatherTrip((h,c)=>{c.trace.values=ramp(80,105);period(h,2,7,{air:55});},42);
  assert.match(fast.window.reason,/Flow is changing/);
  const sunset=weatherTrip(h=>period(h,2,6,{air:62}),42,ten+5.5*H);
  assert.notEqual(sunset.window.kind,'later');
});
test('a missing forecast cannot outrank a verified window and a clock tick never keeps a past hour',()=>{
  const d=withWater(Array(25).fill(55)),c=d.rivers[0].allGauges[0].conditions;
  setTraces(d.rivers[1].allGauges[0],Array(25).fill(41));
  const saved=structuredClone(c.forecast);
  assert.equal(T.compare(d,{now:ten})[0].id,156);
  for(const change of [f=>{f.station='04124200';},f=>{f.issued=date(ten-13*H);},f=>{f.issued=date(ten+1);},
    f=>{f.hours.splice(1,1);},f=>{f.hours[1].wind=null;},f=>{f.hours[0].pop=null;},f=>{f.hours[1].sky=-1;},
    f=>{f.hours[0].type='<tag>';},f=>{f.hours[1].at=f.hours[0].at;},f=>{f.point='invalid';},()=>{c.forecast=null;}]){
    c.forecast=structuredClone(saved);change(c.forecast);
    const row=croton(d,ten);
    assert.ok(row.eligible&&row.water.trend);assert.equal(row.window.kind,'check');
    assert.equal(T.compare(d,{now:ten})[0].id,176);
    assert.equal(T.otherRiver(d,row,ten).id,176);
  }
  c.forecast=saved;
  assert.equal(croton(d,ten+H).water.forecast.hours[0].at,date(ten+H));
  assert.equal(croton(d,ten+H+1).eligible,false);
});

const response=globalThis.TroutResponse;
function atStation(station,edit=()=>{},values=Array(25).fill(49),days=[],time=ten){
  const p=T.places.find(p=>p.station===station);
  const ref=M.reference(p.key,p.id);
  const d=feed(time),g={id:station,conditions:sample(time)},c=setTraces(g,values,days);
  d.windows=[];
  d.rivers=[{id:ref.river||M.branches[p.key].river,allGauges:[g]}];
  edit(c.forecast.hours,c,d);
  return T.assess(d,p.key,p.id,p.side,'fly',time);
}
const showersAt=(start,pop=40)=>(h)=>period(h,start,7,{type:'rain',pop});
test('all reviewed stations have a response, with distinct outlets and no guessed station',()=>{
  const stations=new Set(T.places.flatMap(p=>p.station?[p.station]:[]));
  assert.equal(stations.size,20);
  for(const id of stations){
    const p=response.profile(id);
    assert.ok(p?.at,id);
    if(p.up)assert.ok(T.places.some(q=>q.station===p.up&&q.key===T.places.find(s=>s.station===id).key));
  }
  assert.equal(response.profile('04127200'),undefined);
  assert.equal(response.profile('toString'),undefined);
  assert.equal(response.profile('04057510').kind,'local');
  assert.equal(response.profile('04127997').kind,'groundwater');
  assert.equal(response.profile('04136000').kind,'local');
  assert.equal(response.profile('04136900').kind,'downstream');
  assert.equal(response.profile('04123500').kind,'groundwater');
  for(const [id,name] of [['04121970','Croton'],['04124200','Hodenpyl'],['04125550','Tippy'],['04136500','Mio']]){
    const row=atStation(id,showersAt(2));
    assert.equal(row.window?.title,'Go now',id+' '+row.reason);
    assert.ok(row.window.reason.includes('Below '+name+' Dam'));
    assert.match(row.window.reason,/40% rain chance/);
  }
});
test('the same shower means different things below a dam, at Nine Mile Bridge and near Sterling',()=>{
  const croton=atStation('04121970',showersAt(2,59));
  const little=atStation('04126195',showersAt(2,59));
  const rifle=atStation('04142000',showersAt(2,59));
  assert.equal(croton.window.title,'Go now');
  assert.match(little.window.title,/Fish before 12 pm/);
  assert.match(little.window.reason,/Nine Mile Bridge/);
  assert.match(rifle.window.reason,/Rifle can rise/);
  assert.equal(atStation('04142000',showersAt(0,34)).window.kind,'go');
  const recheck=atStation('04142000',showersAt(1,35));
  assert.equal(recheck.window.kind,'check');assert.equal(recheck.window.start,undefined);
  assert.match(recheck.window.reason,/Sterling.*runoff/);
  const clearing=(h,c)=>{period(h,0,2,{type:'rain',pop:75});c.trace.values=ramp(101,105);};
  assert.equal(atStation('04126195',clearing).window.kind,'check');
  assert.equal(atStation('04121970',clearing).window.start,2);
  assert.equal(atStation('04126195',h=>period(h,0,2,{type:'rain',pop:75})).window.start,2);
  assert.equal(atStation('04142000',h=>period(h,0,2,{type:'snow',pop:75})).window.start,2);
  assert.equal(atStation('04142000',showersAt(1,40),Array(25).fill(68)).state,'hot');
});
test('tailwater exceptions stop at measured changes, high water, stronger rain, wind and storms',()=>{
  for(const from of [101,109]){
    const row=atStation('04121970',(_,c)=>{c.trace.values=ramp(from,105,8);c.trace.values.unshift(...Array(16).fill(from));});
    assert.equal(row.window.kind,'check');assert.match(row.window.reason,/Croton Dam.*two hours/);
    assert.equal(row.window.start,undefined);
  }
  assert.match(atStation('04121970',showersAt(2,60)).window.title,/Fish before/);
  assert.match(atStation('04121970',(h,c)=>{showersAt(2)(h);c.stats.p75=101;}).window.title,/Fish before/);
  assert.match(atStation('04121970',h=>{showersAt(2)(h);h[2].wind=14;h[2].gust=22;}).window.reason,/Wind builds/);
  for(const id of ['04121970','04126195','04142000']){
    for(const type of ['thunder','heavy','ice']){
      const v=atStation(id,h=>{showersAt(0)(h);h[2].type=type;}).window;
      assert.equal(v.postpone,true);assert.equal(v.start,undefined);
    }
    assert.equal(atStation(id,(_,c)=>{c.temperature=null;}).window.kind,'check');
    assert.equal(atStation(id,(_,c)=>{c.forecast=null;}).window.kind,'check');
  }
});
test('milder air can favor waiting on a warming stream but cannot stand in for warmer water',()=>{
  const milder=h=>period(h,2,7,{air:50});
  const steady=Array(25).fill(42),warming=ramp(40,42),noon=ten+2*H;
  for(const id of ['04121970','04126195','04142000']){
    assert.equal(atStation(id,milder,steady).window.start,0);
    assert.equal(atStation(id,milder,ramp(44,42)).window.start,undefined);
    const wait=atStation(id,milder,steady,warmDays).window;
    assert.equal(wait.start,3);assert.match(wait.reason,/2 of 3 recent afternoons/);
  }
  const little=atStation('04126195',milder,warming,[],noon);
  assert.equal(little.window.start,2);assert.match(little.window.reason,/Air averages/);
  assert.equal(atStation('04121970',milder,warming,[],noon).window.start,0);
});
test('upstream evidence is one-way, time bounded and cannot supply a local observation',()=>{
  const cross=(edit=()=>{})=>atStation('04122001',(_,c,d)=>{
    const up={id:'04121970',conditions:sample(ten,44,140)};
    const u=setTraces(up,Array(25).fill(44));u.trace.values=ramp(110,140);
    d.rivers[0].allGauges.push(up);
    edit(u,c,d);
  });
  const row=cross();
  assert.equal(row.window.kind,'check');assert.equal(row.window.start,undefined);
  assert.match(row.window.reason,/Upstream at Croton.*Newaygo/);
  assert.equal(row.water.flow,105);assert.equal(row.water.temp,49);
  assert.equal(row.water.station,'04122001');
  for(const edit of [
    u=>{u.trace.station='04121971';},
    u=>{u.observationTimes.flow=u.trace.end=date(ten-2*H);},
    u=>{u.observationTimes.flow=u.trace.end=date(ten+1);},
    u=>{u.trace.values[8]=null;},
    (u,c,d)=>{d.rivers[0].allGauges.push({id:'04121970',conditions:u});},
    (u,c,d)=>{d.rivers[0].allGauges.pop();}
  ])assert.equal(cross(edit).window.kind,'go');
  assert.equal(cross((u,c)=>{c.tempF=null;}).state,'missing');
  assert.equal(cross((u,c)=>{c.trace=null;}).window.start,undefined);
  assert.equal(cross((u,c)=>{c.forecast.hours[1].type='thunder';}).window.postpone,true);
  assert.equal(cross((u,c,d)=>{d.rivers.push(d.rivers[0]);}).state,'unavailable');
});
test('both shells and the offline worker load the river rules before weather and comparison',()=>{
  for(const file of ['index.html','map.html','sw.js']){
    const src=readFileSync('public/'+file,'utf8');
    const order=['response','weather','monitors','today','field','box','flies']
      .map(name=>src.indexOf('/trout-'+name+'.js?v='+({box:'20261220-3',flies:'20261220-3',response:'20261219-9',monitors:'20261219-11'}[name]||'20261220-1')));
    for(const asset of ['flies','box'])assert.ok(src.includes('/trout-'+asset+'.css?v=20261219-13'));
    assert.ok(src.includes('/trout-field.css?v=20261219-11'));
    assert.ok(order[0]>=0&&order.every((v,i)=>!i||v>order[i-1]));
    for(const ext of ['css','js'])assert.ok(src.includes('/trout-flow.'+ext+'?v=20261219-10'));
  }
});
test('a flow-only or missing-normal report can explain recent readings without giving advice',()=>{
  const flowOnly=atStation('04142000',(h,c)=>{c.tempF=null;});
  assert.equal(flowOnly.state,'missing');assert.equal(flowOnly.eligible,false);
  assert.match(flowOnly.observation,/Sterling.*105 cfs.*after rain/);
  assert.doesNotMatch(flowOnly.observation,/°F|Go now/);
  const unranked=atStation('04126195',(h,c)=>{c.stats=null;},Array(25).fill(39),warmDays);
  assert.equal(unranked.state,'baseline');
  assert.match(unranked.observation,/Nine Mile Bridge.*39°F.*2 of 3/);
  for(const row of [flowOnly,unranked]){
    assert.equal(row.score,undefined);assert.equal(row.window,undefined);
    assert.equal(T.tactic(row),'');assert.equal(row.hatch,undefined);
  }
  assert.equal(atStation('04142000',(h,c)=>{c.tempF=null;c.trace=null;}).observation,'');
  assert.equal(atStation('04142000',(h,c)=>{c.tempF=null;c.trace.station='04121970';}).observation,'');
  const closed=atStation('04128990',(h,c)=>{c.tempF=null;});
  assert.equal(closed.state,'closed');assert.equal(closed.observation,'');
});

const field=globalThis.TroutField,midday=Date.parse('2026-12-19T17:00Z');
function contextFor(id,edit,values=Array(25).fill(39)){
  const data=feed(midday),p=atStation(id,edit,values,[],midday);
  assert.equal(p.eligible,false);assert.ok(p.observation);
  return {key:p.key,station:id,allowHatch:true,data,water:p.water};
}
test('local thermometer can check a hatch, never replace missing water or persist across station/time',()=>{
  const ctx=contextFor('04142000',(_,c)=>{c.tempF=null;});
  const before=JSON.stringify(ctx);
  const sample={station:ctx.station,at:midday,temp:42};
  const check=(input,t=midday)=>field.interpret(ctx,null,t,input);
  assert.equal(check(null).hatch,'');
  assert.match(check(sample).hatch,/Possible midge activity · usually 11 am–3 pm ET/);
  assert.match(check(sample).text,/Your reading/);
  assert.match(check(sample).weather,/unavailable/);
  for(const m of [{station:'04126195'},{at:midday+1},{temp:null},{temp:29},{temp:45.2,at:midday-H/2}]){
    assert.equal(check({...sample,...m}).hatch,'');
    assert.doesNotMatch(check({...sample,...m}).text,/Your reading/);
  }
  for(const temp of [37,62,64.5,68])assert.equal(check({...sample,temp}).hatch,'');
  assert.match(check({...sample,temp:68}).text,/Give trout a break/);
  assert.equal(check(sample,midday+H/2).hatch,'');
  assert.equal(JSON.stringify(ctx),before);
  assert.equal(ctx.water.temp,null);
});
test('a missing baseline allows corroborated insect observations and suppresses advice on adverse changes',()=>{
  const ctx=contextFor('04126195',(_,c)=>{c.stats=null;});
  const check=(f=null,now=midday)=>field.interpret(ctx,f,now);
  assert.match(check().hatch,/midge/);
  assert.equal(check(null,midday+H+1).hatch,'');
  assert.equal(field.interpret({...ctx,allowHatch:false},null,midday).hatch,'');
  assert.equal(field.interpret(ctx,null,midday,{station:ctx.station,at:midday,temp:70}).text,check().text);
  const f=calm(ctx.station,midday);
  const wind={hours:[{...f.hours[0],wind:15},{...f.hours[1],gust:31,time:'1 pm'}]};
  assert.equal(check(wind).hatch,'');assert.match(check(wind).weather,/31 mph/);
  for(const type of ['thunder','ice','heavy'])assert.equal(check({hours:[{type,time:'noon'}]}).hatch,'');
  ctx.water.trend.penalty=5;assert.equal(check().hatch,'');
  ctx.water.trend.penalty=0;
  ctx.water.thermal.kind='cooling';assert.equal(check().hatch,'');
  ctx.water.thermal.kind='variable';assert.equal(check().hatch,'');
  ctx.water.thermal.kind='steady';
  ctx.data.windows[0].hours=[16,18];assert.equal(check().hatch,'');
  ctx.data.windows[0].hours=[9,12];assert.equal(check().hatch,'');
});
test('weather response follows the river, and each missing or wrong forecast stays unknown',()=>{
  const rain={hours:[{type:'rain',time:'noon',pop:55}]};
  const check=id=>field.interpret(contextFor(id,(_,c)=>{c.tempF=null;}),rain,midday);
  assert.match(check('04142000').weather,/clarity on the Rifle/);
  assert.match(check('04142000').weather,/this hour/);
  assert.match(check('04121970').weather,/dam gauge/);
  const station='04142000',weather=calm(station,midday),payload={station,weather,checkedAt:date(midday),day:M.day(midday)};
  assert.equal(field.forecast(payload,station,midday).hours[0].air,41);
  for(const bad of [{station:'04123500'},{weather:{...weather,station:'04126195'}},{day:'2026-12-18'},
    {checkedAt:date(midday-H-1)},{checkedAt:date(midday+1)},{weather:null}])
    assert.equal(field.forecast({...payload,...bad},station,midday),null);
});
test('sensor hatch context stays on its own reviewed reach and never crosses a boundary or a closure',()=>{
  const {reviewed}=globalThis.TroutMonitors;
  assert.equal(reviewed('boardman',148,null,'any',midday),false);
  assert.equal(reviewed('manistee','bas-1107',null,'any',midday),false);
  assert.equal(reviewed('main-stem',null,null,'any',midday),false);
  assert.equal(reviewed('pere-marquette','fs-47688','bas-558','fly',midday),false);
  assert.equal(reviewed('pere-marquette','fs-47688',null,'fly',midday),true);
  const ctx={key:'pere-marquette',allowHatch:true,data:feed(midday)};
  const read=(tempF,change2h)=>field.interpret({...ctx,monitor:{tempF,change2h}},null,midday);
  assert.match(read(42,.2).hatch,/midge/);
  for(const args of [[42,null],[42,-.6],[63,.6],[65,0],[42,3.5]])assert.equal(read(...args).hatch,'');
});
test('field endpoint coalesces identical stations and accepts only registered coordinates',async t=>{
  const requests=[];
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    requests.push(url);assert.ok(opts.signal);
    if(url.includes('/points/44.1711'))throw Error('offline');
    const properties=url===point.forecastGridData?gridData(Date.now()):point;
    return {ok:true,json:async()=>({properties})};
  });
  const get=async field=>{
    const res={setHeader(k,v){this[k]=v;},status(x){this.code=x;return this;},json(x){this.payload=x;}};
    await handler({method:'GET',query:{field,lat:'42.5555',temp:'54.2'}},res);return res;
  };
  for(const k of ['constructor','99999','43.222,-82.1','tu-Missing',['04142000']])assert.equal((await get(k)).code,400);
  const [a,b]=await Promise.all([get('04142000'),get('04142000')]);
  assert.equal(a.code,200);assert.equal(b.code,200);
  assert.deepEqual(requests,['https://api.weather.gov/points/44.0725,-84.0200',point.forecastGridData]);
  assert.equal(a.payload.weather.station,'04142000');
  assert.equal(a.payload.rivers,undefined);assert.equal(a.payload.windows,undefined);
  assert.match(a['Cache-Control'],/s-maxage/);
  const sensor=await get('tu-PMTU37-1');
  assert.equal(sensor.payload.weather.point,'43.8575,-85.8509');
  assert.equal((await get('04126195')).payload.weather,null);
});

test('the afternoon note needs three measured days and respects every hold',()=>{
  const note=globalThis.TroutTemperature.riverNote;
  const days=warmDays.map(d=>({...d,afternoon:40}));
  const cold=sample=>weatherTrip(()=>{},40,ten,sample);
  const row=cold(days);
  assert.match(note(row),/three afternoons/);
  assert.doesNotMatch(note(cold(days.slice(1))),/three afternoons/);
  assert.doesNotMatch(note(cold([{...days[0],afternoon:40.2},...days.slice(1)])),/three afternoons/);
  assert.equal(note({...row,eligible:false}),'');
  assert.equal(note({...row,water:{...row.water,forecast:null}}),'');
  assert.equal(note(weatherTrip(h=>{h[0].type='thunder';},40,ten,days)),'');
  assert.equal(note(weatherTrip(()=>{},70)),'');
});
test('the weather note respects the kind of precipitation in the forecast',()=>{
  for(const [type,word] of [['snow','snow'],['rain','rain'],['unspecified','precipitation']]){
    const row=weatherTrip(h=>period(h,0,h.length,{type,pop:72}));
    assert.equal(row.window.weatherHold,'wet');
    assert.ok(row.window.reason.includes('72% chance of '+word),row.window.reason);
  }
});

const drive=globalThis.TroutDrive;
const planned=(temperature=49,days=[])=>T.compare(withWater(Array(97).fill(temperature),days),{now:ten}).find(r=>r.id===156);
test('a drive uses only remaining minutes in the actual gauge window and stops at sunset',()=>{
  const row=planned(),start=ten+20*60000;
  assert.equal(drive.compute(row,40,start).left,60);
  assert.equal(drive.compute(row,40,start).kind,'fits');
  assert.equal(drive.compute(row,45,start).kind,'short');
  assert.equal(drive.compute(row,105,start).kind,'miss');
  assert.equal(drive.compute(row,null,start).kind,'unknown');
  assert.equal(drive.compute(row,-30,start).kind,'unknown');
  row.water.thermal.light.sunsetMin=675;
  assert.equal(drive.compute(row,30,ten).left,45);
  assert.equal(drive.compute(row,30,ten).kind,'short');
});
test('departure for a later period allows waiting and never adds the wait to fishing time',()=>{
  const row=planned(42,warmDays);
  const trip=drive.compute(row,90,ten);
  assert.equal(row.window.kind,'later');
  assert.equal(trip.start,ten+3*H);
  assert.equal(trip.leave,ten+1.5*H);
  assert.equal(trip.left,120);
  assert.equal(drive.compute(row,240,ten).left,60);
});
test('travel cannot rescue expired evidence, weather holds, gear, closure or warming water',()=>{
  const row=planned();
  for(const p of [planned(68),{...row,eligible:false},{...row,rule:{fishing:false}},
    {...row,window:{...row.window,postpone:true}},weatherTrip(h=>{h[2].type='thunder';}),
    weatherTrip((h,c)=>{c.stats=null;}),weatherTrip((h,c)=>{c.forecast=null;})]){
    assert.equal(drive.compute(p,0,ten).kind,'hold');
  }
  assert.equal(drive.compute(row,15,ten+H).kind,'hold');
  assert.equal(drive.compute(planned(62),30,ten).kind,'warm');
  row.water.forecast.hours[1].type='ice';
  assert.equal(drive.compute(row,0,ten).kind,'hold');
});
test('My Water binds kept readings to one station and drops untrusted or impossible browser data',()=>{
  const row=planned(),ref=drive.capture(row,ten),id=drive.key(row);
  assert.ok(ref);
  const saved=drive.decode([{id,minutes:45,ref,window:'go'},{id:'invented',minutes:0},{id:'manistee/176',minutes:-7}],ten);
  assert.deepEqual([...saved.values()],[{id,minutes:45,ref}]);
  for(const bad of [{station:'04124200'},{tempAt:ten+H},{flow:'500'},{flowAt:null},{temp:1000}]){
    assert.equal(drive.decode([{id,minutes:45,ref:{...ref,...bad}}],ten).get(id).ref,null);
  }
  assert.equal(drive.changes(row,ref,ten),'');
  const prior={...ref,temp:ref.temp-1.5,flow:ref.flow*2,tempAt:ref.tempAt-24*H,flowAt:ref.flowAt-24*H};
  assert.equal(drive.changes(row,prior,ten),'1.5°F warmer, with 50% less flow.');
  assert.equal(drive.changes(row,{...prior,station:'04124200'},ten),'');
  assert.equal(drive.changes(row,prior,ten+3*H),'');
  assert.equal(drive.capture({...row,eligible:false},ten),null);
});
test('a nearer supported hour beats a missed window and incomplete saved places never rank as trips',()=>{
  const first=planned(),second={...planned(),id:165},hold={...planned(),id:168,eligible:false};
  const saved=drive.decode([first,second,hold].map((r,i)=>({id:drive.key(r),minutes:[150,20,0][i]})),ten);
  assert.deepEqual(drive.list([hold,first,second],saved,ten).map(t=>[t.row.id,t.trip.kind]),[[165,'fits'],[156,'miss'],[168,'hold']]);
});
test('the trip notebook, engraving and seasonal column ship with the home shell',()=>{
  const sw=readFileSync('public/sw.js','utf8'),home=readFileSync('public/index.html','utf8');
  const year=readFileSync('public/trout-year.js','utf8');
  for(const asset of ['trout-drive.js','trout-year.js','trout-drive.css','trout-today-home.js']){
    const release=asset==='trout-drive.js'?'20261220-3':'20261220-2';
    assert.ok(home.includes('/'+asset+'?v='+release));
    assert.ok(sw.includes('/'+asset+'?v='+release));
  }
  assert.ok(sw.includes('/river-bend.svg'));
  for(const match of year.matchAll(/'(\/(?:stream|technique|hatches)\/[^']+\.html)'/g)){
    assert.ok(readFileSync('public'+match[1],'utf8').length>0,match[1]);
  }
  assert.doesNotMatch(readFileSync('public/trout-drive.js','utf8'),/navigator\.geolocation|fetch\(|amazon\.com/);
});
