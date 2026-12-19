// Station codes, coordinates and instrument IDs from the seven public site pages.
// The time series client verifies each channel against current station metadata.
const hydros='Meter_Hydros21_Temp',decagon='Decagon_CTD-10_Temp';
export const monitors=[
  // Planner river, station code, result UUID, sensor, site name, coordinates.
  ['pere-marquette','PMTU37-1','aacfdab6-df91-4475-be6a-85084ce8bb77',decagon,'Pere Marquette M37-1',43.85753,-85.85088],
  ['pere-marquette','PMTU60-1','8d4befea-7943-4a3a-ace4-c16d5c3b0ba9',decagon,'Pere Marquette 60th-1',43.884689,-85.935906],
  ['pere-marquette','Maple Leaf','263886db-c461-4026-b1d3-64266026d140',hydros,'Pere Marquette River',43.933523,-86.07746],
  ['manistee','M72','de83e9a1-5797-4a2f-b8d8-afd7771db1fc',hydros,'Manistee River',44.69258,-84.84721],
  ['manistee','ManisteeHO-1','8f9559cf-de79-46dd-8cd5-d756dfe33a76',decagon,'Manistee River-1',44.60591,-85.00649],
  ['boardman','Boardman Plains 2','91cdd695-1d1b-4dea-8f2c-510d737b5642',hydros,'Boardman River',44.65405,-85.59871],
  ['main-stem','Whirlpool','44c886ac-3a8e-47ff-b59b-399e7dee3c49',hydros,'Au Sable River',44.68212,-84.24068]
].map(([river,code,uuid,sensor,name,lat,lon])=>({river,code,uuid,sensor,name,lat,lon}));

const step=15*60000,origin='https://monitormywatershed.org';
const H=3600000;

// The provider's TSV service returns JSON inside a JSON string. Request
// records so that every observation travels with its own offset and value.
async function query(params,signal){
  const response=await fetch(origin+'/dataloader/ajax/',{
    method:'POST',body:new URLSearchParams({request_data:JSON.stringify(params)}),
    redirect:'error',signal,headers:{'User-Agent':'MichiganTroutReport/1.0 (https://michigantroutreport.com/)'}
  });
  if(!response.ok)throw Error('http-'+response.status);
  const raw=await response.json();
  const rows=typeof raw==='string'?JSON.parse(raw):raw;
  if(!Array.isArray(rows)||rows.length>128)throw Error('format');
  return rows;
}

export function instrument(metadata,site){
  const matches=metadata.filter(m=>m?.resultuuid===site.uuid);
  const [m]=matches;
  return matches.length===1&&m.samplingfeaturecode===site.code&&m.samplingfeaturename===site.name&&
    m.sampledmediumcv==='Liquid aqueous'&&m.variablenamecv==='Temperature'&&m.variablecode===site.sensor&&
    m.unitsname==='Degree Fahrenheit'&&m.unitsabbreviation==='degF'&&
    Number.isSafeInteger(m.resultid)&&m.resultid>0?m:null;
}

export function parseMonitor(rows,site,now){
  const points=new Map();
  let last=-Infinity;
  for(const row of rows){
    // The service encodes station-local wall time in milliseconds. Undo
    // the recorded offset once. Its fixed UTC-5 can differ from Detroit DST.
    const {valuedatetime:local,valuedatetimeutcoffset:offset,datavalue:value}=row||{};
    if(!Number.isSafeInteger(local)||![-5,-4].includes(offset))return null;
    const at=local-offset*H;
    if(at>now||points.has(at))return null;
    points.set(at,Number.isFinite(value)&&value>=30&&value<=95?value:null);
    last=Math.max(last,at);
  }
  if(now-last>8*step||points.get(last)==null)return null;
  // A missing or invalid point breaks a trend even with valid endpoints.
  const window=Array.from({length:9},(_,i)=>points.get(last-i*step));
  const tempF=Number(window[0].toFixed(1));
  return {code:site.code,at:new Date(last).toISOString(),tempF,
    change2h:window.every(Number.isFinite)?Number((window[0]-window[8]).toFixed(1)):null};
}

async function readSite(site,now){
  const unavailable=reason=>({code:site.code,reason});
  const signal=AbortSignal.timeout(6500);
  try{
    const metadata=await query({method:'get_sampling_feature_metadata',sampling_feature_code:site.code},signal);
    const sensor=instrument(metadata,site);
    if(!sensor)return unavailable('instrument');
    const rows=await query({method:'get_result_timeseries',resultid:sensor.resultid,orient:'records',
      start_date:new Date(now-5*H).toISOString(),end_date:new Date(now).toISOString()},signal);
    const reading=parseMonitor(rows,site,now);
    return reading?{...reading,instrument:sensor.resultuuid}:unavailable('no-current-reading');
  }catch(e){
    return unavailable(/^http-\d{3}$/.test(e.message)?e.message:e.name==='TimeoutError'?'timeout':'network');
  }
}

// Separate cache and error handling. These observations cannot populate a
// USGS gauge, enable weather requests or become fishing windows.
const cache=new Map();
export async function monitorReport(river,res){
  const sites=monitors.filter(s=>s.river===river);
  if(!sites.length)return res.status(400).json({error:'Unknown river'});
  const now=Date.now();
  let entry=cache.get(river);
  if(!entry||entry.until<=now){
    entry={until:now+900000};
    entry.promise=Promise.all(sites.map(s=>readSite(s,now))).then(rows=>{
      const readings=rows.filter(row=>!row.reason);
      if(readings.length<sites.length)entry.until=now+(rows.some(row=>row.reason==='http-429')?900000:180000);
      for(const reading of readings)entry.until=Math.min(entry.until,Date.parse(reading.at)+8*step);
      return {river,checkedAt:new Date(now).toISOString(),readings,unavailable:rows.filter(row=>row.reason),
        source:'Trout Unlimited via Monitor My Watershed',license:'https://creativecommons.org/licenses/by-sa/4.0/',
        changes:'Provisional temperatures rounded to tenths of a degree Fahrenheit and two-hour differences',
        stations:sites.map(s=>origin+'/sites/'+encodeURIComponent(s.code)+'/')};
    });
    cache.set(river,entry);
  }
  const report=await entry.promise;
  const ttl=Math.max(0,Math.floor((entry.until-Date.now())/1000));
  res.setHeader('Cache-Control','public, max-age=0, s-maxage='+ttl+', must-revalidate');
  return res.status(200).json(report);
}
