// My Water measures the part of an existing forecast window left after travel.
// It cannot issue a new fishing recommendation or change a river's score.
(function(root){
  'use strict';
  const T=root.TroutToday;
  if(!T?.places.length)return;
  const MIN=60000,H=60*MIN;
  const dates={timeZone:'America/Detroit'};
  const clock=new Intl.DateTimeFormat('en-US',{...dates,hour:'numeric',minute:'2-digit'});
  const dayClock=new Intl.DateTimeFormat('en-US',{...dates,hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
  const time=t=>clock.format(t).toLowerCase().replace(':00 ',' ').replace(/\s+/g,' ');
  const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:1});
  const duration=m=>m<60?m+' min':Math.floor(m/60)+' hr'+(m%60?' '+m%60+' min':'');
  const trips=[0,10,15,20,30,40,45,60,75,90,105,120,150,180,210,240];
  const key=p=>p.key+'/'+p.id;
  const stops=new Map(T.places.map(p=>[key(p),p]));
  const storageKey='mtr.myWater.v1';
  const safe=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function limits(row,now){
    const w=row?.water,v=row?.window,h=w?.forecast?.hours;
    if(!row?.eligible||!row.rule?.fishing||!w?.thermal||!w.trend||w.trend.penalty||
      !Number.isFinite(w.temp)||!Number.isFinite(w.flow)||w.temp<38||w.temp>=64.5||
      !v||v.postpone||!Number.isInteger(v.start)||!Number.isInteger(v.end)||v.end<=v.start||
      !(v.kind==='go'&&v.start===0||v.kind==='later'&&v.start>0)||
      !h?.[v.end-1]||!Number.isFinite(now))return null;
    for(const at of [w.tempAt,w.flowAt]){
      const age=now-Date.parse(at);
      if(!(age>=0&&age<=2*H))return null;
    }
    const base=Math.floor(now/H)*H;
    for(let i=0;i<v.end;i++){
      if(Date.parse(h[i]?.at)!==base+i*H||['heavy','thunder','ice'].includes(h[i].type))return null;
    }
    const {sunriseMin,sunsetMin}=w.thermal.light||{};
    const [hour,minute]=dayClock.format(now).split(':').map(Number);
    if(!Number.isInteger(sunriseMin)||!Number.isInteger(sunsetMin)||sunriseMin<0||
       sunsetMin>1440||hour*60+minute<sunriseMin)return null;
    // Work in absolute time and on the gauge's own local day. A selected
    // two-hour forecast block often has much less than two hours remaining.
    const set=base+(sunsetMin-60*hour)*MIN;
    const start=Math.max(now,base+v.start*H);
    const end=Math.min(base+v.end*H,set);
    return end>start?{start,end}:null;
  }
  function compute(row,minutes,now){
    const bounds=limits(row,now);
    if(!bounds)return {kind:'hold'};
    if(row.water.temp>=61&&minutes>0)return {kind:'warm'};
    if(!trips.includes(minutes))return {...bounds,kind:'unknown'};
    const arrival=now+minutes*MIN;
    const from=Math.max(arrival,bounds.start);
    const left=Math.max(0,Math.floor((bounds.end-from)/MIN));
    return {...bounds,arrival,from,left,leave:from-minutes*MIN,
      kind:left>=60?'fits':left?'short':'miss'};
  }
  // Only measurements are retained for a reference day. A pin never
  // restores a stale verdict, current reading, regulation or recommendation.
  function validReference(ref,place,now){
    if(!place?.station||ref?.station!==place.station||!(ref?.flow>0&&Number.isFinite(ref.flow))||
       !Number.isFinite(ref.temp)||ref.temp<30.2||ref.temp>95||
       ![ref.flowAt,ref.tempAt].every(t=>Number.isFinite(t)&&t>0&&t<=now)||
       Math.abs(ref.flowAt-ref.tempAt)>2*H)return null;
    const {station,flow,temp,flowAt,tempAt}=ref;
    return {station,flow,temp,flowAt,tempAt};
  }
  function capture(row,now){
    const w=row?.water;
    if(!row?.eligible||!w)return null;
    const ref=validReference({...w,flowAt:Date.parse(w.flowAt),tempAt:Date.parse(w.tempAt)},row,now);
    return ref&&now-Math.min(ref.flowAt,ref.tempAt)<=2*H?ref:null;
  }
  function decode(raw,now){
    const saved=new Map();
    if(Array.isArray(raw))for(const item of raw.slice(0,stops.size)){
      const p=stops.get(item?.id);
      if(p&&trips.includes(item.minutes))saved.set(item.id,{id:item.id,minutes:item.minutes,
        ref:validReference(item.ref,p,now)});
    }
    return saved;
  }
  function changes(row,ref,now){
    const current=capture(row,now);
    if(!current||!validReference(ref,row,now)||current.tempAt<=ref.tempAt||current.flowAt<=ref.flowAt)return '';
    const delta=Math.round((current.temp-ref.temp)*10)/10;
    const change=Math.round((current.flow/ref.flow-1)*100);
    return (delta===0?'Same temperature':Math.abs(delta)+'°F '+(delta>0?'warmer':'cooler'))+
      (change===0?' and about the same flow.':', with '+Math.abs(change)+'% '+(change>0?'more':'less')+' flow.');
  }
  function list(rows,pins,now){
    // Preserve TroutToday ordering within each group. Only a reviewed,
    // supported window with an hour remaining can reach the top group.
    const order={fits:0,short:1,miss:2,hold:3,warm:3};
    return rows.filter(p=>pins.has(key(p))).map(p=>{
      const saved=pins.get(key(p));
      return {row:p,saved,trip:compute(p,saved.minutes,now)};
    }).sort((a,b)=>order[a.trip.kind]-order[b.trip.kind]);
  }
  root.TroutDrive={compute,limits,capture,decode,changes,list,key,trips};
  if(!root.document)return;

  let dialog,pins=new Map(),data=null,ready=false,focusKey='',gear='any',loaded=false,persistent=true;
  let refreshing=false,refresh=()=>select('tripRefresh')?.click();
  const find=s=>dialog.querySelector(s);
  const select=id=>document.getElementById(id);
  const slot=(a,b)=>time(a)+'–'+time(b);
  const drive=m=>m===0?'Already here':duration(m);
  const link=(p,method)=>safe(p.link+(method==='any'?'':'&method='+method));
  function read(){
    if(!persistent)return;
    try{pins=decode(JSON.parse(localStorage.getItem(storageKey)||'[]'),Date.now());}
    catch{persistent=false;}
  }
  function write(){
    try{if(persistent)localStorage.setItem(storageKey,JSON.stringify([...pins.values()]));}
    catch{persistent=false;}
  }
  function decision(p,t,now){
    if(t.kind==='warm')return 'Check for cooler water';
    if(t.kind==='hold')return (p.window?.start!=null?'Check for a fresh reading':p.window?.title)||({
      hot:'Give the trout a rest',warm:'Look for cooler water',warming:'Look for cooler water',
      closed:'Season closed',gear:'Check your tackle',access:'Check access first',cold:'Wait for a little warmth'
    }[p.state]||'No hour to recommend');
    if(t.kind==='unknown')return 'At the river · '+slot(t.start,t.end);
    if(t.kind==='miss')return 'I’d pass on the drive';
    if(t.kind==='short')return 'Only '+duration(t.left)+' left to fish';
    return (t.leave>now?'Leave about '+time(t.leave):'Leaving now')+' · '+duration(t.left)+' on the water';
  }
  function explanation(p,t,now){
    if(t.kind==='warm')return 'It’s already '+p.water.temp+'°F. I wouldn’t count on this temperature holding through the drive.';
    if(t.kind==='hold')return p.window?.start!=null?'The readings no longer support a time to go.':p.window?.reason||p.reason;
    if(t.kind==='unknown')return 'Count the drive, the walk and the time it takes to string up.';
    if(t.kind==='miss')return 'First cast about '+time(t.arrival)+'. Today’s pick ends at '+time(t.end)+'. I’d check the river again before committing to a later trip.';
    if(t.kind==='short')return 'First cast about '+time(t.from)+'. I’d want a little more time before '+time(t.end)+' to make the trip.';
    return 'Fish from '+(t.from<=now?'now':time(t.from))+' to '+time(t.end)+'. '+
      (t.leave>now?'Check the gauge again before you leave.':'Check the water when you get there.');
  }
  // A general planning label is deliberately separate from the verdict on
  // the water. A late arrival can only narrow or rule out a trip.
  function strip(t,now){
    if(!['fits','short','miss'].includes(t.kind))return '';
    const width=Math.max(t.end,t.arrival)-now;
    if(width<=0)return '';
    const pct=n=>Math.max(0,Math.min(100,100*n/width)).toFixed(2)+'%';
    const band=(a,b,kind)=>b>a?'<i class="'+kind+'" style="left:'+pct(a-now)+';width:'+pct(b-a)+'"></i>':'';
    return '<div class="mw-track" aria-hidden="true">'+band(t.start,t.end,'mw-window')+
      band(t.leave,t.from,'mw-travel')+band(t.from,t.end,'mw-fish')+'</div>'+
      '<div class="mw-axis"><span>Now · '+time(now)+'</span><span>'+time(now+width)+'</span></div>';
  }
  const measurement=p=>{
    const w=p.water;
    const parts=[];
    if(Number.isFinite(w?.temp))parts.push(w.temp+'°F');
    if(Number.isFinite(w?.flow))parts.push(fmt(w.flow)+' cfs');
    return parts.join(' · ');
  };
  function card(p,minutes,method,now,preview){
    const id=key(p),saved=pins.get(id),t=compute(p,minutes,now),ref=saved?.ref;
    const w=p.water,measured=measurement(p);
    const stamps=w&&measured?[w.tempAt?'Water '+T.fullTime(w.tempAt):'',w.flowAt?'Flow '+T.fullTime(w.flowAt):''].filter(Boolean).join(' · '):'';
    const change=ref?changes(p,ref,now):'';
    const nowRef=capture(p,now);
    const isNew=nowRef&&(!ref||nowRef.tempAt>ref.tempAt&&nowRef.flowAt>ref.flowAt);
    const canShow=t.kind==='fits'&&p.window?.kind==='go'&&now===t.from;
    const pick=canShow&&root.TroutFlies?.choose(p,data.windows);
    const match=pick&&root.TroutBox?.match(pick);
    const own=match?.kind!=='review'&&match?.fly;
    const pattern=own||pick;
    const info=t.kind==='fits'?p.window.reason:'';
    const action=preview?'':(
      '<div class="mw-links"><button type="button" data-edit="'+id+'">Change time</button>'+
      (isNew?'<button type="button" data-remember="'+id+'">'+(ref?'Replace reading':'Keep this reading')+'</button>':'')+
      '<button type="button" data-remove="'+id+'">Remove</button></div>');
    return '<article class="mw-entry" data-result="'+t.kind+'" data-stop="'+id+'">'+
      (preview?'<div class="mw-brow">'+safe(p.place)+' · '+safe(p.title)+'</div>':'<div class="mw-brow">'+safe(p.title)+' · '+drive(minutes)+'</div><h3>'+safe(p.place)+'</h3>')+
      '<div class="mw-measure">'+safe(measured)+'</div>'+
      '<strong class="mw-call">'+safe(decision(p,t,now))+'</strong><p>'+safe(explanation(p,t,now))+'</p>'+
      strip(t,now)+(info?'<p>'+safe(info)+'</p>':'')+
      (pattern?'<p class="mw-fly">'+(own?'From your box':'A fly to pack')+' · #'+pattern.size+' '+safe(pattern.name)+'</p>':'')+
      (ref?'<div class="mw-then">'+(change?'<b>'+safe(change)+'</b> ':'')+
        'Kept from '+safe(T.fullTime(ref.tempAt))+' · '+ref.temp+'°F · '+fmt(ref.flow)+' cfs'+
        (ref.flowAt!==ref.tempAt?' (flow at '+safe(T.fullTime(ref.flowAt))+')':'')+'</div>':'')+
      '<a class="mw-map" href="'+link(p,method)+'">Map &amp; rules at '+safe(p.place)+' →</a>'+
      (stamps?'<small><a href="https://waterdata.usgs.gov/monitoring-location/USGS-'+w.station+'/">USGS '+w.station+'</a> · '+safe(stamps)+'</small>':'')+
      action+'</article>';
  }
  function build(){
    dialog=document.createElement('dialog');
    dialog.className='mw-panel';
    dialog.setAttribute('aria-labelledby','mw-title');
    dialog.innerHTML='<div class="mw-head"><h2 id="mw-title">My Water</h2><button class="mw-close" type="button">Close ×</button></div>'+
      '<div class="mw-pad"><h3>Have I got an hour to fish?</h3>'+
      '<p>Allow for the drive, the walk in and a knot or two. I’ll count what’s left of today’s best stretch of time.</p>'+
      '<form id="mw-form"><label class="mw-full">River and stretch<select id="mw-place" required></select></label>'+
      '<label>Time to first cast<select id="mw-drive" required><option value="">Choose time</option></select></label>'+
      '<label>Fishing with<select id="mw-method"></select></label></form>'+
      '<div class="mw-preview" aria-live="polite"></div>'+
      '<button class="mw-save" form="mw-form" type="submit">Save stretch</button>'+
      '<a class="mw-skip" href="#mw-saved">See saved water</a>'+
      '<p class="mw-feedback" role="status"></p><div id="mw-saved" tabindex="-1"></div>'+
      '<div class="mw-foot"><button type="button" class="mw-refresh">Check the gauges again</button>'+
      '<p>Times are Eastern. Shading runs from travel time in brown to fishing time in green. We only count the suggested hours that still fit before sunset. The river can change in the meantime.</p>'+
      '<p class="mw-storage"></p></div></div>';
    document.body.append(dialog);
    const menu=select('mw-place');
    menu.add(new Option('Choose a stretch',''));
    for(const p of [...stops.values()].sort((a,b)=>a.title.localeCompare(b.title)||a.place.localeCompare(b.place))){
      menu.add(new Option(p.title+' · '+p.place,key(p)));
    }
    for(const m of trips)select('mw-drive').add(new Option(drive(m),m));
    for(const [k,name] of Object.entries(T.methods))select('mw-method').add(new Option(name,k));
    find('.mw-close').onclick=()=>dialog.close();
    find('.mw-refresh').onclick=()=>refresh();
    find('.mw-skip').onclick=e=>{e.preventDefault();select('mw-saved').focus();};
    menu.onchange=()=>editPlace(menu.value);
    select('mw-method').onchange=select('mw-drive').onchange=()=>paint();
    select('mw-form').onsubmit=e=>{
      e.preventDefault();
      const id=menu.value,m=select('mw-drive').value;
      if(!stops.has(id)||!m||!trips.includes(+m))return;
      pins.set(id,{id,minutes:+m,ref:pins.get(id)?.ref||null});
      write();editPlace('');
      find('.mw-feedback').textContent=stops.get(id).place+' saved. Pick another stretch to compare.';
      select('mw-saved').focus();
    };
    dialog.addEventListener('click',e=>{
      const {edit,remove,remember}=e.target.dataset;
      if(edit){editPlace(edit);dialog.scrollTop=0;select('mw-drive').focus();return;}
      if(!pins.has(remove||remember))return;
      if(remove){
        pins.delete(remove);
        find('.mw-feedback').textContent=stops.get(remove).place+' removed.';
        if(menu.value===remove)menu.value='';
      }else{
        const ref=capture(currentRows().find(p=>key(p)===remember),Date.now());
        if(!ref)return;
        pins.get(remember).ref=ref;
        find('.mw-feedback').textContent='Kept the readings at '+stops.get(remember).place+' for your next visit.';
      }
      write();paint();select('mw-saved').focus({preventScroll:true});
    });
    dialog.addEventListener('close',()=>{
      if(location.hash==='#my-water'){
        const url=new URL(location.href);
        url.searchParams.delete('plan');url.hash='';history.replaceState(history.state,'',url);
      }
    });
  }
  function editPlace(id){
    select('mw-place').value=id;
    select('mw-drive').value=pins.get(id)?.minutes??'';
    find('.mw-feedback').textContent='';
    paint();
  }
  function currentRows(now=Date.now()){
    return T.compare(data,{now,method:select('mw-method').value});
  }
  function sync(){
    const label=select('mw-count');
    if(label)label.textContent=pins.size?' ('+pins.size+')':'';
    const back=select('mw-return');
    if(!back)return;
    back.hidden=!ready||!pins.size||select('tripRiver').value!=='all'||select('tripRefresh').disabled;
    if(back.hidden)return;
    const now=Date.now();
    const best=list(T.compare(data,{method:gear,now}),pins,now).find(x=>x.trip.kind==='fits');
    const line=best?best.row.place+' · '+decision(best.row,best.trip,now):
      (T.coverage(data,now)?'Check the latest readings':'No full hour to count on yet');
    back.textContent='My Water  ·  '+line+'  →';
  }
  function paint(){
    sync();
    if(!dialog?.open)return;
    const now=Date.now(),method=select('mw-method').value;
    const rows=currentRows(now),all=list(rows,pins,now);
    const id=select('mw-place').value,p=rows.find(r=>key(r)===id);
    const m=select('mw-drive').value;
    const problem=!ready?'Checking today’s readings…':T.coverage(data,now);
    const preview=p?card(p,m===''?null:+m,method,now,true):'';
    const fits=all.filter(x=>x.trip.kind==='fits');
    const summary=problem||(!all.length?'':!fits.length?'I can’t count on a full hour at any saved stretch.':
      fits.length===1?'One stretch leaves an hour or more.':fits.length+' stretches leave an hour or more.');
    const out='<h3>Saved water</h3><p>'+safe(summary)+'</p>'+
      (all.length?all.map(x=>card(x.row,x.saved.minutes,method,now,false)).join(''):
        '<p>Save a stretch above. You can keep the gauge readings here and compare them with the water next time.</p>');
    const active=document.activeElement;
    const restore=active?.closest('#mw-saved')&&[active.closest('[data-stop]')?.dataset.stop,active.dataset.edit?'[data-edit]':active.dataset.remove?'[data-remove]':active.dataset.remember?'[data-remember]':active.className==='mw-map'?'.mw-map':'a'];
    for(const [node,html] of [[find('.mw-preview'),preview],[select('mw-saved'),out]]){
      if(node._rendered!==html){node.innerHTML=html;node._rendered=html;}
    }
    if(restore&&stops.has(restore[0])&&!active.isConnected){
      select('mw-saved').querySelector('[data-stop="'+restore[0]+'"] '+restore[1])?.focus({preventScroll:true});
    }
    find('.mw-save').textContent=pins.has(id)?'Update time':'Save stretch';
    find('.mw-save').disabled=!p||m==='';
    find('.mw-skip').hidden=!pins.size;
    find('.mw-refresh').disabled=refreshing;
    find('.mw-storage').textContent=persistent?'Saved in this browser only. No location or account needed.':'Storage unavailable. Changes last only on this page.';
  }
  function open(id){
    if(!dialog)build();
    if(dialog.open)return;
    read();
    select('mw-method').value=gear;
    dialog.showModal();dialog.scrollTop=0;
    editPlace(stops.has(id)?id:pins.size?'':focusKey);
    if(pins.size&&!stops.has(id))select('mw-saved').focus();
  }
  function setup(){
    read();sync();
    if(select('mw-open'))select('mw-open').hidden=false;
    document.addEventListener('click',event=>{
      const btn=event.target.closest('[data-drive]');
      if(btn)open(btn.dataset.drive);
    });
    const deep=()=>{
      if(location.hash==='#my-water')open(new URLSearchParams(location.search).get('plan'));
    };
    root.addEventListener('hashchange',deep);
    root.addEventListener('storage',e=>{
      if(e.key===storageKey||e.key===null){read();paint();}
    });
    root.addEventListener('pageshow',e=>{if(e.persisted){read();paint();}});
    if(location.hash==='#my-water')deep();
  }
  function update(feed,method,main,busy=false){
    refreshing=busy;
    data=feed;gear=method;focusKey=main?key(main):'';
    if(!busy)ready=true;
    if(!loaded){loaded=true;setup();}
    else paint();
  }
  function prompt(p){
    const id=key(p);
    return '<button type="button" class="mw-check" data-drive="'+id+'" aria-haspopup="dialog">Will I get an hour in?</button>';
  }
  Object.assign(root.TroutDrive,{update,prompt,open,onRefresh(fn){refresh=fn;}});
})(globalThis);
