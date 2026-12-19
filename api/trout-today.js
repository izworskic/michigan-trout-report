// The trip planner has a shorter clock than the daily editorial report.
// No model calls, personalization or client-supplied USGS parameters.
import { fetchAllStats, fetchLiveReadings, fetchFlowHistory, fetchTemperatureHistory, flowTrace } from '../lib/usgs.js';
import { fahrenheit, temperatureEvidence } from '../lib/trout-temperature.js';
import { attachWeather, fieldOutlook } from '../lib/trout-weather.js';
import { monitorReport, monitors } from '../lib/trout-monitors.js';
import { readFileSync } from 'node:fs';
import { buildConditions } from '../lib/rater.js';
import { RIVERS } from '../lib/rivers.js';
import { MAYFLIES, detroitCalendar, inSeason } from '../lib/mayfly-forecast.js';
import { MICHIGAN_HATCHES } from '../lib/hatches.js';

const covered=new Set(['ausable','muskegon','muskegon-bridgeton','manistee','little-manistee',
  'pere-marquette','pigeon','jordan','boardman','rifle-river','sturgeon-river-nlp','sturgeon-river-nahma']);
// Only gauges on the reviewed river maps. Do not spend a second normals
// batch on the lower Au Sable or the Muskegon above Croton.
const outside=new Set(['04137005','04137500','041377255','04121500','04121650']);
const waters=RIVERS.filter(r=>covered.has(r.id)).map(r=>({
  id:r.id,gauges:r.gauges.filter(g=>!outside.has(g.id))
}));
const ids=[...new Set(waters.flatMap(r=>r.gauges.map(g=>g.id)))];
let fieldSites;
function fieldSite(id){
  if(!fieldSites){
    const stations=JSON.parse(readFileSync(new URL('../public/trout-stations.json',import.meta.url),'utf8'));
    fieldSites=new Map(stations.filter(s=>ids.includes(s.id)).map(s=>[s.id,s]));
    for(const {code,lon,lat} of monitors){
      const key='tu-'+code;
      fieldSites.set(key,{id:key,lon,lat});
    }
  }
  return fieldSites.get(id);
}
const localDate=date=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Detroit'}).format(date);

// Broad Eastern-time scouting periods. Narrow the calendar with the actual
// temperature and the time left in the day in the browser, even on a cache hit.
export function hatchWindows(date){
  const {month,day}=detroitCalendar(date);
  const times={bwo:[12,17],hendrickson:[13,17],'march-brown':[13,19],sulphur:[17,21],
    hex:[22,24],trico:[6,11],isonychia:[14,20],'brown-drake':[18,22],'light-cahill':[17,21],
    'mahogany-dun':[13,18]};
  const windows=MAYFLIES.filter(h=>times[h.id] && inSeason(h,month,day))
    .map(h=>({id:h.id,name:h.name,water:h.water,hours:times[h.id],fly:h.fly+' '+h.sizes}));
  const other={'Little Black Stonefly':['stone',12,17],'Grannom Caddis':['grannom',12,17],
    'Fall Caddis':['caddis',12,17],Midge:['midge',11,15]};
  for(const h of MICHIGAN_HATCHES){
    if(!other[h.name] || !h.months.includes(month))continue;
    const [id,from,to]=other[h.name];
    const pattern=h.patterns.find(p=>p.name==='Zebra Midge')||h.patterns[0];
    windows.push({id,name:h.name,water:h.tempRange,hours:[from,to],fly:pattern.name+' #'+pattern.sizes[0]});
  }
  return windows;
}

export async function snapshot(date=new Date()){
  const deadline=Date.now()+8500;
  const day=localDate(date);
  const [live,normals,history,temperatures]=await Promise.all([
    fetchLiveReadings(ids,{timeoutMs:7500}),
    fetchAllStats(ids,{timeoutMs:7500,now:date}),
    fetchFlowHistory(ids,{timeoutMs:6000,now:date}),
    fetchTemperatureHistory(ids,{timeoutMs:6500,now:date})
  ]);
  const rivers=waters.map(r=>({id:r.id,allGauges:r.gauges.map(g=>{
    const reading=live[g.id];
    const {tempC,observationTimes,observationStates,stats,do_mgl}=buildConditions(reading,normals[g.id]);
    // Keep the original precision for small streams and exact trend endpoints.
    const flow=reading?.flow??null,trace=flowTrace(reading,history,+date);
    const tempF=fahrenheit(tempC),temperature=temperatureEvidence(reading,temperatures,+date,day);
    return {id:g.id,conditions:{flow,tempF,observationTimes,observationStates,stats,do_mgl,trace,temperature,forecast:null}};
  })}));
  await attachWeather(rivers.flatMap(r=>r.allGauges),live,+date,deadline-Date.now());
  return {version:1,day,checkedAt:date.toISOString(),rivers,windows:hatchWindows(date)};
}

// Coalesce simultaneous page loads in one warm instance. Cache partial outages
// briefly so a missing upstream response can recover without a manual purge.
let pending,cache;
export default async function handler(req,res){
  if(req.method!=='GET')return res.status(405).json({error:'GET required'});
  if(req.query?.field!==undefined)return fieldOutlook(fieldSite(req.query.field),res);
  if(req.query?.monitors!==undefined)return monitorReport(req.query.monitors,res);
  const now=new Date();
  try{
    if(!cache || cache.day!==localDate(now) || cache.until<=+now){
      pending??=snapshot(now).then(data=>{
        const gauges=data.rivers.flatMap(r=>r.allGauges);
        const readings=gauges.some(g=>Number.isFinite(g.conditions.flow)||Number.isFinite(g.conditions.tempF));
        const measured=gauges.some(g=>Number.isFinite(g.conditions.flow)&&Number.isFinite(g.conditions.tempF)&&g.conditions.stats?.p50>0);
        cache={day:data.day,readings,until:+now+(measured?900000:60000),data};
      }).finally(()=>{pending=null;});
      await pending;
    }
    const served=new Date();
    if(!cache.readings||cache.day!==localDate(served))throw Error('No current snapshot');
    // Do not carry the previous day's normal or calendar across local midnight.
    const [hour,minute,second]=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Detroit',
      hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(served).split(':').map(Number);
    const remaining=86400-hour*3600-minute*60-second;
    const ttl=Math.max(0,Math.min(remaining-1,Math.floor((cache.until-served)/1000)));
    res.setHeader('Cache-Control','public, max-age=0, s-maxage='+ttl+', must-revalidate');
    return res.status(200).json(cache.data);
  }catch{
    res.setHeader('Cache-Control','no-store');
    return res.status(503).json({error:'Gauge comparison unavailable'});
  }
}
