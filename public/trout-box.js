// My Fly Box is an inventory of pattern / hook-size pairs. Build the
// catalog from the selector's own flies, including its named substitutes.
(function(root){
  'use strict';
  const key='trout-fly-box-v1';
  const roles=['Nymph','Emerger','Dry fly','Streamer'];
  const stages=['Nymphs','Emergers','Dry flies','Streamers'];
  const fold=s=>s.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const slug=name=>fold(name).replaceAll(' ','-');
  const catalog=new Map(),pairs=new Map();
  const stamp=(name,size)=>slug(name)+':'+size;
  const sizeLabel=f=>'#'+f.size+' '+f.name;
  const generalists=[
    ['Pheasant Tail','Hare’s Ear'],
    ['RS2','WD-40 Emerger','Hare’s Ear Soft Hackle'],
    ['Parachute Adams','Adams Dry'],
    ['Olive Woolly Bugger','Black Woolly Bugger','Black Leech','Olive Matuka']
  ];
  let saved=new Set(),persistent=true,dialog,art;
  function setup({families,general,streamer,substitute,drawing}){
    art=drawing;
    function register(name,stage,size){
      if(!catalog.has(name))catalog.set(name,{name,stage,sizes:[]});
      const sizes=catalog.get(name).sizes;
      if(!sizes.includes(size))sizes.push(size);
      pairs.set(stamp(name,size),{name,stage,size});
    }
    function include(name,stage,sizes){
      for(const size of sizes){
        register(name,stage,size);
        register(substitute(stage,name,size,name==='Black Woolly Bugger'),stage,size);
      }
    }
    for(const family of [...Object.values(families),general]){
      for(let stage=0;stage<3;stage++)include(family[stage],stage,family.slice(3));
    }
    for(const name of streamer)include(name,3,[6,8,10]);
    // Additional common sizes allow an angler to save a neighboring hook.
    for(const [name,sizes] of [
      ['Zebra Midge',[16,24]],['Black Midge Pupa',[16,24]],['RS2',[16,24]],
      ['Pheasant Tail',[12,14]],['Hare’s Ear',[16,18,20]],['Parachute Adams',[10,12,24]],
      ['Olive Woolly Bugger',[4,12]],['Black Woolly Bugger',[4,12]]
    ])for(const size of sizes)register(name,catalog.get(name).stage,size);
    for(const p of catalog.values())p.sizes.sort((a,b)=>a-b);
    if(typeof document!=='undefined')connect();
  }
  // Hand-tied patterns are local notes, never search terms for a store.
  // Validate stored entries as well as form input before rendering them.
  const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  function entry(id){
    if(pairs.has(id))return pairs.get(id);
    if(typeof id!=='string'||id.length>50)return null;
    const match=/^~([0-3]):([2-9]|1\d|2[0-8]):([A-Za-z0-9 .’'&()+#/-]{1,40})$/.exec(id);
    if(!match||!/[a-z]/i.test(match[3])||match[3].trim()!==match[3])return null;
    return {stage:Number(match[1]),size:Number(match[2]),name:match[3],custom:true};
  }
  function decode(entries){
    return new Set(Array.isArray(entries)?entries.filter(entry):[]);
  }
  // First rank by what the fly can do. Never trade a dry fly for a nymph.
  // Exact tie, named substitute at size, adjacent original, other usable
  // matches. An unrelated specialty pattern in range warrants a visual check.
  function match(pick,owned=saved){
    if(!pick?.name||!owned.size)return {kind:'empty'};
    const {name,stage,size,backup,clarity}=pick;
    let best,review;
    for(const id of owned){
      const fly=entry(id);
      if(!fly||fly.stage!==stage||Math.abs(fly.size-size)>2)continue;
      const same=fly.name===name,fit=fly.size===size;
      if(fly.custom){
        if(!review||fit)review=fly;
        continue;
      }
      if(same&&fit)return {kind:'exact',fly};
      if(!same&&fly.name!==backup&&!generalists[stage].includes(fly.name)){
        if(!review||fit)review=fly;
        continue;
      }
      const rank=same?2:fly.name===backup?(fit?1:4):(fit?3:5);
      // On a tie, prefer a larger silhouette in stain, finer in clear water.
      const order=rank*100+(clarity==='stained'?fly.size:30-fly.size);
      if(!best||order<best.order||order===best.order&&fly.name<best.fly.name)
        best={kind:same?'near':'substitute',fly,order};
    }
    if(best)return best;
    return review?{kind:'review',fly:review}:{kind:'gap'};
  }
  function describe(pick){
    const {kind,fly}=match(pick);
    const role=roles[pick.stage].toLowerCase();
    const target=sizeLabel(pick);
    if(kind==='empty')return {kind};
    if(kind==='gap')return {kind,note:'No saved '+role+' within one hook size of #'+pick.size+'. Have a look through the box before spending anything.'};
    if(kind==='review')return {kind,note:'Compare your '+sizeLabel(fly)+' with the '+(pick.stage===3?'baitfish':'insects')+' here. The size is close, but the shape may differ.'};
    if(kind==='exact')return {kind,fly};
    const delta=fly.size===pick.size?'the same size as':fly.size>pick.size?'one hook size smaller than':'one hook size larger than';
    return {kind,fly,note:'That’s '+delta+' a '+target+'. I’d fish what you have.'};
  }
  function read(){
    if(!persistent)return;
    try{
      const raw=root.localStorage.getItem(key);
      saved=decode(raw?JSON.parse(raw):[]);
    }catch(e){
      if(e instanceof SyntaxError)saved=new Set();
      else persistent=false;
    }
  }
  function sync(){
    for(const button of document.querySelectorAll('[data-fly-library]')){
      const label='My Fly Box'+(saved.size?' ('+saved.size+')':'');
      if(button.textContent!==label)button.textContent=label;
      button.hidden=false;
    }
    document.dispatchEvent(new Event('trout-box-change'));
  }
  function update(id,add){
    const fly=entry(id);
    if(!fly)return;
    read();
    if(add)saved.add(id);else saved.delete(id);
    if(persistent){
      try{
        if(saved.size)root.localStorage.setItem(key,JSON.stringify([...saved].sort()));
        else root.localStorage.removeItem(key);
      }catch{persistent=false;}
    }
    sync();
    if(dialog?.open){
      if(mode==='saved'&&!add){
        const list=find('.fb-list'),scroll=list.scrollTop;
        const index=Array.from(list.querySelectorAll('button')).indexOf(document.activeElement);
        render();list.scrollTop=scroll;
        const buttons=list.querySelectorAll('button');
        (buttons[Math.min(index,buttons.length-1)]||find('[data-view="saved"]')).focus({preventScroll:true});
      }
      refresh((add?'Added ':'Removed ')+sizeLabel(fly)+'.');
    }
  }

  // The controls are separate from the recommendation so a saved fly can
  // never create a fishing window. No location or reading goes into the box.
  function controls(pick,result){
    if(!pick?.name)return '';
    const id=stamp(pick.name,pick.size);
    return '<div class="fb-actions">'+(result.fly?'':
      '<button type="button" data-fly-add="'+id+'">+ I have this fly</button>')+
      '<button type="button" data-fly-library aria-haspopup="dialog">My Fly Box'+(saved.size?' ('+saved.size+')':'')+'</button></div>'+
      (persistent?'':'<small class="fb-warning">Changes last only on this page. Browser storage is unavailable.</small>');
  }
  const find=selector=>dialog.querySelector(selector);
  function build(){
    dialog=document.createElement('dialog');
    dialog.className='fb-panel';
    dialog.setAttribute('aria-labelledby','fb-title');
    dialog.innerHTML='<header><h2 id="fb-title">My Fly Box</h2><button type="button" class="fb-close" autofocus>Done</button></header>'+
      '<div class="fb-tools"><div class="fb-views">'+
      '<button type="button" data-view="all">All patterns</button><button type="button" data-view="saved">Saved</button>'+
      '<button type="button" data-view="custom">+ Custom</button></div>'+
      '<div class="fb-search"><input type="search" aria-label="Search fly patterns" placeholder="Find a fly or #size" autocomplete="off">'+
      '<select aria-label="Fly type"><option value="">All types</option>'+stages.map((name,i)=>'<option value="'+i+'">'+name+'</option>').join('')+
      '</select></div><div class="fb-help">Tap the sizes you own. Tap again to remove.</div></div>'+
      '<div class="fb-list" tabindex="0" role="region" aria-label="Fly patterns and hook sizes"></div>'+
      '<form hidden><label>Pattern name<input name="pattern" autocomplete="off" maxlength="40" required placeholder="Your hand-tied fly"></label>'+
      '<label>Fly type<select name="roleIndex" required><option value="">Choose a type</option>'+
        roles.map((name,i)=>'<option value="'+i+'">'+name+'</option>').join('')+'</select></label>'+
      '<label>Hook size<input name="hook" type="number" min="2" max="28" inputmode="numeric" required placeholder="2–28"></label>'+
      '<p>We’ll flag similar sizes and types for you to compare on the water.</p><button type="submit">Add to my box</button></form>'+
      '<footer><div class="fb-status" role="status"></div><div class="fb-storage"></div></footer>';
    document.body.append(dialog);
    find('.fb-close').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{
      if(location.hash==='#my-fly-box')history.replaceState(history.state,'',location.pathname+location.search);
      if(opener&&!opener.isConnected){
        const button=document.querySelector('.fly-box [data-fly-library]')||document.querySelector('.fb-bar button,#riverView .fb-map');
        button?.focus({preventScroll:true});
      }
      opener=null;
    });
    find('form').onsubmit=e=>{
      e.preventDefault();
      const {pattern,hook,roleIndex}=e.currentTarget.elements;
      const name=pattern.value.trim().replace(/\s+/g,' '),size=Number(hook.value);
      const known=Array.from(catalog.values()).find(f=>fold(f.name)===fold(name));
      const stage=known?.stage??Number(roleIndex.value);
      const existing=[...saved].find(id=>{
        const f=entry(id);
        return f.stage===stage&&f.size===size&&fold(f.name)===fold(name);
      });
      const id=existing||(known?.sizes.includes(size)?stamp(known.name,size):'~'+stage+':'+size+':'+(known?.name||name));
      if(!entry(id)){
        refresh('Use a fly name with letters and simple punctuation.');
        pattern.focus();
        return;
      }
      update(id,true);
      view('saved');
      refresh((existing?'Already saved ':'Added ')+sizeLabel(entry(id))+'.');
      find('[data-view="saved"]').focus();
    };
    for(const button of dialog.querySelectorAll('[data-view]'))button.onclick=()=>view(button.dataset.view);
    find('input').oninput=render;
    find('select').onchange=render;
    find('.fb-list').onclick=e=>{
      const button=e.target.closest('button[data-pair]');
      if(button)update(button.dataset.pair,button.getAttribute('aria-pressed')!=='true');
    };
  }
  let mode='all',opener;
  function view(next){
    mode=next;
    const custom=mode==='custom';
    for(const name of ['.fb-search','.fb-help','.fb-list'])find(name).hidden=custom;
    find('form').hidden=!custom;
    for(const b of dialog.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===mode));
    if(custom){
      const form=find('form');
      form.reset();
      form.elements.pattern.value=find('input').value.slice(0,40);
      form.elements.roleIndex.value=find('select').value;
      form.elements.pattern.focus();
      refresh('Add a pattern that isn’t in the list.');
      return;
    }
    find('input').value='';find('select').value='';
    render();
  }
  function render(){
    if(mode==='custom')return;
    const query=fold(find('input').value).split(' ').filter(Boolean),type=find('select').value;
    const target=document.querySelector('.fly-box [data-target]')?.dataset.target;
    const current=pairs.get(target);
    const rank=p=>current?.name===p.name?-1:0;
    const patterns=Array.from(catalog.values());
    for(const id of saved){
      const fly=entry(id);
      if(fly?.custom)patterns.push({...fly,sizes:[fly.size],id});
    }
    const rows=patterns.filter(p=>{
      if(type!==''&&p.stage!==Number(type))return false;
      const visible=mode==='saved'&&!p.custom?p.sizes.filter(n=>saved.has(stamp(p.name,n))):p.sizes;
      if(!visible.length)return false;
      const words=fold(p.name+' '+roles[p.stage]);
      return query.every(q=>/^\d+$/.test(q)?visible.includes(Number(q))||words.split(' ').includes(q):words.includes(q));
    }).sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name));
    const list=find('.fb-list');
    list.innerHTML=rows.map(p=>{
      const choices=p.sizes.map(size=>{
        const id=p.id||stamp(p.name,size);
        return '<button type="button" data-pair="'+esc(id)+'" aria-pressed="'+saved.has(id)+'" aria-label="'+esc(p.name)+' #'+size+'">#'+size+'</button>';
      }).join('');
      return '<section><div class="fb-pattern">'+art(p.stage)+'<div><h3>'+esc(p.name)+'</h3><span>'+roles[p.stage]+
        (p.custom?' · Custom':'')+'</span></div></div><div class="fb-sizes">'+choices+'</div></section>';
    }).join('')||'<p class="fb-empty">'+(mode==='saved'&&!saved.size?'Your box is empty. Choose All patterns to add flies.':'No matches. Try another filter or choose + Custom to add your own pattern.')+'</p>';
    list.scrollTop=0;
    refresh();
  }
  function refresh(message){
    find('[data-view="saved"]').textContent='Saved ('+saved.size+')';
    for(const button of dialog.querySelectorAll('[data-pair]'))button.setAttribute('aria-pressed',String(saved.has(button.dataset.pair)));
    find('.fb-status').textContent=message||(!saved.size?'What’s in your box? Start with a fly you carry.':saved.size+' saved · We’ll look in your box first.');
    find('.fb-storage').textContent=persistent?'Saved in this browser on this device.':'Storage unavailable. Changes last only on this page.';
  }
  function open(button,pattern=''){
    if(!dialog)build();
    if(dialog.open)return;
    opener=button;
    read();sync();
    view(!pattern&&saved.size?'saved':'all');
    if(pattern){find('input').value=pattern;render();}
    dialog.showModal();
  }
  function connect(){
    read();
    const start=()=>{
      sync();
      if(location.hash==='#my-fly-box')open();
    };
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});
    else start();
    document.addEventListener('click',event=>{
      const button=event.target.closest('[data-fly-library],[data-fly-add]');
      if(!button)return;
      if(button.hasAttribute('data-fly-library'))open(button);
      else{
        const box=button.closest('.fly-box');
        update(button.dataset.flyAdd,true);
        box?.querySelector('[data-fly-library]')?.focus({preventScroll:true});
      }
    });
    root.addEventListener('hashchange',()=>{if(location.hash==='#my-fly-box')open();});
    const reload=()=>{
      read();sync();
      if(dialog?.open)render();
    };
    root.addEventListener('storage',event=>{if(event.key===key||event.key===null)reload();});
    root.addEventListener('pageshow',event=>{if(event.persisted)reload();});
  }
  root.TroutBox={open,setup,stamp,decode,match,describe,controls};
})(globalThis);
