// A place ID chooses reviewed copy. Only an explicit reach selection chooses rules.
// Keep classifications separate from both marker positions and station IDs.
(function(root){
  'use strict';
  const branches={
    'north-branch':{
      title:'North Branch Au Sable', water:'north-branch-au-sable-river', river:'ausable',
      station:'04135800', stationPlace:247, gauge:'Kellogg’s Bridge', start:247,
      boundary:'Sheep Ranch', change:[-84.490537,44.827908],
      segments:['Above Sheep Ranch','Sheep Ranch to the main stem'], classes:['type1','flies'],
      stops:[
        [231,'County Line',0,'The county line is the upstream end of this group. Check the approach from Crapo Lake Road before using a two-track.'],
        [232,'Black Hole',0,'The older DNR entry notes past dredging. Check current access from Twin Bridge Road.'],
        [234,'Sand Trap',0,'The DNR describes a short walk to the river north of Sheep Ranch. The listing marks a place to investigate on foot.'],
        [237,'Sheep Ranch',null,'This listing sits upstream of the published boundary, which is closer to Twin Bridges. Use the marked boundary to choose a reach.'],
        [243,'Twin Bridges',null,'The stream changes rules near this crossing. The DNR calls the boundary Sheep Ranch. Check the side you plan to fish.'],
        [238,'Sach’s',1,'The DNR describes a foot trail to the river from the Sachs Trail area. Check the signed approach.'],
        [240,'Powerline',null,'The catalog point is well away from the mapped channel. Check the DNR map and confirm your location on the river.'],
        [239,'Copper Fisherman',1,'Look for the Twin Bridge Road corridor north of County Road 612. Check posted access before leaving the road.'],
        [244,'Dam 4',1,'The DNR identifies a fish survey site here. Confirm the approach from Dam 4 Road.'],
        [245,'State Land',1,'The DNR describes multiple footpaths and a walk of about 300 yards. Check land boundaries before taking a trail.'],
        [246,'Sheep Pasture',1,'This listing is upriver of Kellogg’s Bridge. Confirm the approach off Lovells Road and check posted boundaries.'],
        [247,'Kellogg’s Bridge',1,'East North Down River Road crosses the river west of Lovells Road. The DNR describes private land beside the bridge. Confirm where you can park and enter.'],
        [248,'Morley’s',1,'The river widens here below Kellogg’s Bridge. Check the signed approach from Morley Road.']
      ]
    },
    jordan:{
      title:'Jordan River', water:'jordan-river', river:'jordan',
      station:'04127800',stationPlace:47,gauge:'Near East Jordan',start:45,
      boundary:'Graves Crossing',change:[-85.064020,45.033141],
      segments:['Above Graves Crossing','Graves Crossing to Lake Charlevoix'],classes:['type1','type4'],
      stops:[
        [46,'Pinney Bridge',0,'The DNR describes a hike-in campground on the north side. Confirm the seasonal gate and approach before going.'],
        [45,'Graves Crossing',null,'Graves Crossing Road marks the change. Check the stretch you intend to fish and confirm the campground approach.'],
        [47,'Webster’s Bridge',1,'This crossing is downstream of Graves Crossing. An older listing differs from the current order. Check the current DNR map before going.']
      ]
    }
  };
  const reviewed='2026-12-17', start='2026-04-01', end='2027-03-31';
  function day(now=Date.now()){
    const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now));
    const fields=Object.fromEntries(parts.map(p=>[p.type,p.value]));
    return [fields.year,fields.month,fields.day].join('-');
  }
  function rules(key,side,date,now=Date.now()){
    const today=day(now);
    const branch=branches[key];
    if(!branch || today>end || today<start || typeof date!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)
       || date<start || date>end || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date)return null;
    if(side!==0 && side!==1)return null;
    const kind=branch.classes[side];
    // This literal window belongs only to the reviewed 2026 guide.
    const season=date>='2026-04-25' && date<='2026-09-30';
    const fishing=kind!=='type1'||season;
    return {kind,fishing,season,reach:branch.segments[side],
      label:kind==='flies'?'Artificial flies only':kind==='type1'?'Type 1':'Type 4',
      headline:!fishing?'Trout season closed':kind==='flies'?'Artificial flies only':'Lures or natural bait',
      note:!fishing?'The 2026 trout season here ran April 25 – September 30.':
        season?'Brook and brown trout possession season. Check size and daily limits.':'Release brook and brown trout. Their possession season is closed.',
      tackle:kind==='flies'?'No scented material in the water or on shore, even in your possession.':
        'The order lists artificial lures and natural bait during the fishing season.'};
  }
  function select(key,value){
    if(!Object.hasOwn(branches,key))return null;
    const b=branches[key];
    const id=value==null?b.start:Number(value);
    return b.stops.find(s=>s[0]===id) || null;
  }
  function link(water,id){
    const pair=Object.entries(branches).find(([,b])=>b.water===water);
    if(!pair)return '';
    const stop=select(pair[0],id);
    return stop?'/map.html?reach='+pair[0]+'&site='+stop[0]:'';
  }
  function station(key,entries){
    const b=branches[key];
    return entries.find(r=>r.station && r.id===b.station && r.rivers.includes(b.river));
  }
  function comparison(g){
    if(!Number.isFinite(g?.flow) || g.flow<0 || !Number.isFinite(g.median)||g.median<=0)return '';
    const pct=Math.round((g.flow/g.median-1)*100);
    return (pct===0?'Near':Math.abs(pct)+'% '+(pct>0?'above':'below'))+
      ' the daily median of '+g.median.toLocaleString('en-US')+' cfs';
  }
  root.TroutReaches={branches,day,rules,link,select,station,comparison,start,end,reviewed};
})(globalThis);
