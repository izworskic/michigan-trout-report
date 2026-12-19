// Same-gauge history only. Compare completed local days independently of
// the 24 elapsed hours in the temperature trace, including on DST weekends.
import {calcSunTimes} from './sun.js';
import {temperatureTrace} from './usgs.js';

const hour=3600000;
const easternHour=new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',hour:'2-digit',hourCycle:'h23'});
export const fahrenheit=c=>Number.isFinite(c)&&c>=-1&&c<=35?Math.round(c*18+320)/10:null;

function median(points,series,start){
  const readings=[];
  for(let i=0;i<8;i++){
    const point=points.get(start+i*hour/4);
    if(point?.series!==series)return null;
    readings.push(point.value);
  }
  readings.sort((a,b)=>a-b);
  return fahrenheit((readings[3]+readings[4])/2);
}

function daylight(coords,day){
  if(!Array.isArray(coords))return null;
  const [lon,lat]=coords;
  if(![lat,lon].every(Number.isFinite)||lat<41||lat>49||lon< -91||lon> -82)return null;
  // calcSunTimes reads the host calendar fields, so construct local noon
  // from the Michigan date. Noon is past either DST clock change.
  const {sunriseMin,sunsetMin}=calcSunTimes(lat,lon,new Date(day+'T12:00:00'));
  return {sunriseMin,sunsetMin};
}

export function temperatureEvidence(reading,history,now,day){
  const trace=temperatureTrace(reading,history,now);
  if(!trace)return null;
  const days=[],points=history[reading.siteId];
  for(let i=1;i<=3;i++){
    // 16 UTC is noon EDT or 11 EST. Both sample periods are after the
    // local clock change, so this offset applies to both periods.
    const anchor=Date.parse(day+'T16:00:00Z')-i*24*hour;
    const localBase=anchor-Number(easternHour.format(anchor))*hour;
    const morning=median(points,reading.tempSeriesId,localBase+8*hour);
    const afternoon=median(points,reading.tempSeriesId,localBase+13*hour);
    if(morning!=null && afternoon!=null)
      days.push({day:new Date(anchor).toISOString().slice(0,10),morning,afternoon});
  }
  return {...trace,values:trace.values.map(fahrenheit),days,light:daylight(reading.tempLocation,day)};
}
