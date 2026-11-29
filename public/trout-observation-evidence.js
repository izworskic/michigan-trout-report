(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TroutObservationEvidence=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 // Same 24-hour eligibility contract as lib/usgs.js. Never renew a sensor
 // with a sibling observation, fetch timestamp, cache hit or page load.
 const MAX_AGE_MS=24*60*60*1000;
 const fields={flow:['flow','flowPct','flowLabel','timestamp'],temp_c:['tempC','tempF','tempLabel'],gage:['gage'],turbidity_fnu:['turbidity_fnu','turbidityLabel','turbidityNote'],do_mgl:['do_mgl','doLabel','doNote']};
 const numeric={flow:'flow',temp_c:'tempF',gage:'gage',turbidity_fnu:'turbidity_fnu',do_mgl:'do_mgl'};
 function eligible(c,field,now=Date.now()){
  const stamp=Date.parse(c?.observationTimes?.[field]||'');
  return c?.observationStates?.[field]==='fresh'&&Number.isFinite(stamp)&&stamp<=now&&now-stamp<=MAX_AGE_MS&&Number.isFinite(c[numeric[field]]);
 }
 function project(c,now=Date.now()){
  if(!c)return c;
  const next={...c,observationStates:{...c.observationStates}};
  let changed=false,derivedChanged=false,any=false;
  for(const [field,keys] of Object.entries(fields)){
   if(eligible(c,field,now)){any=true;continue;}
   const hadValue=Number.isFinite(c[numeric[field]])||field==='temp_c'&&Number.isFinite(c.tempC);
   if(hadValue){changed=true;if(field==='flow'||field==='temp_c')derivedChanged=true;next.observationStates[field]='expired-or-unverified';}
   for(const key of keys)next[key]=null;
  }
  // Do not invent a replacement rating from rounded or partial values.
  // Preserve an unchanged server-supported adverse partial rating; retire
  // the original combined rating if a contributing measurement is lost.
  if(derivedChanged||!any||c.evidenceState==='complete'&&(!eligible(c,'flow',now)||!eligible(c,'temp_c',now))){
   next.ratingKey='UNRATED';next.rating=null;next.adviceSupported=false;
   next.evidenceState=any?'partial':'unavailable';
  }
  if(changed)next.expiredEvidence=true;
  return next;
 }
 function river(data,now=Date.now()){
  if(!data)return data;
  const c=project(data.primaryConditions,now);
  return {...data,primaryConditions:c,gauges:(data.gauges||[]).map(g=>({...g,conditions:project(g.conditions,now)})),
    history:c?.expiredEvidence?{...data.history,similarDays:[],hasEnough:true,message:'Current conditions no longer support a historical match'}:data.history};
 }
 function recommendation(rec,now=Date.now()){
  if(!rec)return rec;
  const c=project(rec.conditions,now);
  return {...rec,conditions:{...c,adviceSupported:c?.adviceSupported===true&&eligible(c,'flow',now)&&eligible(c,'temp_c',now)}};
 }
 function stamp(c,field){
  if(!eligible(c,field))return '';
  return new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(c.observationTimes[field]));
 }
 function watch(check){
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
  window.addEventListener('pageshow',check);window.addEventListener('focus',check);
  setInterval(check,60000);
 }
 return {MAX_AGE_MS,eligible,project,river,recommendation,stamp,watch};
});
