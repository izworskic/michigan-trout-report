// Reviewed December 19, 2026. The place namespace identifies the source, never a gauge.
// [place key, display name, reach index or null, visit note]. Order is upstream first.
(function(root){
  'use strict';
  const branches={
    manistee:{
      title:'Manistee River',water:'manistee-river',river:'manistee',file:'trout-manistee.json',
      area:'Upper river to Manistee',start:'bas-659',held:[175],
      station:'04123500',gauge:'Near Grayling',
      references:[
        {station:'04124000',gauge:'Near Sherman',ids:['bas-1131','bas-1202','bas-520','bas-519','bas-515','bas-739','bas-1172','bas-1171','bas-1074','bas-1073','rule-m115']},
        {station:'04124200',gauge:'Near Mesick',ids:['rule-hodenpyl',176,'fs-49178']},
        {station:'04125550',gauge:'Near Wellston · Below Tippy',ids:[174,175,'bas-657','bas-659','fs-49179','fs-49170','fs-49168','fs-49169','bas-1142']}
      ],
      jumps:['bas-1107','bas-516','rule-hodenpyl','bas-659'],
      segments:['Headwaters to County Road 612','County Road 612 to M-72','M-72 to CCC Bridge',
        'CCC Bridge to M-115','Hodenpyl Reservoir','Hodenpyl Dam to Red Bridge','Tippy Dam Pond','Tippy Dam to the railroad bridge below M-55'],
      classes:['type2','lures10','flies','type4',null,'type4',null,'type3one'],
      changes:['County Road 612','M-72','CCC Bridge','M-115','Hodenpyl Dam','Red Bridge','Tippy Dam'],
      choices:{'rule-cr612':1,'bas-1107':2,'bas-516':3,'rule-m115':4,'rule-hodenpyl':5,'fs-49178':6},
      holdNote:'The historical recreation-area pin is well away from the mapped river. Use the two DNR launch records to distinguish the pond from the tailwater.',
      stops:[
        ['rule-cr612','County Road 612',null,'The bridge separates the seasonal upper river from the first restricted reach. This point marks the rule change only.'],
        ['bas-1108','Loggers Landing',1,'The DNR lists carry-down access above M-72. The fly-only stretch starts farther downstream.'],
        ['bas-1107','M-72 Bridge',null,'M-72 divides two gear restrictions. The Grayling gauge is near the crossing. Pick the bank and stretch on the DNR map.'],
        ['bas-1106','Hole in the Wall',2,'The first of two similarly named carry-downs below M-72. Hole in the Fence is downstream.'],
        ['bas-1105','Hole in the Fence',2,'Between Hole in the Wall and Tree Farm, on the fly-only reach. Check the signed carry-down.'],
        ['bas-1234','Tree Farm',2,'The state lists a carry-down between Hole in the Fence and Yellow Trees Landing.'],
        ['bas-1104','Yellow Trees Landing',2,'The carry-down is upstream of Burnt Cabin. Check road and bank conditions before unloading.'],
        ['bas-1130','Burnt Cabin',2,'This is the last DNR carry-down in this selection before CCC Bridge. Check the posted entry.'],
        ['bas-516','CCC Bridge',null,'Sunset Trail Road marks the rule change. The DNR carry-down is at the state forest campground.'],
        ['bas-1221','4 Mile Bend',3,'The DNR places 4 Mile Bend between CCC Bridge and 3 Mile Bend. Check signs for the carry-down.'],
        ['bas-518','3 Mile Bend',3,'This carry-down is farther downstream than 4 Mile Bend. Check the signed approach.'],
        ['bas-1131','West Sharon Road',3,'The listed carry-down is upstream of Tin Can. The Sherman gauge measures the river farther downstream.'],
        ['bas-1202','Tin Can',3,'The state lists carry-down access between West Sharon Road and Sand Banks.'],
        ['bas-520','Sand Banks',3,'A carry-down on the run toward Smithville. Check the bank and posted vehicle limits before unloading.'],
        ['bas-519','Smithville',3,'The state lists a launch between Sand Banks and Rainbow Jim Bridge. Check the ramp and parking separately.'],
        ['bas-515','Rainbow Jim Bridge',3,'Look for the designated launch at the crossing. Rainbow Bend is on the lower river below Tippy Dam.'],
        ['bas-739','Lucas Road',3,'This Missaukee County listing lies between Rainbow Jim Bridge and the US-131 crossings.'],
        ['bas-1172','US-131 Roadside Park',3,'The highway park and the Old US-131 campground are separate sites. The campground is downstream.'],
        ['bas-1171','Old US-131 Campground',3,'The state lists a carry-down at the state forest campground, downstream of the roadside park.'],
        ['bas-1074','Baxter Bridge',3,'The DNR lists a launch at this Wexford County crossing, upstream of Harvey Bridge.'],
        ['bas-1073','Harvey Bridge',3,'This landing is above the gauge near Sherman and the backwater near M-115.'],
        ['rule-m115','M-115 crossing',null,'The river classification ends at the crossing. Check reservoir regulations if fishing downstream.'],
        ['rule-hodenpyl','Hodenpyl Dam',null,'The reservoir ends here. Check posted dam restrictions and use a designated access site.'],
        [176,'Woodpecker Creek',5,'The Trout Trails record describes the main stem below Hodenpyl Dam. The creek itself has separate boundaries.'],
        ['fs-49178','Red Bridge',null,'The bridge separates the river below Hodenpyl Dam from the Tippy backwater. Check Forest Service access notices.'],
        ['bas-657','Tippy Dam · Upper launch',6,'This DNR launch serves the pond above the dam. Select Lower launch for the river below the dam.'],
        [174,'Tippy Dam South',7,'The historical listing describes the south side of the tailwater. Check posted limits at the dam. The marker is set back from the river.'],
        ['bas-659','Tippy Dam · Lower launch',7,'This DNR launch is below the dam on the recreation-area side. The upper launch serves the impoundment. Check dam restrictions on site.'],
        ['fs-49179','Sawdust Hole',7,'The Forest Service identifies an angler site downstream of the dam. Check current trail and facility notices.'],
        ['fs-49170','High Bridge',7,'This is the lower Manistee crossing downstream of Tippy. Consult the Forest Service road notice before setting out.'],
        ['fs-49168','Bear Creek confluence',7,'Also called White Fence. These rules describe the Manistee. Check the tributary separately if you move up Bear Creek.'],
        ['fs-49169','Rainbow Bend',7,'Check the Forest Service notice and respect the neighboring tribal property along the entrance road.'],
        ['bas-1142','Bridge Street',null,'The launch is near the lower end of the designated river. Confirm the railroad bridge boundary before using river rules.'],
        [175,'Tippy Dam Recreation Area',null,'The older Trout Trails point is set back from both launches. Use the park map to check your approach and the signs at the dam.']
      ]
    },
    'little-manistee':{
      title:'Little Manistee River',water:'little-manistee-river',river:'little-manistee',file:'trout-little-manistee.json',
      area:'Old Grade to Stronach',start:'bas-652',station:'04126195',gauge:'Nine Mile Bridge',
      jumps:['bas-561','rule-johnson','bas-652','rule-weir'],
      segments:['Above Spencer’s Bridge','Spencer’s Bridge to Johnson’s Bridge','Johnson’s Bridge to 300 ft above the weir',
        'Within 300 ft of the DNR weir','300 ft below the weir to the power line below Stronach Road'],
      classes:['type1','littleFlies','littleAbove','weir','littleBelow'],
      changes:['Spencer’s Bridge','Johnson’s Bridge','Weir closure begins','Weir closure ends'],
      choices:{'bas-561':1,'rule-johnson':2},
      stops:[
        ['fs-47650','Old Grade Campground',0,'The campground is on the upper river, upstream of Spencer’s Bridge. Check current gate and day-use information.'],
        ['bas-561','Spencer’s Bridge',null,'The DNR launch record says Spencer Bridge. North Peacock Trail marks the regulatory crossing. Choose the stretch you intend to fish.'],
        ['bas-560','Indian Bridge',1,'This carry-down is on the Little Manistee between Spencer’s and Johnson’s bridges. The Pere Marquette also has an Indian Bridge.'],
        ['rule-johnson','Johnson’s Bridge',null,'Johnson Road marks the downstream end of the flies-only reach. The winter closure extends beyond this crossing.'],
        ['bas-549','Fox Bridge',2,'Use the designated carry-down downstream of Johnson Road. Check the winter closure before planning to fish.'],
        ['fs-49161','Bear Track Campground',2,'A trail connects the campground and river area. Check the Forest Service page for gates and seasonal facilities.'],
        ['bas-652','Nine Mile Bridge',2,'The DNR lists a carry-down near the gauge. The weir is farther downstream. Check the winter closure on this stretch.'],
        ['rule-weir','DNR weir closure',3,'This symbol marks the restricted zone for orientation. Check posted limits at the fish collection facility. It is not a fishing access point.']
      ]
    },
    'pere-marquette':{
      title:'Pere Marquette River',water:'pere-marquette-river',river:'pere-marquette',file:'trout-pere-marquette.json',
      area:'Baldwin to Scottville',start:'fs-47661',station:'04122500',gauge:'At Scottville · Lower river',
      jumps:['bas-558','fs-47661','fs-47665','bas-703'],
      segments:['Main stem above M-37','M-37 to the downstream edge of Gleason’s ramp',
        'Below Gleason’s ramp to the upstream edge of the Rainbow Rapids ramp',
        'Rainbow Rapids ramp to Indian Bridge','Indian Bridge to Old US-31'],
      classes:['type1','pmRelease','pmSeason','type4one','type3one'],
      changes:['M-37','Gleason’s ramp','Rainbow Rapids ramp','Indian Bridge'],
      choices:{'bas-558':1,'fs-47661':2,'fs-47665':3,'fs-47663':4},
      stops:[
        ['bas-558','M-37 Bridge',null,'At the main-stem crossing near Baldwin, the flies-only reach begins on the downstream side. Check the signed launch.'],
        ['fs-47686','72nd Street',1,'The Forest Service lists an angler site on the flies-only water. The pin is inland from the bank.'],
        ['fs-47658','Green Cottage',1,'This Forest Service river site is upstream of Claybanks. Check day-use fees and boat rules before arriving.'],
        ['fs-47657','Claybanks',1,'The campground is near the flies-only reach above Gleason’s Landing. Confirm the seasonal gate and river approach.'],
        ['fs-47661','Gleason’s Landing',null,'The downstream edge of the boat ramp marks the change. The Forest Service access marker and campground are separate from that boundary.'],
        ['fs-47687','Rosebush Bend',2,'The Forest Service describes a forest road with limited clearance. Check road conditions before driving in.'],
        ['fs-47662','Bowman Bridge',2,'This marker is for river access, separate from Bowman Bridge Campground. The tackle rules here change with the season.'],
        ['fs-47665','Rainbow Rapids',null,'The rule change is at the upstream edge of the ramp. The Forest Service describes parking uphill from the water.'],
        ['bas-547','Sulak',3,'The state calls this launch Sulak – Upper Branch. The Forest Service Upper Branch Bridge site is a separate stop downstream.'],
        ['fs-47652','Upper Branch Bridge',3,'The Forest Service river site is downstream of the DNR Sulak point. Check any seasonal restrictions.'],
        ['fs-47664','Lower Branch Bridge',3,'Private parcels surround the launch. Use only the signed Forest Service approach and respect posted property lines.'],
        ['fs-47688','Maple Leaf',3,'The Forest Service describes fall congestion at this angler site. Check available parking on arrival.'],
        ['bas-696','Walhalla Road',3,'The state lists a launch at this Mason County crossing above Indian Bridge.'],
        ['fs-47663','Indian Bridge',null,'Reek Road marks the change to the lower river. This is the Pere Marquette crossing in Mason County.'],
        ['bas-703','Scottville Riverside Park',4,'The park launch is near the lower-river gauge. The reading here cannot tell you the flow at Baldwin.']
      ]
    }
  };
  for(const b of Object.values(branches))b.reviewed='2026-12-19';
  // The shared model checks both the guide year and the selected date first.
  function rules(key,side,date,season,base){
    const kind=branches[key].classes[side];
    const aug=date>='2026-08-01' && date<='2026-11-15';
    const hook=aug && (key!=='manistee'||kind==='type3one');
    const fall=date>='2026-09-01' && date<='2026-11-14';
    const winter=date>='2027-01-01';
    const flies='No scented material in the water or on shore, even in your possession.';
    const one='One rainbow trout (including steelhead) per day at most.';
    const keep=season?'Brook and brown trout possession season. Check size and daily limits.':'Release brook and brown trout.';
    const custom=(label,headline,note,period='',tackle='')=>({...base,label,headline,note,period,tackle});
    let r=base;
    if(kind==='weir'||(winter && ['littleFlies','littleAbove','littleBelow'].includes(kind))||(kind==='littleBelow' && fall)){
      return {...custom('Closure','Closed to fishing',kind==='weir'?'No fishing within 300 feet upstream or downstream of the weir at any time.':
        kind==='littleBelow'?'Closed September 1 – November 14 and January 1 – March 31.':'Closed January 1 – March 31.'),fishing:false};
    }
    if(kind==='littleFlies'){
      r=custom('Gear restricted','Artificial flies only',keep+' Two trout or salmon combined per day. Minimum 15 inches for brown trout, 10 for other trout and salmon.','Fishing April 1 – December 31. ',flies);
    }else if(kind==='pmRelease'){
      r=custom('Gear restricted','Artificial flies only','Release all trout and salmon. Children under 12 may keep one trout or salmon per day, 8–12 inches long.','Year-round fishing. ',flies);
    }else if(kind==='pmSeason'){
      r=date>='2026-04-25' && date<='2026-08-31'
        ?custom('Gear restricted','Artificial lures only','Two trout or salmon combined per day. No more than one rainbow of any legal size and no more than one brown measuring 18 inches or more. Minimum 8 inches for brook and brown trout. Release those over 14 and under 18 inches. Rainbow and salmon minimum 10 inches.','April 25 – August 31. ')
        :custom('Type 4 with exceptions','Lures or natural bait','Release all brook and brown trout. '+one,'September 1 until the spring rule change. ');
    }else if(kind==='type3one'){
      r=custom('Type 3','Lures or natural bait',one+' Check size and combined limits before keeping fish.','Year-round trout and salmon possession. ');
    }else if(['type4one','littleAbove','littleBelow'].includes(kind)){
      const period=kind==='littleBelow'?'Fishing April 1 – August 31 and November 15 – December 31. ':
        kind==='littleAbove'?'Fishing April 1 – December 31. ':'Year-round fishing. ';
      const retention=season?'Brook trout, brown trout and Atlantic salmon possession season. Check size and daily limits.':
        'Release brook trout, brown trout and Atlantic salmon.';
      r=custom('Type 4','Lures or natural bait',retention+' '+one,period);
    }
    return {...r,hook:hook&&r.fishing};
  }
  const source=r=>r?.source==='junction'?'DNR stream junction':r?.source==='launch'?(r.carry?'DNR carry-down':'DNR boat launch'):
    r?.source==='forest'?'US Forest Service':r?.source==='rule'?'DNR rule marker':'Trout Trails';
  const warning=r=>r?.source==='junction'?'Stream junction only. No public access is implied.':r?.source==='rule'?'For orientation only. This marker does not indicate public access.':
    r?.closure?(r.id==='fs-49179'?'Forest Service sources disagree on access.':
      'The Dec 19, 2026 Forest Service inventory flagged a closure.')+' Check the site notice before traveling.':'';
  const stationLinks={'04123500':['manistee','bas-1107'],'04124000':['manistee','bas-1073'],'04124200':['manistee',176],
    '04125550':['manistee','bas-659'],'04126195':['little-manistee','bas-652'],'04122500':['pere-marquette','bas-703']};
  root.TroutWest={branches,rules,source,warning,stationLinks};
})(globalThis);
