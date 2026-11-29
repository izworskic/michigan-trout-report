// Transport evidence checks shared by river and lake mayfly watches.
// These are freshness and coverage gates, not biological calibration.
export const MAX_FORECAST_AGE_MS=24*3600000;
export function issuedHourlyForecast(properties,now=new Date()){
 const stamp=properties?.updateTime??properties?.generatedAt;
 const at=typeof stamp==='string'?Date.parse(stamp):NaN;
 if(!Number.isFinite(at)||at>now.getTime()||now.getTime()-at>MAX_FORECAST_AGE_MS||!Array.isArray(properties?.periods))
  return {issuedAt:null,periods:[]};
 return {issuedAt:new Date(at).toISOString(),periods:uniqueHourlyPeriods(properties.periods,now)};
}
export function uniqueHourlyPeriods(periods,now=new Date()){
 const byHour=new Map(),conflicts=new Set();
 for(const p of Array.isArray(periods)?periods:[]){
  const at=typeof p?.startTime==='string'?Date.parse(p.startTime):NaN;
  if(!Number.isFinite(at)||at<now.getTime()-3600000||at>now.getTime()+8*86400000)continue;
  const hour=Math.floor(at/3600000);
  const signature=JSON.stringify([p.temperature,p.temperatureUnit,p.windSpeed,p.shortForecast]);
  if(byHour.has(hour)&&byHour.get(hour).signature!==signature)conflicts.add(hour);
  else if(!byHour.has(hour))byHour.set(hour,{at,p,signature});
 }
 return [...byHour].filter(([k])=>!conflicts.has(k)).map(([,x])=>x).sort((a,b)=>a.at-b.at).map(x=>x.p);
}
