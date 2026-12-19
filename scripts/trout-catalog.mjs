// Build only from local snapshots. No remote requests or credentials in CI.
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {RIVERS} from '../lib/rivers.js';

const species = {brooktrout:'brook', browntrout:'brown', rainbowtrout:'rainbow',
  steelhead:'steelhead', laketrout:'lake_trout', splake:'splake', arcticgrayling:'grayling'};
const holds = new Set([146, 175, 206, 210, 226]); // Bitner Road, Tippy Dam recreation area, Canoe Harbor, Dogtown and Smith Bridge need independent field checks.
const upper = new Set('Alger Baraga Chippewa Delta Dickinson Gogebic Houghton Iron Keweenaw Luce Mackinac Marquette Menominee Ontonagon Schoolcraft'.split(' '));
const unique = (rows, key) => {
  const map = new Map(rows.map(row => [row[key],row]));
  assert.equal(map.size, rows.length, 'Duplicate '+key);
  return map;
};
const coord = (lat,lon) => Number.isFinite(lat) && Number.isFinite(lon) && lat>41 && lat<49 && lon>-91 && lon<-82;
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const format = rows => '[\n'+rows.map(row=>'  '+JSON.stringify(row)).join(',\n')+'\n]\n';

// Use the existing independent site key and DNR GlobalID, never the current OBJECTID or array order.
// Do not expose descriptive text, directions, regulations or access rights from a legacy source row.
export function projectSites(previous, snapshot, waters) {
  const source = unique(snapshot.records.map(row=>row.attributes), 'globalid');
  const prior = unique(previous,'id');
  unique(previous, 'globalId');
  assert.equal(source.size, prior.size, 'Membership changed, reconcile the catalog before release');
  const assigned = new Map();
  unique(waters,'id');
  for(const water of waters){
    assert(/^[a-z0-9-]+$/.test(water.id) && water.name && water.siteIds.length);
    for(const id of water.siteIds){
      assert(prior.has(id) && !assigned.has(id), 'Unknown or repeated site '+id);
      assigned.set(id,water);
    }
  }
  const seen = new Set();
  return previous.map(old=>{
    const {id,globalId}=old, a=source.get(globalId), water=assigned.get(id);
    assert(a && water && /^[a-f0-9-]{36}$/i.test(globalId),'Missing source or water for '+id);
    const n=a.locationname, c=a.locationcounty, year=a.listingyear;
    assert(n && c && Number.isInteger(year) && coord(a.latitude2,a.longitude2),'Invalid site '+id);
    assert.equal(upper.has(c),water.rc==='UP','Wrong peninsula for site '+id);
    if(old.n)assert(old.n===n && old.c===c,'Name or county change at '+id+' needs review');
    const s=Object.entries(species).filter(([key])=>a['check'+key+'text']==='Yes').map(([,value])=>value);
    const held=holds.has(id);
    const lat=held?null:a.latitude2, lon=held?null:a.longitude2;
    if(old.locationStatus && !held)assert(old.lat===lat && old.lon===lon,'Coordinate changed at '+id);
    if(!held){
      const pos=lat+','+lon;
      assert(!seen.has(pos),'Repeated point at '+id);
      seen.add(pos);
    }
    return {id,globalId,n,c,r:a.greatlakesregion,s,year,waterId:water.id,lat,lon,locationStatus:held?'review':'catalog'};
  });
}

export function directory(sites, waters){
  const byId=unique(sites,'id');
  return waters.map(({id,name,rc,siteIds})=>{
    const items=siteIds.map(k=>byId.get(k));
    assert(items.every(p=>p?.waterId===id),'Water mismatch for '+id);
    const counties=[...new Set(items.map(p=>p.c))].sort();
    const species=[...new Set(items.flatMap(p=>p.s))].sort();
    return {id,name,rc,county:counties.join(', '),species,count:items.length,siteIds};
  });
}

export function stations(features){
  // Preserve the existing editorial guide links for every primary river key.
  const slugs=JSON.parse(readFileSync('public/index.html','utf8').match(/const SLUGS = (.*);/)[1]);
  const lookup=unique(features.map(f=>({key:f.properties.id,f})),'key');
  const result = new Map();
  for(const river of RIVERS){
    assert(river.gauges.some(g=>g.id===river.primaryGauge));
    for(const {id} of river.gauges){
      const f=lookup.get('USGS-'+id)?.f, a=f?.properties;
      assert(a && a.monitoring_location_number===id && a.agency_code==='USGS' && a.monitoring_location_name && f.geometry?.type==='Point', 'Invalid USGS station '+id);
      const [lon,lat]=f.geometry.coordinates;
      assert(coord(lat,lon),'Out of bounds station '+id);
      if(!result.has(id))result.set(id,{id,name:a.monitoring_location_name.trim(),county:a.county_name,
        lat:+lat.toFixed(6),lon:+lon.toFixed(6),rivers:[],primaryFor:[]});
      const row=result.get(id);
      row.rivers.push(river.id);
      if(id===river.primaryGauge){
        row.primaryFor.push(river.id);
        const slug=slugs[river.id];
        assert(/^[a-z0-9-]+$/.test(slug),'Missing guide for '+river.id);
        (row.guides??=[]).push(slug);
      }
    }
  }
  return [...result.values()].sort((a,b)=>a.id.localeCompare(b.id));
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const [trails,usgs]=process.argv.slice(2);
  assert(trails && usgs, 'Pass a private Trout Trails source snapshot and a USGS monitoring-locations FeatureCollection');
  const waters=read('data/trout-waters.json');
  const sites=projectSites(read('public/trout-access-points.json'),read(trails),waters);
  const groups=directory(sites,waters);
  const gauges=stations(read(usgs).features);
  // Validate all inputs before writing any projection. These are reviewable files, never a deployment.
  for(const [file,rows] of Object.entries({'trout-access-points':sites,'water-bodies':groups,'trout-stations':gauges})){
    writeFileSync('public/'+file+'.json',format(rows));
  }
  console.log(sites.length+' sites, '+groups.length+' water groups and '+gauges.length+' unique USGS stations');
}
