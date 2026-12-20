// Same-day trip timing. Every lookback ends at the temperature reading,
// independent of the discharge clock. Future times are planning windows.
(function(root){
  'use strict';
  const H=3600000;
  const degrees=n=>Number.isFinite(n)&&n>=30.2&&n<=95;
  const diff=(a,b)=>Math.round((a-b)*10)/10;
  const signed=n=>n==null?'unavailable':(n>0?'+':n<0?'−':'')+Math.abs(n)+'°F';
  const clock=new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  const shortDate=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
  function trend(trace,w,now,day){
    const values=trace?.values,age=now-Date.parse(w.tempAt);
    if(!trace||!degrees(w.temp)||trace.station!==w.station||trace.end!==w.tempAt||
       !(age>=0&&age<=2*H)||!Array.isArray(values)||![25,97].includes(values.length)||
       !values.every(degrees)||values.at(-1)!==w.temp)return null;
    const delta=h=>diff(w.temp,values.at(-1-4*h));
    const two=delta(2),six=delta(6),full=values.length===97?delta(24):null;
    const recent=values.slice(-9),range=diff(Math.max(...recent),Math.min(...recent));
    // Preserve a recent reversal. A single jump is not a sustained trend.
    const jump=recent.some((v,i)=>i>0&&Math.abs(diff(v,recent[i-1]))>=1.5);
    const direction=Math.abs(two)>=.5 || (Math.abs(six)>=1 && Math.abs(two)>=.2 && two*six>0)?Math.sign(two):0;
    const kind=jump||range>=1.5&&Math.abs(two)<.5?'variable':direction>0?'warming':direction<0?'cooling':'steady';
    const label={warming:'Warming',cooling:'Cooling',steady:'Little change',variable:'Uneven'}[kind];
    const days=[];
    for(let i=1;i<=3;i++){
      const date=new Date(Date.parse(day+'T12:00:00Z')-24*i*H).toISOString().slice(0,10);
      const matches=Array.isArray(trace.days)?trace.days.filter(d=>d?.day===date):[];
      if(matches.length!==1)continue;
      const {morning,afternoon}=matches[0];
      if(degrees(morning)&&degrees(afternoon))days.push({day:date,morning,afternoon,gain:diff(afternoon,morning)});
    }
    const warmer=days.filter(d=>d.gain>=.5).length;
    return {values,kind,label,two,six,full,range,days,warmer,light:trace.light,
      short:label+' · '+signed(two)+' in 2h'};
  }

  function timing(w,hatch,localHour,now){
    const t=w.thermal;
    const call=(kind,title,reason,weight=0)=>({kind,title,reason,weight});
    const check=reason=>call('check','Recheck before leaving',reason);
    if(!t)return check('Temperature trend unavailable. We need six hours of recent readings.');
    if(now-Date.parse(w.flowAt)>2*H || !w.trend)return check('Recent flow history is incomplete or too old.');
    if(w.trend.penalty)return check('Flow is changing quickly or unevenly.');
    if(t.kind==='variable')return check('The last two hours of water readings were uneven.');
    const {sunriseMin:rise,sunsetMin:set}=t.light||{};
    const minutes=Math.round(localHour*60);
    if(!Number.isInteger(rise)||!Number.isInteger(set)||rise<0||set>1440||rise>=set)
      return check('Daylight times are unavailable for this gauge.');
    if(minutes<rise)return call('later','Check again at sunrise','Water may change before daylight.');
    if(minutes>set-60)return call('late',minutes>=set?'Daylight has ended':'Less than an hour of daylight',
      hatch?.id==='hex'?'Check the gauge again before an evening trip.':'Check fresh readings before your next trip.');
    if(w.temp>=61){
      if(t.kind==='warming')return call('go','Go now or choose cooler water','Water is warming. Check with a thermometer on arrival.',-2);
      return call('go','Go now and check the water','Check the temperature on arrival and watch for warming.');
    }
    if(w.temp<46){
      if(t.kind==='cooling'){
        if(minutes<12*60)return call('later','Recheck at noon ET','Cold water is cooling. Look for a turn upward before leaving.',-3);
        return call('switch','Look for warmer water','The water is cold and still cooling.',-4);
      }
      if(minutes<13*60 && t.warmer>=2 && !hatch?.active)
        return {...call('later','Aim for 1–3 pm ET','Afternoons were warmer on '+t.warmer+' of '+t.days.length+' recent days. '+(minutes<12*60?'Recheck at noon.':'Recheck before leaving.')),aimHour:13};
      if(minutes<11*60 && t.kind==='warming' && !hatch?.active)
        return call('later','Check again at 11 am ET','The water is cold and starting to warm. See if the rise holds.');
      if(t.kind==='warming')return call('go','Go now','Cold water is warming. Start with a slow presentation.',2);
      if(minutes<12*60 && t.days.length>=2 && t.warmer===0)
        return call('go','Go now','Recent afternoons showed little warming at this gauge.');
      return call('go','Go now','Cold water has held near '+w.temp+'°F for two hours.');
    }
    if(t.kind==='cooling'&&w.temp<50)return call('go','Go now','Water is cooling. Check again if you wait.',-1);
    if(t.kind==='warming')return call('go','Go now','Water is warming and still below our warm-water cutoff.');
    if(t.kind==='cooling')return call('go','Go now','The gauge shows cooling water in a favorable range.');
    return call('go','Go now','Water temperature has held steady over the last two hours.');
  }

  // A short editorial judgment for the exact stretch, never a new trip
  // decision. Keep all holds and the forecaster's reasons in the verdict.
  function riverNote(row){
    const w=row?.water,v=row?.window,t=w?.thermal;
    if(!row?.eligible||!t||!w.trend||!w.forecast||!v||v.postpone||
       !Number.isFinite(w.temp)||!['go','later','check'].includes(v.kind))return '';
    const days=t.days;
    const cold=w.temp<46,steady=t.kind==='steady';
    const reach=root.TroutResponse?.profile(w.station)?.kind;
    if(v.kind==='check'&&(!v.weatherHold||w.trend.penalty))return '';
    if(v.kind==='later'&&v.start==null)return '';
    if(w.temp>=61)return 'The thermometer gets the last word. If the water keeps warming, give the trout a rest.';
    if(v.kind==='later'){
      if(v.aimHour!=null&&t.warmer>=2)return 'I’d leave the rod by the door a little longer. Another look at the water temperature around noon is worth more than a guess at breakfast.';
      return '';
    }
    if(cold&&steady&&days?.length===3&&days.every(d=>Number.isFinite(d.gain)&&d.gain<=0)){
      return 'Waiting for the river to warm up after lunch? It’s had three afternoons to do it and hasn’t yet. The water’s at '+w.temp+'°F.';
    }
    if(v.kind==='check'){
      if(v.weatherHold==='wind')return 'A little wind at your back is one thing. For a long drive, I’d want a better idea of what’s blowing down the river.';
      if(w.normal&&steady)return 'The river itself is about where you’d expect it for the date. It’s the weather that gives me pause.';
      return 'If it’s a long drive to the river, I’d give the forecast another look before loading up.';
    }
    if(cold&&t.kind==='warming'&&t.two>0)return 'The river’s picked up '+t.two+'°F in two hours. In water this cold, that little turn is worth watching.';
    if(w.flow>w.high)return 'There’s more water here than usual. I’d look close to the bank before casting halfway across the river.';
    if(w.flow<w.low)return 'With the river this low, take a good look at the near bank before you put a boot in the water.';
    if(reach==='tailwater')return 'I’d watch the waterline on a rock along the bank. Below a dam you want to know when that line starts to move.';
    if(reach==='groundwater'&&cold)return 'I’d spend a few extra minutes on the slow side of a good bend. At '+w.temp+'°F there’s no hurry to cover a mile of river.';
    if(reach==='runoff')return 'Take one last look at the gauge before you leave. A river that comes up in a hurry can change while you’re on the road.';
    if(cold)return 'I’d take one good run apart a little at a time. Cold water makes a pretty good argument for a short walk.';
    return 'Give the first bend a few minutes before you cast. A rise you see twice tells you where to start.';
  }
  function verdict(row){
    const v=row.window;
    if(!v)return '';
    const note=riverNote(row);
    return '<div class="temp-call" data-window="'+v.kind+'"><b>'+v.title+'.</b> '+v.reason+
      (note?'<div class="river-note">'+note+'</div>':'')+'</div>';
  }
  function details(w){
    if(w?.temp==null)return '';
    const t=w.thermal;
    if(!t)return '<div class="temp-gap">Temperature trend unavailable. A recent six-hour record is needed.</div>';
    const at=Date.parse(w.tempAt),v=t.values;
    const top=Math.max(...v),bottom=Math.min(...v);
    const mid=(top+bottom)/2,span=Math.max(4,top-bottom);
    const points=v.map((value,i)=>(i*288/(v.length-1))+','+(26-(value-mid)*42/span).toFixed(2)).join(' ');
    const long=t.full!=null;
    const rows=(long?[24,6,2,0]:[6,2,0]).map(h=>{
      const value=v.at(-4*h-1);
      return `<tr><th scope="row">${h?h+'h ago':'Latest'}</th><td>${clock.format(at-h*H)}</td><td>${value}°F</td>
        <td>${h?signed(diff(w.temp,value)):'—'}</td></tr>`;
    }).join('');
    const days=t.days.map(d=>`<tr><th scope="row">${shortDate.format(Date.parse(d.day))}</th>
        <td>${d.morning}°F</td><td>${d.afternoon}°F</td><td>${signed(d.gain)}</td></tr>`).join('');
    return `<details class="temp-detail">
      <summary><b>Water · ${t.label}</b><span>2h <b>${signed(t.two)}</b></span><span>6h <b>${signed(t.six)}</b></span></summary>
      <div class="temp-caption">Water temperature · ${long?'24h change '+signed(t.full):'24h change unavailable'}</div>
      <svg viewBox="0 0 288 52" preserveAspectRatio="none" role="img" aria-label="${long?24:6} hours of readings, low ${bottom}°F, high ${top}°F">
        <path d="M72 0V52M144 0V52M216 0V52" stroke="#a5b8ac" stroke-width="1" vector-effect="non-scaling-stroke"/>
        <polyline points="${points}" stroke="#963c17" fill="none" stroke-linejoin="round" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
      </svg>
      <div class="temp-scale"><span>${long?24:6}h ago · ${v[0]}°F</span><span>Latest · ${w.temp}°F</span></div>
      <table aria-label="USGS water temperatures and change to latest"><thead><tr><th>Reading</th><th>Time</th><th>Water</th><th>Change</th></tr></thead><tbody>${rows}</tbody></table>
      ${days?`<table><caption>Was the afternoon warmer?</caption>
        <thead><tr><th>Day</th><th>8–10 am</th><th>1–3 pm</th><th>Change</th></tr></thead><tbody>${days}</tbody></table>`:''}
      <div class="temp-key">${days?'Median water temperature for complete morning and afternoon periods over the last three days. ':''}${t.days.length<2?'Too few complete days to call a pattern. ':''}All times Eastern. Conditions can change. Check the water when you arrive.</div>
    </details>`;
  }
  root.TroutTemperature={trend,timing,verdict,details,riverNote};
})(globalThis);
