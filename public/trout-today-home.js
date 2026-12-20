(function(root){
  'use strict';
  const T=root.TroutToday,M=root.TroutReaches;
  const el=id=>document.getElementById(id);
  const status=el('tripStatus'),lead=el('tripLead'),compare=el('tripCompare'),more=el('tripMore');
  const river=el('tripRiver'),gear=el('tripMethod'),refresh=el('tripRefresh');
  const esc=x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
  const clock=new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',hour:'numeric',minute:'2-digit'});
  const time=t=>clock.format(new Date(t));
  const fullTime=T?.fullTime;
  const dateTitle=now=>new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',weekday:'long',month:'short',day:'numeric'}).format(now);
  const guide='https://www.michigan.gov/dnr/things-to-do/fishing/fishing-regulations';
  const dnr='<a href="'+guide+'">DNR guide</a>';
  if(!T||!M||!T.places.length){status.textContent='The comparison could not load. Browse the statewide report below.';return;}
  const titles=new Map(T.places.map(p=>[p.key,p.title]));
  for(const [k,name] of [...titles].sort((a,b)=>a[1].localeCompare(b[1])))river.add(new Option(name,k));
  for(const [k,name] of Object.entries(T.methods))gear.add(new Option(name,k));
  const params=new URLSearchParams(location.search);
  if(titles.has(params.get('fish')))river.value=params.get('fish');
  if(Object.hasOwn(T.methods,params.get('method')))gear.value=params.get('method');
  document.querySelector('.trip-filters').hidden=false;
  refresh.hidden=false;
  // Keep a direct sensor link in place while the USGS comparison loads.
  if(location.hash==='#riverTemps')document.querySelector('.trip-layout').before(el('riverTemps'));
  let data=null,busy=false,selection=null,stamp='';
  const mapLink=p=>esc(p.link+(gear.value==='any'?'':'&method='+gear.value));
  const station=g=>'<a href="https://waterdata.usgs.gov/monitoring-location/USGS-'+g.station+'/">USGS '+g.station+'</a>';
  function timing(row){
    const h=row.hatch;
    return h?'<strong>Possible hatch · '+esc(h.name)+' · '+esc(h.period)+' ET.</strong> ':
      '<strong>No clear hatch to count on today.</strong> ';
  }
  function advice(row,other){
    if(row.window?.postpone)return '';
    const {water:w}=row;
    const relative=other&&w.temp-other.water.temp;
    const otherStation=other?other.water.gauge.toLowerCase().startsWith('near ')?
      'on the '+other.title+' near '+other.water.gauge.slice(5).split(' · ')[0]:'at '+other.place:'';
    const difference=relative>0 && w.temp<52?'Water here is '+fmt(relative)+'°F warmer than '+esc(otherStation)+'.':'';
    const reason=!row.window||w.trend?.note||!row.normal?row.reason:difference;
    return (reason?'<p class="trip-difference">'+reason+'</p>':'')+
      '<p class="trip-hatch">'+timing(row)+esc(T.tactic(row))+'</p>';
  }
  function strip(w){
    const start=Math.max(0,Math.min(w.low,w.flow,w.median*.70)*.91);
    const end=Math.max(w.high,w.flow,w.median*1.30)*1.07;
    const position=n=>((n-start)/(end-start)*100).toFixed(2)+'%';
    return `<div class="trip-track" aria-hidden="true">
      <i style="left:${position(w.low)};width:${position(start+w.high-w.low)}"></i>
      <b style="left:${position(w.median)}"></b><span style="left:${position(w.flow)}"></span>
    </div>`;
  }
  function rules(r){
    const note=r.rule;
    const release=['release','pmRelease'].includes(note.kind)?' · Release your catch':
      note.note.startsWith('Release brook')||(!note.season && ['flies','lures7','lures10','type4','type4one','littleFlies','littleAbove','littleBelow'].includes(note.kind))?
      ' · Release brook and brown trout':'';
    return `<p class="trip-rule"><strong>${esc(note.headline)}</strong>${release}
      ${note.hook?' · Special hook limits apply':''} · ${dnr}</p>`;
  }
  function backup(row,now){
    const p=T.otherRiver(data,row,now);
    if(!p)return '';
    return `<a class="temp-other" href="${mapLink(p)}">${row.window?.postpone?'Compare':'If leaving now, try'} ${esc(p.title)} · ${esc(p.place)} (${p.water.temp}°F) →</a>`;
  }
  function early(p,now){
    const span=root.TroutDrive?.limits(p,now);
    const clockLine=span?'<span class="mw-clock">'+(p.window.start===0?'Now':time(span.start))+' – '+time(span.end)+' ET</span>':'';
    return '<div class="mw-tools">'+clockLine+'<a href="'+mapLink(p)+'">Map &amp; rules</a>'+
      (root.TroutDrive?.prompt(p)||'')+'</div>';
  }
  function primary(row,other,first,now){
    const w=row.water;
    const pct=!row.pct?'At median':Math.abs(row.pct)+'% '+(row.pct>0?'above':'below')+' median';
    const same=w.flowAt===w.tempAt;
    const crossDay=M.day(Date.parse(w.flowAt))!==M.day(Date.parse(w.tempAt));
    const measuredAt=t=>crossDay?fullTime(t):time(t)+' ET';
    return `<article class="trip-result">
      <div class="trip-kicker">${first&&row.window?.start!=null?'First choice':'On the water'} · ${esc(row.place)}</div>
      <h3 id="tripName" tabindex="-1">${esc(row.title)}</h3>
      <p class="trip-reach">${esc(row.rule.reach)} · ${esc(row.rule.headline)}</p>
      ${root.TroutTemperature?.verdict(row)||''}
      ${early(row,now)}
      ${root.TroutFlies?.placeholder(row)||''}
      ${root.TroutWeather?.details(row)||''}
      <div class="trip-water">
        <div><span>Water temperature</span><strong>${w.temp}°F</strong>${same?'':'<small>'+measuredAt(w.tempAt)+'</small>'}</div>
        <div><span>Flow · ${pct}</span><strong>${fmt(w.flow)} <small>cfs</small></strong>${same?'':'<small>'+measuredAt(w.flowAt)+'</small>'}</div>
      </div>
      ${w.thermal?root.TroutTemperature.details(w):''}
      ${w.trend?root.TroutFlow.figure(w):`${strip(w)}
      <div class="trip-scale"><span>Usual ${fmt(w.low)}–${fmt(w.high)} cfs</span><span>Median ${fmt(w.median)} cfs</span></div>
      <span class="flow-record">${root.TroutFlow.record(w)}</span>
      <div class="trip-note">Flow trend unavailable. We need six hours of consecutive readings and a recent update.</div>`}
      <div class="trip-stamp">${station(w)} · ${esc(w.gauge)}${same?' · '+fullTime(w.flowAt):crossDay?'':' · '+fullTime(w.flowAt).split(',')[0]}</div>
      ${rules(row)}
      <div class="trip-action"><a class="trip-go" href="${mapLink(row)}">Map &amp; rules at ${esc(row.place)} →</a></div>
      ${backup(row,now)}
      ${advice(row,other)}
      <p class="trip-note">This reading belongs to one stretch. Check access and posted rules where you put in.</p>
    </article>`;
  }
  function alternative(p,best){
    const w=p.water;
    return `<button type="button" class="trip-alt" data-select="${esc(p.id)}">
      <span><strong>${esc(p.title)}</strong>${esc(p.place)}<em>${esc(p.window?.title)}</em>${esc(p.window?.reason)}</span>
      <span><b>${best&&p.window?.start!=null?'First choice · ':''}${w.temp}°F · ${fmt(w.flow)} cfs</b>${esc(w.thermal?.short||'Temperature trend unavailable')}<br>Flow · ${esc(w.trend?.short||'Trend unavailable')}</span>
    </button>`;
  }
  function partial(p){
    const w=p.water;
    const times=[w.trend?'Flow '+fullTime(w.flowAt):'',w.thermal?'Water '+fullTime(w.tempAt):''].filter(Boolean);
    return '<div class="trip-empty"><div class="trip-kicker">At the gauge · '+esc(p.place)+'</div>'+
      '<h3>'+esc(p.title)+'</h3><p class="trip-observed">'+esc(p.observation)+'</p>'+
      '<p class="temp-call" data-window="check"><b>No fishing window.</b> '+esc(p.reason)+'</p>'+
      '<div class="mw-tools">'+(root.TroutDrive?.prompt(p)||'')+'</div>'+
      '<section class="field-check" aria-label="Local conditions and checks"></section>'+
      (w.thermal?root.TroutTemperature.details(w):'')+(w.trend?root.TroutFlow.figure(w):'')+
      '<div class="trip-stamp">'+station(w)+' · '+times.join(' · ')+'</div>'+rules(p)+
      '<p><a href="'+mapLink(p)+'">Map &amp; rules at '+esc(p.place)+' →</a></p>'+
      '<button class="trip-go" type="button" data-reset>Compare all waters and methods</button></div>';
  }
  function skipped(p){
    const w=p.water;
    const t=w?.trend;
    const changes=t?[t.short,t.recentTurn?t.sixText+' in 6h':'',t.day!=null?t.dayText+' in 24h':'']:[w?.flow>0?'Trend unavailable':''];
    const detail=[w?.flow!=null?fmt(w.flow)+' cfs':'',w?.temp!=null?w.temp+'°F':'',w?.median!=null?'Median '+fmt(w.median)+' cfs':'',
      root.TroutFlow.record(w),w?.thermal?'Water '+w.thermal.short:'',changes[0]?'Flow '+changes.filter(Boolean).join(' · '):''].filter(Boolean).join(' · ');
    const summary=p.rule?.fishing && !['review','gear','unknown'].includes(p.state)?esc(p.rule.headline)+' · ':'';
    return `<li data-reason="${p.state}"><a href="${mapLink(p)}">${esc(p.title)} · ${esc(p.place)} →</a>
      <p>${summary}${esc(p.reason)}</p>${!detail?'':'<small>'+detail+' · '+station(w)+' · '+fullTime(w.flowAt||w.tempAt)+(w.flowAt&&w.tempAt&&w.flowAt!==w.tempAt?' · Temp '+fullTime(w.tempAt):'')+'</small>'}</li>`;
  }
  // Do not replace focused controls on a minute tick with unchanged content.
  const last=new WeakMap();
  function replace(box,html){
    if(last.get(box)===html)return;
    last.set(box,html);box.innerHTML=html;
  }
  let initialColumn=location.hash==='#riverYear';
  function render(force=false){
    const now=Date.now();
    const version=[Math.floor(now/60000),M.day(now),gear.value,river.value,selection,T.valid(data,now)].join('|');
    if(!force&&version===stamp)return;
    stamp=version;
    const links=el('tempLinks');
    links.hidden=river.value!=='all';
    if(!links.hidden)for(const a of links.querySelectorAll('a')){
      const url=new URL(a.href);
      if(gear.value==='any')url.searchParams.delete('method');else url.searchParams.set('method',gear.value);
      a.href=url.href;
    }
    root.TroutMonitors?.show(river.value,gear.value,false,data);
    el('tripDay').textContent=dateTitle(now)+' · Eastern time';
    const rows=T.compare(data,{now,water:river.value,method:gear.value});
    const good=rows.filter(r=>r.eligible),rest=rows.filter(r=>!r.eligible);
    const chosen=good.find(r=>String(r.id)===selection);
    if(!chosen)selection=null;
    const main=chosen||good[0];
    const alternatives=good.filter(p=>p!==main);
    const problem=T.coverage(data,now),valid=!problem;
    const timed=good.filter(p=>p.window?.start!=null).length;
    const label=(timed?timed+(timed===1?' fishing window':' fishing windows'):'No clear time to go')+' · '+rows.length+(rows.length===1?' stretch':' stretches');
    const current=valid?' · Checked '+time(data.checkedAt)+' ET':'';
    const ruleWindow=M.day(now)>=M.start&&M.day(now)<=M.end;
    let statusText=label+current;
    if(!ruleWindow)statusText='Picks paused. Check the current DNR guide for today’s rules.';
    else if(!valid)statusText=busy?'Checking the latest USGS readings…':problem;
    else if(!good.length)statusText='No stretch meets all the checks'+current+'.';
    const excluded=river.value==='all'?null:rest.find(p=>['hot','warm','warming','cold'].includes(p.state));
    const observed=river.value!=='all'&&!excluded&&rest.find(p=>p.observation);
    const checks=rest.filter(p=>p.observation&&(main||p!==observed));
    const partialLinks=el('fieldLinks');
    partialLinks.hidden=!checks.length;
    replace(partialLinks,checks.length?'<b>More gauge reports</b><span>A few readings, still too little to pick an hour</span><div>'+
      checks.map(p=>'<a href="'+mapLink(p)+'">'+esc(p.title)+' · '+esc(p.place)+' →</a>').join('')+'</div>':'');
    if(!main&&observed&&valid)statusText='Gauge report only'+current+'.';
    if(status.textContent!==statusText)status.textContent=statusText;
    const html=main?primary(main,alternatives[0],main===good[0],now):observed?partial(observed):
      `<div class="trip-empty"><h3>${river.value==='all'?'Check before you go':esc(titles.get(river.value))}</h3>
       <p>${!ruleWindow?'The reviewed dates have ended.':!valid?'No current recommendation is available.':
       excluded?esc(excluded.place)+' · '+esc(excluded.reason):'See the conditions and rules for each stretch below.'} ${dnr}</p>
       ${excluded?.water.thermal?'<div class="trip-stamp">'+station(excluded.water)+' · '+fullTime(excluded.water.tempAt)+'</div>'+root.TroutTemperature.details(excluded.water):''}
       ${excluded?backup(excluded,now):''}
       ${river.value==='all'&&gear.value==='any'?'<a class="trip-go" href="/map.html">Browse the stream map →</a>':'<button class="trip-go" type="button" data-reset>Compare all waters and methods</button>'}</div>`;
    replace(lead,html);
    if(main)root.TroutFlies?.mount(lead.querySelector('.fly-box'),main,data,main.id,main.side);
    if(!main&&observed)root.TroutField?.mount(lead.querySelector('.field-check'),{
      station:observed.water.station,water:observed.water,key:observed.key,method:gear.value,
      place:observed.id,data,allowHatch:true});
    root.TroutDrive?.update(data,gear.value,main||observed||excluded||rest[0],busy);
    const moreHtml=alternatives.length?'<h3>Other stretches to consider</h3>'+alternatives.map(p=>alternative(p,p===good[0])).join('')+
      '<p class="trip-note">Pick a stretch to see how the water’s changed, what might hatch and which rules apply.</p>':'';
    replace(compare,moreHtml);
    compare.hidden=!moreHtml;
    const skippedHtml='<ul>'+rest.map(skipped).join('')+'</ul>';
    replace(el('tripOthers'),skippedHtml);
    more.hidden=!rest.length;
    el('tripMoreLabel').textContent='Why '+rest.length+(rest.length===1?' stretch wasn’t picked':' stretches weren’t picked');
    if(!main && rest.length<=6)more.open=true;
    if(initialColumn&&!busy){
      initialColumn=false;
      if(location.hash==='#riverYear')el('riverYear').scrollIntoView();
    }
  }
  function change(){
    selection=null;more.open=false;
    const url=new URL(location.href);
    if(url.hash==='#riverTemps')url.hash='today';
    for(const [key,value,fallback] of [['fish',river.value,'all'],['method',gear.value,'any']]){
      if(value===fallback)url.searchParams.delete(key);else url.searchParams.set(key,value);
    }
    history.replaceState(null,'',url);
    render(true);
  }
  async function load(){
    if(busy)return;
    root.TroutMonitors?.show(river.value,gear.value,true,data);
    busy=true;
    el('today').setAttribute('aria-busy','true');
    status.textContent='Checking the gauges, the forecast and today’s rules…';
    refresh.disabled=true;refresh.textContent='Checking…';
    root.TroutDrive?.update(data,gear.value,null,true);
    data=await T.load();
    busy=false;el('today').removeAttribute('aria-busy');refresh.disabled=false;refresh.textContent='Check the water again';
    render(true);
  }
  river.onchange=gear.onchange=change;
  lead.onclick=e=>{if(e.target.closest('[data-reset]')){river.value='all';gear.value='any';change();river.focus();}};
  compare.onclick=e=>{
    const btn=e.target.closest('[data-select]');if(!btn)return;
    selection=btn.dataset.select;render(true);
    el('tripName')?.focus({preventScroll:true});
    if(innerWidth<800)lead.scrollIntoView({block:'start'});
  };
  refresh.onclick=load;
  el('tripDay').textContent=dateTitle(Date.now())+' · Eastern time';
  root.TroutObservationEvidence.watch(()=>{if(!busy)render();});
  load();
})(globalThis);
