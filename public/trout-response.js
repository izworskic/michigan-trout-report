// Reach notes are keyed to reviewed USGS stations, never to the river name.
// The decision rules are editorial. See docs/trout-today.md for source records.
(function(root){
  'use strict';
  const profiles=new Map([
    ['04121970',{kind:'tailwater',at:'Below Croton Dam'}],
    ['04124200',{kind:'tailwater',at:'Below Hodenpyl Dam'}],
    ['04125550',{kind:'tailwater',at:'Below Tippy Dam'}],
    ['04136500',{kind:'tailwater',at:'Below Mio Dam'}],
    ['04122001',{kind:'downstream',at:'At Bridge Street in Newaygo',up:'04121970',from:'Croton'}],
    ['04122025',{kind:'downstream',at:'At Bridgeton',up:'04122001',from:'Newaygo'}],
    ['04136900',{kind:'downstream',at:'Near McKinley',up:'04136500',from:'Mio'}],
    ['04123500',{kind:'groundwater',at:'On the upper Manistee near Grayling'}],
    ['04124000',{kind:'groundwater',at:'On the Manistee near Sherman'}],
    ['04126195',{kind:'groundwater',at:'At Nine Mile Bridge'}],
    ['04126970',{kind:'groundwater',at:'Above Brown Bridge Road'}],
    ['04127800',{kind:'groundwater',at:'Near East Jordan'}],
    ['04127997',{kind:'groundwater',at:'On the Sturgeon at Wolverine'}],
    ['04128990',{kind:'groundwater',at:'On the Pigeon near Vanderbilt'}],
    ['04122500',{kind:'groundwater',at:'On the Pere Marquette at Scottville'}],
    ['04142000',{kind:'runoff',at:'On the Rifle near Sterling'}],
    ['04135800',{kind:'local',at:'At Kellogg’s Bridge on the North Branch'}],
    ['04135700',{kind:'local',at:'On the South Branch near Luzerne'}],
    ['04136000',{kind:'local',at:'Near Red Oak above Mio Pond'}],
    ['04057510',{kind:'local',at:'On the U.P. Sturgeon near Nahma Junction'}]
  ]);
  const profile=station=>profiles.get(station);
  const rain=h=>h.type==='rain'&&h.pop>=35;
  const cfs=n=>n.toLocaleString('en-US',{maximumFractionDigits:2})+' cfs';
  function movement(t){
    const recent=Math.abs(t.two)>=3&&(t.penalty!==5||Math.abs(t.two)>=8);
    const delta=recent?t.two:t.six;
    return (delta>0?'up ':'down ')+Number(Math.abs(delta).toFixed(1))+'% in '+(recent?'two':'six')+' hours';
  }
  // An upstream change can prompt a local check. It can never supply a
  // missing reading or tell us when a pulse will reach another station.
  function upstreamChange(p,w,upstream){
    if(!p.up||upstream?.station!==p.up||!upstream.trend||
      !(Math.abs(Date.parse(w.flowAt)-Date.parse(upstream.flowAt))<=3600000))return '';
    const t=upstream.trend;
    if(t.kind!=='jump'&&t.penalty!==5)return '';
    const change=t.kind==='jump'?'changed sharply in 15 minutes':'is '+movement(t);
    return 'Upstream at '+p.from+', flow '+change+'. '+p.at+', watch the local gauge. We can’t tell when the change will reach you.';
  }
  // Called only after the water, daylight and near-term weather checks.
  function assess(w,hours,upstream){
    const p=profile(w.station);
    if(!p)return null;
    const {trend:t,thermal:temp}=w;
    const dam=p.kind==='tailwater',runoff=p.kind==='runoff';
    const high=w.flow>w.high,rising=t.kind==='rise';
    const steady=t.kind==='steady'||t.kind==='level';
    const rainIndex=hours.findIndex(rain);
    const measured=temp.kind==='warming'||temp.warmer>=2;
    const response={
      // Modest showers carry less weight right at a stable dam outlet.
      quietRain:dam&&steady&&!high&&w.flow>=w.low,
      // Milder air can help break a tie away from the outlet only when
      // this gauge also shows warming or a recurring afternoon gain.
      airBonus:!dam&&measured,
      rainIndex,runoff,watchRain:runoff||(!dam&&(rising||high)),
      hold:upstreamChange(p,w,upstream)
    };
    const flow=p.at+', flow ';
    if(dam&&Math.abs(t.two)>=3){
      response.hold=flow+'is '+movement(t)+'. Look for it to settle before heading out.';
    }else if(!response.hold&&rainIndex>=0&&rainIndex<2&&response.watchRain){
      const state=rising?'is already '+movement(t):high?'is above the usual range':'can change quickly with runoff';
      response.hold=flow+state+'. Rain is possible at '+hours[rainIndex].time+
        '. Check the next flow readings before picking a time.';
    }
    return response;
  }
  function explain(w,hours,r,v){
    const p=profile(w.station);
    const {trend:t,thermal:temp}=w;
    const lead=p.at+', ';
    const current=lead+'flow '+(t.kind==='steady'?'is steady at '+cfs(w.flow):
      t.kind==='level'?'is leveling off at '+cfs(w.flow):'is '+movement(t));
    if(v.kind==='check')return {...v,reason:current+'. '+v.reason};
    if(v.start==null)return v;
    const showers=hours.find(h=>rain(h)&&h.pop<60);
    const warmer=w.temp<46&&!r.airBonus&&hours.some(h=>h.air>=hours[0].air+6);
    let reason=v.reason;
    if(v.aimHour!=null){
      reason=lead+'the water warmed on '+temp.warmer+' of '+temp.days.length+' recent afternoons. '+
        'Check the temperature again before driving.';
    }else if(v.kind==='go'&&w.temp<61){
      if(v.before!=null){
        if(r.rainIndex===v.before&&r.runoff)reason+=' The Rifle can rise quickly with runoff.';
        else reason+=' '+current+'.';
      }else if(r.quietRain&&showers){
        reason=current+'. The '+showers.pop+'% rain chance at '+showers.time+' tells us little about the next release.';
      }else if(warmer){
        reason=lead+'the water is '+w.temp+'°F. '+(p.kind==='groundwater'?
          'Groundwater can slow the warming. ':'')+'Warmer air alone is a poor reason to wait.';
      }else if(p.kind==='tailwater'){
        reason=current+'. Check the dam gauge again on arrival.';
      }else if(p.kind==='downstream'){
        reason=current+'. Use this gauge for your stretch. Conditions at '+p.from+' can differ.';
      }else if(p.kind==='groundwater'&&r.rainIndex>=0){
        reason=current+'. On this groundwater-fed river, watch for a measured rise after rain.';
      }else if(w.temp<46||temp.kind!=='steady'){
        const state=temp.kind==='steady'?'holding near':temp.kind==='warming'?'warming to':'cooling to';
        reason=lead+'water is '+state+' '+w.temp+'°F. '+(w.temp<46?'Try a slow drift.':'Check again if you wait.');
      }else reason=current+' and the water has held near '+w.temp+'°F.';
    }
    return {...v,reason};
  }
  // Keep observations useful on reaches that lack temperature or a seasonal
  // baseline. No forecast, timing, ranking or borrowed station in this path.
  function observation(w){
    const p=profile(w.station),t=w.trend,temp=w.thermal;
    if(!p||(!t&&!temp))return '';
    const facts=[];
    if(t){
      const trend=t.kind==='rise'||t.kind==='fall'?movement(t):t.label.toLowerCase();
      facts.push('flow is '+cfs(w.flow)+' ('+trend+')');
    }
    if(temp)facts.push('water is '+w.temp+'°F');
    let note=p.at+', '+facts.join(' and ')+'.';
    if(t?.penalty)return note+' '+t.note;
    if(temp?.kind==='variable')return note+' Recent water temperatures have been uneven.';
    if(temp?.days.length>=2&&w.temp<46)
      return note+(temp.warmer?' The water gained at least 0.5°F on '+temp.warmer+' of '+temp.days.length+' recent afternoons.':
        ' None of the last '+temp.days.length+' measured afternoons gained 0.5°F over the morning.');
    if(!t)return note+' Check for a fresh flow trend here.';
    if(p.kind==='runoff')return note+' The Rifle can rise quickly after rain. Look for a turn in the last two hours.';
    if(p.kind==='groundwater')return note+' Springs can keep this stretch cool. Check the water with a thermometer.';
    if(p.kind==='downstream')return note+' Check here even if the gauge at '+p.from+' looks steady.';
    if(p.kind==='tailwater')return note+' Local rain cannot tell you the next dam release.';
    return note;
  }
  root.TroutResponse={profile,assess,explain,observation};
})(globalThis);
