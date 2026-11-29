// GET /api/mayfly-hatches?reach=north-branch
// Au Sable-specific first release. Uses the modern USGS OGC continuous API,
// never the retiring waterservices.usgs.gov endpoint.
import { REACHES, STATEWIDE_REACHES, buildMayflyReport } from '../lib/mayfly-forecast.js';
import { buildSevenDayOutlook } from '../lib/mayfly-outlook.js';
import {parseLiveObservations} from '../lib/usgs.js';
import {issuedHourlyForecast} from '../lib/mayfly-weather-evidence.js';

const ENDPOINT='https://api.waterdata.usgs.gov/ogcapi/v1/collections/latest-continuous/items';
const NWS='https://api.weather.gov';
const HISTORY_ENDPOINT='https://api.waterdata.usgs.gov/ogcapi/v1/collections/continuous/items';
const AGENT='MichiganTroutReport/1.0 (https://michigantroutreport.com)';
async function json(url, ms=8500) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),ms);
  try {
    const response=await fetch(url,{headers:{Accept:'application/geo+json, application/json;q=0.9','User-Agent':AGENT},signal:controller.signal});
    if(!response.ok) throw new Error('HTTP '+response.status);
    return await response.json();
  } finally { clearTimeout(timer); }
}
async function loadGage(reach,now) {
  const params=['00010','00060'];
  const requests=params.map(code=>json(ENDPOINT+'?f=json&limit=100&monitoring_location_id=USGS-'+reach.station+'&parameter_code='+code));
  const settled=await Promise.allSettled(requests);
  const values={};
  const states={waterTemp:'unavailable',flow:'unavailable'};
  const times={waterTemp:null,flow:null};
  for(let i=0;i<params.length;i++){
    const code=params[i],key=code==='00010'?'waterTemp':'flow',field=code==='00010'?'temp_c':'flow';
    if(settled[i].status!=='fulfilled')continue;
    try{
      const payload=settled[i].value;
      if(!Array.isArray(payload?.features)||payload.features.some(f=>f?.properties?.parameter_code!==code))throw Error('Wrong parameter in USGS collection');
      const reading=parseLiveObservations(payload,[reach.station],now.getTime())[reach.station];
      if(!reading)continue;
      states[key]=reading.observationStates[field]||'unavailable';
      times[key]=reading.observationTimes[field]||null;
      const value=reading[field];
      if(Number.isFinite(value)&&(key==='flow'?value>=0:value>=-1&&value<=35))values[key]=value;
      else if(states[key]==='fresh')states[key]='invalid-value';
    }catch(e){states[key]='invalid-source';}
  }
  const waterTempF=Number.isFinite(values.waterTemp)?Math.round((values.waterTemp*9/5+32)*10)/10:null;
  return {waterTempF,flowCfs:values.flow??null,observedAt:waterTempF===null?null:times.waterTemp,
    flowObservedAt:values.flow===undefined?null:times.flow,
    temperatureSource:waterTempF===null?'unavailable':'USGS measured (provisional)',
    observationStates:states,observationTimes:times,
    sourceUrl:'https://waterdata.usgs.gov/monitoring-location/USGS-'+reach.station};
}
// Seven days of measured water-temperature history, one station at a time.
// OGC continuous "time=P7D" documented by USGS; fail closed if paginated
// data cannot be collected completely rather than computing a partial trend.
async function loadWaterHistory(reach) {
  let next=HISTORY_ENDPOINT+'?f=json&skipGeometry=true&time=P7D&limit=1000&monitoring_location_id=USGS-'+reach.station+'&parameter_code=00010';
  const features=[];
  for(let page=0;page<2&&next;page++) {
    const payload=await json(next,11000);
    if(!Array.isArray(payload.features)) throw new Error('Unexpected USGS history response');
    if(payload.features.some(f=>f?.properties?.monitoring_location_id!=='USGS-'+reach.station||f?.properties?.parameter_code!=='00010'||f?.properties?.unit_of_measure!=='degC'))throw new Error('Unexpected USGS history identity or unit');
    features.push(...payload.features);
    const link=Array.isArray(payload.links)?payload.links.find(l=>l.rel==='next'):null;
    next=link?.href||null;
    if(next&&!next.startsWith('https://api.waterdata.usgs.gov/ogcapi/v1/collections/continuous/items')) {
      throw new Error('Unexpected USGS history pagination host');
    }
  }
  if(next)throw new Error('USGS history query exceeded two-page bound');
  return features;
}
async function loadWeather(reach,now) {
  const point=await json(NWS+'/points/'+reach.lat+','+reach.lon);
  const url=point.properties?.forecastHourly;
  if(typeof url!=='string'||!/^https:\/\/api\.weather\.gov\/gridpoints\/[A-Za-z]{3}\/\d+,\d+\/forecast\/hourly(?:\?.*)?$/.test(url)) throw new Error('No NWS hourly URL');
  const forecast=await json(url);
  const evidence=issuedHourlyForecast(forecast.properties,now);
  const allPeriods=evidence.periods;
  const p=allPeriods[0];
  if(!p) return {};
  const wind=(String(p.windSpeed||'').match(/\d+(?:\.\d+)?/g)||[]).map(Number);
  return {
    windMph:wind.length?Math.max(...wind):null,
    cloudy:/cloud|overcast|rain|shower|drizzle/i.test(p.shortForecast||''),
    weatherText:p.shortForecast||null,
    weatherObservedAt:p.startTime||null,
    hourlyForecast:allPeriods.slice(0,180),
    weatherGeneratedAt:evidence.issuedAt
  };
}
export default async function handler(req,res) {
  res.setHeader('Cache-Control','public, s-maxage=1200, stale-while-revalidate=1800');
  res.setHeader('Access-Control-Allow-Origin','*');
  if(req.method==='OPTIONS') return res.status(204).end();
  if(req.method!=='GET') return res.status(405).json({error:'Method not allowed'});
  const id=typeof req.query?.reach==='string'?req.query.reach:'north-branch';
  const reach=[...REACHES,...STATEWIDE_REACHES].find(r=>r.id===id);
  if(!reach) return res.status(400).json({error:'Unknown reach'});
  const now=new Date();
  const [gage,weather,history]=await Promise.allSettled([loadGage(reach,now),loadWeather(reach,now),loadWaterHistory(reach)]);
  const measurement=gage.status==='fulfilled'?gage.value:{
    waterTempF:null,flowCfs:null,observedAt:null,temperatureSource:'unavailable',
    sourceUrl:'https://waterdata.usgs.gov/monitoring-location/USGS-'+reach.station
  };
  const meteo=weather.status==='fulfilled'?weather.value:{};
  const report=buildMayflyReport({reach,now,...measurement,...meteo});
  const outlook=buildSevenDayOutlook({
    now,waterTempF:measurement.waterTempF,observedAt:measurement.observedAt,
    historyFeatures:history.status==='fulfilled'?history.value:[],
    hourlyForecast:meteo.hourlyForecast||[],
    weatherGeneratedAt:meteo.weatherGeneratedAt||null,
  });
  return res.status(200).json({
    success:true,partial:measurement.waterTempF===null||measurement.flowCfs===null||!meteo.weatherGeneratedAt||history.status==='rejected', ...report,
    flowObservedAt:measurement.flowObservedAt??null,observationStates:measurement.observationStates??{},observationTimes:measurement.observationTimes??{},
    sourceUrl:measurement.sourceUrl,
    outlook,
    dataQuality:{
      waterTemp:measurement.waterTempF===null?'unavailable':'fresh measured at gauge',
      weather:meteo.weatherText?'NWS hourly forecast':'unavailable',
      actualHatchReports:'not provided',
      history:history.status==='fulfilled'&&outlook.history.length?'USGS 7-day observations':'unavailable',
      forecast:outlook.forecastDaysAvailable+' of 7 dates have sufficient NWS hourly coverage',
    }
  });
}
