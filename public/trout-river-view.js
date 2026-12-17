(function(root){
  'use strict';
  const model=root.TroutReaches, E=root.TroutObservationEvidence, app=document.getElementById('riverView');
  const el=id=>document.getElementById(id);
  const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const links={
    trails:'https://www.michigan.gov/dnr/things-to-do/fishing/where/trout-trails',
    regulations:'https://www.michigan.gov/dnr/things-to-do/fishing/fishing-regulations',
    orders:'https://www.michigan.gov/dnr/managing-resources/laws/orders/fisheries-orders',
    contact:'https://www.michigan.gov/dnr/about/contact/fisheries',
    map:'https://www.michigan.gov/dnr/things-to-do/fishing/maps',
    bridge:'https://crawford-crc.com/summary-of-load-postings/',
    lines:'https://services3.arcgis.com/Jdnp1TjADvSDxMAX/arcgis/rest/services/DNRFisheriesTroutRegsOPENDATA/FeatureServer/0',
    roads:'https://gisp.mcgi.state.mi.us/arcgis/rest/services/BaseMap/StreetMap/MapServer'
  };
  const ext=(url,name)=>`<a href="${esc(url)}" target="_blank" rel="noopener">${name}</a>`;
  const params=()=>new URLSearchParams(location.search);
  const q=params(),key=q.get('reach'),b=model?.branches[key];
  const initial=model?.select(key,q.get('site'));
  const north=key==='north-branch';
  const fail=msg=>{app.innerHTML=`<section class="pending"><h1>River map</h1><p>${msg}</p><a href="/map.html">Search the statewide map</a> · ${ext(links.trails,'DNR Trout Trails')}</section>`;};
  if(!initial){fail('This river and place could not be matched. Check the listing before using its details.');return;}
  if('serviceWorker' in navigator && location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(()=>{});
  const today=()=>model.day();
  const dateLabel=d=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
  const stationURL='https://waterdata.usgs.gov/monitoring-location/USGS-'+b.station+'/';
  const shapes={
    fish:'<path d="M2 6l5 4Q15 3 23 12Q15 21 7 14l-5 4 1-6zM10 8l3-4 3 3m-6 9 2 3 3-2"/><circle cx="18" cy="11" r=".85"/><path d="M15 8q-2 4 0 8M7 10l1 4"/>',
    layers:'<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
    list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>',
    gauge:'<path d="M3 17c2-3 4-3 6 0s4 3 6 0 4-3 6 0M3 11c2-3 4-3 6 0s4 3 6 0 4-3 6 0M3 5c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/>',
    access:'<path d="M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.8"/>',
    book:'<path d="M12 6Q9 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14"/>',
    share:'<path d="M7 8H4v13h16V8h-3M12 15V2m-4 4 4-4 4 4"/>',
    right:'<path d="M4 12h16m-7-7 7 7-7 7"/>',left:'<path d="M20 12H4m7 7-7-7 7-7"/>'
  };
  const ico=name=>`<svg viewBox="0 0 24 24" aria-hidden="true" class="ricon">${shapes[name]}</svg>`;
  let place=initial,side=null,chart,sites=[],registry=[],reports=[],observations='pending',geography,station;
  let date=today(),follow=true,lastDay=date,stationSignature='';
  document.title=b.title+' · Michigan Trout Report';
  app.innerHTML=`
    <header class="mast">
      <a class="maker" href="/">${ico('fish')}Michigan Trout Report</a>
      <a href="/map.html" class="all-mi">${ico('left')}Statewide map</a>
    </header>
    <div class="river-body">
      <div class="river-head">
        <div><span class="eyebrow">${north?'Crawford':'Antrim'} County · Michigan</span><h1>${b.title}</h1></div>
        <button id="browse" aria-haspopup="dialog">${ico('list')}${b.stops.length} places</button>
      </div>
      <section class="chart" aria-label="River and road detail">
        <div id="canvas" role="group" tabindex="0" aria-label="River map. Use arrow keys to pan, plus or minus to zoom, or select a place in the list."><p class="map-state">Drawing the river…</p></div>
        <button id="frame" class="float top-left">Show all ${b.stops.length}</button>
        <div class="float map-tools"><button id="zoomIn" aria-label="Zoom in">+</button><button id="zoomOut" aria-label="Zoom out">−</button>
        <button id="layers" title="Map layers" aria-label="Map layers" aria-expanded="false">${ico('layers')}</button></div>
        <div class="float layer-options" id="layerOptions" hidden>
          <label><input id="showMarkers" type="checkbox" checked>Other places</label>
          <label><input id="showGauge" type="checkbox" checked>USGS gauge</label>
          <span>× &nbsp; DNR rule boundary</span>
          <span>North is up · Arrows follow the current</span>
        </div>
        <a class="credit" href="#sources" id="mapSources">MI DNR · NHD · MI StreetMap</a>
      </section>
      <div class="river-panel" id="riverPanel">
        <nav class="river-nav" aria-label="Move along the river">
          <button id="up">${ico('left')}Upstream</button>
          <span id="ordinal"></span>
          <button id="down">Downstream${ico('right')}</button>
        </nav>
        <article id="stop">
          <div class="place-line"><h2 id="place" aria-live="polite" tabindex="-1">${esc(initial[1])}</h2>
            <button id="copy" title="Share this place" aria-label="Share this place">${ico('share')}</button></div>
          <div id="shareState" role="status"></div>
          <div id="fish" class="sub"></div>
          <section id="water" tabindex="-1" aria-label="Gauge observations"><p>Checking the gauge…</p></section>
          <section class="rule">
            <div class="topic">${ico('book')}<h3>Fishing rules</h3><label class="day" for="when"><span id="whenText"></span>
              <input aria-label="Fishing date" id="when" type="date"></label></div>
            <div id="ruleText" aria-live="polite"></div>
          </section>
          <section class="approach">
            <div class="topic">${ico('access')}<h3>Access</h3><span class="uncertain">Parking unverified</span></div>
            <p id="noteAccess"></p><div id="accessLinks" class="source-links"></div>
          </section>
          <details id="sources"><summary>Sources and map limits</summary>
            <p id="catalogYear"></p>
            <p>Linework is approximate. Streets may be private or seasonal. The map shows no parcel boundaries, footpaths or confirmed parking locations.</p>
            <p>Michigan DNR · Institute for Fisheries Research · National Hydrography Dataset · Michigan StreetMap · USGS.</p>
            <div class="source-links">${ext(links.lines,'DNR streams')} ${ext(links.roads,'Road data')} ${ext(links.orders,'Orders 200 and 210')}</div>
          </details>
          <a id="switch" class="switch" href="/map.html?reach=${north?'jordan&amp;site=45':'north-branch&amp;site=247'}">${north?'Compare both sides of Graves Crossing':'Explore Kellogg’s Bridge on the North Branch'} ${ico('right')}</a>
          <footer>Built by <a href="https://chrisizworski.com/chris-izworski/">Chris Izworski</a></footer>
        </article>
      </div>
    </div>
    <dialog id="picker" aria-labelledby="pickTitle">
      <div class="pick-top"><h2 id="pickTitle">${b.title}</h2><button id="closePick" aria-label="Close places">×</button></div>
      <input id="match" type="search" placeholder="Find a bridge or place" aria-label="Search places">
      <div class="pick-label">Upstream to downstream</div><div id="placeList"></div>
    </dialog>`;
  const get=async (name,ms=12000)=>{
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),ms);
    try{
      const res=await fetch(name,{signal:ctrl.signal});
      if(!res.ok)throw Error('Response unavailable');
      return await res.json();
    }finally{clearTimeout(timer);}
  };
  function gaugePanel(force=false){
    const g=model.station(key,root.TroutMapData.assemble([],registry,reports));
    const flow=g?.flow!=null && g.flow>=0?g.flow:null,temp=g?.temp??null;
    const signature=[flow,temp,observations,g?.median,registry.length].join('|');
    if(!force && stationSignature===signature)return;
    stationSignature=signature;
    const metric=(name,value,unit,field)=>`<div class="measure"><span>${name}</span>
      <strong>${value==null?'—':value.toLocaleString('en-US')} <small>${unit}</small></strong>
      <span>${value==null?'Unavailable':esc(E.stamp(g.c,field))}</span></div>`;
    const pct=model.comparison(g);
    const local=place[0]===b.stationPlace;
    const expanded=!force && el('remoteStation')?.open;
    el('water').classList.toggle('reference',!local);
    const content=`
      ${flow!=null||temp!=null?`<div class="measurements">${metric('Flow',flow,'cfs','flow')}${metric('Water temperature',temp,'°F','temp_c')}</div>`:
        '<p class="no-reading">'+(observations==='pending'?'Checking observations…':'Current readings unavailable. Check USGS before you go.')+'</p>'}
      ${pct?'<p class="compare">'+pct+'.</p>':''}
      <div class="station-foot">${ext(stationURL,'USGS '+b.station)}<span>${flow!=null||temp!=null?'Provisional · At the gauge only':'Station record'}</span>
      ${place[0]!==b.stationPlace && station?'<button id="locateGauge">Locate</button>':''}</div>`;
    el('water').innerHTML=local
      ?`<div class="topic">${ico('gauge')}<h3>${b.gauge} gauge</h3></div>${content}`
      :`<p class="remote">No local reading at this listing.</p><details id="remoteStation" ${expanded?'open':''}><summary>View separate gauge · ${b.gauge}</summary>${content}</details>`;
    if(el('locateGauge'))el('locateGauge').onclick=()=>{
      el('showGauge').checked=true;chart?.layers(el('showMarkers').checked,true);
      chart?.centerGauge();el('canvas').focus({preventScroll:true});
    };
  }
  const ambiguous=()=>place[2]===null && place[0]!==240;
  function rulePanel(){
    const when=el('when');
    when.value=date;
    el('whenText').textContent=(date===today()?'Today · ':'')+dateLabel(date)+' ▾';
    const canRead=!!model.rules(key,0,date),r=model.rules(key,side,date);
    const instructions=ambiguous()?`<p class="which">Which side of ${b.boundary} will you fish?</p>
      <div class="sides">${['Upstream','Downstream'].map((name,i)=>`<button data-side="${i}" aria-pressed="${side===i}">${name}</button>`).join('')}</div>`:'';
    const info=!canRead?'<p class="alert">No reviewed rules for this date. Check the current DNR guide.</p>':
      place[0]===240?'<p class="alert">This location needs a reach check. Use the DNR map to identify the water.</p>':
      instructions+(r?`<p class="reach-name">${r.reach} · ${r.kind==='flies'?'Gear restricted':r.label}</p>
        <p class="rule-line">${r.headline}</p>
        <p>${r.fishing?(r.kind==='type1'?'Within trout season. ':'Year-round fishing. '):''}${r.note}</p>
        ${r.kind==='flies'?`<p>${r.tackle}</p>`:''}`:
        `<p class="alert">Confirm your stretch on the DNR map. ${north?'The listing and the official boundary have different coordinates.':'The rules change at the crossing.'}</p>`);
    const dateNote=follow?'':'<p class="date-note">The date changes the rules only. Gauge readings keep their observation times.</p>';
    el('ruleText').innerHTML=dateNote+info+`<div class="source-links">${ext(links.regulations,'DNR guide')} ${ext(links.map,'Rule map')} ${ext(links.orders,'Orders')}</div>
      <div class="sub">${canRead?'Reviewed Dec 17, 2026 · Check current orders for exceptions.':'The reviewed guide covers Apr 1, 2026 – Mar 31, 2027.'}</div>`;
    chart?.reach(canRead?side:null);
  }
  function render(forceFocus){
    const [id,name,,note]=place;
    const record=sites.find(p=>p.id===id);
    const index=b.stops.indexOf(place);
    document.title=name+' · '+b.title+' | Michigan Trout Report';
    el('place').textContent=name;
    el('ordinal').textContent=(index+1)+' of '+b.stops.length;
    el('up').disabled=index===0;
    el('down').disabled=index===b.stops.length-1;
    el('fish').textContent=north?'Brook trout · Brown trout':'Brook, brown and rainbow trout · Steelhead';
    el('noteAccess').textContent=note;
    el('accessLinks').innerHTML=`${ext(links.trails,'Trout Trails')} ${ext(links.contact,'Contact DNR')}
      ${id===247?ext(links.bridge,'County bridge record'):''}
      <a href="/map.html?site=${id}">Street map</a>`;
    el('catalogYear').textContent=`Trout Trails #${id} · ${record?.year||'Year unavailable'}. Catalog notes are historical. We checked the listings, regulations and station identities on Dec 17, 2026. Observation times appear with the readings.`;
    el('shareState').textContent='';
    chart?.select(id,side);
    gaugePanel(true);rulePanel();
    el('riverPanel').scrollTop=0;
    if(forceFocus)el('place').focus({preventScroll:true});
  }
  function writeURL(push){
    if(location.protocol==='file:')return;
    const url=new URL(location.href);
    url.hash='';url.searchParams.set('site',place[0]);
    if(ambiguous() && side!=null)url.searchParams.set('side',side===0?'up':'down');else url.searchParams.delete('side');
    if(!follow)url.searchParams.set('date',date);else url.searchParams.delete('date');
    history[push?'pushState':'replaceState'](null,'',url);
  }
  function pick(id,push=true){
    if(id==='selected'){el('riverPanel').scrollTop=0;el('place').focus({preventScroll:true});return;}
    if(id==='station'){
      if(el('remoteStation'))el('remoteStation').open=true;
      el('water').focus();el('water').scrollIntoView({block:'nearest'});return;
    }
    const match=model.select(key,id);
    if(!match)return;
    place=match;side=place[2];
    if(push)writeURL(true);
    render(push);
  }
  function restore(){
    const p=params();
    place=model.select(key,p.get('site'))||initial;
    side=place[2];
    if(ambiguous())side=p.get('side')==='up'?0:p.get('side')==='down'?1:null;
    const test=p.get('date');
    follow=!test;
    date=test && /^\d{4}-\d{2}-\d{2}$/.test(test) && !isNaN(Date.parse(test)) && new Date(test).toISOString().slice(0,10)===test?test:today();
    render(false);
  }
  function list(){
    const fold=x=>String(x).toLowerCase().replace(/[^a-z0-9]/g,'');
    const term=fold(el('match').value);
    const html=b.stops.map(([id,name],i)=>{
      const row=sites.find(p=>p.id===id);
      if(term && ![id,name,b.title,row?.n,row?.c,north?'Lovells':'Jordan'].some(v=>fold(v).includes(term)))return '';
      return `<button data-place="${id}" aria-current="${id===place[0]}"><span>${String(i+1).padStart(2,'0')}</span>${name}${id===place[0]?'<small>Selected</small>':ico('right')}</button>`;
    }).join('');
    el('placeList').innerHTML=html||'<p>No matches on this river. <a href="/map.html">Search statewide</a></p>';
  }
  function mapFallback(){
    el('canvas').innerHTML='<p class="map-state">River drawing unavailable. Use the place list or upstream and downstream controls.</p>';
    el('frame').hidden=true;
    document.querySelector('.map-tools').hidden=true;
  }
  function initChart(){
    if(!geography || !sites.length || !root.TroutRiverChart){mapFallback();return;}
    try{
      chart=root.TroutRiverChart.create(el('canvas'),geography,b,sites,station,pick);
      chart.select(place[0],model.rules(key,side,date)?side:null);
    }catch{mapFallback();}
  }
  el('browse').onclick=()=>{el('match').value='';list();el('picker').showModal();el('match').focus();};
  el('closePick').onclick=()=>el('picker').close();
  el('match').oninput=list;
  el('placeList').onclick=e=>{
    const btn=e.target.closest('[data-place]');if(!btn)return;
    el('picker').close();pick(Number(btn.dataset.place));
  };
  el('up').onclick=()=>pick(b.stops[b.stops.indexOf(place)-1]?.[0]);
  el('down').onclick=()=>pick(b.stops[b.stops.indexOf(place)+1]?.[0]);
  el('ruleText').onclick=e=>{
    const btn=e.target.closest('[data-side]');if(!btn)return;
    side=Number(btn.dataset.side);writeURL(false);rulePanel();
    el('ruleText').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  };
  el('when').onchange=e=>{
    date=e.target.value||today();follow=date===today();writeURL(false);rulePanel();
  };
  el('when').onclick=e=>{try{e.target.showPicker?.();}catch{}};
  el('layers').onclick=()=>{
    const p=el('layerOptions');p.hidden=!p.hidden;el('layers').setAttribute('aria-expanded',String(!p.hidden));
  };
  el('layerOptions').onchange=()=>chart?.layers(el('showMarkers').checked,el('showGauge').checked);
  el('mapSources').onclick=e=>{e.preventDefault();el('sources').open=true;el('sources').scrollIntoView({block:'nearest'});};
  el('copy').onclick=async()=>{
    const url=new URL(model.link(b.water,place[0]),'https://michigantroutreport.com');
    if(ambiguous() && side!=null)url.searchParams.set('side',side===0?'up':'down');
    if(!follow)url.searchParams.set('date',date);
    try{
      if(navigator.share)await navigator.share({title:document.title,url:url.href});
      else {await navigator.clipboard.writeText(url.href);el('shareState').textContent='Link copied.';}
    }catch(e){if(e.name!=='AbortError')el('shareState').innerHTML=`<input aria-label="Copy link" readonly value="${esc(url.href)}">`;}
  };
  window.addEventListener('popstate',restore);
  window.addEventListener('keydown',e=>{if(e.key==='Escape' && !el('layerOptions').hidden)el('layers').click();});
  restore();
  const loadedSites=get('/trout-access-points.json?v=20261217-1').then(rows=>{
    const subset=b.stops.map(([id])=>rows.find(p=>p.id===id && p.waterId===b.water && p.locationStatus==='catalog'));
    if(!subset.every(p=>Number.isFinite(p?.lat) && Number.isFinite(p?.lon)))throw Error('Missing locations');
    sites=subset;
    el('catalogYear').textContent=el('catalogYear').textContent.replace('Year unavailable',sites.find(p=>p.id===place[0]).year);
  }).catch(()=>{sites=[];});
  const loadedStations=get('/trout-stations.json?v=20261217-1').then(rows=>{
    station=rows.find(s=>s.id===b.station && s.rivers.includes(b.river) && Number.isFinite(s.lat) && Number.isFinite(s.lon));
    registry=station?[station]:[];
  }).catch(()=>{registry=[];}).finally(()=>gaugePanel());
  const geo=get('/trout-corridors.json?v=20261217-2').then(rows=>{geography=rows[key];}).catch(()=>{geography=null;});
  Promise.all([loadedSites,loadedStations,geo]).then(initChart);
  get('/api/generate',25000).then(data=>{
    if(data?.success && Array.isArray(data.rivers))reports=data.rivers.filter(r=>r.id===b.river);
  }).catch(()=>{reports=[];}).finally(()=>{observations='done';gaugePanel();});
  E?.watch(()=>{
    if(lastDay!==today()){lastDay=today();if(follow)date=lastDay;rulePanel();}
    gaugePanel();
  });
})(globalThis);
