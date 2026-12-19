// Site IDs and USGS numbers occupy separate namespaces. Only the station layer
// accepts observations. Text normalization is used for directory searches only.
(function(root) {
  'use strict';
  const labels = {PRIME:'Prime', FISHING_WELL:'Fishing well', FAIR:'Fair', TOUGH:'Tough', BLOWN_OUT:'Blown out'};
  const species = {brown:'Brown trout',brook:'Brook trout',rainbow:'Rainbow trout',steelhead:'Steelhead',
    splake:'Splake',lake_trout:'Lake trout',grayling:'Arctic grayling'};
  const normalize = value => String(value||'').toLowerCase().replace(/['’]/g,'')
    .replace(/[^a-z0-9]+/g,' ').trim().replace(/\bau sable\b/g,'ausable')
    .replace(/\bnb\b/g,'north branch').replace(/\bsb\b/g,'south branch').replace(/\bbr\b/g,'bridge');
  const position = p => Number.isFinite(p.lat) && p.lat>41 && p.lat<49 && Number.isFinite(p.lon) && p.lon>-91 && p.lon<-82;
  function aliases(p){
    const system=root.TroutSystems?.places.get(p.id);
    if(system)return system.aliases;
    const local=root.TroutNorth?.places.get(p.id);
    if(local){
      const area=local.key==='black-main'?'Upper Black River Main Branch':local.key==='black-east'?'Upper Black River East Branch':
        local.key==='pigeon'?'Pigeon River Country':'Muskegon River';
      const alt={87:'Agnes Andreae Agnes S Andreae',92:'VanCampen Helmers',94:'Meadows',96:'Vanderbilt',156:'Croton Dam',165:'Newaygo',168:'Bridgeton'};
      return [area,local.name,alt[p.id]].join(' ');
    }
    if(p.source)return root.TroutReaches?.select(p.waterId.replace(/-river$/,''),p.id)?.[1]||'';
    if(p.waterId==='north-branch-au-sable-river')return 'Lovells';
    if(p.waterId==='south-branch-au-sable-river' && [208,225,220,228,219,215,221,223,230,212,213,211,222].includes(p.id))return 'Mason Tract';
    if(p.waterId==='au-sable-river')return 'Au Sable Main Stem '+([252,253,254,258,255,259,256,260,261,262].includes(p.id)?'Holy Waters ':'')+
      ({250:'Pollak Bridge',261:'Knight Tract',273:'Evans Road McKinley Bridge'}[p.id]||'');
    return '';
  }
  function assemble(sites, stations, reports, now=Date.now()) {
    const evidence=root.TroutObservationEvidence;
    const readings=new Map();
    for(const report of reports){
      if(!Array.isArray(report?.allGauges))continue;
      for(const gauge of report.allGauges){
        if(typeof gauge?.id==='string' && gauge.conditions)readings.set(report.id+'/'+gauge.id,gauge.conditions);
      }
    }
    const entries=sites.map(p=>({
      key:'site-'+p.id, id:p.id, name:p.id===146?'Boardman River · Bitner Road (old listing)':p.id===165?'Muskegon River · Newaygo Riverfront Park':p.n, water:p.waterId, county:p.c+' County',
      source:p.source,closure:p.closure,url:p.url,carry:p.carry,species:p.s, year:p.year, point:p.locationStatus==='catalog' && position(p)?[p.lat,p.lon]:null,
      search:[p.id,p.n,p.c+' County',p.waterId,aliases(p)].map(normalize)
    }));
    for(const g of stations){
      const raw=g.rivers.map(id=>readings.get(id+'/'+g.id)).find(Boolean);
      const c=evidence?.project(raw,now);
      const flow=evidence?.eligible(c,'flow',now)?c.flow:null;
      const temp=evidence?.eligible(c,'temp_c',now)?c.tempF:null;
      const complete=c?.evidenceState==='complete' && flow!=null && temp!=null && Number.isFinite(c.stats?.p50) && c.stats.p50>0;
      const hasData=flow!=null || temp!=null;
      const rating=hasData && (complete || ['TOUGH','BLOWN_OUT'].includes(c?.ratingKey))?labels[c.ratingKey]:null;
      entries.push({
        key:'station-'+g.id, id:g.id, station:true, name:g.name, county:g.county, point:position(g)?[g.lat,g.lon]:null,
        rivers:g.rivers, primaryFor:g.primaryFor, guides:g.guides, search:[g.id,g.name,g.county,...g.rivers].map(normalize),
        flow,temp,hasData,rating,c,median:flow!=null && Number.isFinite(c.stats?.p50) && c.stats.p50>0?c.stats.p50:null
      });
    }
    const order=Object.values(labels);
    function rank(r){
      if(!r.station)return 5;
      if(!r.hasData)return 7;
      return r.rating?order.indexOf(r.rating):6;
    }
    return entries.sort((a,b)=>rank(a)-rank(b) || a.name.localeCompare(b.name));
  }
  function matches(r, {mode,query,species,water}){
    if(water && water!==r.water)return false;
    if((mode==='sites' && r.station)||(mode==='stations' && !r.station))return false;
    if(species && !r.species?.includes(species))return false;
    const q=normalize(query);
    if(/^\d+$/.test(q))return String(r.id)===q;
    return !q || r.search.some(text=>text.includes(q));
  }
  function target(entries,params){
    if(params.has('site'))return entries.find(r=>!r.station && String(r.id)===params.get('site'));
    if(params.has('station'))return entries.find(r=>r.station && r.id===params.get('station'));
    if(params.has('river'))return entries.find(r=>r.primaryFor?.includes(params.get('river')));
  }
  root.TroutMapData={assemble,matches,target};
  if(typeof document==='undefined')return;

  const el=id=>document.getElementById(id);
  const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const params=new URLSearchParams(location.search);
  if(params.has('reach'))return;
  const status={sites:'pending',stations:'pending',reports:'pending'};
  const sources={sites:[],stations:[],reports:[]};
  const mobile=matchMedia('(max-width:720px)');
  let map,layer,popup,selected,entries=[],visible=[],mode='all',water='',initial=true,failed=false;
  const address=r=>r.source?esc(r.id):'#'+r.id;
  const source=r=>root.TroutWest?.source(r)||'Trout Trails';
  const dnr='https://www.michigan.gov/dnr/things-to-do/fishing';
  const external=(href,title)=>`<a href="${href}" target="_blank" rel="noopener">${title}</a>`;
  const readings=r=>[r.flow!=null?r.flow.toLocaleString('en-US')+' cfs':'',r.temp!=null?r.temp+'°F':'',r.rating].filter(Boolean).join(' · ');
  function card(r){
    if(!r.station){
      const pilot=root.TroutReaches?.link(r.water,r.id);
      if(r.source){
        const warning=root.TroutWest.warning(r)||'Check current access, parking and rules for this stretch.';
        return `<article class="card"><span class="tag">${source(r)}</span>
          <h2>${esc(r.name)}</h2><div class="meta">${esc(r.county)} · ${address(r)}</div>
          <p class="notice">${esc(warning)}</p><div class="actions">
          ${pilot?'<a href="'+pilot+'">Explore this stretch</a>':''}
          ${r.url?external(esc(r.url),'Forest Service notice'):r.source==='launch'?external('https://www.michigan.gov/dnr/things-to-do/boating','DNR boating'):''}
          ${external(dnr+'/maps','Regulation map')}${external(dnr+'/fishing-regulations','Fishing guide')}</div></article>`;
      }
      const info=root.TroutSystems?.places.get(r.id)||root.TroutNorth?.places.get(r.id);
      const details=r.species.map(k=>species[k]).filter(Boolean).join(' · ');
      return `<article class="card"><span class="tag">Trout Trails · ${address(r)}</span>
        <h2>${esc(r.name)}</h2><div class="meta">${esc(r.county)} · DNR listing year ${r.year}</div>
        ${details?' <p>'+esc(details)+'</p>':''}
        <p class="notice">${info?.warning|| (info?.walk?'Walk-in approach. Check the route to the river before you go.':r.point?'Catalog location only. Confirm access, parking and rules for this stretch.':r.id===175?'Location under review. Look for the separate upper and lower Tippy Dam launches.':'Location under review. We’re checking the nearby Canoe Harbor, Dogtown and Smith Bridge listings before showing this pin.')}</p>
        <p>Local reading unavailable.</p><div class="actions">
        ${pilot?'<a href="'+pilot+'">'+(r.point?'Explore this stretch':'Review this listing')+'</a>':''}
        ${r.id===247?'<a href="/map.html?station=04135800">Kellogg’s Bridge gauge</a>':''}
        ${r.water==='rifle-river'?'<a href="/stream/rifle-river-recreation-area.html">Recreation area guide</a>':''}
        ${external(dnr+'/where/trout-trails','DNR Trout Trails')}
        ${external(dnr+'/maps','Regulation map')}${external(dnr+'/fishing-regulations','Fishing guide')}</div></article>`;
    }
    const reach=root.TroutSystems?.stationLinks[r.id]||root.TroutNorth?.stationLinks[r.id]||root.TroutWest?.stationLinks[r.id];
    const line=(value,field,unit)=>value==null?'':`<div class="reading"><strong>${value.toLocaleString('en-US')} ${unit}</strong>
      <span class="meta">${esc(root.TroutObservationEvidence.stamp(r.c,field))}</span></div>`;
    return `<article class="card"><span class="tag station-tag">USGS ${esc(r.id)}</span>
      <h2>${esc(r.name)}</h2><div class="meta">${esc(r.county)}</div>
      ${line(r.flow,'flow','cfs')}${line(r.temp,'temp_c','°F')}
      ${r.median!=null?'<div class="meta">Historical median flow · '+r.median.toLocaleString('en-US')+' cfs</div>':''}
      <p>${r.hasData?(r.rating||'Not rated')+' · Applies at this gauge only.':status.reports==='pending'?'Checking observations…':'No current flow or temperature available.'}</p>
      <div class="actions">${external('https://waterdata.usgs.gov/monitoring-location/USGS-'+r.id+'/','USGS station')}
      ${reach?'<a href="/map.html?reach='+reach[0]+'&amp;site='+reach[1]+'">Explore river</a>':''}
      ${r.id==='04135800'?'<a href="/map.html?reach=north-branch&amp;site=247">Kellogg’s Bridge</a>':''}
      ${r.id==='04135700'?'<a href="/map.html?reach=south-branch&amp;site=208">South Branch map</a>':''}
      ${['04136000','04136500','04136900'].includes(r.id)?'<a href="/map.html?reach=main-stem&amp;site='+({'04136000':268,'04136500':274,'04136900':291})[r.id]+'">Main stem map</a>':''}
      ${r.id==='04127800'?'<a href="/map.html?reach=jordan&amp;site=47">Webster’s Bridge</a>':''}
      <a href="/river.html?id=${encodeURIComponent(r.rivers[0])}">${r.primaryFor.length?'River report':'All river gauges'}</a>
      ${(r.guides||[]).filter(slug=>/^[a-z0-9-]+$/.test(slug)).map((slug,i)=>
        '<a href="/stream/'+slug+'.html">'+(i?'Crystal Falls guide':'Stream guide')+'</a>').join('')}</div></article>`;
  }
  function row(r){
    const summary=r.station?readings(r)||(status.reports==='pending'?'Checking…':'No current reading'):r.point?source(r):'Location under review';
    return `<button class="row" data-key="${r.key}" aria-current="${selected===r.key}">
      <strong>${esc(r.name)}</strong><span class="meta">${esc(r.county)} · ${r.station?'USGS ':''}${address(r)}</span>
      <span class="tag ${r.station?'station-tag':!r.point?'notice':''}">${esc(summary)}</span></button>`;
  }
  function drawer(open){
    el('directory').classList.toggle('open',open);
    el('toggle').setAttribute('aria-expanded',String(open));
    el('toggle').textContent=open?'Show map':'Search sites & gauges';
  }
  function details(r,focus){
    const panel=el('detail');
    if(map && r.point){
      panel.hidden=true;
      if(!focus && popup?.isOpen()){popup.setContent(card(r));return;}
      if(!focus && !selected)return;
      if(focus)drawer(false);
      map.setView(r.point,Math.max(map.getZoom(),15),{animate:false});
      popup=L.popup({maxWidth:Math.min(310,Math.max(195,map.getSize().x-75)),maxHeight:Math.max(145,map.getSize().y-200),
        autoPanPaddingTopLeft:[15,70],autoPanPaddingBottomRight:[15,mobile.matches?95:35]})
        .setLatLng(r.point).setContent(card(r)).openOn(map);
      return;
    }
    map?.closePopup();
    panel.innerHTML='<div class="title-line"><button id="back">← Back to results</button></div>'+card(r);
    el('back').onclick=()=>{clearSelection();el('search').focus();};
    panel.hidden=false;
    if(focus){drawer(true);panel.focus();}
  }
  function clearSelection(){
    selected=null;
    map?.closePopup();
    el('detail').hidden=true;
    el('detail').replaceChildren();
    el('sbList').querySelector('[aria-current=true]')?.setAttribute('aria-current','false');
  }
  function choose(r){
    if(!r)return;
    clearSelection();
    selected=r.key;
    el('sbList').querySelector('[data-key="'+r.key+'"]')?.setAttribute('aria-current','true');
    details(r,true);
  }
  function drawPins(){
    if(!map)return;
    if(layer)map.removeLayer(layer);
    layer=L.markerClusterGroup?L.markerClusterGroup({showCoverageOnHover:false,disableClusteringAtZoom:15,maxClusterRadius:40,
      iconCreateFunction:group=>L.divIcon({className:'',iconSize:[34,34],html:`<span class="cluster">${group.getChildCount()}</span>`})
    }):L.layerGroup();
    const markers=[];
    for(const r of visible){
      if(!r.point)continue;
      const kind=r.station?'station'+(r.hasData?'':' missing'):['rule','junction'].includes(r.source)?'rule-marker':root.TroutNorth?.places.get(r.id)?.walk?'walk-in':'';
      const icon=L.divIcon({className:'',iconSize:[30,30],html:`<span class="marker ${kind}"></span>`});
      const title=(r.station?'USGS '+r.id:source(r)+' '+address(r))+' · '+r.name;
      markers.push(L.marker(r.point,{icon,title,alt:title,keyboard:true}).on('click',()=>choose(r)));
    }
    if(layer.addLayers)layer.addLayers(markers);
    else for(const marker of markers)layer.addLayer(marker);
    layer.addTo(map);
  }
  function fit(){
    if(!map)return;
    const points=visible.filter(r=>r.point).map(r=>r.point);
    if(points.length)map.fitBounds(points,{padding:[26,40],maxZoom:13,animate:false});
  }
  function render(){
    const filters={water,mode,query:el('search').value,species:el('species').value};
    visible=entries.filter(r=>matches(r,filters));
    const sites=visible.filter(r=>!r.station).length, gauges=visible.length-sites;
    const held=visible.filter(r=>!r.point).length;
    const total=`${sites} listing${sites===1?'':'s'} · ${gauges} gauge${gauges===1?'':'s'}`;
    const pilot=el('pilotLink');
    const branches=root.TroutReaches?.branches||{};
    const rivers=Object.values(branches);
    const query=normalize(filters.query);
    const groups=new Set(visible.filter(r=>r.water).map(r=>r.water));
    const focus=water || (query && groups.size===1?[...groups][0]:null);
    // Same-name rivers can be hundreds of miles apart. Only pair known local branches.
    const pair=/\bwolverine\b/.test(query)?
      {main:branches.sturgeon,side:branches['sturgeon-west'],mainLabel:'Wolverine main stem',sideLabel:'West Branch'}:
      /\bblack\b/.test(query)?
      {main:branches['black-main'],side:branches['black-east'],mainLabel:'Upper Black main stem',sideLabel:'East Branch'}:null;
    const extra=el('branchLink');
    const both=extra && !focus && pair && groups.has(pair.main?.water) && groups.has(pair.side?.water);
    // Only promote a river actually represented in the current results. A Black River
    // gauge in the UP or a Pigeon River station in Ottawa County is a separate water.
    const branch=focus?rivers.find(r=>r.water===focus):
      both?pair.main:
      query.includes('rifle')?rivers.find(r=>r.system==='rifle'&&!r.tributary&&groups.has(r.water)):
      query.includes('sturgeon')?null:
      query.includes('black')?rivers.find(r=>groups.has(r.water)&&r.sibling&&(!query.includes('east')||r.water==='east-branch-black-river')):
      query.includes('muskegon')||query.includes('pigeon')?rivers.find(r=>groups.has(r.water)&&['muskegon','pigeon'].includes(r.river)):

      rivers.find(r=>(!query||groups.has(r.water))&&r.water===(query.includes('little manistee')?'little-manistee-river':
        query.includes('manistee')?'manistee-river':query.includes('pere marquette')?'pere-marquette-river':query.includes('jordan')?'jordan-river':query.includes('south branch')?'south-branch-au-sable-river':
        query.includes('ausable')?'au-sable-river':'north-branch-au-sable-river'));
    pilot.hidden=!branch;
    if(extra){
      extra.hidden=!both;
      if(both){
        extra.href=root.TroutReaches.link(pair.side.water);
        extra.textContent=pair.sideLabel+' →';
      }else extra.removeAttribute('href');
    }
    if(branch){
      const match=query && sites===1 && visible.find(r=>r.water===branch.water);
      const stop=match && branch.stops.find(([id])=>id===match.id);
      pilot.href=root.TroutReaches.link(branch.water,stop?stop[0]:undefined);
      pilot.textContent=both?pair.mainLabel+' →':stop?(match.point?'Open ':'Review ')+stop[1]+' →':'Explore the '+branch.title+' →';
    }else pilot.removeAttribute('href');
    el('listHeader').textContent=total;
    el('hdrStatus').textContent=total;
    el('status').textContent=[
      status.sites==='failed'?'Trout Trails directory unavailable.':'',
      status.stations==='failed'?'Station directory unavailable.':'',
      status.reports==='failed'?'Station readings unavailable.':'',
      status.reports==='pending'?'Checking station readings…':'',
      held?`${held} location${held===1?'':'s'} under review.`:''
    ].filter(Boolean).join(' ');
    const focused=document.activeElement?.dataset?.key;
    el('sbList').innerHTML=visible.map(row).join('') || '<div class="empty">'+
      (status.sites==='pending'||status.stations==='pending'?'Looking up sites…':'No matches. Reset or try another name.')+'</div>';
    if(focused)el('sbList').querySelector('[data-key="'+focused+'"]')?.focus({preventScroll:true});
    drawPins();
    const active=visible.find(r=>r.key===selected);
    if(active)details(active,false);
  }
  function filter(reset=false){
    initial=false;
    if(reset || el('search').value || mode==='stations'){
      if(location.search)history.replaceState(null,'',location.pathname);
      water='';
    }
    if(!water)el('note').textContent=failed?'Map unavailable. Browse the directory below.':'';
    if(reset){mode='all';el('species').value='';el('search').value='';}
    document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    clearSelection();
    render();fit();
    el('sbList').scrollTop=0;
  }
  el('sbList').onclick=e=>{const key=e.target.closest('[data-key]')?.dataset.key;choose(visible.find(r=>r.key===key));};
  el('clear').onclick=()=>filter(true);
  el('search').oninput=()=>filter();
  el('species').onchange=()=>{if(el('species').value)mode='sites';filter();};
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
    mode=b.dataset.mode;if(mode!=='sites')el('species').value='';filter();
  });
  el('toggle').onclick=()=>{const open=!el('directory').classList.contains('open');drawer(open);if(open)el('search').focus();};
  function openLink(){
    if(!initial)return;
    const origin=params.has('water') || params.has('site')?'sites':params.has('river')||params.has('station')?'stations':'';
    if(origin && status[origin]==='pending')return;
    if(!map && !failed)return;
    initial=false;
    if(params.has('water')){
      water=params.get('water');
      if(water && entries.some(r=>r.water===water)){
        const label=water.replace(/-/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase());
        el('note').textContent=label+' · Reset to see all waters.';
        render();fit();
        if(!visible.some(r=>r.point))drawer(true);
        return;
      }
      water='';
    }else if(origin){
      const r=target(entries,params);
      if(r){choose(r);return;}
    }else{
      const p={lat:Number(params.get('lat')),lon:Number(params.get('lon'))};
      if(map && position(p))map.setView([p.lat,p.lon],Math.min(17,Math.max(6,Number(params.get('z'))||12)),{animate:false});
      return;
    }
    el('note').textContent='Requested location unavailable. Showing all available results.';
    drawer(true);
  }
  function update(){
    entries=assemble(sources.sites,sources.stations,sources.reports);
    render();openLink();
  }
  // A stalled CDN must not trap phone users on an empty map.
  setTimeout(()=>{if(!map && !failed)root.troutMapFailed();},12000);
  root.troutMapFailed=()=>{
    failed=true;
    el('note').textContent='Map unavailable. Browse the directory below.';
    el('toggle').hidden=true;
    el('mapWarning').textContent='Map unavailable. The directory still works.';
    el('mapWarning').hidden=false;
    drawer(true);openLink();
  };
  root.troutMapReady=()=>{
    if(!root.L || failed)return root.troutMapFailed();
    map=L.map('map',{minZoom:4,maxZoom:18,fadeAnimation:false}).fitBounds([[41.67,-90.42],[48.3,-82.4]],{padding:[16,30]});
    map.on('popupclose',event=>{
      if(event.popup===popup){selected=null;el('sbList').querySelector('[aria-current=true]')?.setAttribute('aria-current','false');}
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom:18
    }).on('tileerror',()=>{
      el('mapWarning').textContent='Some map tiles are missing. Use the directory for details.';
      el('mapWarning').hidden=false;
    }).addTo(map);
    const legend=L.control({position:'topright'});
    legend.onAdd=()=>{
      const box=L.DomUtil.create('div','map-legend');
      box.innerHTML='<span><i></i>Places</span><span><i class="gauge"></i>Gauge</span><span><i class="gray"></i>No reading</span>';
      return box;
    };
    legend.addTo(map);
    const cluster=document.createElement('script');
    cluster.src='https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js';
    cluster.onload=drawPins;
    document.head.append(cluster);
    render();openLink();
  };
  async function load(key,url){
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),key==='reports'?25000:12000);
    try{
      const response=await fetch(url,{signal:ctrl.signal});
      if(!response.ok)throw Error('Unavailable');
      const data=await response.json();
      const rows=key==='reports'?(data?.success?data.rivers:null):data;
      const valid={sites:r=>Number.isInteger(r.id) && Number.isInteger(r.year) && r.n && typeof r.waterId==='string' && Array.isArray(r.s) && ['catalog','review'].includes(r.locationStatus),
        stations:r=>/^\d{8,15}$/.test(r.id) && typeof r.name==='string' && Array.isArray(r.rivers) && Array.isArray(r.primaryFor) && position(r),
        reports:r=>typeof r.id==='string'};
      if(!Array.isArray(rows)||!rows.length||!rows.every(valid[key]))throw Error('Invalid directory');
      sources[key]=key==='sites'?rows.concat(root.TroutWestPlaces||[],root.TroutSystemPlaces||[]):rows;
      status[key]='ready';
    }catch{status[key]='failed';}
    finally{clearTimeout(timer);update();}
  }
  root.TroutObservationEvidence?.watch(()=>{
    const next=assemble(sources.sites,sources.stations,sources.reports);
    if(next.some((r,i)=>r.key!==entries[i]?.key || r.flow!==entries[i]?.flow || r.temp!==entries[i]?.temp || r.rating!==entries[i]?.rating)){
      entries=next;render();
    }
  });
  load('sites','/trout-access-points.json?v=20261219-3');
  load('stations','/trout-stations.json?v=20261219-3');
  load('reports','/api/generate');
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
})(globalThis);
