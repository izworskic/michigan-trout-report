// Observations and checks for a single stretch. Never changes the comparison,
// a fishing window, or a station reading. The thermometer lives in this view.
(function(root){
  'use strict';
  const H=3600000,M=root.TroutReaches,T=root.TroutToday;
  const cache=new Map(),panels=new WeakMap();
  const hour=new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',hour:'numeric',hourCycle:'h23'});
  const fresh=(at,now,limit)=>now-Date.parse(at)>=0&&now-Date.parse(at)<=limit;
  const source=station=>'/api/trout-today?field='+encodeURIComponent(station);
  async function fetchWeather(station){
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),6500);
    try{
      const response=await fetch(source(station),{signal:ctrl.signal});
      return response.ok?await response.json():null;
    }catch{return null;}finally{clearTimeout(timer);}
  }
  function forecast(payload,station,now){
    if(payload?.station!==station||payload.day!==M.day(now)||!fresh(payload.checkedAt,now,H)||
      M.day(Date.parse(payload.checkedAt))!==payload.day)return null;
    return root.TroutWeather.read(payload.weather,station,now,payload.day);
  }
  function weatherNote(f,kind){
    const hours=f?.hours.slice(0,3);
    if(!hours?.length)return {text:'Local NWS forecast unavailable.'};
    const when=h=>h===hours[0]?'this hour':'at '+h.time+' ET';
    const hazard=hours.find(h=>['thunder','heavy','ice'].includes(h.type));
    if(hazard){
      const what={thunder:'Thunderstorms',heavy:'Heavy rain',ice:'Icy precipitation'}[hazard.type];
      return {hold:true,text:what+' possible '+when(hazard)+'. Check the NWS forecast before leaving.'};
    }
    const rain=hours.find(h=>h.type==='rain'&&h.pop>=35);
    const wind=hours.find(h=>h.gust>=30||h.wind>=20)||hours.find(h=>h.gust>=24||h.wind>=14);
    if(wind&&(wind.gust>=30||wind.wind>=20))return {hold:true,text:
      (wind.gust>=30?'Gusts to '+wind.gust:'Wind at '+wind.wind)+' mph '+when(wind)+'. Recheck the wind before heading out.'};
    if(rain){
      const check=kind==='tailwater'?'Check the dam gauge for a release change.':
        kind==='runoff'?'Watch for a rise or a change in clarity on the Rifle.':
        kind==='downstream'?'Recheck flow at this crossing after rain.':'Watch for a change in level or clarity after rain.';
      return {text:rain.pop+'% chance of rain '+when(rain)+'. '+check};
    }
    if(wind)return {text:(wind.gust>=24?'Gusts to '+wind.gust:'Wind at '+wind.wind)+' mph '+when(wind)+'. Ripples can hide subtle rises.'};
    const wet=hours.reduce((a,b)=>b.pop>a.pop?b:a);
    if(wet.pop>=35)return {text:wet.pop+'% chance of '+({snow:'snow',mix:'rain or snow'}[wet.type]||'precipitation')+' '+when(wet)+'.'};
    const h=hours[0],later=hours.at(-1);
    if(later.air>=h.air+6)return {text:'Air could reach '+later.air+'°F by '+later.time+' ET. '+
      (kind==='groundwater'?'Spring-fed water may warm more slowly.':'Check for a rise on the thermometer.')};
    return {text:'This hour · '+h.air+'°F air · '+h.wind+' mph wind · '+h.pop+'% precipitation.'};
  }
  function insect(data,key,temp,now){
    if(!T.valid(data,now)||!Number.isFinite(temp))return '';
    const h=T.hatchAt(data.windows,temp,now,key);
    if(!h||h.hours[0]>Number(hour.format(now))+2)return '';
    const name=h.name.toLowerCase();
    const watch=h.id==='midge'?'Look for tiny dimples along a slow seam.':'Watch for insects on the surface and repeated rises.';
    const label=h=>h===24?'midnight':(h%12||12)+(h>=12?' pm':' am');
    return 'Possible '+name+' activity · usually '+h.hours.map(label).join('–')+' ET. '+watch;
  }
  function interpret(context,f,now,manual=null){
    const {water:w,monitor:r,key,allowHatch,data}=context;
    const profile=w&&root.TroutResponse.profile(w.station);
    const weather=weatherNote(f,profile?.kind);
    const local=manual&&Number.isFinite(manual.temp)&&manual.temp>=30&&manual.temp<=95&&
      w?.trend&&w.temp==null&&!r&&now>=manual.at&&now-manual.at<H/2&&
      M.day(now)===M.day(manual.at)&&manual.station===w?.station;
    const measured=r?r.tempF:w?.thermal?w.temp:null;
    const temp=local?manual.temp:measured;
    const warm=r?r.change2h>=.5:w?.thermal?.kind==='warming';
    const cool=r?r.change2h<=-.5:w?.thermal?.kind==='cooling';
    const label=local?'Your reading · '+temp+'°F. ':'';
    const result=(text,hatch='')=>({text:label+text,hatch,weather:weather.text});
    if(temp>=68)return result('Give trout a break. Leave this stretch to cool down.');
    if(temp>=64.5||temp>=63&&warm)return result('Water is near or above our warm-water cutoff. Check for cooler water.');
    if(weather.hold)return result(local?'Recheck conditions before using this reading.':'');
    if(w?.trend?.penalty||w?.thermal?.kind==='variable')return result('Recheck the gauge for a steadier trend before judging this stretch.');
    if(w?.temp!=null&&!w.thermal)return result('Check the water here. A recent temperature trend is missing.');
    if(temp==null){
      if(w?.trend?.kind==='rise')return result('Flow is climbing. Compare the next gauge reading and check water clarity at the bank.');
      if(w?.trend?.kind==='fall')return result('Flow is falling. Check whether the water is clearing where you plan to fish.');
      if(w?.median&&w.flow>w.high)return result('Flow is above the usual range. Check whether it starts dropping toward the median.');
      if(w?.median&&w.flow<w.low)return result('Flow is below the usual range. Check water temperature in the main current.');
      if(w?.median)return result('Flow is '+Math.round(w.flow/w.median*100)+'% of the daily median. Check the temperature in moving water.');
      return result('Take a temperature reading in moving water at this stretch.');
    }
    if(temp<38)return result('That’s cold water. I’d want to see the thermometer move up and stay there.');
    if(temp>=61)return result(warm?'Water is warming. Recheck soon for heat stress.':'Watch for warming and recheck with a thermometer.');
    if(cool&&temp<46)return result('Cold water is cooling further. Look for that drop to level off.');
    if(r&&(!Number.isFinite(r.change2h)||Math.abs(r.change2h)>=3))
      return result('Confirm the trend with the next sensor reading.');
    const hatch=allowHatch?insect(data,key,temp,now):'';
    if(r){
      if(hatch)return result('',hatch);
      return result(warm?'Check whether the two-hour rise holds.':cool?'Watch for the cooling to slow.':'');
    }
    if(local)return result(hatch?'':'Nothing on the hatch calendar fits the next few hours. Take a minute to watch the surface.',hatch);
    if(!w.trend)return result('Take a look at the bank and the color of the water. We’re missing part of the flow record.',hatch);
    const note=warm?'Water is warming. Check whether that rise holds.':
      cool?'Water is cooling. Recheck the temperature at the river.':
      w.thermal.warmer>=2&&Number(hour.format(now))<15?'Check for another afternoon rise on the thermometer.':
      'Compare the next reading with the current level and check clarity at the bank.';
    return result(note,hatch);
  }
  function mount(box,context){
    if(!box)return;
    const {station,water:w,monitor:r}=context;
    let state=panels.get(box);
    const id=[station,context.key,context.method,context.place,M.day(),w?.temp==null].join('/');
    if(!state||state.id!==id){
      state={id,manual:null};
      panels.set(box,state);
      const enter=w&&w.temp==null&&w.trend;
      box.innerHTML=(r?'':'<strong>What to check</strong>')+
        '<div class="field-weather"></div><div class="field-note" role="status"></div>'+
        (enter?'<div class="field-entry"><label>My water temperature (°F)<input type="number" min="30" max="95" step="0.1" inputmode="decimal" autocomplete="off"></label>'+
        '<button type="button">Check reading</button></div><small>Only on this page for 30 minutes. No effect on rankings.</small>':'');
      if(enter){
        const input=box.querySelector('input'),button=box.querySelector('button');
        const reset=()=>{clearTimeout(state.timer);state.manual=null;input.value='';button.textContent='Check reading';};
        state.reset=reset;
        button.onclick=()=>{
          if(state.manual)reset();
          else{
            if(!Number.isFinite(input.valueAsNumber)||!input.validity.valid){
              input.setCustomValidity('Enter a water temperature from 30 to 95°F in tenths or whole degrees.');
              input.reportValidity();return;
            }
            state.manual={station,temp:input.valueAsNumber,at:Date.now()};
            button.textContent='Clear reading';
            state.timer=setTimeout(()=>{reset();state.paint();},H/2);
          }
          state.paint();
        };
        input.oninput=()=>{clearTimeout(state.timer);input.setCustomValidity('');state.manual=null;button.textContent='Check reading';state.paint();};
        input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();button.click();}};
      }
    }
    const now=Date.now();
    let entry=cache.get(station);
    if(!entry||(!entry.pending&&(entry.until<=now||entry.day!==M.day(now)))){
      entry={day:M.day(now)};
      entry.pending=fetchWeather(station).then(payload=>{
        entry.payload=payload;
        entry.until=Date.now()+(payload?.weather?900000:180000);
        entry.pending=null;
      });
      cache.set(station,entry);
    }
    state.paint=()=>{
      if(!box.isConnected||panels.get(box)!==state)return;
      const at=Date.now();
      if(state.manual&&(at-state.manual.at>=H/2||at<state.manual.at))state.reset();
      if(r?!root.TroutMonitors.recent(context.report,context.key,r.code,at):
        !T.valid(context.data,at)||w.trend&&!fresh(w.flowAt,at,2*H)||w.thermal&&!fresh(w.tempAt,at,2*H)){
        box.hidden=true;state.reset?.();return;
      }
      box.hidden=false;
      const f=forecast(entry.payload,station,at);
      const report=interpret(entry.pending?{...context,allowHatch:false}:context,f,at,state.manual);
      const weather=box.querySelector('.field-weather'),note=box.querySelector('.field-note');
      const content=[report.text,report.hatch].filter(Boolean).join(' ');
      if(note.textContent!==content)note.textContent=content;
      const text=entry.pending?'Checking local weather…':report.weather;
      if(weather.dataset.note!==text){
        weather.dataset.note=text;weather.textContent=text;
        if(f){
          const link=document.createElement('a'),[lat,lon]=f.point.split(',');
          link.href='https://forecast.weather.gov/MapClick.php?lat='+lat+'&lon='+lon;
          link.textContent='NWS';link.title='Forecast issued '+T.fullTime(f.issued);
          weather.append(' ',link);
        }
      }
    };
    state.paint();
    entry.pending?.then(state.paint);
  }
  root.TroutField={mount,interpret,forecast};
})(globalThis);
