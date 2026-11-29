import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {parseLiveObservations} from '../lib/usgs.js';
import {buildConditions} from '../lib/rater.js';
const E=vm.runInNewContext(readFileSync(new URL('../public/trout-observation-evidence.js',import.meta.url),'utf8')+'\nTroutObservationEvidence');
const now=Date.parse('2026-11-29T22:00:00Z'),H=3600000,id='04123500';
const at=ms=>new Date(now+ms).toISOString();
const c=buildConditions({flow:0,temp_c:12,gage:2,turbidity_fnu:4,do_mgl:9,observationTimes:{flow:at(-24*H+1000),temp_c:at(-H),gage:at(-23*H),turbidity_fnu:at(-2*H),do_mgl:at(-3*H)},observationStates:{flow:'fresh',temp_c:'fresh',gage:'fresh',turbidity_fnu:'fresh',do_mgl:'fresh'},timestamp:at(-24*H+1000)},{p50:500});
test('each USGS sensor expires on its own source clock, preserving measured zero and sibling readings',()=>{
 const first=E.project(c,now);assert.equal(first.flow,0);assert.equal(first.tempF,54);assert.equal(first.gage,2);
 const later=E.project(c,now+2000);assert.equal(later.flow,null);assert.equal(later.flowPct,null);assert.equal(later.ratingKey,'UNRATED');assert.equal(later.tempF,54);assert.equal(later.gage,2);
 const stage=E.project(c,now+H+1000);assert.equal(stage.gage,null);assert.equal(stage.tempF,54);
 const all=E.project(c,now+24*H+1000);assert.equal(all.evidenceState,'unavailable');assert.equal(all.tempF,null);assert.equal(all.do_mgl,null);
});
test('no absent or future timestamp, stale qualifier or new fetch date can revive an old measurement',()=>{
 for(const bad of [{...c,observationTimes:{}},{...c,observationTimes:{...c.observationTimes,flow:at(1)}},{...c,observationStates:{...c.observationStates,flow:'stale'}},{...c,observationTimes:{...c.observationTimes,flow:at(-25*H)},generated_at:at(0)}])assert.equal(E.project(bad,now).flow,null);
});
test('recommendation evidence is independently required; expired historical match and advice are retired',()=>{
 const rec={conditions:{...c,adviceSupported:true}};
 assert.equal(E.recommendation(rec,now).conditions.adviceSupported,true);
 assert.equal(E.recommendation(rec,now+2000).conditions.adviceSupported,false);
 const d=E.river({primaryConditions:c,gauges:[{conditions:c}],history:{hasEnough:true,totalDays:50,similarDays:[{date:'2026-01-01'}]}},now+2000);
 assert.equal(d.history.similarDays.length,0);assert.equal(d.gauges[0].conditions.flow,null);
});
test('24-hour browser limit matches real adapter freshness contract',()=>{
 const f={type:'Feature',properties:{monitoring_location_id:'USGS-'+id,parameter_code:'00060',time:at(-24*H),unit_of_measure:'ft^3/s',value:'1',qualifier:''}};
 const p={type:'FeatureCollection',features:[f],numberReturned:1,links:[]};
 assert.equal(parseLiveObservations(p,[id],now)[id].observationStates.flow,'fresh');
 assert.equal(parseLiveObservations(p,[id],now+1)[id].observationStates.flow,'stale');
 assert.equal(E.MAX_AGE_MS,24*H);
});
