// Single-station exports only. A combined MMW file describes just its first
// station, so column order cannot establish a water temperature's location.
const hydros='Meter_Hydros21_Temp',decagon='Decagon_CTD-10_Temp';
export const monitors=[
  // Planner river, station code, result id, sensor, site name, coordinates.
  ['pere-marquette','PMTU37-1',3201,decagon,'Pere Marquette M37-1',43.85753,-85.85088],
  ['pere-marquette','PMTU60-1',3209,decagon,'Pere Marquette 60th-1',43.884689,-85.935906],
  ['pere-marquette','Maple Leaf',4939,hydros,'Pere Marquette River',43.933523,-86.07746],
  ['manistee','M72',10690,hydros,'Manistee River',44.69258,-84.84721],
  ['manistee','ManisteeHO-1',3217,decagon,'Manistee River-1',44.60591,-85.00649],
  ['boardman','Boardman Plains 2',10704,hydros,'Boardman River',44.65405,-85.59871],
  ['main-stem','Whirlpool',10697,hydros,'Au Sable River',44.68212,-84.24068]
].map(([river,code,result,sensor,name,lat,lon])=>({river,code,result,sensor,name,lat,lon}));

const step=15*60000,origin='https://monitormywatershed.org';
const stamp=t=>new Date(t).toISOString().slice(0,19).replace('T',' ');
export function parseMonitor(csv,site,now,reject=()=>null){
  if(typeof csv!=='string'||csv.length>64000)return reject('size');
  const lines=csv.split(/\r?\n/);
  const header=lines.findIndex(s=>s.startsWith('DateTimeUTC,'));
  if(header<1||lines[header]!=='DateTimeUTC,UTCOffset,DateTimeLocalized,'+site.sensor)return reject('columns');
  const expected={
    SiteCode:site.code,SiteName:site.name,Latitude:String(site.lat),Longitude:String(site.lon),SiteType:'Stream',
    VariableCode:site.sensor,VariableName:'Temperature',SampleMedium:'Liquid aqueous',
    VariableUnitsName:'Degree Fahrenheit',VariableUnitsAbbreviation:'degF',Organization:'Trout Unlimited'
  };
  const seen=new Set();
  for(const line of lines.slice(0,header)){
    const field=line.match(/^# (\w+):\s*(.*)$/);
    if(!field||!Object.hasOwn(expected,field[1]))continue;
    if(expected[field[1]]!==field[2].trim())return reject('mismatched-'+field[1]);
    seen.add(field[1]);
  }
  if(seen.size!==Object.keys(expected).length)return reject('metadata');
  const points=new Map();
  let last=-Infinity;
  for(const line of lines.slice(header+1)){
    if(!line.trim())continue;
    const cols=line.split(','),[utc,offset,local,raw]=cols;
    const at=Date.parse(utc.replace(' ','T')+'Z');
    if(cols.length!==4||!Number.isFinite(at)||stamp(at)!==utc||at>now||points.has(at))return reject('timestamp');
    if(!['-5','-4'].includes(offset)||stamp(at+Number(offset)*3600000)!==local)return reject('offset');
    const value=/^\d+(\.\d+)?$/.test(raw)?Number(raw):NaN;
    points.set(at,value>=30&&value<=95?value:null);
    last=Math.max(last,at);
  }
  if(now-last>8*step)return reject(points.size?'stale':'empty');
  if(points.get(last)==null)return reject('temperature');
  // A missing or invalid point breaks a trend even with valid endpoints.
  const window=Array.from({length:9},(_,i)=>points.get(last-i*step));
  const tempF=Number(window[0].toFixed(1));
  return {code:site.code,at:new Date(last).toISOString(),tempF,
    change2h:window.every(Number.isFinite)?Number((window[0]-window[8]).toFixed(1)):null};
}

async function readSite(site,now){
  // Export bounds are station-local. Include both possible Eastern offsets,
  // two hours of transmission lag and two hours of history. Compare in UTC.
  const start=new Date(now-10*3600000).toISOString().slice(0,19);
  const end=new Date(now).toISOString().slice(0,19);
  const url=origin+'/api/csv-values/?result_ids='+site.result+'&min_datetime='+start+'&max_datetime='+end;
  const unavailable=reason=>({code:site.code,reason});
  try{
    const response=await fetch(url,{signal:AbortSignal.timeout(6500),redirect:'error'});
    if(!response.ok)return unavailable('http-'+response.status);
    if(!response.headers.get('content-type')?.startsWith('text/csv'))return unavailable('format');
    return parseMonitor(await response.text(),site,now,unavailable);
  }catch(e){return unavailable(e.name==='TimeoutError'?'timeout':'network');}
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
      if(readings.length<sites.length)entry.until=now+180000;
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
