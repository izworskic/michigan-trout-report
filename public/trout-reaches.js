// A place ID chooses reviewed copy. Only an explicit reach selection chooses rules.
// Keep classifications separate from both marker positions and station IDs.
(function(root){
  'use strict';
  const branches={
    ...root.TroutSystems?.branches,
    ...root.TroutNorth?.branches,
    ...root.TroutWest?.branches,
    'north-branch':{
      title:'North Branch Au Sable', water:'north-branch-au-sable-river', river:'ausable',
      station:'04135800', stationPlace:247, gauge:'Kellogg’s Bridge', start:247,
      area:'Crawford County', choices:{237:1,243:1}, changes:['Sheep Ranch'], change:[-84.490537,44.827908],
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
    'south-branch':{
      title:'South Branch Au Sable', water:'south-branch-au-sable-river', river:'ausable',
      area:'Crawford County', start:208, station:'04135700', gauge:'Near Luzerne',
      file:'trout-south-branch.json', held:[206,210,226],
      segments:['Above Chase Bridge','Chase Bridge to Lower High Banks','Lower High Banks to the main stem'],
      classes:['type1','release','flies'],
      changes:['Chase Bridge',null],
      choices:{208:1,215:2,221:2,223:2},
      caution:'The guide and mapped stream disagree on the location of Lower High Banks. Confirm the boundary with the DNR before choosing a side.',
      stops:[
        [224,'Meads Landing',0,'The DNR notes private land along this stretch near Steckert Road. Check posted boundaries before leaving the road.'],
        [227,'Steckert Bridge',0,'Paddlers also use this reach upstream of Chase Bridge. Check signs and the limits of private land at the crossing.'],
        [209,'Deerheart Valley Road',0,'The listing is at the road end. Adjacent land includes private property. Confirm where you can enter.'],
        [208,'Chase Bridge',null,'Chase Bridge Road marks the upstream end of the fly-only stretch. Paddlers use the crossing too. Look for the signed river approach.'],
        [225,'Potters Landing',1,'The DNR describes a short walk to the water below Chase Bridge. Check where the signed trail reaches the bank.'],
        [220,'Forest Rest',1,'Allow for a walk of roughly five to ten minutes from the trailhead. The catalog pin is set back from the river.'],
        [228,'Swamp',1,'The DNR describes a five to ten minute walk. Check the approach and trail conditions in the Mason Tract.'],
        [219,'Durant’s Hangar',1,'The old approach follows a long track to a sandy turnaround. Check road conditions before committing to the track.'],
        [215,'Durant’s Castle',null,'This Mason Tract listing is set back from the water near the disputed change at Lower High Banks. Identify your stretch at the river.'],
        [221,'High Banks',null,'High Banks and Lower High Banks are separate listings. Look for the signed trail at the sandy approach and confirm the stretch at the river.'],
        [223,'Lower High Banks',null,'The DNR place marker is inland from the channel. Use the signed trail and confirm the fishing boundary before keeping any trout.'],
        [230,'Upper Baldwins',null,'The DNR notes a sandy approach. This pin is more than 300 meters from the mapped channel. Confirm where the trail meets the river.'],
        [212,'Downey’s Stairs',2,'The Mason Tract Pathway follows the river here. Check the condition of the stairs and the signed approach from South Branch Road.'],
        [213,'Downey’s Stone Wall',2,'The pathway follows this bend. Check the trail junction off South Branch Road to distinguish this stop from Downey’s Stairs.'],
        [211,'Downey’s North and South',2,'One DNR listing covers two approaches. The notes describe walking east from South Branch Road. Confirm which path you want.'],
        [222,'Leland’s Lot',2,'The Mason Tract Pathway runs beside the river in this area. Look for the signed trail from South Branch Road.'],
        [229,'Truettner Tract',2,'The old approach uses a two-track west of the M-72 crossing. Check land boundaries and road signs first.'],
        [206,'Canoe Harbor Campground',null,'The current campground record and the historical fishing pin are over a kilometer apart. The campground page describes camping access only.'],
        [210,'Dogtown',null,'Dogtown and Smith Bridge share a catalog coordinate. The historic approach described for Dogtown is different. Check with the DNR before making plans.'],
        [226,'Smith Bridge',null,'The fishing listing shares a point with Dogtown. The nearby boat launch and the USGS gauge cannot establish the fishing approach.']
      ]
    },
    'main-stem':{
      title:'Au Sable Main Stem', water:'au-sable-river', river:'ausable',
      area:'Grayling to 4001 Bridge', start:252, station:'04136000', gauge:'Near Red Oak',
      file:'trout-main-stem.json',
      references:[
        {station:'04136500',gauge:'At Mio',ids:[269,295,274,272,276,293,275,297,300,298,299]},
        {station:'04136900',gauge:'Near McKinley · 4001 Bridge',ids:[273,296,292,294,271,291]}
      ],
      segments:['Above James Street','James Street to Burton’s Landing','Burton’s Landing to Wakeley Bridge',
        'Wakeley Bridge to McMasters Bridge','McMasters Bridge to Rainbow Bend power line','Mio Pond',
        'Mio Dam to the Mio power line','Mio power line to McKinley Bridge','McKinley Bridge to 4001 Bridge','Below 4001 Bridge'],
      classes:['type1','type2','release','lures10','type4',null,'type4','lures7','type2',null],
      changes:['James Street','Burton’s Landing','Wakeley Bridge','McMasters Bridge','Rainbow Bend power line',
        'Mio Dam','Mio power line','McKinley Bridge','4001 Bridge'],
      choices:{252:2,262:3,267:4,269:5,295:6,273:8,291:9},
      stops:[
        [249,'Williams Tract',0,'The DNR describes a walk-in site off Au Sable Trail, upstream of Grayling. Check the signed trail before leaving the road.'],
        [250,'Pollack Bridge',0,'The road map spells it Pollak Bridge. The DNR notes habitat work on both sides of the crossing.'],
        [257,'Rayburn’s North',1,'This listing is on the North Down River Road side. Check the road name before choosing between the two Rayburn’s sites.'],
        [251,'Rayburn’s South',null,'The old M-72 approach puts this point more than 300 meters from the river. Confirm where the trail reaches the water.'],
        [252,'Burton’s Landing',null,'The Holy Water starts at the landing. Canoes and drift boats use this spot too. Confirm your side of the landing before fishing.'],
        [253,'Louie’s Landing',2,'The DNR notes private cabins along this part of the Holy Water. Check boundaries along the bank.'],
        [254,'Keystone Landing',2,'The landing is beside a state forest campground. Check the posted day-use and campground signs separately.'],
        [258,'Whirlpool',2,'The catalog describes deep water along this bend. Check the signed approach from the North Down River Road side.'],
        [255,'Thendara Road',2,'The old approach starts on the M-72 side of the Holy Water. Confirm where the road ends and the footpath begins.'],
        [259,'Guide’s Rest',2,'The DNR describes deep, fast water. The listing is set back from the channel on the North Down River Road side.'],
        [256,'Stephan Bridge',2,'Look for the signed site south of the bridge. The Holy Water continues on both sides of this crossing.'],
        [260,'Spite Avenue',2,'The DNR approach is from North Down River Road. This stop lies between Stephan and Wakeley bridges.'],
        [261,'Lower TU Research Station',null,'Also called Knight Tract. The catalog point is over 300 meters from the mapped channel. Confirm the approach and your reach.'],
        [262,'Wakeley Bridge',null,'This is the downstream end of the Holy Water. The listing sits a little beyond the mapped crossing. Choose the side you intend to fish.'],
        [263,'Townline Road',3,'The DNR describes deep water below Wakeley Bridge. Confirm the approach from the south side of the crossing.'],
        [264,'White Pine Campground',3,'The approach is on the north side of the Wakeley Bridge crossing. Check campground and day-use signs before entering.'],
        [265,'Conners Flat',3,'The DNR notes a boat launch and a deep channel. Check the signed entry and launching area on arrival.'],
        [266,'Rainbow Bend',3,'This listing is above McMasters Bridge. The Rainbow Bend power line named in the regulations is much farther downstream, near Mio Pond.'],
        [267,'McMasters Bridge',null,'The rules change at McMasters Bridge Road. Use the bridge itself to identify your stretch.'],
        [268,'Parmalee',4,'The DNR places this site upstream of Parmalee Bridge. The nearby campground and the gauge near Red Oak have separate locations.'],
        [269,'Camp 10 Road',null,'This listing is by the head of Mio Pond. Check the Rainbow Bend power line boundary before using river rules near the backwater.'],
        [295,'Big Creek Township Dam Access',null,'Check signs around Mio Dam and any restricted areas. The downstream gear restriction begins at the power line farther east.'],
        [274,'Mio highway access',6,'The M-72 and M-33 crossing is between the dam and the power line. The DNR describes a launch used by canoes and drift boats.'],
        [272,'Loud’s Rest',7,'The DNR describes stairs to the river off the F-32 corridor. Check the stairs and the bank before approaching.'],
        [276,'Forest Road 4366',7,'Loop and River Dune campgrounds share this listing. Check the signed stairway and any seasonal closures.'],
        [293,'Overlook',7,'The DNR describes a stairway to the water. This stop is upriver from Meadow Springs, separate from F-32 Overlook.'],
        [275,'Meadow Springs',7,'This catalog point is inland from the river. Check the signed route from the F-32 corridor.'],
        [297,'Comins Flats',7,'Look for the DNR access signs off the F-32 corridor between Meadow Springs and Forest Road 4291.'],
        [300,'Forest Road 4291',7,'The DNR describes limited wading here. Check forest road conditions and any posted vehicle restrictions.'],
        [298,'Davis Rest',7,'The listing is between Forest Road 4291 and F-32 Overlook. Check the approach from the F-32 side.'],
        [299,'F-32 Overlook',7,'The DNR describes deep water along this bend west of McKinley. Confirm a path to the water before leaving the overlook.'],
        [273,'McKinley Landing',null,'Evans Road marks the change at McKinley Bridge. The USGS station named near McKinley is farther downstream, by 4001 Bridge.'],
        [296,'Buttercup Campground',8,'Check Forest Service signs and any seasonal limits at this campground below McKinley Bridge.'],
        [292,'Alcona Rest',8,'The old approach crosses Evans Road south of McKinley. Check the forest road signs and the trail to the bank.'],
        [294,'Bear Island Campground',8,'The DNR describes a narrow, rough two-track. Check vehicle restrictions and current Forest Service road conditions.'],
        [271,'Forest Road 4842',8,'This is the last listing above 4001 Bridge in this group. Confirm the forest road approach from the Evans Road side.'],
        [291,'4001 Bridge Landing',null,'The upstream Type 2 reach ends at the bridge. Check the current guide for the water below the crossing.']
      ]
    },
    jordan:{
      title:'Jordan River', water:'jordan-river', river:'jordan',
      station:'04127800',stationPlace:47,gauge:'Near East Jordan',start:45,
      area:'Antrim County', choices:{45:1}, changes:['Graves Crossing'],change:[-85.064020,45.033141],
      segments:['Above Graves Crossing','Graves Crossing to Lake Charlevoix'],classes:['type1','type4'],
      stops:[
        [46,'Pinney Bridge',0,'The DNR describes a hike-in campground on the north side. Confirm the seasonal gate and approach before going.'],
        [45,'Graves Crossing',null,'Graves Crossing Road marks the change. Check the stretch you intend to fish and confirm the campground approach.'],
        [47,'Webster’s Bridge',1,'This crossing is downstream of Graves Crossing. An older listing differs from the current order. Check the current DNR map before going.']
      ]
    }
  };
  for(const b of Object.values(branches))b.mapped=b.stops.filter(([id])=>!b.held?.includes(id));
  const reviewed='2026-12-18', start='2026-04-01', end='2027-03-31';
  function day(now=Date.now()){
    const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now));
    const fields=Object.fromEntries(parts.map(p=>[p.type,p.value]));
    return [fields.year,fields.month,fields.day].join('-');
  }
  function rules(key,side,date,now=Date.now()){
    const today=day(now);
    const branch=branches[key];
    if(!Object.hasOwn(branches,key) || today>end || today<start || typeof date!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)
       || date<start || date>end || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date)return null;
    if(!Number.isInteger(side))return null;
    const kind=branch.classes[side];
    if(!kind)return null;
    // This window belongs only to the reviewed 2026 guide. Named reaches may share tackle
    // restrictions while differing in possession seasons and minimum lengths.
    const season=date>='2026-04-25' && date<='2026-09-30';
    const seasonal=kind==='type1'||kind==='type2';
    const fishing=!seasonal||season;
    const fly=kind==='flies'||kind==='release';
    const restricted=fly||kind==='lures7'||kind==='lures10';
    const label=restricted?'Gear restricted':'Type '+kind.at(-1);
    const headline=!fishing?'Trout season closed':fly?'Artificial flies only':restricted?'Artificial lures only':'Lures or natural bait';
    let note=!fishing?'The 2026 trout season here ran April 25 – September 30.':
      season?'Brook and brown trout possession season. Check size and daily limits.':'Release brook and brown trout. Their possession season is closed.';
    if(kind==='release')note='Release all trout year-round. Children under 12 may keep one trout per day, 8–12 inches long.';
    else if(restricted){
      note+=' Rainbow trout possession is open year-round. Two trout per day, only one 18 inches or longer.'+
        ' Minimum lengths in season are '+(kind==='lures7'?7:10)+' inches for brook, 18 for brown and 10 for rainbow trout.';
    }
    const tackle=fly?'No scented material in the water or on shore, even in your possession.':'';
    const base={kind,fishing,season,seasonal,reach:branch.segments[side],label,headline,note,tackle};
    if(root.TroutSystems?.branches[key] && kind==='type3')return {...base,
      period:'Year-round fishing and possession. ',
      note:'Five trout or salmon combined per day, at most three trout measuring 15 inches or more. Minimum 15 inches for brook and brown trout and 10 for rainbow.'};
    if(root.TroutSystems?.branches[key] || root.TroutNorth?.branches[key])return root.TroutNorth.rules(date,base);
    if(root.TroutWest?.branches[key])return root.TroutWest.rules(key,side,date,season,base);
    return base;
  }
  function boundary(key,id){
    if(key==='little-manistee' && id==='rule-weir')return {name:'the weir',up:2,center:3,down:4,
      caution:'The 300 ft on each side of the weir are closed year-round. Above and below refer to water outside that zone.'};
    const b=branches[key],down=b?.choices?.[id];
    if(b?.dispute && b.dispute.id===id)return b.dispute;
    if(!Number.isInteger(down))return null;
    const name=b.changes[down-1];
    return {name:name||'Lower High Banks',up:down-1,down,caution:name?'':b.caution};
  }
  function reference(key,id){
    const b=branches[key];
    return b.references?.find(row=>row.ids.includes(id))||b;
  }
  function select(key,value){
    if(!Object.hasOwn(branches,key))return null;
    const b=branches[key];
    const id=value==null?b.start:value;
    return b.stops.find(s=>String(s[0])===String(id)) || null;
  }
  function link(water,id){
    const pair=Object.entries(branches).find(([,b])=>b.water===water);
    if(!pair)return '';
    const stop=select(pair[0],id);
    return stop?'/map.html?reach='+pair[0]+'&site='+stop[0]:'';
  }
  function station(key,entries,id){
    const b=branches[key];
    const ref=reference(key,id);
    if(!ref.station)return;
    return entries.find(r=>r.station && r.id===ref.station && r.rivers.includes(ref.river||b.river));
  }
  function geography(key,data){
    const b=branches[key];
    if(root.TroutSystems?.branches[key])return root.TroutSystems.geography(key,data);
    if(!b.sibling)return b.file?data:data[key];
    return {lines:data[key],streets:data.streets,towns:data.towns,context:data[b.sibling],
      junction:data['black-east'][0].at(-1)};
  }
  function comparison(g){
    if(!Number.isFinite(g?.flow) || g.flow<0 || !Number.isFinite(g.median)||g.median<=0)return '';
    const pct=Math.round((g.flow/g.median-1)*100);
    return (pct===0?'Near':Math.abs(pct)+'% '+(pct>0?'above':'below'))+
      ' the daily median of '+g.median.toLocaleString('en-US')+' cfs';
  }
  root.TroutReaches={branches,geography,day,rules,boundary,reference,link,select,station,comparison,start,end,reviewed};
})(globalThis);
