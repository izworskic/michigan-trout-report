// Upper and lower reaches are explicit. A tributary mouth is a reference, never a launch.
(function(root){
  'use strict';
  const branches={
    rifle:{
      title:'Rifle River',area:'Lupton to Omer',water:'rifle-river',file:'trout-rifle.json',
      river:'rifle-river',station:'04142000',gauge:'Near Sterling',start:205,
      jumps:[204,205,203,'bas-69','bas-67'],changes:['Sage Lake Road'],choices:{205:1},
      segments:['Upper Rifle above Sage Lake Road','Sage Lake Road to Saginaw Bay'],classes:['type1','type3'],
      aliases:'Rifle River main stem',system:'rifle',
      stops:[
        [204,'Ranch Road Bridge',0,'In the Rifle River Recreation Area, look for the bridge near the Headwaters launch. The DNR lists another carry-down farther downstream called The Ranch. Check the park map and gates.'],
        ['bas-874','The Ranch',0,'This DNR carry-down is downstream of Ranch Road Bridge and the mouth of Houghton Creek. Confirm the signed approach inside the park.'],
        [205,'Sage Lake Road',null,'At the bridge, look upstream toward the recreation area or downstream toward Peters Road. The seasonal change applies to the river at this crossing. Check the separate carry-down signs.'],
        ['bas-860','Twin Lake Road',1,'The state lists a Rifle River launch here between Sage Lake Road and Peters Road. Check the ramp and parking signs on arrival.'],
        [203,'Peters Road',1,'Below Sage Lake Road, Peters Road crosses the main stem before Klacking Creek joins it. Check the bank and property signs at the crossing.'],
        ['bas-866','Kenneth Road',1,'Eddy Creek enters just upstream of this Ogemaw County boat launch. The main river and the creek follow different trout seasons.'],
        ['bas-69','Moffatt Bridge',1,'The state lists a carry-down at this Arenac County crossing. It is upriver of the Sterling gauge.'],
        ['bas-1242','Stoddard’s Landing',1,'This carry-down is downstream of the gauge near Sterling. The river continues east toward Omer.'],
        ['bas-67','Omer',1,'This DNR launch is in the lower river. Check separate Great Lakes rules if you continue out onto Saginaw Bay.']
      ]
    },
    boardman:{
      title:'Boardman River',area:'Grand Traverse County',water:'boardman-river',file:'trout-boardman.json',
      river:'boardman',station:'04126970',gauge:'Above Brown Bridge Road · Mayfield',place:147,
      references:[{station:'04127200',gauge:'Beitner Road',place:'rule-beitner',ids:[148,'rule-beitner',146]}],
      compare:'Compare two Boardman gauges',start:'rule-beitner',jumps:[145,147,148,'rule-beitner'],held:[146],
      holdNote:'The older “Bitner Road” point is about 2.3 miles downstream in a straight line from the named crossing. Use the Beitner Road marker for the boundary. Access at the old point remains unconfirmed.',
      warnings:{146:'The Trout Trails location and Beitner Road crossing disagree. The historical pin is withheld.'},
      segments:['The Forks to Beitner Road','Below Beitner Road, upstream of Boardman Lake'],
      changes:['Beitner Road'],choices:{'rule-beitner':1},classes:['type1','type4'],
      aliases:'Boardman River Boardman Valley Traverse City',
      stops:[
        [145,'The Forks',0,'The north and south branches meet above the campground. This listing and the nearby DNR Forks carry-down are on the main river. Check campsite and day-use signs.'],
        ['bas-365','Scheck’s carry-down',0,'The state lists a carry-down just upstream of Brown Bridge Road. The Trout Trails spot at Scheck’s Place is farther downstream.'],
        [147,'Scheck’s Place',0,'The campground follows a wooded bend below the Brown Bridge Road crossing. The Mayfield gauge is upstream. Check the marked river approach at the campground.'],
        [148,'Shumsky Road',0,'Look for the posted DNR carry-down on the upper side of the Beitner Road boundary. Confirm current road and parking conditions.'],
        ['rule-beitner','Beitner Road',null,'The crossing marks the rule change. This river map stops before Boardman Lake. Farther downstream in Traverse City, the weir has a separate closure.'],
        [146,'Bitner Road · old listing',null,'The catalog entry describes the water below the former Sabin Dam. Its coordinate cannot establish the crossing or a public approach.']
      ]
    },
    sturgeon:{
      title:'Sturgeon · Wolverine',area:'Otsego and Cheboygan counties',water:'sturgeon-river-northern-lower-peninsula',file:'trout-sturgeon.json',
      river:'sturgeon-river-nlp',station:'04127997',gauge:'At Wolverine',start:'rule-webb',system:'sturgeon',
      segments:['Above Afton / Webb Road','Afton / Webb Road to Burt Lake'],changes:['Afton / Webb Road'],
      choices:{'rule-webb':1},classes:['type1','type4'],jumps:[115,116,'rule-webb','bas-236'],
      aliases:'Sturgeon River Wolverine Cheboygan Northern Lower Peninsula',
      stops:[
        [115,'Sturgeon Valley Road',0,'This is the Sturgeon River crossing east of Vanderbilt. The same road crosses the Pigeon farther east. The DNR describes a sand trap above this bridge.'],
        ['bas-232','Trowbridge carry-down',0,'The state lists a carry-down upstream of I-75. Trowbridge Road crosses this river more than once. The Trout Trails bridge is north of the interstate.'],
        [116,'Trowbridge Bridge',0,'This is the northern Trowbridge Road crossing below I-75. Look for the signed walking approach and respect the adjoining property.'],
        ['rule-webb','Afton / Webb Road',null,'The road crosses the main stem in Wolverine, just below the West Branch confluence. Street maps label the crossing East Main Street. The DNR also calls it Wolverine Road.'],
        ['bas-231','Meadows',1,'This DNR launch is downstream of Wolverine and the USGS gauge. Check the posted entry and facilities locally.'],
        ['bas-236','Rondo',1,'The Rondo carry-down lies below the road crossing. This reach continues toward Burt Lake, where separate lake rules apply.']
      ]
    },
    'sturgeon-west':{
      title:'Sturgeon · West Branch',area:'Cheboygan County',water:'west-branch-sturgeon-river',file:'trout-sturgeon.json',
      start:114,system:'sturgeon',aliases:'West Branch Sturgeon River Wolverine',changes:[],choices:{},classes:['type1'],
      segments:['West Branch above the Wolverine confluence'],
      stops:[[114,'Shingle Mill Bridge',0,'Street maps label the crossing Real Water Road. This is the West Branch, upstream of its junction with the Sturgeon in Wolverine. Check for seasonal roads and signed parking.']]
    },
    'sturgeon-delta':{
      title:'Sturgeon · Delta County',area:'Near Nahma Junction',water:'sturgeon-river-delta-county',file:'trout-sturgeon-delta.json',
      river:'sturgeon-river-nahma',station:'04057510',gauge:'Near Nahma Junction',start:183,choices:{183:1},
      aliases:'Sturgeon River Delta County Nahma Junction Upper Peninsula UP',changes:['County Road 442'],
      segments:['Above County Road 442','County Road 442 to Lake Michigan'],classes:['type1','type4'],
      stops:[
        [183,'County Road 442',null,'At this Delta County bridge the road layer uses 33rd Road. Confirm the crossing and the side you plan to fish.'],
        [186,'Forest Road 2229',1,'The listing follows a meander below the county road. Check National Forest motor vehicle maps and closures before relying on the forest road.'],
        [185,'Forest Highway 13',1,'This roadside listing is upstream of the Nahma Junction gauge. Check signs before using a pull-off or approaching the bank.'],
        [184,'Flowing Well Campground',1,'This listing is below the gauge. Check the Hiawatha National Forest campground notice for seasonal access and day-use restrictions.']
      ]
    }
  };
  for(const [key,title,connection] of [
    ['gamble','Gamble Creek','Joins the upper Rifle above Ranch Road Bridge.'],
    ['houghton','Houghton Creek','Enters the upper Rifle between Ranch Road Bridge and The Ranch. Wilkins Creek feeds it from the west.'],
    ['wilkins','Wilkins Creek','Flows into Houghton Creek, which then joins the upper Rifle.'],
    ['klacking','Klacking Creek','Joins the lower Rifle below Peters Road. The seasonal trout water ends at the main stem.'],
    ['rifle-west','West Branch Rifle River','Joins the main stem below Klacking Creek and upstream of Eddy Creek.'],
    ['eddy','Eddy Creek','Enters the lower Rifle just upstream of Kenneth Road.']
  ]){
    const id='mouth-'+key;
    branches[key]={title,area:'Rifle River watershed',water:key==='rifle-west'?'west-branch-rifle-river':key+'-creek',
      file:'trout-rifle.json',start:id,system:'rifle',tributary:true,aliases:'Rifle River tributary '+title,
      classes:['type1'],segments:[title+' above its mouth'],choices:{},changes:[],
      stops:[[id,title,0,connection+' The square marks the junction. Confirm a legal approach independently.']]};
  }
  const stationLinks={'04142000':['rifle','bas-69'],'04126970':['boardman',147],'04127200':['boardman','rule-beitner'],
    '04127997':['sturgeon','rule-webb'],'04057510':['sturgeon-delta',185]};
  const places=new Map();
  const alt={204:'Headwaters launch',205:'Sage Lake bridge',148:'Shumsky’s',146:'Beitner Road',
    'rule-beitner':'Bitner Road','rule-webb':'East Main Street Webb Road Wolverine Road',114:'Real Water Road',183:'33rd Road'};
  for(const [key,b] of Object.entries(branches)){
    b.reviewed='2026-12-19';
    for(const [id,name] of b.stops)places.set(id,{key,name,aliases:[b.aliases,name,alt[id]].join(' '),warning:b.warnings?.[id]});
  }
  function geography(key,data){
    const b=branches[key],{streams,lines,streets,towns}=data;
    if(b.tributary){
      const parent=key==='wilkins'?[streams.houghton]:lines;
      return {lines:[streams[key]],streets,towns,context:parent,contextNames:parent.map(()=>key==='wilkins'?'Houghton Creek':'Rifle River')};
    }
    if(b.system==='sturgeon'){
      const side=key==='sturgeon-west';
      return {lines:side?[streams.west]:lines,streets,towns,junction:streams.west.at(-1),
        context:side?lines:[streams.west],contextNames:side?['Main stem','Main stem']:['West Branch']};
    }
    return {...data,context:Object.values(streams),contextNames:Object.keys(streams).map(id=>
      key==='boardman'?(id==='north'?'North Branch':'South Branch'):branches[id].title)};
  }
  root.TroutSystems={branches,stationLinks,places,geography};
})(globalThis);
