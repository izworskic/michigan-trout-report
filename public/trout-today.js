// Shared by the home comparison and the map. Each row ties a specific place
// to a rule segment in TroutReaches. Only the reviewed station/place pairs
// below can use a reading. Nearby branches, impoundments and old pins cannot.
(function(root){
  'use strict';
  const M=root.TroutReaches,E=root.TroutObservationEvidence;
  if(!M||!E)return;
  const H=3600000;
  const options=[
    // Map key, place, local gauge (if any), other reviewed places on that water.
    ['muskegon',156,'04121970',[159,155]],
    ['muskegon',165,'04122001',[158,161,160]],
    ['muskegon',168,'04122025'],
    ['manistee','bas-1106','04123500',['bas-1105']],
    ['manistee','bas-1073','04124000'],
    ['manistee',176,'04124200'],
    ['manistee','bas-659','04125550',[174]],
    ['little-manistee','bas-652','04126195'],
    ['little-manistee','bas-560'],
    ['pere-marquette','bas-703','04122500'],
    ['pere-marquette','fs-47658'],
    ['pere-marquette','fs-47662'],
    ['main-stem',254],
    ['main-stem',268,'04136000'],
    ['main-stem',274,'04136500'],
    ['main-stem',272,'04136500',[276,293]],
    ['main-stem',271,'04136900'],
    ['north-branch',247,'04135800',[246,248]],
    ['south-branch',229,'04135700'],
    ['rifle',204],
    ['rifle','bas-69','04142000'],
    ['boardman',147,'04126970',['bas-365',145]],
    ['boardman','rule-beitner',null,[],'down'],
    ['black-main',67],['black-main',69],['black-east',31],
    ['pigeon',96,'04128990',[91]],
    ['pigeon',90,null,[],'down'],
    ['pigeon',97],
    ['sturgeon',116],
    ['sturgeon','bas-231','04127997'],
    ['sturgeon-west',114],
    ['sturgeon-delta',185,'04057510',[184]],
    ['jordan',47,'04127800'],
    ...Object.entries(M.branches).filter(([,r])=>r.tributary).map(([k,r])=>[k,r.start])
  ];
  const places=options.flatMap(([key,id,station,near=[],direction])=>{
    const b=M.branches[key],stop=M.select(key,id);
    if(!stop||!b.mapped.includes(stop))return [];
    const side=direction?M.boundary(key,id)?.[direction]:stop[2];
    if(!Number.isInteger(side))return [];
    return [{key,id,station,near,side,title:b.title,place:id===176?'Main stem at Woodpecker Creek':(direction?'Below ':'')+stop[1],
      link:M.link(b.water,id)+(direction?'&side='+direction:'')}];
  });
  const stamped=new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  const fullTime=t=>stamped.format(new Date(t));
  const clock=new Intl.DateTimeFormat('en-US',{hourCycle:'h23',hour:'2-digit',minute:'2-digit',timeZone:'America/Detroit'});
  function hour(now){
    const [h,m]=clock.format(new Date(now)).split(':').map(Number);
    return h+m/60;
  }
  const methods={any:'Any method',fly:'Artificial fly',lure:'Spinning lure',bait:'Natural bait'};
  function methodFits(rule,method){
    if(!Object.hasOwn(methods,method))return false;
    if(method==='any'||method==='fly')return true;
    if(rule.headline==='Artificial flies only')return false;
    if(method==='bait')return rule.headline==='Lures or natural bait';
    return ['Artificial lures only','Lures or natural bait'].includes(rule.headline);
  }
  const hourText=h=>h===24?'midnight':(h%12||12)+(h>=12?' pm':' am');
  function hatchAt(windows,temp,now,key){
    const time=hour(now);
    const suitable=windows.filter(w=>Array.isArray(w?.water)&&Array.isArray(w?.hours)
      && w.water.length===2 && w.hours.length===2 && [...w.water,...w.hours].every(Number.isFinite)
      && w.water[0]<=temp && temp<=w.water[1] && w.hours[0]>=0 && w.hours[0]<w.hours[1] && w.hours[1]<=24
      && typeof w.name==='string' && typeof w.fly==='string'
      && (w.id!=='hex'||['north-branch','main-stem','south-branch'].includes(key))
      && (!['hendrickson','brown-drake'].includes(w.id)||['north-branch','main-stem','south-branch','manistee'].includes(key)));
    // When several windows overlap, prefer the closer thermal fit and
    // keep the general midge pattern as a fallback.
    const offset=w=>Math.abs(temp-(w.water[0]+w.water[1])/2);
    const next=suitable.filter(w=>w.hours[1]>time)
      .sort((a,b)=>Math.max(time,a.hours[0])-Math.max(time,b.hours[0])||Number(a.id==='midge')-Number(b.id==='midge')||offset(a)-offset(b))[0];
    if(!next)return null;
    const [start,end]=next.hours;
    return {...next,active:start<=time,period:start<=time?'now to '+hourText(end):hourText(start)+'–'+hourText(end)};
  }
  function valid(data,now){
    const age=now-Date.parse(data?.checkedAt);
    return data?.version===1 && data.day===M.day(now) && age>=-60000 && age<=H &&
      M.day(Date.parse(data.checkedAt))===data.day && Array.isArray(data.rivers) && Array.isArray(data.windows);
  }
  function coverage(data,now=Date.now()){
    if(!valid(data,now))return 'Picks paused. Recheck the gauges for current readings.';
    const gauges=data.rivers.flatMap(r=>Array.isArray(r?.allGauges)?r.allGauges:[]);
    const recent=field=>gauges.some(g=>E.eligible(g?.conditions,field,now)&&
      now-Date.parse(g.conditions.observationTimes[field])<=6*H);
    if(!recent('flow')&&!recent('temp_c'))return 'Picks paused. No recent gauge readings are available.';
    if(!recent('flow'))return 'Picks paused. Recent flow readings are unavailable.';
    if(!recent('temp_c'))return 'Picks paused. Recent water temperatures are unavailable.';
    if(!gauges.some(g=>g?.conditions?.stats?.p50>0))return 'Picks paused. Historical flow comparisons are unavailable.';
    return '';
  }
  function reading(data,key,id,now){
    const b=M.branches[key],ref=M.reference(key,id);
    const reports=data.rivers.filter(r=>r?.id===(ref.river||b.river));
    if(reports.length!==1)return null;
    const river=reports[0];
    if(!Array.isArray(river?.allGauges))return null;
    const matches=river.allGauges.filter(g=>g?.id===ref.station);
    if(matches.length!==1)return null;
    const c=matches[0].conditions;
    const recent=field=>E.eligible(c,field,now)&&now-Date.parse(c.observationTimes[field])<=6*H;
    const flow=recent('flow')&&c.flow>=0?c.flow:null;
    const temp=recent('temp_c')?c.tempF:null;
    const oxygen=recent('do_mgl')?c.do_mgl:null;
    const {p25,p50,p75,sampleCount}=c?.stats||{};
    const baseline=[p25,p50,p75].every(Number.isFinite)&&p25>=0&&p50>0&&p25<=p50&&p50<=p75&&
      (sampleCount==null||(Number.isInteger(sampleCount)&&sampleCount>=3));
    const median=baseline?p50:null;
    const water={gauge:ref.gauge,station:ref.station,flow,temp,oxygen,median,
      sampleCount:baseline?sampleCount:null,
      low:baseline?p25:null,high:baseline?p75:null,flowAt:flow==null?null:c.observationTimes.flow,
      tempAt:temp==null?null:c.observationTimes.temp_c};
    water.trend=root.TroutFlow?.trend(c?.trace,water,now)??null;
    water.thermal=root.TroutTemperature?.trend(c?.temperature,water,now,data.day)??null;
    water.forecast=root.TroutWeather?.read(c?.forecast,water.station,now,data.day)??null;
    return water;
  }
  function assess(data,key,id,side,method='any',now=Date.now()){
    const b=M.branches[key],stop=M.select(key,id);
    const rule=M.rules(key,side,M.day(now),now);
    const result={key,rule,method,eligible:false};
    const out=(state,reason)=>{
      const observation=['missing','baseline'].includes(state)?root.TroutResponse?.observation(result.water):'';
      return {...result,state,reason,observation};
    };
    if(!b||!stop||!b.mapped.includes(stop))return out('review','The location is still under review.');
    if(!rule)return out('unknown',!M.rules(key,0,M.day(now),now)?
      'The reviewed DNR guide does not cover today. Check the current rules.':'Confirm the exact stretch on the DNR map.');
    const boundary=M.boundary(key,id);
    if(!(boundary?[boundary.up,boundary.down,boundary.center].includes(side):stop[2]===side))
      return out('unknown','Confirm your side of the boundary.');
    if(!rule.fishing)return out('closed',rule.headline+'. '+rule.note);
    if(root.TroutWestPlaces?.some(p=>p.id===id&&p.closure))
      return out('access','There is an access alert. Check the Forest Service notice before you go.');
    if((b.caution&&side>0) || b.dispute?.id===id)return out('review','The boundary is disputed. Check your location with the DNR.');
    if(!methodFits(rule,method))return out('gear',rule.headline+'. Change your method to compare this stretch.');
    if(!b.station)return out('unmeasured',b.tributary?'No gauge on this tributary. The marker shows the junction only.':'No local USGS gauge for this branch.');
    const local=places.find(p=>p.key===key && p.side===side && (p.id===id||p.near.includes(id)));
    const ref=M.reference(key,id);
    if(key==='boardman' && id==='rule-beitner')return out('remote','Beitner Road has no current comparison. Mayfield measures upstream.');
    if(!local?.station || local.station!==ref.station)
      return out('remote','No local comparison here. Treat the gauge as a separate reference.');
    if(!valid(data,now))return out('unavailable','A fresh station check is unavailable. Recheck USGS before leaving.');
    const g=reading(data,key,id,now);
    if(!g)return out('unavailable','No matching USGS station report.');
    result.water=g;
    const {temp,flow,median,low,high,oxygen}=g;
    // Adverse readings stand on their own. Missing information never earns a ranking.
    if(temp!=null&&temp>=68)return out('hot',temp+'°F at the gauge. Give trout a break and look for cooler water.');
    // Keep the old whole-degree warm-water guard when showing tenths.
    if(temp!=null&&Math.round(temp)>=65)return out('warm',temp+'°F at the gauge. Check for cooler water before targeting trout.');
    if(temp>=63 && g.thermal?.kind==='warming')
      return out('warming',temp+'°F and warming toward our cutoff. Choose cooler water.');
    if(oxygen!=null&&oxygen<5)return out('oxygen','Low dissolved oxygen at the gauge. Give trout a break.');
    if(flow===0)return out('flow','Zero flow reported. Check the gauge before planning a trip.');
    if(flow!=null&&median!=null&&(flow>1.5*median||flow<0.5*median))
      return out('flow','Flow is '+Math.round(flow/median*100)+'% of the daily median. Look for water closer to its usual flow.');
    if(temp!=null&&temp<38)return out('cold',temp+'°F at the gauge. Expect a slow bite. Look for warmer water.');
    if(flow==null||temp==null)return out('missing',flow==null&&temp==null?
      'No recent flow or water temperature.':flow==null?'Recent flow is missing.':'Water temperature is missing or too old.');
    if(!median)return out('baseline','No historical flow range for today at this station.');
    if(Math.abs(Date.parse(g.flowAt)-Date.parse(g.tempAt))>2*H)
      return out('gap','Flow and temperature were measured more than two hours apart.');
    const hatch=hatchAt(data.windows,temp,now,key);
    const localHour=hour(now);
    const waterWindow=root.TroutTemperature?.timing(g,hatch,localHour,now);
    // Only an explicitly linked upstream gauge may add a caution. Keep its
    // observations separate from this place's flow, temperature and weather.
    const upstreamId=root.TroutResponse?.profile(g.station)?.up;
    const up=upstreamId&&places.find(p=>p.key===key&&p.station===upstreamId);
    const upstream=up?reading(data,up.key,up.id,now):null;
    const window=root.TroutWeather?.plan(g,g.forecast,waterWindow,hatch,localHour,method,upstream)??
      {kind:'check',title:'Check local conditions',reason:'Trip timing is unavailable.',weight:0};
    const normal=flow>=low&&flow<=high;
    const ratio=flow/median;
    const pct=Math.round((ratio-1)*100);
    // Internal ordering only. Temperature and relative flow dominate. An insect
    // window breaks close comparisons without rescuing an unsuitable reading.
    const score=40-Math.max(0,52-temp)*1.6-Math.max(0,temp-60)*2
      +(normal?12:0)-Math.abs(1-ratio)*23+(hatch?(hatch.active?5:3):0)-(g.trend?.penalty||0)+(window?.weight||0);
    const flowText=normal?'within its usual range':flow>high?'above its usual range':'below its usual range';
    const reason=(temp<46?'Cold water. ':temp>=61?'Watch for warming. ':'')+
      (g.trend?.note||'Flow is '+flowText+' for this date.');
    return {...result,eligible:true,state:'consider',score,reason,hatch,pct,normal,window,waterWindow};
  }
  function tactic(row){
    if(!row.eligible)return '';
    const h=row.hatch,slow=row.water.temp<46;
    if(row.method==='lure')return slow?'Retrieve a small spinner slowly through softer current.':'Try a small spinner along the edge of faster water.';
    if(row.method==='bait')return slow?'Drift slowly near the bottom of a deeper run.':'Try a short drift along a current seam.';
    if(h?.id==='midge')return 'Start with a #20 Zebra Midge. Drift it deep along a slow seam.';
    if(h)return 'Watch for rises. A pattern to try is '+h.fly+'.';
    return slow?'Try a slow, deep nymph drift.':'Look for feeding fish before picking a dry fly. Try a nymph along a seam.';
  }
  function priority(row){
    const v=row.window;
    if(v?.kind==='switch'||v?.kind==='check'&&v.seek)return 2;
    return v?.start!=null?0:1;
  }
  function compare(data,{water='all',method='any',now=Date.now()}={}){
    return places.filter(p=>water==='all'||p.key===water).map(p=>({...p,...assess(data,p.key,p.id,p.side,method,now)}))
      .sort((a,b)=>Number(b.eligible)-Number(a.eligible)||
        priority(a)-priority(b)||
        (b.score||0)-(a.score||0)||a.title.localeCompare(b.title));
  }
  // Offer an actual open alternative, retaining tackle and the same clock.
  // A second listing on the same river is not a change of water.
  function otherRiver(data,row,now=Date.now()){
    const cool=['warm','hot','warming'].includes(row?.state);
    const warm=row?.state==='cold'||row?.window?.kind==='switch';
    if(!cool&&!warm&&row?.window?.kind!=='later'&&!row?.window?.seek)return null;
    const w=row.water;
    return compare(data,{method:row.method,now}).find(p=>p.eligible && p.window?.kind==='go' &&
      p.water.station!==w.station && M.branches[p.key].river!==M.branches[row.key].river &&
      (cool?p.water.temp<=60:warm?p.water.temp>w.temp:row.window.seek?p.water.temp<=60:p.water.temp>=w.temp))||null;
  }
  async function load(){
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10500);
    try{
      const response=await fetch('/api/trout-today',{signal:ctrl.signal});
      if(!response.ok)return null;
      const data=await response.json();
      return valid(data,Date.now())?data:null;
    }catch{return null;}finally{clearTimeout(timer);}
  }
  root.TroutToday={coverage,fullTime,places,methods,load,assess,compare,valid,tactic,otherRiver,hatchAt,methodFits};
})(globalThis);
