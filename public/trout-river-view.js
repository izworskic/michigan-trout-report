(function(root){
  'use strict';
  const model=root.TroutReaches, E=root.TroutObservationEvidence, app=document.getElementById('riverView');
  const el=id=>document.getElementById(id);
  const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const links={
    permit:'https://www.recreation.gov/permits/249987',
    park:'https://www.michigan.gov/recsearch/parks/TippyDam',
    launch:'https://www.michigan.gov/dnr/things-to-do/boating',
    weir:'https://www.michigan.gov/dnr/managing-resources/fisheries/hatcheries/little-manistee-river-weir',
    gear:'https://www.michigan.gov/dnr/-/media/Project/Websites/dnr/Documents/LED/digests/2026-Michigan-Fishing-Regulations_web_accessible.pdf#page=8',
    camp:'https://www.michigan.gov/recsearch/sfcampgroundsa-m/canoeharbor',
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
  const fail=msg=>{app.innerHTML=`<section class="pending"><h1>River map</h1><p>${msg}</p><a href="/map.html">Search the statewide map</a> · ${ext(links.trails,'DNR Trout Trails')}</section>`;};
  if(!initial){fail('This river and place could not be matched. Check the listing before using its details.');return;}
  if('serviceWorker' in navigator && location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(()=>{});
  const refs=b.station?[b,...(b.references||[])]:[];
  const reportIds=new Set(refs.map(r=>r.river||b.river));
  const related=b.system?Object.entries(model.branches).filter(([,r])=>r.system===b.system):[];
  const today=()=>model.day();
  const planner=root.TroutToday;
  const method=planner&&Object.hasOwn(planner.methods,q.get('method'))?q.get('method'):'any';
  const comparison='/'+(method==='any'?'':'?method='+method)+'#today';
  let tripData=null,tripHTML='';
  const dateLabel=d=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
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
  document.title=b.title+' · Michigan Trout Report | Chris Izworski';
  app.innerHTML=`
    <header class="mast">
      <a class="maker" href="/"><img src="/brook-trout.svg" width="70" height="34" alt="">Michigan Trout Report</a>
      <a href="/map.html" class="all-mi">${ico('left')}Statewide map</a>
    </header>
    <div class="river-body">
      <div class="river-head">
        <div><span class="eyebrow">${b.area} · Michigan</span>
          <h1>${b.title} <span aria-hidden="true">▾</span><select aria-label="Switch river" id="riverChoice">
            ${Object.entries(model.branches).map(([k,r])=>`<option value="${k}" ${key===k?'selected':''}>${r.title}</option>`).join('')}
          </select></h1></div>
        <button id="browse" aria-haspopup="dialog">${ico('list')}${b.stops.length===1?'1 place':b.stops.length+' places'}</button>
      </div>
      <section class="chart hold" id="hold" hidden>
        <h2>Location under review</h2>
        <p>${b.holdNote||'These records overlap near M-72. We’re leaving the pin off until we can confirm the approach.'}</p>
        <button id="returnMap">Return to ${model.select(key,b.start)[1]} ${ico('right')}</button>
      </section>
      <section class="chart" id="mapArea" aria-label="River and road detail">
        <div id="canvas" role="group" tabindex="0" aria-label="River map. Use arrow keys to pan, plus or minus to zoom, or select a place in the list."><p class="map-state">Drawing the river…</p></div>
        <button id="frame" class="float top-left">Show ${b.mapped.length} pins</button>
        <div class="float map-tools"><button id="zoomIn" aria-label="Zoom in">+</button><button id="zoomOut" aria-label="Zoom out">−</button>
        <button id="layers" title="Map layers" aria-label="Map layers" aria-expanded="false">${ico('layers')}</button></div>
        <div class="float layer-options" id="layerOptions" hidden>
          <label><input id="showMarkers" type="checkbox" checked>Other places</label>
          <label ${b.station?'':'hidden'}><input id="showGauge" type="checkbox" checked>USGS gauge</label>
          ${b.changes.some(Boolean)||b.ends?'<span>× &nbsp; Approximate DNR boundary</span>':''}
          ${b.system||key==='boardman'?'<span>Light blue · Connecting streams</span>':''}
          ${b.sibling?'<span>Light blue · Other Black River branch</span>':''}
          ${b.walk?'<span>Hollow dot · Walk-in approach</span>':''}
          ${b.dispute?'<span>Dashed · Boundary under review</span>':''}
          <span>North is up · Arrows follow the current</span>
        </div>
        <a class="credit" href="#sources" id="mapSources">MI DNR · NHD · MI StreetMap</a>
      </section>
      <div class="river-panel" id="riverPanel">
        ${related.length?`<label class="water-choice">${b.system==='rifle'?'Rifle system':'Wolverine area'}
          <select id="waterChoice" aria-label="Choose a connected stream">${related.map(([k,r])=>`<option value="${k}" ${k===key?'selected':''}>${k==='rifle'?'Main stem':k==='sturgeon'?'Main stem':k==='sturgeon-west'?'West Branch':r.title}</option>`).join('')}</select></label>`:''}
        <nav class="river-nav" aria-label="Move along the river" ${b.mapped.length===1?'hidden':''}>
          <button id="up">${ico('left')}Upstream</button>
          <span id="ordinal"></span>
          <button id="down">Downstream${ico('right')}</button>
        </nav>
        <article id="stop">
          <div class="place-line"><h2 id="place" aria-live="polite" tabindex="-1">${esc(initial[1])}</h2>
            <button id="copy" title="Share this place" aria-label="Share this place">${ico('share')}</button></div>
          <div id="shareState" role="status"></div>
          <div id="fish" class="sub"></div>
          <p class="alert" id="advisory" hidden></p>
          <section id="tripOnMap" hidden aria-label="Today at this stretch"></section>
          ${root.TroutBox?'<button type="button" class="fb-map" data-fly-library aria-haspopup="dialog">My Fly Box</button>':''}
          <a id="map-notebook" href="/#my-water" class="field-map-water" aria-haspopup="dialog">My Water</a>
          <a href="/#riverYear" class="field-map-water" aria-haspopup="dialog">The river year</a>
          <section id="water" tabindex="-1" aria-label="Gauge observations"><p>Checking the gauge…</p></section>
          <section id="riverTemps" aria-label="River temperature sensors" hidden></section>
          ${b.compare?`<details id="gaugeCompare"><summary>${b.compare}</summary><div id="gaugeRows"></div></details>`:''}
          <section class="rule">
            <div class="topic">${ico('book')}<h3>Fishing rules</h3><label class="day" for="when"><span id="whenText"></span>
              <input aria-label="Fishing date" id="when" type="date"></label></div>
            <div id="ruleText" aria-live="polite"></div>
          </section>
          ${key==='boardman'?`<p class="alert">In Traverse City, fishing closes from the downstream side of Front Street Bridge to the upstream side of the pedestrian bridge while the weir is in place. ${ext('https://www.michigan.gov/dnr/managing-resources/fisheries/hatcheries/boardman-river-weir','DNR weir information')}</p>`:''}
          <section class="approach">
            <div class="topic">${ico('access')}<h3>${b.tributary?'Where it joins':'Access'}</h3><span class="uncertain">${b.tributary?'No access point':'Parking unverified'}</span></div>
            <p id="noteAccess"></p><div id="accessLinks" class="source-links"></div>
          </section>
          <details id="sources"><summary>Sources and map limits</summary>
            <p id="catalogYear"></p>
            ${b.caution?`<p class="alert">${b.caution} No boundary marker is shown there.</p>`:''}
            <p>Linework is approximate. Streets may be private or seasonal. The map shows no parcel boundaries, footpaths or confirmed parking locations.</p>
            <p>Michigan DNR · Institute for Fisheries Research · National Hydrography Dataset · Michigan StreetMap · USGS${root.TroutSystems?.branches[key]?' · Square marks indicate a junction or rule boundary, with no public entry implied.':b.reviewed?' · US Forest Service · DNR boating sites. Square pins mark rule references.':'.'}</p>
            <div class="source-links">${ext(links.lines,'DNR streams')} ${ext(links.roads,'Road data')} ${ext(links.orders,'Orders 200 and 210')}</div>
          </details>
          <nav aria-label="Other river maps">${Object.entries(model.branches).filter(([k,r])=>k!==key&&!r.tributary).map(([,r])=>
            `<a class="switch" href="${model.link(r.water)}">${r.title} ${ico('right')}</a>`).join('')}</nav>
          <nav class="publication-links" aria-label="Publication information"><a href="/about/">About the report</a><a href="/contact/">Contact &amp; corrections</a><a href="/editorial-policy/">Editorial standards</a><a href="/advertising/">Advertising &amp; affiliates</a><a href="/privacy.html">Privacy &amp; cookies</a><a href="/terms/">Terms of use</a></nav>
          <footer>Built by <a href="https://chrisizworski.com/chris-izworski/">Chris Izworski</a></footer>
        </article>
      </div>
    </div>
    <dialog id="picker" aria-labelledby="pickTitle">
      <div class="pick-top"><h2 id="pickTitle">${b.title}</h2><button id="closePick" aria-label="Close places">×</button></div>
      ${b.jumps?`<div class="jumps">${b.jumps.map(id=>`<button data-jump="${id}">${model.select(key,id)[1]}</button>`).join('')}</div>`:''}
      <input id="match" type="search" placeholder="Find a bridge or place" aria-label="Search places">
      <div class="pick-label">${b.mapped.length} mapped · Upstream to downstream${b.held?' · '+b.held.length+' under review':''}</div><div id="placeList"></div>
    </dialog>`;
  const get=async (name,ms=12000)=>{
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),ms);
    try{
      const res=await fetch(name,{signal:ctrl.signal});
      if(!res.ok)throw Error('Response unavailable');
      return await res.json();
    }finally{clearTimeout(timer);}
  };
  function compareStations(entries){
    const box=el('gaugeRows');
    if(!box)return;
    const now=Date.now(),current=date===today() && planner?.valid(tripData,now);
    const markup=refs.map(ref=>{
      const g=model.station(key,entries,ref.place);
      const trend=current && g?.flow>0 && root.TroutFlow?.trend(g.c.trace,
        {station:ref.station,flow:g.flow,flowAt:g.c.observationTimes.flow},now);
      const values=[[g?.flow,'cfs','flow'],[g?.temp,'°F','temp_c']]
        .filter(([value,,field])=>Number.isFinite(value) && (field!=='flow'||value>=0))
        .map(([value,unit,field])=>`<span>${value.toLocaleString('en-US')} ${unit} <small>${esc(E.stamp(g.c,field))}</small></span>`);
      return `<button data-gauge-place="${ref.place}"><strong>${ref.gauge}</strong>
        ${values.join('')||(observations==='pending'?'Checking…':'No current reading')}
        ${trend?'<span class="gauge-trend">'+esc(trend.short)+'</span>':''}<small>USGS ${ref.station} · View nearby place →</small></button>`;
    }).join('');
    const html=`<p>Upstream to downstream. Readings apply only at each station.</p>${markup}`;
    if(box.innerHTML!==html){
      const focused=box.contains(document.activeElement)?document.activeElement.dataset.gaugePlace:null;
      box.innerHTML=html;
      if(focused)box.querySelector('[data-gauge-place="'+focused+'"]')?.focus({preventScroll:true});
    }
  }
  function gaugePanel(force=false){
    if(!b.station && !b.sibling){
      el('water').classList.add('reference');
      el('water').innerHTML='<p class="remote">'+(b.tributary?'No local reading. Sterling measures the main Rifle River.':'No West Branch reading. The Wolverine gauge is on the main stem.')+'</p>';
      return;
    }
    if(b.sibling){
      const other=model.branches[b.sibling];
      el('water').classList.add('reference');
      el('water').innerHTML=`<a class="branch-swap" id="swapBranch" href="${model.link(other.water)}${follow?'':'&date='+date}">${key==='black-main'?'East Branch':'Main Branch'} · ${other.stops.length} places ${ico('right')}</a><p class="remote">No live USGS reading for this branch.</p>`;
      return;
    }
    if(place[0]==='bas-657'){
      station=null;stationSignature='';chart?.setStation(null);
      el('water').innerHTML='<p class="remote">No pond reading. The Wellston gauge measures the river below Tippy Dam.</p>';
      return;
    }
    const ref=model.reference(key,place[0]);
    const stationURL='https://waterdata.usgs.gov/monitoring-location/USGS-'+ref.station+'/';
    const row=registry.find(r=>r.id===ref.station);
    station=row?{...row,gauge:ref.gauge}:null;
    chart?.setStation(station);
    const entries=root.TroutMapData.assemble([],registry,reports);
    if(b.compare)compareStations(entries);
    const g=model.station(key,entries,place[0]);
    const flow=g?.flow!=null && g.flow>=0?g.flow:null,temp=g?.temp??null;
    const site=sites.find(s=>s.id===place[0]);
    const gap=station && Number.isFinite(site?.lat)?Math.hypot((site.lat-station.lat)*69.1,
      (site.lon-station.lon)*69.1*Math.cos((site.lat+station.lat)*Math.PI/360)):null;
    const distance=gap==null?'':gap<.1?'Within 0.1 mi':(gap<10?gap.toFixed(1):Math.round(gap))+' mi away';
    const signature=[ref.station,distance,flow,temp,observations,g?.median,g?.c?.stats?.sampleCount,registry.length].join('|');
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
      ${pct&&g?.c?.stats?.sampleCount?'<span class="flow-record">'+root.TroutFlow?.record({...g,sampleCount:g.c.stats.sampleCount})+'</span>':''}
      <div class="station-foot">${ext(stationURL,'USGS '+ref.station)}<span>${flow!=null||temp!=null?'Provisional · At the gauge only':'Station record'}</span>
      ${place[0]!==b.stationPlace && station && chart?'<button id="locateGauge">Locate</button>':''}</div>`;
    el('water').innerHTML=local
      ?`<div class="topic">${ico('gauge')}<h3>${ref.gauge} gauge</h3></div>${content}`
      :`<p class="remote">${distance?'Separate gauge · '+distance+' in a straight line':'No local reading at this listing.'}</p><details id="remoteStation" ${expanded?'open':''}><summary>USGS · ${ref.gauge}</summary>${content}</details>`;
    if(el('locateGauge'))el('locateGauge').onclick=()=>{
      el('showGauge').checked=true;chart?.layers(el('showMarkers').checked,true);
      chart?.centerGauge();el('canvas').focus({preventScroll:true});
    };
  }
  const boundary=()=>model.boundary(key,place[0]);
  const held=()=>b.held?.includes(place[0]);
  const highlight=()=>model.rules(key,side,date) && !(b.caution && side>0)?side:null;
  function tripPanel(){
    root.TroutMonitors?.show(date===today()&&!held()?key:'',method,false,tripData,place[0]);
    const box=el('tripOnMap');
    const notebook=el('map-notebook');
    // When a pin, side or date changes, discard the old plan first.
    notebook.href='/#my-water';
    const hide=()=>{box.hidden=true;box.textContent='';tripHTML='';};
    if(!planner||date!==today()||held()||side==null||b.tributary)return hide();
    const now=Date.now(),row=planner.assess(tripData,key,place[0],side,method,now);
    if(planner.places.some(p=>p.key===key&&p.id===place[0]&&p.side===side)){
      notebook.href='/?method='+encodeURIComponent(method)+'&plan='+encodeURIComponent(key+'/'+place[0])+'#my-water';
    }
    if(['closed','unknown','unmeasured','remote','access','review'].includes(row.state))return hide();
    if(row.state==='unavailable' && observations==='pending')return hide();
    const w=row.water;
    if(w && (!registry.some(r=>r.id===w.station)||!sites.length))return hide();
    const title=row.eligible?'How the river looks today':row.state==='gear'?'Check your tackle':'Before you make the drive';
    const h=row.hatch;
    const timing=h?'Possible '+h.name.toLowerCase()+' activity · '+h.period+' ET. ':'';
    const observed=w&&row.eligible?(w.flowAt===w.tempAt?planner.fullTime(w.flowAt):
      'Flow '+planner.fullTime(w.flowAt)+' · Temperature '+planner.fullTime(w.tempAt)):'';
    const trend=w?.trend?root.TroutFlow.figure(w):w?.flow>0?'<p class="sub">Flow trend unavailable. '+root.TroutFlow.record(w)+'</p>':'';
    const temp=row.window&&!w.thermal?'':root.TroutTemperature?.details(w)||'';
    const other=planner.otherRiver(tripData,row,now);
    const backup=other?`<a class="temp-other" href="${esc(other.link+(method==='any'?'':'&method='+method))}">${row.window?.postpone?'Compare':'If leaving now, try'} ${esc(other.title)} · ${esc(other.place)} (${other.water.temp}°F) →</a>`:'';
    const planStop=planner.places.find(p=>p.key===key&&p.id===place[0]&&p.side===side);
    const driveLink=planStop?'<a style="display:inline-flex;align-items:center;min-height:44px;font-weight:600;text-decoration:underline" href="/?fish='+encodeURIComponent(key)+'&amp;method='+encodeURIComponent(method)+'&amp;plan='+encodeURIComponent(key+'/'+place[0])+'#my-water">Will I get an hour in? Check My Water →</a>':'';
    const summary=row.eligible?`${root.TroutTemperature?.verdict(row)||''}
      ${driveLink}
      ${root.TroutFlies?.placeholder(row)||''}
      ${root.TroutWeather?.details(row)||''}
      <p>${w.temp}°F · ${w.flow.toLocaleString('en-US')} cfs · ${esc(w.gauge)}</p>
      ${temp}${trend}
      ${row.window?.postpone?'':'<p>'+(!row.window||w.trend?.note||!row.normal?row.reason+' ':'')+esc(timing+planner.tactic(row))+'</p>'}
      <div class="sub">${esc(observed)}</div>`:
      (row.observation?'<p class="trip-observed">'+esc(row.observation)+'</p><p><b>No fishing window.</b> ':'<p>')+
        esc(row.reason)+'</p>'+(row.observation?'<section class="field-check" aria-label="Local conditions and checks"></section>':'')+
        (w?.thermal?'<p>'+w.temp+'°F · '+esc(planner.fullTime(w.tempAt))+'</p>':'')+temp+
        (w?.trend?'<p>'+esc(w.gauge)+' · '+w.flow.toLocaleString('en-US')+' cfs · '+esc(planner.fullTime(w.flowAt))+'</p>':'')+trend;
    const html=`<strong>${title}${method==='any'?'':' · '+planner.methods[method]}</strong>${summary}${row.eligible?'':driveLink}${backup}<a href="${comparison}">See how the other rivers look →</a>`;
    // Keep the gauge readings open and preserve keyboard focus on a minute tick.
    if(tripHTML!==html){box.innerHTML=html;tripHTML=html;}
    box.hidden=false;
    root.TroutFlies?.mount(box.querySelector('.fly-box'),row,tripData,place[0],side);
    if(row.observation)root.TroutField?.mount(box.querySelector('.field-check'),{
      station:w.station,water:w,key,method,place:place[0],data:tripData,allowHatch:true});
  }
  function rulePanel(){
    tripPanel();
    const when=el('when');
    when.value=date;
    el('whenText').textContent=(date===today()?'Today · ':'')+dateLabel(date)+' ▾';
    const canRead=!!model.rules(key,0,date),r=model.rules(key,side,date),choice=boundary();
    const instructions=choice?`<p class="which">Which side of ${choice.name} will you fish?</p>
      ${choice.caution?`<p class="alert">${choice.caution}</p>`:''}
      <div class="sides">${(choice.center!=null?['Above zone','Within 300 ft','Below zone']:['Upstream','Downstream']).map((name,i)=>{
        const value=choice.center!=null?[choice.up,choice.center,choice.down][i]:i?choice.down:choice.up;
        return `<button data-side="${value}" aria-pressed="${side===value}">${name}</button>`;
      }).join('')}</div>`:'';
    const fallback=side!==null?`${b.segments[side]} · No reviewed rules for this stretch. Check the current DNR guide.`:
      choice?(key==='north-branch'?'The listing and the official boundary have different coordinates. Confirm your side on the DNR map.':'Confirm the boundary on the DNR map before fishing.'):
      'This location needs a reach check. Use the DNR map to identify the water.';
    const info=!canRead?'<p class="alert">No reviewed rules for this date. Check the current DNR guide.</p>':
      held()?'<p class="alert">Location under review. Confirm the fishing reach with the DNR.</p>':
      instructions+(r?`<p class="reach-name">${r.reach} · ${r.label}</p>
        <p class="rule-line">${r.headline}</p>
        <p>${r.period??(r.fishing?(r.seasonal?'Within trout season. ':'Year-round fishing. '):'')}${r.note}</p>
        ${r.tackle?`<p>${r.tackle}</p>`:''}
        ${r.hook?`<p class="alert">August 1 – November 15 · Special hook and lure limits apply. ${ext(links.gear,'See the DNR diagrams on page 8')}.</p>`:''}`:
        choice?.caution?'':`<p class="alert">${fallback}</p>`);
    const dateNote=follow?'':'<p class="date-note">The date changes the rules only. Gauge readings keep their observation times.</p>';
    el('ruleText').innerHTML=dateNote+info+`<div class="source-links">${ext(links.regulations,'DNR guide')} ${ext(links.map,'Rule map')} ${ext(links.orders,'Orders')}</div>
      <div class="sub">${canRead?'Reviewed '+dateLabel(b.reviewed||(b.file?model.reviewed:'2026-12-17'))+' · Check current orders for exceptions.':'The reviewed guide covers Apr 1, 2026 – Mar 31, 2027.'}</div>`;
    chart?.reach(highlight());
  }
  function details(){
    const record=sites.find(p=>p.id===place[0]);
    const species={brook:'Brook trout',brown:'Brown trout',rainbow:'Rainbow trout',steelhead:'Steelhead'};
    const id=place[0],agency=record?.source;
    const src=root.TroutWest?.source(record)||'Trout Trails';
    const info=root.TroutSystems?.places.get(id)||root.TroutNorth?.places.get(id);
    const warning=info?.warning||(info?.walk?'Walk-in approach. The pin marks the start of a walk to the river.':root.TroutWest?.warning(record)||'');
    el('advisory').hidden=!warning;
    el('advisory').textContent=warning;
    el('fish').textContent=record?[record.c+' County',...(agency?[src]:record.s.map(k=>species[k]).filter(Boolean))].join(' · '):'';
    const reviewed=dateLabel(b.reviewed||(b.file?model.reviewed:'2026-12-17'));
    el('catalogYear').textContent=!record?'Place record unavailable.':(agency?src+' · '+id+'. ':
      `Trout Trails #${id} · ${record.year||'Year unavailable'}. Catalog notes and species are historical. `)+
      `Reviewed ${reviewed}. Observation times appear with the readings.`;
    const origin=record?.url?ext(record.url,'Forest Service notice'):agency==='launch'?ext(links.launch,'DNR boating'):
      agency==='rule'?ext(links.map,'DNR map'):typeof id==='number'?ext(links.trails,'Trout Trails'):'';
    const guide=root.TroutNorth?.links[id];
    el('accessLinks').innerHTML=`${origin} ${guide?ext(...guide):''}
      ${key==='rifle'?ext('https://www.michigan.gov/recsearch/parks/rifleriver','DNR park map and notices'):''}
      ${b.tributary && key!=='rifle-west'?`<a href="/stream/${key}-creek-michigan.html">${b.title} guide</a>`:''}
      ${b.sibling?ext('https://www.upperblack.org/index.php/homepage/ubrc-access-navigation-tool','Upper Black River Council'):''} ${ext(links.contact,'Contact DNR')}
      ${id===247?ext(links.bridge,'County bridge record'):''}
      ${id===206?ext(links.camp,'DNR campground'):''}
      ${[174,175,'bas-657','bas-659'].includes(id)?ext(links.park,'Tippy Dam park'):''}
      ${key==='pere-marquette'?ext(links.permit,'Boat permits'):''}
      ${key==='little-manistee'?ext(links.weir,'DNR weir'):''}
      ${held()?'':'<a href="/map.html?site='+id+'">Street map</a>'}`;
  }
  function render(forceFocus){
    const [id,name,,note]=place;
    const index=b.mapped.indexOf(place);
    document.title=name+' · '+b.title+' | Michigan Trout Report | Chris Izworski';
    el('place').textContent=name;
    el('ordinal').textContent=held()?'Under review':(index+1)+' of '+b.mapped.length;
    el('up').disabled=index<=0;
    el('down').disabled=index<0 || index===b.mapped.length-1;
    el('hold').hidden=!held();
    el('mapArea').hidden=!!held();
    el('water').hidden=!!held();
    el('noteAccess').textContent=note;
    details();
    el('shareState').textContent='';
    gaugePanel(true);
    chart?.select(id,highlight());
    rulePanel();
    if(el('gaugeCompare'))el('gaugeCompare').open=false;
    el('riverPanel').scrollTop=0;
    if(forceFocus)el('place').focus({preventScroll:true});
  }
  function writeURL(push){
    if(location.protocol==='file:')return;
    const url=new URL(location.href);
    url.hash='';url.searchParams.set('site',place[0]);
    if(boundary() && side!=null && side!==boundary().center)url.searchParams.set('side',side===boundary().up?'up':'down');else url.searchParams.delete('side');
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
    if(boundary())side=p.get('side')==='up'?boundary().up:p.get('side')==='down'?boundary().down:(boundary().center??null);
    const test=p.get('date');
    follow=!test;
    date=test && /^\d{4}-\d{2}-\d{2}$/.test(test) && !isNaN(Date.parse(test)) && new Date(test).toISOString().slice(0,10)===test?test:today();
    render(false);
  }
  function list(){
    const fold=x=>String(x??'').toLowerCase().replace(/[^a-z0-9]/g,'');
    const term=fold(el('match').value);
    const buttons=group=>group.map(([id,name,reach])=>{
      const i=b.mapped.findIndex(r=>r[0]===id);
      const alias=key==='black-main'?'Upper Black Main Branch':key==='black-east'?'Upper Black East Branch':
        key==='north-branch'?'Lovells':key==='south-branch' && (reach>0||b.choices[id])?'Mason Tract':
        key==='main-stem' && (reach===2||[252,261,262].includes(id))?'Holy Water Holy Waters':'';
      const alt={87:'Agnes Andreae',92:'VanCampen Helmers',94:'Meadows',96:'Vanderbilt',156:'Croton Dam',165:'Newaygo',250:'Pollak',261:'Knight Tract',273:'Evans Road McKinley Bridge',276:'River Dune Loop',291:'F 4001'};
      const row=sites.find(p=>p.id===id);
      if(term && ![id,name,b.title,row?.n,row?.c,root.TroutSystems?.places.get(id)?.aliases,alias,alt[id],b.segments[reach]].some(v=>fold(v).includes(term)))return '';
      return `<button data-place="${id}" aria-current="${id===place[0]}"><span>${i<0?'–':String(i+1).padStart(2,'0')}</span>${name}${id===place[0]?'<small>Selected</small>':ico('right')}</button>`;
    }).join('');
    const review=buttons(b.stops.filter(s=>b.held?.includes(s[0])));
    const html=buttons(b.mapped)+(review?'<h3 class="pick-label">Location under review · No pins</h3>'+review:'');
    el('placeList').innerHTML=html||'<p>No matches on this river. <a href="/map.html">Search statewide</a></p>';
  }
  function mapFallback(){
    el('canvas').innerHTML='<p class="map-state">River drawing unavailable. Use the place list or upstream and downstream controls.</p>';
    el('frame').hidden=true;
    document.querySelector('.map-tools').hidden=true;
  }
  function initChart(){
    if(geography?.lines?.length!==b.classes.length || !sites.length || !root.TroutRiverChart){mapFallback();return;}
    try{
      chart=root.TroutRiverChart.create(el('canvas'),geography,b,sites.filter(p=>p.locationStatus==='catalog'),station,pick);
      chart.select(place[0],highlight());
      gaugePanel(true);
    }catch{mapFallback();}
  }
  function changeRiver(e){
    const next=model.branches[e.target.value];
    if(next){
      e.target.value=key;
      location.href=model.link(next.water)+(!follow?'&date='+date:'');
    }
  }
  el('riverChoice').onchange=changeRiver;
  if(el('waterChoice'))el('waterChoice').onchange=changeRiver;
  el('returnMap').onclick=()=>pick(b.start);
  el('browse').onclick=()=>{el('match').value='';list();el('picker').showModal();el('placeList').scrollTop=0;el('match').focus();};
  el('closePick').onclick=()=>el('picker').close();
  el('match').oninput=list;
  for(const btn of el('picker').querySelectorAll('[data-jump]'))btn.onclick=()=>{el('picker').close();pick(btn.dataset.jump);};
  el('placeList').onclick=e=>{
    const btn=e.target.closest('[data-place]');if(!btn)return;
    el('picker').close();pick(btn.dataset.place);
  };
  el('up').onclick=()=>pick(b.mapped[b.mapped.indexOf(place)-1]?.[0]);
  el('down').onclick=()=>pick(b.mapped[b.mapped.indexOf(place)+1]?.[0]);
  if(el('gaugeRows'))el('gaugeRows').onclick=e=>{
    const button=e.target.closest('[data-gauge-place]');
    if(button)pick(button.dataset.gaugePlace);
  };
  el('ruleText').onclick=e=>{
    const btn=e.target.closest('[data-side]');if(!btn)return;
    side=Number(btn.dataset.side);writeURL(false);rulePanel();
    el('ruleText').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  };
  el('when').onchange=e=>{
    date=e.target.value||today();follow=date===today();writeURL(false);rulePanel();if(b.sibling||b.compare)gaugePanel();
  };
  el('when').onclick=e=>{try{e.target.showPicker?.();}catch{}};
  el('layers').onclick=()=>{
    const p=el('layerOptions');p.hidden=!p.hidden;el('layers').setAttribute('aria-expanded',String(!p.hidden));
  };
  el('layerOptions').onchange=()=>chart?.layers(el('showMarkers').checked,el('showGauge').checked);
  el('mapSources').onclick=e=>{e.preventDefault();el('sources').open=true;el('sources').scrollIntoView({block:'nearest'});};
  el('copy').onclick=async()=>{
    const url=new URL(model.link(b.water,place[0]),'https://michigantroutreport.com');
    if(boundary() && side!=null && side!==boundary().center)url.searchParams.set('side',side===boundary().up?'up':'down');
    if(!follow)url.searchParams.set('date',date);
    try{
      if(navigator.share)await navigator.share({title:document.title,url:url.href});
      else {await navigator.clipboard.writeText(url.href);el('shareState').textContent='Link copied.';}
    }catch(e){if(e.name!=='AbortError')el('shareState').innerHTML=`<input aria-label="Copy link" readonly value="${esc(url.href)}">`;}
  };
  window.addEventListener('popstate',restore);
  window.addEventListener('keydown',e=>{if(e.key==='Escape' && !el('layerOptions').hidden)el('layers').click();});
  restore();
  const loadedSites=get('/trout-access-points.json?v=20261219-3').then(rows=>{
    rows=rows.concat(root.TroutWestPlaces||[],root.TroutSystemPlaces||[]);
    const subset=b.stops.map(([id])=>rows.find(p=>p.id===id && p.waterId===b.water));
    if(!subset.every(p=>p && (b.held?.includes(p.id)?p.locationStatus==='review' && p.lat==null && p.lon==null:
      p.locationStatus==='catalog' && Number.isFinite(p.lat) && Number.isFinite(p.lon))))throw Error('Missing locations');
    sites=subset;
    details();gaugePanel();tripPanel();
  }).catch(()=>{sites=[];});
  const loadedStations=!refs.length?Promise.resolve():get('/trout-stations.json?v=20261219-3').then(rows=>{
    registry=rows.filter(s=>refs.some(ref=>ref.station===s.id && s.rivers.includes(ref.river||b.river))
      && Number.isFinite(s.lat) && Number.isFinite(s.lon));
  }).catch(()=>{registry=[];}).finally(()=>{gaugePanel();tripPanel();});
  const geo=get('/'+(b.file||'trout-corridors.json')+'?v=20261219-3').then(rows=>{geography=model.geography(key,rows);}).catch(()=>{geography=null;});
  Promise.all([loadedSites,loadedStations,geo]).then(initChart);
  async function loadReports(){
    tripData=await planner?.load();
    if(tripData)return tripData.rivers;
    // Keep the dated daily gauge panel available without reviving a pick.
    const daily=await get('/api/generate',25000);
    return daily?.success && Array.isArray(daily.rivers)?daily.rivers:[];
  }
  if(refs.length)loadReports().then(rows=>{
    reports=rows.filter(r=>reportIds.has(r.id));
  }).catch(()=>{reports=[];}).finally(()=>{observations='done';gaugePanel();tripPanel();});
  E?.watch(()=>{
    if(lastDay!==today()){lastDay=today();if(follow)date=lastDay;rulePanel();if(b.sibling)gaugePanel();}
    if(refs.length){gaugePanel();tripPanel();}
  });
})(globalThis);
