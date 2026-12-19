// The planner and detailed river maps share one interpretation and chart.
// Values are quarter-hour discharge readings in cfs, ending at the live gauge time.
(function(root){
  'use strict';
  const H=3600000;
  function signed(pct){
    if(pct===0)return '0%';
    return (pct>0?'+':'−')+(Math.abs(pct)<0.1?'<0.1':Number(Math.abs(pct).toFixed(1)))+'%';
  }
  // Net percentages use exact endpoints. Use all intervening samples to
  // distinguish a plateau from a reversal, a pulse or a single noisy point.
  function trend(trace,w,now){
    const v=trace?.values,age=now-Date.parse(w.flowAt);
    if(!trace || !w.flow || trace.station!==w.station || trace.end!==w.flowAt ||
      !(age>=0&&age<=2*H) || !Array.isArray(v) || ![25,97].includes(v.length) ||
      !v.every(n=>Number.isFinite(n)&&n>0) || v.at(-1)!==w.flow)return null;
    const change=(a,b)=>100*(a-b)/b;
    const swing=a=>change(Math.max(...a),Math.min(...a));
    const {flow,median,high,low}=w;
    const two=change(flow,v.at(-9)),six=change(flow,v.at(-25)),day=v.length===97?change(flow,v[0]):null;
    const span=swing(v.slice(-25)),recent=swing(v.slice(-9));
    const magnitude=Math.abs;
    const last=change(flow,v.at(-2)),prior=change(v.at(-2),v.at(-3));
    const isolated=magnitude(last)>=5 && (magnitude(prior)<3 || last*prior<0);
    // A slow persistent rise is not a plateau. The latest average rate of
    // change must also be less than half that of the preceding interval.
    const slowedTwo=recent<3 && magnitude(two)<1.5 && magnitude(six)>=3 &&
      4*magnitude(flow-v.at(-9))<magnitude(v.at(-9)-v.at(-25));
    const slowedSix=day!=null && recent<3 && span<5 && magnitude(six)<3 && magnitude(day)>=5 &&
      6*magnitude(flow-v.at(-25))<magnitude(v.at(-25)-v[0]);
    let kind='steady',label='Steady',note='',penalty=0,recentTurn=false;
    if(isolated){
      kind='jump';label='Sudden change';penalty=2;
      note='The latest reading changed sharply in 15 minutes. Recheck the gauge before leaving.';
    }else if(slowedTwo || slowedSix){
      kind='level';label='Leveling off';
      note=slowedTwo?'Flow has varied by less than 3% over the last two hours.':
        'Most of the '+(day>0?'rise':'drop')+' came earlier. Flow has changed by less than 3% in six hours.';
    }else if(magnitude(two)>=3 || (magnitude(six)>=3 && two*six>0)){
      // A reversal in the last two hours takes priority over the six-hour net.
      const direction=magnitude(two)>=3?two:six;
      const rapid=magnitude(two)>=8 || (direction*six>0 && magnitude(six)>=15);
      kind=direction>0?'rise':'fall';
      label=(kind==='rise'?'Rising':'Falling')+(rapid?' rapidly':'');
      penalty=rapid?5:0;
      recentTurn=direction*six<=0 || magnitude(six)<3 || magnitude(two)>=8;
      if(recentTurn || rapid)
        note='Flow is '+(two<0?'down ':'up ')+signed(two).slice(1)+' over the last two hours. Recheck before leaving.';
      else if(median!=null){
        if(kind==='fall' && flow>high)note='Flow is dropping toward the usual range but is still above it.';
        else if(kind==='rise' && flow<low)note='Flow is rising toward the usual range but is still below it.';
        else if(flow>=low && flow<=high && (kind==='fall'?v.at(-25)>high:v.at(-25)<low))
          note='Flow has returned to today’s usual range.';
        else if((flow-median)*direction<0)note='Flow is moving closer to today’s median.';
      }
    }else if(span>=5 || magnitude(six)>=3){
      kind='variable';label='Fluctuating';penalty=2;
      note='Flow has swung up and down in the last six hours. Recheck before leaving.';
    }
    return {kind,label,note,penalty,values:v,two,six,day,
      recentTurn,short:label+' · '+(recentTurn?signed(two)+' in 2h':signed(six)+' in 6h'),
      sixText:signed(six),dayText:day==null?'unavailable':signed(day)};
  }
  const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:2});
  const time=new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',month:'short',day:'numeric',
    hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  function figure(w){
    if(!w?.trend)return '';
    const {values:v,label,kind,sixText,dayText,day,recentTurn,two}=w.trend;
    const hours=day==null?6:24;
    // Keep the full historical band in view. Allow enough vertical space
    // around small variations so a nearly flat river still looks flat.
    const min=Math.min(...v,w.flow*.90,w.low??w.flow),max=Math.max(...v,w.flow*1.10,w.high??w.flow);
    const y=value=>+(6+44*(max-value)/(max-min)).toFixed(2);
    const points=v.map((n,i)=>(i*384/(v.length-1))+','+y(n)).join(' ');
    const band=w.median==null?'':`
      <rect x="0" width="384" y="${y(w.high)}" height="${y(w.low)-y(w.high)}" fill="#c6e0da"/>
      <path d="M0 ${y(w.median)}H384" stroke="#45756e" stroke-dasharray="4 4" stroke-width="1.3" vector-effect="non-scaling-stroke"/>`;
    const steps=hours===24?[24,6,2,0]:[6,2,0];
    const detail=steps.map(h=>{
      const value=v.at(-1-h*4);
      const diff=w.flow-value;
      return `<tr><th scope="row">${h?h+'h ago':'Latest'}</th><td>${time.format(Date.parse(w.flowAt)-h*H)}</td>
        <td>${fmt(value)}</td><td>${h?(diff>0?'+':'')+fmt(diff):'—'}</td></tr>`;
    }).join('');
    const range=w.median==null?'':`<span class="flow-range"><span>Usual ${fmt(w.low)}–${fmt(w.high)} cfs</span><span>Median ${fmt(w.median)} cfs</span></span>`;
    return `<details class="flow-figure" data-kind="${kind}">
      <summary>
        <span class="flow-head"><b>Flow · ${label}</b><span class="flow-changes">${recentTurn?'<span>2h <b>'+signed(two)+'</b></span>':''}<span>6h <b>${sixText}</b></span><span>24h <b>${dayText}</b></span></span></span>
        <span class="flow-plot" aria-hidden="true">
          <svg viewBox="0 0 384 56" preserveAspectRatio="none" focusable="false">
            ${band}
            <path d="M96 0V56M192 0V56M288 0V56" stroke="#57756c" stroke-opacity=".3" vector-effect="non-scaling-stroke"/>
            <polyline points="${points}" fill="none" stroke="#07556a" stroke-linejoin="round" stroke-width="2.5" vector-effect="non-scaling-stroke"/>
          </svg>
          <i style="top:${y(w.flow)/56*100}%"></i>
        </span>
        <span class="flow-axis" aria-hidden="true"><span>${hours}h ago</span><span>${hours/2}h ago</span><span>Latest</span></span>
        ${range}
        ${record(w)?'<span class="flow-record">'+record(w)+'</span>':''}
      </summary>
      <table><caption>USGS flow in cfs · Change to latest</caption>
        <thead><tr><th>Reading</th><th>Time</th><th>Flow</th><th>Change</th></tr></thead><tbody>${detail}</tbody></table>
      <div class="flow-key">The blue line shows 15-minute readings. The orange diamond marks the latest.${w.median==null?'':' Shading shows the middle half of historical flows for today. The dashed line marks the median.'} Readings are provisional.</div>
    </details>`;
  }
  function record(w){
    if(!Number.isInteger(w?.sampleCount)||!w.median)return '';
    return (w.sampleCount<10?'Short record · ':'')+w.sampleCount+' daily averages for this date';
  }
  root.TroutFlow={trend,figure,record};
})(globalThis);
