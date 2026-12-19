import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {RIVERS} from '../lib/rivers.js';
import {directory,projectSites,stations as buildStations} from './trout-catalog.mjs';
import '../public/trout-observation-evidence.js';
import '../public/trout-map.js';

const {assemble,matches,target}=globalThis.TroutMapData;
const read=path=>readFileSync(path,'utf8');
const json=path=>JSON.parse(read(path));
const sites=json('public/trout-access-points.json'),waters=json('data/trout-waters.json');
const groups=json('public/water-bodies.json'),stations=json('public/trout-stations.json');
const findSite=id=>sites.find(s=>s.id===id);
const byWater=id=>groups.find(g=>g.id===id);
const now=Date.parse('2026-12-17T14:00:00Z');
const at=hours=>new Date(now-hours*3600000).toISOString();
function reading(flow,age=1,tempAge=1){
  return {flow,tempF:51,observationTimes:{flow:at(age),temp_c:at(tempAge)},
    observationStates:{flow:'fresh',temp_c:'fresh'},stats:{p50:129},evidenceState:'complete',ratingKey:'PRIME'};
}

test('all listings have one stable ID, DNR key and water assignment, no inherited information',()=>{
  assert.equal(sites.length,310);
  assert.equal(new Set(sites.map(s=>s.globalId)).size,310);
  assert.equal(groups.length,125);
  assert.equal(new Set(groups.map(g=>g.id)).size,125);
  assert.deepEqual(directory(sites,waters),groups);
  assert.deepEqual(groups.flatMap(g=>g.siteIds).sort((a,b)=>a-b),Array.from({length:310},(_,i)=>i+1));
  for(const r of [...sites,...groups])assert.doesNotMatch(JSON.stringify(r),/usgs_id|conditions|ratingKey|regulation|designation|directions|parking|gaugeId/i);
  for(const s of sites)assert.ok(s.year>=2015 && s.year<=2019 && /^[a-f0-9-]{36}$/i.test(s.globalId));
  assert.equal(byWater('north-branch-au-sable-river').count,13);
  assert.equal(byWater('south-branch-au-sable-river').count,20);
  assert.equal(byWater('au-sable-river').count,37);
  assert.equal(byWater('main-branch-black-river').count+byWater('east-branch-black-river').count,22);
  for(const id of [183,184,185,186,202,290]){
    const p=findSite(id);
    assert.equal(p.c,id<200?'Delta':'Chippewa');
    assert.equal(byWater(p.waterId).rc,'UP');
  }
  assert.notEqual(findSite(183).waterId,findSite(115).waterId);
  assert.notEqual(findSite(55).waterId,findSite(233).waterId);
  assert.notEqual(findSite(174).globalId,findSite(175).globalId);
});

test('no unreviewed coordinates escape through search, filters, or direct links',()=>{
  const all=assemble(sites,stations,[],now);
  const held=all.filter(r=>!r.point);
  assert.deepEqual(held.map(r=>r.id).sort(),[146,175,206,210,226]);
  assert.equal(new Set(sites.filter(p=>p.locationStatus==='catalog').map(p=>p.lat+','+p.lon)).size,305);
  for(const r of held){
    assert.equal(findSite(r.id).lat,null);
    assert.equal(findSite(r.id).lon,null);
    assert.equal(target(all,new URLSearchParams('site='+r.id)).point,null);
  }
  for(const [query,count] of [['North branch AuSable',13],['south branch au sable',20],['Kellogg’s',1],['Sturgeon River Delta',4],['#247',1],['dogtown',1],['Tippy Dam',2]]){
    assert.equal(all.filter(r=>matches(r,{query,mode:'sites'})).length,count,query);
  }
  assert.equal(all.filter(r=>matches(r,{query:'04135800'})).length,1);
  assert.ok(all.filter(r=>matches(r,{species:'brook'})).every(r=>!r.station && r.species.includes('brook')));
  for(const w of groups)assert.equal(all.filter(r=>matches(r,{water:w.id})).length,w.count);
});

test('every current river link resolves to exactly its primary site including both Paint aliases',()=>{
  const all=assemble(sites,stations,[],now);
  assert.equal(stations.length,91);
  assert.equal(new Set(stations.map(g=>g.id)).size,91);
  assert.equal(new Set(RIVERS.map(r=>r.primaryGauge)).size,62);
  assert.equal(RIVERS.length,63);
  for(const r of RIVERS){
    assert.equal(target(all,new URLSearchParams({river:r.id})).id,r.primaryGauge);
    assert.equal(stations.filter(g=>g.primaryFor.includes(r.id)).length,1);
    for(const g of r.gauges)assert.ok(stations.some(p=>p.id===g.id && p.rivers.includes(r.id)));
  }
  assert.equal(target(all,new URLSearchParams('station=04135800')).county,'Crawford County');
  assert.equal(target(all,new URLSearchParams('river=ausable')).id,'04136500');
  assert.equal(target(all,new URLSearchParams('river=unknown')),undefined);
  assert.ok(all.filter(r=>r.station).every(r=>r.point && !r.hasData));
  assert.throws(()=>buildStations([]),/Invalid USGS/);
});

test('both river and station must match. Sites never inherit a primary rating, even when names overlap',()=>{
  const reports=[{id:'ausable',conditions:reading(889),allGauges:[{id:'04136500',conditions:reading(889)}]},
    {id:'somewhere-else',allGauges:[{id:'04135800',conditions:reading(999)}]}];
  const all=assemble(sites,stations,reports,now);
  assert.equal(all.find(x=>x.id==='04136500').flow,889);
  assert.equal(all.find(x=>x.id==='04135800').flow,null);
  assert.ok(all.filter(r=>!r.station).every(r=>!('c' in r || 'flow' in r || 'rating' in r)));
  assert.ok(all.filter(r=>r.hasData).length===1);
});

test('zero is a measurement. Missing, future and independently expired values never support positive ratings',()=>{
  function sample(conditions){
    return assemble([],stations,[{id:'ausable',allGauges:[{id:'04135800',conditions}]}],now).find(r=>r.id==='04135800');
  }
  assert.equal(sample(reading(0)).flow,0);
  assert.equal(sample(reading(113)).rating,'Prime');
  assert.equal(sample(reading(113,25)).temp,51);
  assert.equal(sample(reading(113,25)).flow,null);
  assert.equal(sample(reading(113,25)).rating,null);
  assert.equal(sample(reading(113,1,25)).flow,113);
  assert.equal(sample(reading(113,1,25)).temp,null);
  assert.equal(sample(reading(113,-1,-1)).hasData,false);
  assert.ok(!sample({...reading(113),stats:{}}).rating);
});

test('generator stops on changed IDs, coordinates, water membership or peninsula',()=>{
  const p=findSite(183);
  const row={attributes:{globalid:p.globalId,locationname:p.n,latitude2:p.lat,longitude2:p.lon,locationcounty:p.c,listingyear:p.year}};
  const water={...byWater(p.waterId),siteIds:[183]};
  const project=(a,w)=>projectSites([p],{records:[a]},w);
  assert.equal(project(row,[water])[0].id,183);
  assert.throws(()=>project(row,[{...water,rc:'NLE'}]),/Wrong peninsula/);
  assert.throws(()=>project(row,[{...water,siteIds:[183,183]}]),/repeated site/);
  assert.throws(()=>project({attributes:{...row.attributes,latitude2:p.lat+0.1}},[water]),/Coordinate changed/);
  assert.throws(()=>project({attributes:{...row.attributes,globalid:findSite(184).globalId}},[water]),/Missing source/);
});

test('published surfaces and cache cannot reintroduce legacy matching, directions or guessed rules',()=>{
  const page=read('public/map.html'),js=read('public/trout-map.js'),sw=read('public/sw.js');
  assert.doesNotMatch(page+js,/matchRiverId|Artificial Only|Extended Season|maps\.google|google\.com\/maps|maps\.apple|setReg\(/i);
  assert.match(js,/trout-stations\.json/);
  assert.ok(!sw.includes("'trout-v7'"));
  for(const asset of ['trout-map.js?v=20261219-3','trout-access-points.json','trout-stations.json','water-bodies.json','map.html'])assert.ok(sw.includes('/'+asset));
  for(const name of ['eddy','gamble','houghton','klacking','wilkins']){
    const page=read('public/stream/'+name+'-creek-michigan.html');
    assert.doesNotMatch(page,/\/api\/(generate|river|recommend)/);
    assert.match(page,/station=04142000/);
  }
});
