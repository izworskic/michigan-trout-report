// Northern Lower Peninsula Black and Pigeon rivers, and the Muskegon below Croton.
// The catalog supplies IDs, not current fishing rules or the right to cross private land.
(function(root){
  'use strict';
  const branches={
    'black-main':{
      title:'Black River · Main',area:'Upper Black River',water:'main-branch-black-river',file:'trout-black.json',
      sibling:'black-east',start:71,jumps:[69,71,72,64,58],walk:[41,59,72],
      segments:['Above Tin Shanty Bridge','Tin Shanty Bridge to Town Corner Lake stairs','Town Corner Lake stairs to M-68'],
      classes:['type1','blackLures','type1'],changes:['Tin Shanty Bridge','Town Corner Lake stairs'],choices:{71:1,72:2},
      warnings:{72:'The catalog pin is about 350 m from the stairs. The stairs mark the rule change. Check your side on the river.'},
      stops:[
        [69,'Sparr Road',0,'This is the upper main stem, sometimes called the West Branch. The East Branch has its own set of five listings.'],
        [68,'Saunders',0,'The Trout Trails notes describe a long approach on foot through low country near the swamp. Check the route and land ownership first.'],
        [63,'Green’s Landing',0,'The catalog describes two ways in to this remote stretch. Check current forest road conditions and the signed approach.'],
        [65,'McKinnon’s Bend',0,'The bend is upstream of Tin Shanty. The artificial-lures reach starts farther downstream at the bridge.'],
        [71,'Tin Shanty Bridge',null,'Tin Shanty Road crosses the main stem. The bridge separates seasonal trout water upstream from a 4.4-mile artificial-lures reach downstream.'],
        [67,'Sand Trap',1,'The old sand trap is the first listing below Tin Shanty. Look for the deeper basin described in the catalog.'],
        [66,'Old Chandler Dam',1,'The sill dam was removed. This historical site is upstream of The Rock and separate from the Chandler Dam Road listing.'],
        [70,'The Rock',1,'The catalog describes a gravel and cobble reach between Old Chandler Dam and the Chandler Dam Road listing. Check the bank approach locally.'],
        [60,'Chandler Dam Road',1,'This point follows the road on the west side of Elk Hill. For the former dam site, choose Old Chandler Dam farther upstream.'],
        [73,'Trail 94',1,'Trail 94 lies between Chandler Dam Road and Town Corner. Check current two-track restrictions before setting out.'],
        [72,'Town Corner Lake stairs',null,'The DNR uses the stairs on the Black River. The campground on Town Corner Lake is a separate landmark. Confirm the posted boundary before fishing.'],
        [41,'Hardwood Creek approach',2,'The catalog starts at the Hardwood Creek crossing, about 600 m from the main stem. Check the walking route. This summary covers the Black River only.'],
        [59,'Blue Lakes approach',2,'This northern approach serves the same water as the Hardwood Creek listing. The point sits roughly 400 m from the channel. Check public trails and signs.'],
        [64,'King’s Bridge',2,'This is the last catalog crossing before the East Branch joins the main stem. The catalog warns of private property downstream.'],
        [62,'Crockett Rapids Bridge',2,'Below the East Branch junction, South Black River Road crosses near the rapids. Another crossing of this road is farther north.'],
        [61,'CR 638 · Errat Road',2,'This Presque Isle County crossing is downstream of Crockett Rapids and upstream of the Black River Road listing in Cheboygan County.'],
        [58,'Black River Road',2,'This crossing is south of Tower. The reviewed trout reach stops at M-68. Check the rules again before fishing farther downstream.']
      ]
    },
    'black-east':{
      title:'Black River · East',area:'East Branch · Montmorency County',water:'east-branch-black-river',file:'trout-black.json',
      sibling:'black-main',start:31,jumps:[35,32,31],
      segments:['East Branch to the main stem'],classes:['type1'],changes:[],choices:{},
      stops:[
        [35,'Slingerland Bend',0,'The catalog describes an unmarked approach near a former homesite. Confirm current access before following a trail.'],
        [32,'Highbanks 1',0,'The southernmost of three Highbanks listings. East Branch Road runs back from the water here. Check signed access first.'],
        [33,'Highbanks 2',0,'The middle Highbanks listing is on the bend between Highbanks 1 and 3. Check the approach separately from the other two.'],
        [34,'Highbanks 3',0,'The northernmost Highbanks listing lies upstream of Barber Bridge. Forest tracks can have seasonal restrictions.'],
        [31,'Barber Bridge',0,'Barber Bridge is on the East Branch, upstream of the junction with the main stem. The catalog notes private banks around the crossing.']
      ]
    },
    muskegon:{
      title:'Muskegon River',area:'Croton Dam to M-120',water:'muskegon-river',file:'trout-muskegon.json',
      compare:'Compare three Muskegon gauges',river:'muskegon',station:'04121970',gauge:'Near Croton',place:156,start:156,jumps:[156,165,168,163],walk:[157],
      references:[
        {station:'04122001',gauge:'Bridge Street · Newaygo',place:158,ids:[157,161,165,158,160]},
        {station:'04122025',gauge:'At Bridgeton',river:'muskegon-bridgeton',place:168,ids:[168,163,162,164,166]}
      ],
      segments:['Croton Dam to M-120'],classes:['muskTrout'],choices:{},changes:[],ends:['Croton Dam','M-120'],
      stops:[
        [156,'Besemer Park',0,'This Trout Trails listing serves the river below Croton Dam. Confirm the signed launch, park hours and restrictions near the dam.'],
        [159,'Pine Street',0,'The DNR lists boat access between Croton and 72nd Street. Check launch conditions and any posted parking requirements.'],
        [155,'72nd Street',0,'The catalog describes a bank fishing site. Check the foot approach before bringing a boat.'],
        [167,'Thornapple Street',0,'The DNR boat access is below 72nd Street and upstream of Newaygo. Verify the ramp and any launch fees.'],
        [157,'Croton Drive approach',0,'This listing starts near the road outside Newaygo, roughly 450 m from the river in a straight line. The catalog describes a longer walk to the bank.'],
        [161,'Henning Park',0,'This Newaygo County park has a separate boat access listing upstream of Riverfront Park. Check county park hours and fees.'],
        [165,'Newaygo Riverfront Park',0,'The park is just above Bridge Street. The current order applies the same Type 3 rules on both sides of the bridge.'],
        [158,'Bridge Street',0,'This DNR boat access in Newaygo is separate from Riverfront Park. The Bridge Street gauge measures water at its own station.'],
        [160,'Felch Street',0,'This DNR boat site is below Newaygo and upstream of the Bridgeton crossing. Check current ramp conditions.'],
        [168,'Warner Road · Bridgeton',0,'The catalog lists a launch near the Bridgeton gauge. Water levels can change between Croton and this crossing.'],
        [163,'Maple Island',0,'The DNR lists a boat site at Maple Island Road. The catalog has no species tags here. Check the launch and river conditions locally.'],
        [162,'Holton–Duck Lake Road',0,'Here the river continues through Muskegon County. Confirm the signed public approach and any restrictions on adjoining land.'],
        [164,'Mill Iron Road',0,'Channels split in the lower river. The map follows one main channel. Use local signs and current charts for navigation.'],
        [166,'Sheridan Road',0,'This is the last listing before M-120. Check separate water rules farther downstream toward Muskegon Lake.']
      ]
    },
    pigeon:{
      title:'Pigeon River',area:'Otsego and Cheboygan counties',water:'pigeon-river-northern-lower-peninsula',file:'trout-pigeon.json',
      river:'pigeon',station:'04128990',gauge:'Near Vanderbilt',start:90,jumps:[94,96,90,95],walk:[92],
      segments:['Upstream of Old Vanderbilt Road','Old Vanderbilt boundary under review','Below the disputed section to Elk Hill horse trail',
        'Elk Hill horse trail to Pine Grove stairs','Pine Grove stairs to East Mullet Road'],
      classes:['type1',null,'type2','pigeonLures','type4'],changes:[null,null,'Elk Hill horse trail','Pine Grove stairs'],uncertain:1,
      choices:{90:3,95:4},
      dispute:{id:94,name:'Old Vanderbilt Road',up:0,down:2,
        caution:'The order names the road. The state stream layer changes about 540 m downstream in a straight line. The dashed stretch is unresolved. Check with DNR there. Choose a side only for water beyond it.'},
      stops:[
        [94,'Old Vanderbilt Road',null,'The catalog describes an approach east of the road. Its point plots at the crossing. Confirm your exact location before using the upstream or downstream summary.'],
        [96,'Sturgeon Valley Road',2,'The Vanderbilt gauge is near this Pigeon River crossing. This is a separate river from the Sturgeon.'],
        [91,'Ford Lake Tubes',2,'The Trout Trails name includes Campground. Confirm current use and parking before counting on camping at this spot.'],
        [90,'Elk Hill horse trail',null,'The rule boundary is the horse trail at Elk Hill Equestrian State Forest Campground. Check the actual crossing, especially if you approach through camp.'],
        [95,'Pine Grove stairs',null,'The stairs at Pine Grove State Forest Campground mark the downstream end of the artificial-lures stretch. Check the DNR campground notice before visiting.'],
        [97,'Webb Road',4,'The crossing is below Pine Grove. Verify the signed approach at Webb Road before entering the river.'],
        [89,'Canthook Landing',4,'This listing is between Webb Road and the Afton area. Check the signed approach and any restrictions on landing boats.'],
        [92,'Helmers Dam Preserve',4,'The catalog point is about 580 m from the channel. Check the Little Traverse Conservancy trail map for the walking approach and preserve rules.'],
        [88,'Afton Road',4,'The catalog describes private banks by this crossing. Confirm public access and stay within posted boundaries.'],
        [93,'M-68 crossing',4,'This crossing is on the northern Pigeon near Afton. It lies downstream of Afton Road and upstream of the Andreae preserve.'],
        [87,'Andreae Nature Preserve',4,'The Trout Trails catalog calls this AA Nature Preserve. Check the Little Traverse Conservancy map and current rules before approaching the river.']
      ]
    }
  };
  for(const b of Object.values(branches))b.reviewed='2026-12-19';
  const links={
    87:['https://landtrust.org/explore/agnes-s-andreae-nature-preserve/','Andreae preserve'],
    92:['https://landtrust.org/explore/robert-vancampen-helmers-dam-nature-preserve/','Helmers Dam preserve'],
    95:['https://www.michigan.gov/recsearch/sfcampgroundsn-z/pinegrove','DNR campground']
  };
  const stationLinks={'04121970':['muskegon',156],'04122001':['muskegon',158],
    '04122025':['muskegon',168],'04128990':['pigeon',96]};
  const places=new Map();
  for(const [key,b] of Object.entries(branches))for(const [id,name] of b.stops){
    places.set(id,{key,name,walk:b.walk?.includes(id)||false,warning:b.warnings?.[id]});
  }
  // Called only inside the reviewed 2026–27 guide period.
  function rules(date,base){
    const {kind,season}=base;
    const combined='Five trout or salmon combined per day, at most three trout measuring 15 inches or more.';
    if(kind==='type1'||kind==='type2'){
      if(!season)return base;
      const minimum=kind==='type1'?'7 inches for brook and 8 for brown':'10 inches for brook and 12 for brown';
      return {...base,note:combined+' Minimum '+minimum+' trout. Rainbow minimum 10 inches.'};
    }
    if(kind==='blackLures'){
      const brook=season?'Brook trout minimum 10 inches.':'Release all brook trout.';
      return {...base,label:'Gear restricted',headline:'Artificial lures only',
        note:brook+' Brown and rainbow trout possession is open year-round. Minimum 8 inches for brown and 10 for rainbow. Five trout per day, including at most two brook trout in season.'};
    }
    if(kind==='pigeonLures'){
      const keep=season?'Brook and brown trout possession is open.':'Release brook and brown trout.';
      return {...base,label:'Gear restricted',headline:'Artificial lures only',
        note:keep+' Rainbow possession is open year-round. Two trout per day, including at most one brown. Minimum 12 inches for brown trout and 10 for brook and rainbow.'};
    }
    if(kind==='type4'){
      const keep=season?'Brook trout, brown trout and Atlantic salmon possession is open.':'Release brook trout, brown trout and Atlantic salmon.';
      return {...base,note:keep+' '+combined+' Minimum 7 inches for brook trout and 10 for brown and rainbow.'};
    }
    if(kind==='muskTrout'){
      return {...base,label:'Type 3',period:'Year-round fishing and possession. ',hook:date>='2026-08-01'&&date<='2026-11-15',
        note:combined+' All five may be rainbow trout, but only one rainbow (including steelhead) may measure 20 inches or more. Minimum 10 inches for rainbow, 15 for brook and brown trout.'};
    }
    return null;
  }
  root.TroutNorth={branches,links,stationLinks,places,rules};
})(globalThis);
