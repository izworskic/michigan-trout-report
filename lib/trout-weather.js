// Hourly NWS grid data at a reviewed instrument. No river-wide
// substitutes. Keep forecast time, retrieval time and gauge time separate.
const H=3600000,base='https://api.weather.gov';
const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Detroit'});
const stamp=s=>typeof s==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(s)?Date.parse(s):NaN;
const within=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi;

// NWS merges adjacent hours with identical values. Reject overlaps and gaps
// independently in each layer. A missing wind or PoP never becomes zero.
function expand(layer,units,start,stop){
  const byHour=new Map();
  if(!Array.isArray(layer?.values)||units&&layer.uom!=='wmoUnit:'+units)return byHour;
  for(const entry of layer.values){
    if(typeof entry?.validTime!=='string')continue;
    const [date,duration,extra]=entry.validTime.split('/');
    const at=stamp(date),parts=/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(duration);
    if(extra!==undefined||!Number.isFinite(at)||!parts)continue;
    const span=(Number(parts[1]||0)*24+Number(parts[2]||0))*H+Number(parts[3]||0)*60000+Number(parts[4]||0)*1000;
    if(!within(span,1,10*24*H))continue;
    for(let h=Math.max(start,Math.floor(at/H)*H);h<Math.min(stop,at+span);h+=H){
      byHour.set(h,byHour.has(h)||h<at||h+H>at+span?null:entry.value);
    }
  }
  return byHour;
}

function conditions(entries){
  // NWS can supply a null phenomenon *inside* a valid weather interval.
  // Keep its numeric precipitation chance. It never means 0% or clear skies.
  if(!Array.isArray(entries)||entries.some(e=>!e||e.weather!==null&&typeof e.weather!=='string'))return null;
  const codes=entries.map(e=>e.weather?.toLowerCase()||'').join(' ').trim();
  if(/thunder|tornado|funnel|squall/.test(codes))return 'thunder';
  if(/freezing_rain|freezing_drizzle|ice_pellets|hail|sleet/.test(codes))return 'ice';
  if(/snow|flurr/.test(codes))return /rain|drizzle/.test(codes)?'mix':'snow';
  if(entries.some(e=>/rain|drizzle/.test(e.weather)&&e.intensity==='heavy'))return 'heavy';
  if(/rain|drizzle/.test(codes))return 'rain';
  if(/fog|smoke/.test(codes))return 'fog';
  return codes?'other':'unspecified';
}

export function hourlyGrid(p,grid,now){
  const issued=stamp(p?.updateTime);
  if(!within(now-issued,0,12*H)||p.gridId+'/'+p.gridX+','+p.gridY!==grid)return null;
  const start=Math.floor(now/H)*H,stop=start+25*H,day=clock.format(now);
  const field=(key,units)=>expand(p[key],units,start,stop);
  const air=field('temperature','degC'),cloud=field('skyCover','percent'),pop=field('probabilityOfPrecipitation','percent');
  const wind=field('windSpeed','km_h-1'),gust=field('windGust','km_h-1'),weather=field('weather');
  const mph=k=>Math.round(k/1.609344);
  const hours=[];
  for(let h=start;h<stop&&clock.format(h)===day;h+=H){
    const type=conditions(weather.get(h));
    const temp=air.get(h),sky=cloud.get(h),chance=pop.get(h),speed=wind.get(h),peak=gust.get(h);
    if(!type||!within(temp,-60,55)||!within(sky,0,100)||!within(chance,0,100)||!within(speed,0,320))break;
    hours.push({at:new Date(h).toISOString(),air:Math.round(temp*1.8+32),sky:Math.round(sky),pop:Math.round(chance),
      wind:mph(speed),gust:within(peak,speed,400)?mph(peak):null,type});
  }
  return hours.length?{grid,issued:new Date(issued).toISOString(),hours}:null;
}

const points=new Map();
async function nws(path,signal){
  const response=await fetch(base+path,{signal,headers:{Accept:'application/geo+json',
    'User-Agent':'MichiganTroutReport/1.0 (https://michigantroutreport.com)'}});
  if(!response.ok)throw Error('NWS '+response.status);
  return (await response.json())?.properties;
}

async function outlook(station,coords,now,signal){
  const [lon,lat]=coords;
  if(!within(lat,41,49)||!within(lon,-91,-82))return null;
  const point=lat.toFixed(4)+','+lon.toFixed(4);
  const saved=points.get(station);
  let grid=saved?.point===point&&within(now-saved.at,0,24*H)?saved.grid:null;
  if(!grid){
    const p=await nws('/points/'+point,signal);
    grid=p?.gridId+'/'+p?.gridX+','+p?.gridY;
    if(!/^(APX|GRR|MQT|DTX)\/\d{1,3},\d{1,3}$/.test(grid)||p.forecastGridData!==base+'/gridpoints/'+grid)return null;
    points.set(station,{point,grid,at:now});
  }
  const raw=await nws('/gridpoints/'+grid,signal);
  const report=hourlyGrid(raw,grid,now);
  return report?{station,point,...report}:null;
}

// Optional on-demand context never competes for the ranked batch's budget.
// The caller resolves an allowlisted station; no user coordinates or NWS URLs.
const fields=new Map();
export async function fieldOutlook(site,res){
  if(!site)return res.status(400).json({error:'Unknown field station'});
  const {id,lon,lat}=site,now=Date.now(),day=clock.format(now);
  let cached=fields.get(id);
  if(!cached||cached.day!==day||cached.until<=now){
    cached={day,until:now+900000};
    cached.pending=outlook(id,[lon,lat],now,AbortSignal.timeout(5000))
      .catch(()=>null).then(weather=>{
        if(!weather)cached.until=now+180000;
        return {station:id,day,checkedAt:new Date(now).toISOString(),weather};
      });
    fields.set(id,cached);
  }
  const payload=await cached.pending;
  const ttl=Math.max(0,Math.floor((cached.until-Date.now())/1000));
  res.setHeader('Cache-Control','public, max-age=0, s-maxage='+ttl+', must-revalidate');
  return res.status(200).json(payload);
}

// The whole batch shares one deadline. A slow office cannot hold the water
// comparison past its budget. Only stations with usable paired traces qualify.
export async function attachWeather(gauges,live,now,budget){
  if(budget<300)return;
  const queue=gauges.filter(({conditions:c})=>c.temperature?.light&&c.trace&&c.tempF>=38&&c.tempF<64.5&&
    c.stats?.p50>0&&c.flow>=c.stats.p50*.5&&c.flow<=c.stats.p50*1.5);
  if(!queue.length)return;
  const signal=AbortSignal.timeout(Math.min(5500,budget));
  async function worker(){
    while(queue.length&&!signal.aborted){
      const g=queue.shift();
      try{g.conditions.forecast=await outlook(g.id,live[g.id].tempLocation,now,signal);}
      catch(e){console.warn('[trout-today] NWS unavailable',g.id,e.name);}
    }
  }
  await Promise.all(Array.from({length:Math.min(4,queue.length)},worker));
}
