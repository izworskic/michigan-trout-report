// A separate view of instruments on the selected river. No station aliases or
// substitution into TroutToday's flow, forecast or fishing recommendations.
(function(root){
  'use strict';
  const groups={
    'pere-marquette':{name:'Pere Marquette',note:'Scottville measures flow farther downstream.',sites:[
      ['PMTU37-1','M-37 Bridge','bas-558'],['PMTU60-1','Near Bowman Bridge','fs-47662'],['Maple Leaf','Near Maple Leaf','fs-47688']]},
    manistee:{name:'Manistee',note:'Both sensors are on the upper river, well above the tailwaters.',sites:[
      ['M72','M-72 Bridge','bas-1107'],['ManisteeHO-1','Near 4 Mile Bend','bas-1221']]},
    boardman:{name:'Boardman',note:'This sensor is between Shumsky Road and Beitner Road.',sites:[
      ['Boardman Plains 2','Boardman Plains']]},
    // The provider's Whirlpool station is about 19 miles east of DNR point 258.
    'main-stem':{name:'Au Sable',note:'The sensor named Whirlpool is west of Mio, far downstream from the Whirlpool access near Grayling.',sites:[
      ['Whirlpool','Main stem west of Mio']]}
  };
  const H=3600000,cache=new Map();
  function recent(data,river,code,now){
    const checked=Date.parse(data?.checkedAt);
    if(data?.river!==river||!Array.isArray(data.readings)||!(checked<=now+60000&&now-checked<H))return null;
    const matches=data.readings.filter(r=>r?.code===code);
    if(matches.length!==1)return null;
    const r=matches[0],at=Date.parse(r.at);
    if(!(at<=checked&&at<=now&&now-at<=2*H)||!Number.isFinite(r.tempF)||r.tempF<30||r.tempF>95)return null;
    return r;
  }
  function panel(river,data,pending,method){
    const {name,sites,note}=groups[river];
    const rows=sites.map(([code,label,id],index)=>{
      const r=recent(data,river,code,Date.now());
      const source='https://monitormywatershed.org/sites/'+encodeURIComponent(code)+'/';
      const change=r?.change2h;
      const trend=!Number.isFinite(change)?'':change===0?'Steady over 2h':
        (change>0?'Up ':'Down ')+Math.abs(change).toFixed(1)+'° in 2h';
      const map=id?root.TroutReaches.link(root.TroutReaches.branches[river].water,id):'';
      const gear=['bait','fly','lure'].includes(method)?'&amp;method='+method:'';
      return '<li><div><b>'+label+'</b><br><a href="'+source+'">Sensor record</a>'+
        (map?' · <a href="'+map+gear+'">Nearby map</a>':'')+'</div>'+
        '<div>'+(r?'<b>'+r.tempF.toFixed(1)+'°F</b>'+(trend?' · '+trend:'')+'<br>'+root.TroutToday.fullTime(r.at):
          pending?'Checking…':'No recent reading')+'</div>'+
        (r?'<div class="field-sensor" data-instrument="'+index+'"></div>':'')+'</li>';
    }).join('');
    return '<h3>'+name+' water temperature</h3><p>'+note+' Readings apply only at the sensors and don’t set fishing windows.</p>'+
      '<ul>'+rows+'</ul><small>Trout Unlimited via Monitor My Watershed · Provisional · Rounded readings and two-hour changes · '+
      '<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></small>';
  }
  async function load(river){
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8500);
    try{
      const response=await fetch('/api/trout-today?monitors='+river,{signal:ctrl.signal});
      return response.ok?await response.json():null;
    }catch{return null;}finally{clearTimeout(timer);}
  }
  // DNR rules are tied to named places. Never treat a sensor near a
  // boundary, an unrelated pin or an unreviewed reach as a hatch match.
  function reviewed(river,place,selected,method,now){
    if(!place||selected!=null&&selected!==place)return false;
    const M=root.TroutReaches,stop=M.select(river,place);
    if(!stop||!Number.isInteger(stop[2])||M.boundary(river,place)||
      root.TroutWestPlaces?.some(p=>p.id===place&&p.closure))return false;
    const rule=M.rules(river,stop[2],M.day(now),now);
    return !!rule?.fishing&&root.TroutToday.methodFits(rule,method);
  }
  function show(river,method,refresh=false,trip=null,selected=null){
    const box=document.getElementById('riverTemps');
    if(!box)return;
    box.dataset.river=river;
    box.dataset.method=method;
    box.fieldContext={trip,selected};
    const draw=html=>{
      if(box.lastPanel!==html){box.innerHTML=html;box.lastPanel=html;}
      box.hidden=!html;
    };
    if(!Object.hasOwn(groups,river))return draw('');
    let entry=cache.get(river);
    if(!entry||(!entry.pending&&(refresh||(!document.hidden&&Date.now()>=entry.next)))){
      entry={pending:true};
      cache.set(river,entry);
      load(river).then(data=>{
        entry.data=data;
        const limited=Array.isArray(data?.unavailable)&&data.unavailable.some(s=>s?.reason==='http-429');
        entry.next=Date.now()+(limited||data?.readings?.length===groups[river].sites.length?900000:180000);
        entry.pending=false;
        if(box.dataset.river===river)show(river,box.dataset.method,false,box.fieldContext.trip,box.fieldContext.selected);
      });
    }
    draw(panel(river,entry.data,entry.pending,method));
    for(const node of box.querySelectorAll('[data-instrument]')){
      const [code,,place]=groups[river].sites[Number(node.dataset.instrument)];
      const now=Date.now(),monitor=recent(entry.data,river,code,now);
      if(monitor)root.TroutField?.mount(node,{station:'tu-'+code,monitor,report:entry.data,
        key:river,method,place,data:trip,allowHatch:reviewed(river,place,selected,method,now)});
    }
  }
  root.TroutMonitors={show,recent,groups,reviewed};
})(globalThis);
