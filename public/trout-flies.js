// Select a single artificial fly AFTER the planner has checked the place,
// gear, rules, observations and timing. Product links never enter this model.
(function(root){
  'use strict';
  const activity={unknown:'Not sure',quiet:'No rises',bulges:'Bulges only',surface:'Noses up',chase:'Chasing bait'};
  const visibility={unknown:'Not sure',clear:'Clear',stained:'Stained',muddy:'Muddy'};
  // Each entry lists the subsurface, emerging and surface patterns, followed
  // by hook sizes for typical, clear and stained water. All choices are local.
  const families={
    midge:['Zebra Midge','RS2','Griffith’s Gnat',20,22,18],
    bwo:['Pheasant Tail','RS2','Parachute BWO',18,20,16],
    hendrickson:['Hendrickson Nymph','Hendrickson Emerger','Hendrickson Dry',14,14,12],
    'march-brown':['Hare’s Ear','March Brown Emerger','March Brown Parachute',12,14,10],
    sulphur:['Pheasant Tail','Sulphur Emerger','Sulphur Comparadun',16,18,14],
    trico:['Pheasant Tail','Trico Emerger','Trico Spinner',22,24,20],
    isonychia:['Isonychia Nymph','Isonychia Emerger','Slate Drake Dun',12,14,10],
    'brown-drake':['Brown Drake Nymph','Brown Drake Emerger','Brown Drake Parachute',10,12,8],
    'light-cahill':['Hare’s Ear','Light Cahill Emerger','Light Cahill Dry',14,16,12],
    'mahogany-dun':['Pheasant Tail','Mahogany Emerger','Mahogany Dun',16,18,14],
    stone:['Little Black Stonefly Nymph','Black Soft Hackle','Little Black Stonefly Dry',16,18,14],
    grannom:['Green Caddis Larva','X-Caddis','Elk Hair Caddis',16,18,14],
    caddis:['Orange Caddis Pupa','Orange Soft Hackle','Orange Elk Hair Caddis',14,16,12],
    hex:['Hex Nymph','Hex Emerger','Hex Dun',6,8,4]
  };
  const general=['Pheasant Tail','Hare’s Ear Soft Hackle','Parachute Adams',16,18,14];
  const streamer=['Olive Woolly Bugger','Black Woolly Bugger'];
  const guides=[
    ['nymphing-michigan-rivers','Nymphing guide'],
    ['dry-fly-presentation','Read the rise'],
    ['dry-fly-presentation','Dry fly guide'],
    ['streamer-fishing-michigan-trout','Streamer guide']
  ];
  function substitute(stage,name,size,stained){
    if(stage===3)return stained?'Black Leech':'Olive Matuka';
    if(size<=10)return ['Wiggle Nymph','Drake Emerger','Drake Dun'][stage];
    if(stage===2)return name==='Parachute Adams'?'Adams Dry':'Parachute Adams';
    if(stage===1){
      if(size<18)return 'Partridge and Orange';
      return name==='RS2'?'WD-40 Emerger':'RS2';
    }
    if(name==='Zebra Midge')return 'Black Midge Pupa';
    if(size>=20)return 'Zebra Midge';
    return name==='Pheasant Tail'?'Hare’s Ear':'Pheasant Tail';
  }
  function supported(row){
    const v=row?.window,w=row?.water;
    return !!(row?.eligible && row.rule?.fishing && ['any','fly'].includes(row.method)
      && w?.thermal && w.trend && v && !v.postpone && Number.isInteger(v.start)
      && ((v.kind==='go' && v.start===0)||(v.kind==='later' && v.start>0))
      && w.forecast?.hours?.[v.start]);
  }
  function choose(row,windows,seen='unknown',clarity='unknown'){
    if(!supported(row)||!Object.hasOwn(activity,seen)||!Object.hasOwn(visibility,clarity))return null;
    const {water:w,window:v}=row,slot=w.forecast.hours[v.start];
    const later=v.kind==='later';
    const title=later?'Pack for '+slot.time+' ET':'Tie on now';
    if(clarity==='muddy')return {hold:true,title:'Check visibility first',
      how:'Look for a clearer margin and check the gauge again. Revisit the fly choice when you can see how trout are feeding.'};
    // A future hatch in the report may start well after the recommended trip.
    const candidate=root.TroutToday.hatchAt(windows,w.temp,Date.parse(slot.at),row.key);
    const hatch=candidate?.active&&Object.hasOwn(families,candidate.id)?candidate:null;
    const cold=w.temp<46,stained=clarity==='stained',clear=clarity==='clear';
    const stage=seen==='chase'?3:seen==='surface'?2:seen==='bulges'?1:0;
    const family=hatch?families[hatch.id]:cold?families.midge:general;
    const name=stage===3?streamer[Number(stained)]:family[stage];
    const size=stage===3?(clear?10:stained?6:8):family[clear?4:stained?5:3];
    const profile=root.TroutResponse.profile(w.station)?.kind;
    const seam=w.flow>w.high||w.trend.kind==='rise'?'the soft water along the near bank':
      w.flow<w.low?'the deeper lip of a pool':
      profile==='tailwater'?'the slow edge of the main current':
      profile==='groundwater'?'the shaded side of a bend':
      profile==='runoff'?'the quiet pocket below a riffle':'the edge of a deeper run';
    let how,change;
    const nextStage=stage===1?2:1;
    const next=stage===3?null:{stage:nextStage,name:family[nextStage],size,clarity,
      backup:substitute(nextStage,family[nextStage],size,stained)};
    if(stage===3){
      how='Cast across '+seam+'. Let it sink, then '+(cold?'strip slowly with long pauses.':'strip twice and pause.');
      change='If a trout follows and turns away, stop the fly and let it drop before the next strip.';
    }else if(stage===2){
      how='Watch the bubbles beside the rise. Put the fly a few feet above the trout and let it travel with them.';
      change='If trout bulge without breaking the surface, switch to a #'+size+' '+family[1]+' in the surface film.';
    }else if(stage===1){
      how='Pick one fish. Cast a little above the swirl and let the fly drift in the surface film, just low enough to lose sight of it.';
      change='If noses start breaking the surface, float a #'+size+' '+family[2]+' over the same fish.';
    }else{
      how='Cast upstream of '+seam+'. '+(cold||w.thermal.kind==='cooling'?
        'Let it sink near bottom and drift at current speed.':'Drift it through the lower half of the run without pulling the line tight.');
      change='After several clean drifts, try '+(cold?'a slightly deeper drift.':'a gentle lift at the end.')+
        ' If you see bulges, switch to a #'+size+' '+family[1]+' just below the surface.';
    }
    if(slot.wind>=12||slot.gust>=20)how+=' Keep casts short in the wind.';
    const reason=stage===3?'Give a chasing fish something it can catch. Leave a pause between strips.':
      w.temp+'°F at the gauge. '+(hatch?hatch.name+' activity is possible '+(later?'then':'now')+'. ':'')+
      (stage===2?'If you can see noses, it’s worth trying a dry.':stage===1?'A bulge without a nose often means the fish is taking something just underneath.':
        seen==='quiet'?'No rises yet. I’d start underneath.':cold?'Start deep in cold water.':'Start below the surface until you see rises.');
    const adjustment=clear?' Try a smaller profile in clear water.':stained?' Give them a little more fly to see in stained water.':'';
    const backup=substitute(stage,name,size,stained);
    return {title,name,size,how,change,why:reason+adjustment,stage,backup,clarity,next,hatch:hatch?.id||null};
  }

  const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const affiliateTag='michigantrout-20';
  function shopping(pick){
    if(!affiliateTag||!pick?.name||pick.hold)return '';
    const query=new URLSearchParams({k:pick.name+' trout flies size '+pick.size,tag:affiliateTag});
    return '<div class="fly-gear"><a target="_blank" rel="sponsored nofollow noopener" href="https://www.amazon.com/s?'+escape(query)+'">'+
      'Find #'+pick.size+' '+escape(pick.name)+' on Amazon ↗</a>'+
      '<span>Paid link. As an Amazon Associate I earn from qualifying purchases.</span></div>';
  }
  const kit=root.TroutBox;
  function options(pick,result){
    if(!pick?.name)return '';
    const [slug,label]=guides[pick.stage];
    const gap=result.kind==='gap';
    const shop=gap||result.kind==='empty';
    const spare=shop?'<details><summary>'+(gap?'Fill this gap':'Don’t have it?')+'</summary>'+
      '<div class="fly-spare">A <b>#'+pick.size+' '+escape(pick.backup)+'</b> can work with the same presentation.</div>'+
      shopping(pick)+'</details>':'';
    return (kit?.controls(pick,result)||'')+'<div class="fly-options"><a href="/technique/'+slug+'.html">'+label+' →</a>'+spare+'</div>';
  }
  const drawings=[
    '<path d="M18 30Q7 27 4 36M17 29L8 23" stroke="#725c39"/><path d="M15 31Q28 21 49 23L48 29Q28 26 15 31" fill="#343829"/><path stroke="#fff3d8" d="M23 27l1 1m3-3 2 3m3-4 2 4m3-5 2 5m3-5 2 5"/><circle cx="51" cy="26" r="5" fill="#be7a35"/>',
    '<path d="M19 33Q7 33 3 41M18 34L6 30M20 32L4 35"/><path d="M17 33Q35 20 54 25L54 28Q35 25 17 33" fill="#826e4c"/><path d="M49 24Q40 0 31 8Q32 21 49 24M46 25L29 17" fill="#dacdb4"/>',
    '<path d="M17 27L4 18M16 27L1 26M17 27L3 32M17 27L53 26" stroke-width="2"/><path d="M44 24Q43 -4 32 6Q27 15 44 24M44 24Q64 6 51 5Q43 6 44 24" fill="#f6eed6"/><path d="M31 17L54 34M37 15L47 36M47 14L38 36M55 18L32 33M56 25L29 27" stroke="#8d5328"/>',
    '<path d="M53 25Q31 11 1 22L20 24L0 28L23 28L6 33Q32 31 52 28Z" fill="#6f7339"/><path d="M21 20L35 29M26 19L42 32M35 18L50 33M45 19L54 31M52 22L33 32"/><circle cx="53" cy="26" r="4" fill="#b56d32"/>'
  ];
  function drawing(stage){
    return '<svg viewBox="0 0 66 48" width="66" height="48" fill="none" stroke="#343829" stroke-width="1.4" stroke-linecap="round" aria-hidden="true">'+
      '<path d="M58 26H24a9 9 0 1 0 5 15l5-3-2 3"/><circle cx="59" cy="26" r="2"/>'+drawings[stage]+'</svg>';
  }
  function output(pick,result){
    if(!pick)return '<div>Recheck the river report for a current fly choice.</div>';
    if(pick.hold)return '<b>'+pick.title+'</b><div>'+pick.how+'</div>';
    const chosen=result.fly||pick;
    const label=result.fly?' · From my box':result.kind==='gap'?' · Missing from my box':'';
    return '<div class="fly-answer" data-target="'+(kit?.stamp(pick.name,pick.size)||'')+'"><div><div class="fly-when">'+escape(pick.title+label)+'</div>'+
      '<h4>#'+chosen.size+' '+escape(chosen.name)+'</h4></div>'+drawing(pick.stage)+'</div>'+
      (result.note&&result.kind!=='exact'?'<div class="fb-note">'+escape(result.note)+'</div>':'')+
      '<div class="fly-how">'+escape(pick.how)+'</div>'+
      '<div class="fly-why">'+escape(pick.why)+'</div>';
  }
  function control(label,key,entries){
    return '<label>'+label+'<select class="fly-'+key+'">'+Object.entries(entries)
      .map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')+'</select></label>';
  }
  // Short-lived field notes stay in this tab and at the exact map point.
  const memory=new Map(),answers=new WeakMap(),lifetime=30*60*1000;
  function recall(key){
    let note=memory.get(key);
    try{note=note||JSON.parse(root.sessionStorage.getItem(key));}catch{}
    const age=Date.now()-note?.at;
    return age>=0&&age<lifetime&&Object.hasOwn(activity,note.seen)&&Object.hasOwn(visibility,note.clarity)?
      note:{seen:'unknown',clarity:'unknown'};
  }
  let refreshKit;
  kit?.setup({families,general,streamer,substitute,drawing});
  if(typeof document!=='undefined')document.addEventListener('trout-box-change',()=>refreshKit?.());
  function mount(box,row,data,id,side){
    if(!box||!supported(row))return;
    const key=['trout-fly',data.day,row.key,row.water.station,id,side].join('/');
    if(!box.firstChild){
      box.innerHTML='<div class="fly-result" aria-live="polite" aria-atomic="true"></div>'+
        '<div class="fly-inputs">'+control('Trout activity','seen',activity)+control('Water clarity','clarity',visibility)+'</div>'+
        '<div class="fly-next"></div><div class="fly-link"></div>';
    }
    const find=selector=>box.querySelector('.fly-'+selector);
    const seen=find('seen'),clarity=find('clarity');
    function draw(current){
      const note=recall(key);
      seen.value=note.seen;
      clarity.value=note.clarity;
      const pick=choose(current,data.windows,note.seen,note.clarity);
      const result=pick?.name&&kit?kit.describe(pick):{kind:'empty'};
      let change=pick?.change;
      if(kit&&pick?.next){
        const next=kit.match(pick.next).fly;
        if(next)change=change.replace('#'+pick.next.size+' '+pick.next.name,()=> '#'+next.size+' '+next.name+' from your box');
      }
      // Preserve keyboard focus on refreshes where the choice is unchanged.
      const html=output(pick,result),links=options(pick,result);
      const version=html+change+links;
      if(answers.get(box)===version)return;
      answers.set(box,version);
      find('result').innerHTML=html;
      find('next').innerHTML=change?'<b>Next move</b> '+escape(change):'';
      find('link').innerHTML=links;
    }
    refreshKit=()=>{if(box.isConnected)draw(root.TroutToday.assess(data,row.key,id,side,row.method));};
    box.onchange=()=>{
      const note={at:Date.now(),seen:seen.value,clarity:clarity.value};
      memory.set(key,note);
      try{root.sessionStorage.setItem(key,JSON.stringify(note));}catch{}
      draw(root.TroutToday.assess(data,row.key,id,side,row.method));
    };
    draw(row);
  }
  const placeholder=row=>supported(row)?'<section class="fly-box" aria-label="What fly to tie on"></section>':'';
  root.TroutFlies={choose,mount,placeholder};
})(globalThis);
