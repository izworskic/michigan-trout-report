// A reader may arrive on any bridge, hatch or shop page. Keep the article
// in place and use the same gauges, boundaries and saved flies as the report.
(function(root){
  'use strict';
  const one=s=>document.querySelector(s);
  const loading=new Map();
  // Preserve classic script order even on a cold cache. The map and station
  // pages already supply some of these files. Never register their listeners twice.
  function asset(name){
    const url='/'+name;
    if(loading.has(url))return loading.get(url);
    const style=url.includes('.css?');
    const attr=style?'href':'src';
    if(one((style?'link':'script')+'['+attr+'="'+url+'"]'))return Promise.resolve();
    const el=document.createElement(style?'link':'script');
    if(style)el.rel='stylesheet';
    else el.async=false;
    el[attr]=url;
    const done=new Promise((ok,fail)=>{
      el.onload=ok;
      el.onerror=()=>{loading.delete(url);el.remove();fail(Error('Unavailable '+url));};
    });
    loading.set(url,done);
    document.head.append(el);
    return done;
  }
  const boxFiles=['trout-box.css?v=20261219-13','trout-box.js?v=20261220-3','trout-flies.js?v=20261220-3'];
  const tripFiles=[
    'trout-drive.css?v=20261220-2','trout-flies.css?v=20261219-13',
    'trout-observation-evidence.js?v=20261129-1',
    ...['west-places','west','north','systems','reaches'].map(n=>'trout-'+n+'.js?v=20261219-3'),
    'trout-flow.js?v=20261219-10','trout-temperature.js?v=20261220-1',
    'trout-response.js?v=20261219-9','trout-weather.js?v=20261220-1',
    'trout-today.js?v=20261220-1','trout-drive.js?v=20261220-3',...boxFiles
  ];
  let feed=null,busy=false,checked=0,method='any',watching=false,chosen=null;
  let host,menu,readout,mapLink,driveLink;
  const selected=()=>root.TroutToday.places.find(p=>root.TroutDrive.key(p)===menu?.value);
  function tick(){
    root.TroutDrive.update(feed,method,null,busy);
    if(chosen)showStretch();
  }
  async function readings(force=false){
    if(!watching){
      root.TroutDrive.onRefresh(()=>readings(true));
      root.TroutObservationEvidence.watch(tick);
      watching=true;
    }
    if(busy||(!force&&checked&&Date.now()-checked<60000)){tick();return;}
    busy=true;tick();
    feed=await root.TroutToday.load();
    checked=Date.now();busy=false;tick();
  }
  function el(tag,copy,cls){
    const node=document.createElement(tag);
    if(copy)node.textContent=copy;
    if(cls)node.className=cls;
    return node;
  }
  function showStretch(){
    const T=root.TroutToday,p=chosen;
    const area=readout.querySelector('.field-advice');
    const pick=readout.querySelector('.field-fly');
    const again=readout.querySelector('button.field-refresh');
    again.disabled=busy;
    const now=Date.now();
    const row={...p,...T.assess(feed,p.key,p.id,p.side,'fly',now)};
    const w=row.water;
    // Keep the advice tied to the selected side. Never substitute the
    // general river widget or borrow a station from a nearby branch.
    const waiting=busy&&!feed&&row.state==='unavailable';
    const stamp=JSON.stringify([menu.value,waiting,row.state,row.reason,row.observation,row.window,w?.tempAt,w?.flowAt]);
    if(area._stamp!==stamp){
      area._stamp=stamp;
      area.replaceChildren();
      if(waiting)area.append(el('p','Checking the gauge…'));
      else{
        if(w&&p.station){
          const values=[],times=[];
          if(Number.isFinite(w.temp)){values.push(w.temp+'°F');times.push('Water '+T.fullTime(w.tempAt));}
          if(Number.isFinite(w.flow)){values.push(w.flow.toLocaleString('en-US')+' cfs');times.push('Flow '+T.fullTime(w.flowAt));}
          if(values.length)area.append(el('strong',values.join(' · '),'field-numbers'));
          const gauge=el('a','USGS '+p.station);
          gauge.href='https://waterdata.usgs.gov/monitoring-location/USGS-'+p.station+'/';
          const line=el('small');
          line.append(gauge,times.length?' · '+times.join(' · '):'');
          area.append(line);
        }
        if(row.window){
          const call=el('p');
          call.append(el('strong',row.window.title+'. '),row.window.reason);
          area.append(call);
        }
        if(row.reason)area.append(el('p',row.reason));
        if(row.observation)area.append(el('p',row.observation));
      }
    }
    const html=root.TroutFlies.placeholder(row);
    if(!html){pick.replaceChildren();return;}
    if(pick.dataset.where!==menu.value||!pick.firstChild){
      pick.dataset.where=menu.value;pick.innerHTML=html;
    }
    root.TroutFlies.mount(pick.firstChild,row,feed,p.id,p.side);
  }
  const routes={
    ausable:['main-stem','north-branch','south-branch'],manistee:['manistee'],
    'little-manistee':['little-manistee'],muskegon:['muskegon'],'muskegon-bridgeton':['muskegon'],
    'pere-marquette':['pere-marquette'],jordan:['jordan'],pigeon:['pigeon'],boardman:['boardman'],
    'sturgeon-river-nlp':['sturgeon','sturgeon-west'],'sturgeon-river-nahma':['sturgeon-delta'],
    'rifle-river':['rifle','rifle-west'],'rifle-park':['rifle'],
    gamble:['gamble'],houghton:['houghton'],wilkins:['wilkins'],klacking:['klacking'],eddy:['eddy']
  };
  function setPlace(){
    chosen=selected()||null;
    readout.hidden=!chosen;
    // The fixed station report can concern an entirely different branch.
    const widget=one('#condWidget');
    if(widget)widget.hidden=!!chosen;
    if(!chosen)return;
    mapLink.href=chosen.link+'&method=fly';
    driveLink.href='/?method=fly&plan='+encodeURIComponent(menu.value)+'#my-water';
    readout.querySelector('.field-label').textContent=chosen.title+' · '+chosen.place;
    readings();
  }
  async function connectWater(){
    host=one('[data-field-water]');
    if(!host)return;
    const id=host.dataset.fieldWater||new URLSearchParams(location.search).get('id');
    if(!Object.hasOwn(routes,id))return;
    const keys=routes[id];
    await Promise.all(tripFiles.map(asset));
    const places=root.TroutToday.places.filter(p=>keys.includes(p.key)&&
      (id!=='muskegon-bridgeton'||p.id===168)&&(id!=='rifle-park'||p.id===204));
    if(!places.length)return;
    const label=el('label','Which stretch?','field-label');
    menu=el('select');menu.id='field-stop';label.htmlFor=menu.id;
    menu.add(new Option('Choose a place on the river',''));
    for(const p of places){
      const name=keys.length>1?p.title.replace('Au Sable ','').replace(' Au Sable','')+' · '+p.place:p.place;
      menu.add(new Option(name,root.TroutDrive.key(p)));
    }
    readout=el('div',null,'field-reading');readout.hidden=true;
    readout.innerHTML='<div class="field-label"></div><div class="field-advice" aria-live="polite"></div>'+
      '<nav aria-label="Selected stretch"><a>Map &amp; rules →</a><a aria-haspopup="dialog">Will I get an hour in?</a></nav>'+
      '<div class="field-fly"></div><button type="button" class="field-refresh">Check again</button>';
    [mapLink,driveLink]=readout.querySelectorAll('nav a');
    readout.querySelector('.field-refresh').onclick=()=>readings(true);
    menu.onchange=setPlace;
    host.replaceChildren(label,menu,readout);
    host.hidden=false;
    const plan=new URLSearchParams(location.search).get('plan');
    if(plan&&places.some(p=>root.TroutDrive.key(p)===plan)){menu.value=plan;setPlace();}
    root.addEventListener('pageshow',event=>{if(event.persisted)setPlace();});
  }

  // A small field key. These are things to look for, never a report that
  // an insect is out or that this water is open.
  const signs=[
    ['A nose breaks the surface','Watch the next drift','Find a natural fly above the fish. Follow it past the rise. If it goes through untouched, watch what the next one does. A trout can be mighty particular about which stage it wants.','/technique/dry-fly-presentation.html','Getting a drag-free drift'],
    ['A bulge, no nose','Look just under the film','A back or a tail can show while the mouth stays underneath. Get low and look across the slick. A few empty shucks in the foam line are a good reason to watch for emergers.','/technique/soft-hackle-wet-fly-swing.html','Reading the swing'],
    ['A splash and a wake','Look down the bank','Follow the wake. Little fish scattering against the grass tell you something different than a caddis skittering across the top. One splash by itself is a poor hatch chart.','/hatches/caddis-hatches-michigan.html','Watching for caddis'],
    ['No rise yet','Give the quiet edge a minute','Pick a fleck of foam where two currents meet. Watch where it slows, slips under or circles back. Stand still a little longer. The fish closest to your boots is often the easiest one to overlook.','/technique/nymphing-michigan-rivers.html','Reading a nymph drift']
  ];
  function fieldDialog(name){
    let d=one('#'+name);
    if(d)return d;
    d=el('dialog',null,'field-dialog');d.id=name;
    d.setAttribute('aria-labelledby',name+'-heading');
    d.innerHTML='<div class="field-head"><h2 id="'+name+'-heading">'+(name==='field-key'?'Reading a rise':'The river year')+'</h2><button type="button">Close ×</button></div><div class="field-paper"></div>';
    d.querySelector('button').onclick=()=>d.close();
    const paper=d.lastElementChild;
    if(name==='field-key'){
      paper.append(el('label','What did you see?','field-label'));
      const key=el('select');
      key.id='rise-sign';paper.firstChild.htmlFor=key.id;
      signs.forEach(([label],i)=>key.add(new Option(label,i)));
      const note=el('div');note.setAttribute('aria-live','polite');
      paper.append(key,note,el('small','A rise is a clue. Before you fish, check the season, tackle rules and water temperature on your stretch.'));
      key.onchange=()=>{
        const [,headline,copy,url,more]=signs[key.selectedIndex];
        const a=el('a',more+' →');a.href=url;
        note.replaceChildren(el('h3',headline),el('p',copy),a);
      };
      key.onchange();
    }else paper.innerHTML='<aside id="riverYear" aria-labelledby="ry-title" hidden></aside>';
    document.body.append(d);
    return d;
  }
  let opening=false;
  async function launch(link,url){
    const hash=url.hash;
    if(hash==='#my-fly-box'){
      await Promise.all(boxFiles.map(asset));
      root.TroutBox.open(link,link.dataset.pattern);
    }else if(hash==='#my-water'){
      await Promise.all(tripFiles.map(asset));
      const T=root.TroutToday,m=url.searchParams.get('method');
      method=Object.hasOwn(T.methods,m)?m:chosen?'fly':'any';
      readings();
      root.TroutDrive.open(url.searchParams.get('plan')||(chosen&&menu.value));
    }else if(hash==='#riverYear'){
      const d=fieldDialog('field-year');
      await Promise.all(['trout-drive.css?v=20261220-2','trout-year.js?v=20261220-2'].map(asset));
      d.showModal();
    }else fieldDialog('field-key').showModal();
  }
  document.addEventListener('click',async event=>{
    const link=event.target.closest('a[href]');
    if(!link||event.defaultPrevented||event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||
       link.target||link.origin!==location.origin)return;
    if(!link.hasAttribute('data-rise-key')&&(link.pathname!=='/'||
      !['#my-water','#my-fly-box','#riverYear'].includes(link.hash)))return;
    event.preventDefault();
    if(opening)return;
    opening=true;
    const trigger=link.closest('details:not([open])')?.querySelector('summary')||link;
    trigger.focus({preventScroll:true});
    trigger.setAttribute('aria-busy','true');
    try{await launch(link,new URL(link.href));}
    catch{location.assign(link.href);}
    finally{trigger.removeAttribute('aria-busy');opening=false;}
  });
  connectWater().catch(()=>{ /* Keep the printed links usable without the planner. */ });
})(globalThis);
