// Reading and following links work without scripting.
(function(){
  'use strict';
  const get=id=>document.getElementById(id);
  const filter=get('river-find');
  if(filter){
    const clean=t=>t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'');
    const rows=Array.from(get('river-shelf').children,node=>({node,text:clean(node.textContent)}));
    function apply(){
      const query=clean(get('guide-query').value),area=get('peninsula').value;
      let count=0;
      for(const {node,text} of rows){
        node.hidden=!!((area&&area!==node.dataset.peninsula)||!text.includes(query));
        if(!node.hidden)count++;
      }
      get('guide-count').textContent=count+(count===1?' guide':' guides');
      get('guide-empty').hidden=!!count;
    }
    filter.onsubmit=e=>e.preventDefault();
    filter.oninput=filter.onchange=apply;
    filter.onreset=()=>{setTimeout(apply,0);get('guide-query').focus();};
    filter.hidden=false;
    window.addEventListener('pageshow',apply);
    apply();
  }
  const pane=get('privacy-controls');
  if(!pane)return;
  const key='mtr.blockOptional.v1',button=get('privacy-change'),status=get('privacy-status');
  const fail=()=>{
    button.hidden=true;
    status.textContent='This browser won’t save the setting. Use its privacy controls to manage tracking and site data.';
  };
  function sync(){
    try{
      const off=localStorage.getItem(key)==='1',gpc=navigator.globalPrivacyControl===true;
      button.hidden=gpc;
      status.textContent=gpc?'Your browser’s Global Privacy Control is on. This site skips analytics and advertising scripts.':
        off?'Analytics and advertising scripts are off on this browser.':'This browser uses the site defaults. Any regional consent choices still apply.';
      button.textContent=off?'Restore site defaults':'Turn off analytics and ad scripts';
    }catch{fail();}
  }
  button.onclick=()=>{
    try{
      if(localStorage.getItem(key)==='1')localStorage.removeItem(key);
      else localStorage.setItem(key,'1');
      sync();
    }catch{fail();}
  };
  pane.hidden=false;
  sync();
  window.addEventListener('storage',sync);
  window.addEventListener('pageshow',sync);
})();
