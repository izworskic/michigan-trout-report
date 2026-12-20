// The same hourly comparison runs on the map and on the home planner.
// Water, access and rule decisions are made before this module runs.
(function(root){
  'use strict';
  const H=3600000;
  const et=new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',hour:'numeric'});
  const time=ms=>et.format(ms).toLowerCase().replace(/\s+/g,' ');
  const types={unspecified:'Precip',rain:'Rain',snow:'Snow',ice:'Ice',mix:'Mix',heavy:'Heavy rain',
    thunder:'Thunder',fog:'Fog',other:'Other'};
  const valid=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  function read(report,station,now,day){
    const age=now-Date.parse(report?.issued);
    if(!report||report.station!==station||typeof report.point!=='string'||!(age>=0&&age<=12*H)||
      !/^(APX|GRR|MQT|DTX)\/\d{1,3},\d{1,3}$/.test(report.grid)||
      !/^4[1-9]\.\d{4},-(?:8[2-9]|9[01])\.\d{4}$/.test(report.point)||
      !Array.isArray(report.hours)||report.hours.length>25)return null;
    const start=Math.floor(now/H)*H,hours=[];
    for(const h of report.hours){
      const at=Date.parse(h?.at);
      if(at<start)continue;
      if(at!==start+hours.length*H||root.TroutReaches.day(at)!==day||
        !valid(h.air,-76,131)||!valid(h.sky,0,100)||!valid(h.pop,0,100)||
        !valid(h.wind,0,200)||!(h.gust===null||valid(h.gust,h.wind,249))||
        !Object.hasOwn(types,h.type))return null;
      hours.push({...h,time:time(at)});
    }
    if(!hours.length)return null;
    return {hours:hours.slice(0,7),point:report.point,issued:report.issued};
  }

  const serious=h=>['thunder','ice','heavy'].includes(h.type);
  const windy=h=>h.wind>=20||h.gust>=30;
  const wet=h=>h.pop>=60||h.pop>=35&&['rain','snow','mix'].includes(h.type);
  const precip=h=>({rain:'Rain',snow:'Snow',mix:'Rain and snow'}[h.type]||'Precipitation');
  const peak=(rows,key)=>{
    const values=rows.map(h=>h[key]).filter(Number.isFinite);
    return values.length?Math.max(...values):null;
  };
  const mean=(rows,key)=>Math.round(rows.reduce((sum,h)=>sum+h[key],0)/rows.length);
  function block(rows,i,w,hatch,local,method,response){
    const wind=peak(rows,'wind'),gust=peak(rows,'gust'),pop=peak(rows,'pop');
    const air=mean(rows,'air'),sky=mean(rows,'sky');
    const flies=method==='any'||method==='fly';
    const hatchTime=flies&&hatch&&local+i<hatch.hours[1]&&local+i+2>hatch.hours[0];
    const windCost=wind>=14||gust>=24?4:wind>=10||gust>=18?2:0;
    const showers=rows.some(h=>h.pop>=35)&&rows.every(h=>h.pop<35||h.type==='rain');
    const rainCost=pop>=60?4:pop<35?0:response.quietRain&&showers?1:2;
    const unsettled=w.trend.kind==='rise'||w.flow>w.high;
    const cost=windCost+(windCost&&flies?1:0)+rainCost+(unsettled&&rainCost?2:0);
    const bonus=(hatchTime?1:0)+(sky>=70&&(w.temp>=46||hatchTime)?1:0);
    return {i,wind,gust,pop,air,sky,cost,score:bonus-cost,windCost,rainCost};
  }
  function laterReason(a,b){
    if(b.windCost<a.windCost||a.blocked){
      if(a.gust>b.gust&&b.gust&&a.gust-b.gust>a.wind-b.wind)
        return 'Gusts ease from '+a.gust+' to '+b.gust+' mph.';
      if(b.wind<a.wind)return 'Wind eases from '+a.wind+' to '+b.wind+' mph.';
      return 'Check for lighter wind at the river.';
    }
    if(b.rainCost<a.rainCost&&b.pop<a.pop){
      return 'Precipitation chance drops from '+a.pop+'% to '+b.pop+'%.';
    }
    if(b.airBonus)return 'Air averages '+b.air+'°F then, up from '+a.air+'°F in the earlier window.';
    if(b.sky>a.sky)return 'Cloud cover increases from '+a.sky+'% to '+b.sky+'%.';
    return 'The later hours fit the current water and forecast better.';
  }
  function change(h,first,response){
    if(serious(h))return 'Check the NWS forecast. '+types[h.type]+' is possible at '+h.time+'.';
    const quieter=response.quietRain&&h.type==='rain'&&h.pop<60;
    if(!quieter&&wet(h)&&h.pop>=first.pop+20){
      const shift=precip(h)+' possible at '+h.time+' ('+h.pop+'%).';
      return shift+(h.gust>=24?' Gusts could reach '+h.gust+' mph.':'');
    }
    if(h.gust>=24&&first.gust!=null&&h.gust>=first.gust+6)return 'Gusts could reach '+h.gust+' mph at '+h.time+'.';
    if(h.wind>=13&&h.wind>=first.wind+5)return 'Wind builds from '+first.wind+' to '+h.wind+' mph at '+h.time+'.';
    return '';
  }

  function plan(w,forecast,base,hatch,localHour,method,upstream){
    if(!base||base.kind==='late'||base.kind==='check'||base.kind==='switch')return base;
    const check=(reason,seek=false)=>({kind:'check',title:'Recheck before leaving',reason,weight:seek?-5:0,seek});
    const hours=forecast?.hours;
    const hour=Math.floor(localHour),light=w.thermal.light;
    if(localHour*60<light.sunriseMin)return base;
    if(!hours||hours.length<2)return check('The hourly forecast is incomplete or out of date. Check local weather.',true);
    const ahead=hours.filter((h,i)=>(hour+i)*60<light.sunsetMin);
    const risk=ahead.slice(0,3).find(serious);
    if(risk)return {kind:'check',title:'Postpone this trip',reason:types[risk.type]+' in the '+risk.time+' forecast. Check NWS before leaving.',weight:-6,seek:true,postpone:true};
    const response=root.TroutResponse?.assess(w,ahead,upstream);
    if(!response)return check('Local river guidance is unavailable. Check the gauge and weather.');
    if(response.hold)return check(response.hold,true);
    const explain=v=>root.TroutResponse.explain(w,ahead,response,v);
    const weatherCheck=(reason,seek=true)=>explain(check(reason,seek));
    // Preserve a cold-water recheck. Do not infer a rise in stream temperature
    // from warmer air. The paired afternoon signal is handled below.
    if(base.kind==='later'&&!base.aimHour)return base;
    const slots=[];
    for(let i=0;i+1<ahead.length;i++){
      const rows=ahead.slice(i,i+2);
      const end=Math.min((hour+i+2)*60,light.sunsetMin);
      if(end-(i?(hour+i)*60:localHour*60)<60||i&&end<(hour+i+2)*60)continue;
      // Do not suggest racing a storm or assume a forecast ending means it passed.
      if(ahead.slice(0,i+3).some(serious))break;
      const slot=block(rows,i,w,hatch,hour,method,response);
      slot.blocked=rows.some(windy);
      slots.push(slot);
    }
    const first=slots[0];
    if(!first||first.i!==0)return check('Too little daylight or forecast coverage to compare fishing hours.');
    // Prefer the current window on a near tie. Look ahead only while the
    // measured water supports fishing, and never chase warming water near 65°F.
    let best=first.blocked?null:first;
    const target=base.aimHour!=null?base.aimHour-hour:null;
    for(const slot of slots.slice(1)){
      // Do not send someone through a period of rain to catch a forecast
      // clearing when fresh flow readings could change the decision.
      if(response.watchRain&&response.rainIndex>=0&&slot.i+1>=response.rainIndex)break;
      if(slot.blocked||slot.rainCost>=4||w.temp>=61&&w.thermal.kind==='warming')continue;
      slot.airBonus=response.airBonus&&w.temp<46&&slot.air-first.air>=6;
      if(slot.airBonus)slot.score+=3;
      if(slot.i===target)slot.score+=3;
      if((!best||slot.score>best.score)&&(first.blocked||slot.score>=first.score+3))best=slot;
    }
    if(!best)return weatherCheck('Strong wind limits casting. Check for a calmer stretch.');
    if(target!=null&&!best.i){
      if(!slots.some(s=>s.i===target))return weatherCheck('Recent afternoons were warmer. Recheck the afternoon forecast and gauge before leaving.',false);
      return weatherCheck('Recent afternoons were warmer, but today’s weather makes that window less appealing. Recheck before driving.');
    }
    const weight=base.weight-Math.min(4,Math.round(best.cost/2));
    if(best.i){
      if(best.i===target)return explain({...base,weight,start:best.i,end:best.i+2});
      const to=time(Date.parse(ahead[best.i+1].at)+H),from=ahead[best.i].time;
      const span=(from.slice(-2)===to.slice(-2)?from.split(' ')[0]:from)+'–'+to;
      return {kind:'later',title:'Aim for '+span+' ET',
        reason:laterReason(first,best)+' Recheck the gauge before leaving.',weight,start:best.i,end:best.i+2,seek:true};
    }
    const turn=ahead.findIndex((h,i)=>i>0&&change(h,ahead[0],response));
    if(turn===1&&localHour>hour){
      if(w.temp>=61)return check('The weather changes within the hour. Check the water temperature and forecast.',true);
      return weatherCheck(change(ahead[turn],ahead[0],response)+' Little time left before the change.');
    }
    if(w.temp<61&&turn>0&&!serious(ahead[turn])&&first.rainCost<4){
      return explain({kind:'go',title:'Fish before '+ahead[turn].time+' ET',reason:change(ahead[turn],ahead[0],response),
        before:turn,weight,start:0,end:Math.min(turn,2)});
    }
    if(first.rainCost>=4){
      const peakHour=ahead.slice(0,2).find(h=>h.pop===first.pop);
      const kind=peakHour?precip(peakHour):'Precipitation';
      const chance=kind.toLowerCase();
      return {...weatherCheck('There’s a '+first.pop+'% chance of '+chance+
        (peakHour?' in the '+peakHour.time+' forecast.':'.')+' I’d hold off for now.'),weatherHold:'wet'};
    }
    if(turn>0&&serious(ahead[turn]))return check(change(ahead[turn],ahead[0],response));
    if(first.windCost>=4)return {...weatherCheck('The forecast calls for '+first.wind+' mph wind'+
      (first.gust>first.wind?' with gusts to '+first.gust+' mph':'')+'. That’s a handful when you’re trying to cast.'),weatherHold:'wind'};
    return explain({...base,weight,start:0,end:2});
  }
  function details(row){
    const f=row.water.forecast,v=row.window;
    if(!f)return '';
    const first=f.hours[0],source=f.point.split(',');
    const highlighted=v.start!=null;
    const issued=root.TroutToday.fullTime(f.issued);
    const body=f.hours.map((h,i)=>{
      const active=highlighted&&i>=v.start&&i<v.end;
      const phenomenon=h.type==='unspecified'?'':'<small>'+types[h.type]+'</small>';
      return `<tr${active?' class="wx-pick"':''}>
        <th scope="row">${active?'✓ ':''}${h.time}</th><td>${h.air}°F</td><td>${h.sky}%</td>
        <td>${h.wind}${h.gust>h.wind?' / '+h.gust:''}</td><td>${h.pop}%${phenomenon}</td></tr>`;
    }).join('');
    const link='https://forecast.weather.gov/MapClick.php?lat='+source[0]+'&amp;lon='+source[1];
    return `<details class="wx-hours">
      <summary><b>Forecast</b><span>Air <b>${first.air}°F</b></span><span>Wind <b>${first.wind} mph</b></span><span>Precip <b>${first.pop}%</b></span></summary>
      <table><caption>Hourly forecast at the gauge · Eastern time</caption>
        <thead><tr><th>Hour</th><th>Air</th><th>Clouds</th><th>Wind / gust</th><th>Precip.</th></tr></thead>
        <tbody>${body}</tbody></table>
      <div class="wx-note">${highlighted?'✓ Suggested fishing hours. ':''}Wind in mph. Precipitation is the chance during each hour. Air temperatures are forecasts. Check the water before fishing.</div>
      <div class="wx-source"><a href="${link}">NWS forecast</a> · Updated ${issued}</div>
    </details>`;
  }
  root.TroutWeather={read,plan,details};
})(globalThis);
