// A river guide displays only its named station. A cache hit never renews an observation.
document.querySelectorAll('#widgetContent[data-station],[data-field-gauge]').forEach(function(host){
  'use strict';
  const {river,station,reach,tributary}=host.dataset;
  const E=globalThis.TroutObservationEvidence;
  const link='https://waterdata.usgs.gov/monitoring-location/USGS-'+station+'/';
  const get=async url=>{
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
    try{
      const r=await fetch(url,{signal:controller.signal});
      return r.ok?await r.json():null;
    }catch{return null;}finally{clearTimeout(timeout);}
  };
  const unavailable=()=>{
    host.innerHTML=`<p style="color:#41574f">We haven’t got a fresh reading here. <a href="${link}">Check USGS ${station}</a></p>`;
  };
  if(!E){unavailable();return;}
  let raw,advice,signature;
  function render(){
    const c=E.project(raw);
    const times=[['flow','Flow'],['temp_c','Temperature'],['gage','Height']]
      .filter(([k])=>E.eligible(c,k)).map(([k,title])=>title+' · '+E.stamp(c,k));
    const verified=E.recommendation(advice);
    const rec=verified && ['flow','temp_c'].every(k=>
      E.eligible(c,k)&&c.observationTimes[k]===verified.conditions?.observationTimes?.[k])?verified:null;
    const next=JSON.stringify([times,c?.ratingKey,rec?.conditions?.adviceSupported,!!advice]);
    if(next===signature)return;
    signature=next;
    if(!times.length||!c?.ratingKey){unavailable();return;}
    host.innerHTML=`<p style="margin:4px 0 12px;color:#41574f;font:13px/1.6 system-ui"><a href="${link}">USGS ${station}</a> · ${times.join(' / ')}</p>`+
      renderFullWidget(c,rec,river);
    const map=host.querySelector('a[href^="/map.html?river="]');
    if(tributary){
      // The station belongs to the creek. The parent report and map default
      // to the main stem, so keep this reader on the named station.
      map?.parentElement?.remove();
    }else if(map&&reach)map.href='/map.html?reach='+reach;
  }
  get('/api/river/'+river).then(data=>{
    raw=data?.success && data.id===river?data.gauges?.find(g=>g.id===station)?.conditions:null;
    render();
    E.watch(render);
    if(!tributary&&data?.primaryGauge===station&&E.project(raw)?.evidenceState==='complete')get('/api/recommend?id='+river).then(r=>{
      advice=r?.success?r:null;render();
    });
  }).catch(unavailable);
});
