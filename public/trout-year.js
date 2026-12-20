// Original seasonal essays. These are never evidence for the trip planner.
(function(){
  'use strict';
  const section=document.getElementById('riverYear');
  if(!section)return;
  const notes=[
    ['January','The second pair of gloves',
      'Put a dry pair in the pocket you can reach with either hand. Now try tying on a size 20 at the kitchen table with the first pair on. The number of flies worth carrying in January has a way of sorting itself out.',
      'One other thing worth doing at home on a short day. Find the two bridges that bound the water you mean to fish and read the winter rules between them.',
      'Find the stretch','/map.html'],
    ['February','The fly with no tail',
      'Somewhere in the box is a fly with the tail chewed off and a bit of thread coming loose behind the eye. The dozen just like it are all in fine shape. There’s a small lesson there for an evening at the vise.',
      'Set that one aside for a pattern. Look at the length of the body and how little dressing is left on the hook. Tie two that sparse and leave a little room at the eye.',
      'Look through My Fly Box','/#my-fly-box'],
    ['March','The road into Baldwin',
      'A sunny ride up M-37 can put a fellow in a fine mood about the Pere Marquette. Snow melting in the ditches might give the river a different idea.',
      'Have a look at the last six hours on the gauge. Did the water warm along with the air? If the river came up and the thermometer went the other way, there’s your answer about the value of a sunny windshield.',
      'Read the Pere Marquette','/stream/pere-marquette-river.html'],
    ['April','Opening day has two banks',
      'It’s easy to be generous with the other fellow’s side of the river. The trick comes when he’s standing where you meant to start.',
      'A wave and “Which way are you headed?” will settle a surprising amount of Michigan trout water. If he’s fishing up, give him the bend above, too. There’s usually something worth a look in the water you walked past.',
      'Check the season on your stretch','https://www.michigan.gov/dnr/things-to-do/fishing/fishing-regulations'],
    ['May','A seat on the Au Sable',
      'A dry patch of bank with a view across the current is a pretty good piece of fishing equipment in May. Give it ten minutes.',
      'If a dun goes sailing through untouched and a fish rolls just behind it, follow the next bug all the way down. See if it disappears. That little bit of patience can save half a box of Hendricksons.',
      'A closer look at Hendricksons','/hatches/hendrickson-hatch.html'],
    ['June','While there’s still light',
      'There’s a good hour on a June evening when a person can get an uncommon amount done by leaving the rod in its tube.',
      'In daylight, find the way back to the truck. Look at the sweepers, the trail forks and the patch of sky above the bend. Even a little river gets considerably bigger in the dark. The Hex can keep their own appointment.',
      'Follow the Hex season','/hex.html'],
    ['July','A thermometer in the shirt pocket',
      'The little tributary that felt cool at your ankles can make a poor place to take the temperature of the whole river. Get a reading in the main current on the stretch you came to fish.',
      'If trout are gathered at the mouth of that cold trickle, leave them the room. There’s no shortage of things to do on a long Michigan evening.',
      'How to read the water','/how-to-read-michigan-trout-water/'],
    ['August','The far bank can wait',
      'On a little stream in the Pigeon country the prettiest piece of shade is generally across the river. The second prettiest is under the grass your knees are about to flatten.',
      'Stay a rod length back and give the near side a look. Some of the nicest casts you’ll ever make are scarcely longer than the leader.',
      'A short line and a grasshopper','/technique/hopper-dropper-rigs.html'],
    ['September','One more look at the map',
      'There’s a particular sort of trouble in remembering that a river is open in October. The part you remember may begin on the other side of a bridge.',
      'Mark the upstream and downstream ends of your stretch while the guide is in front of you. If a friend is coming along, send the crossing and the rule together. “Meet you on the Manistee” leaves a fair bit unsettled.',
      'Look up the DNR map','https://www.michigan.gov/dnr/things-to-do/fishing/maps'],
    ['October','The long way around',
      'A pale patch of gravel in an otherwise dark run deserves a wide berth. It may be a redd, the nest a trout makes in the streambed.',
      'Take the bank where you have permission. Leave the fish to their work, and keep off the gravel even when the fish are gone. A detour of a few yards is a pretty small contribution to the next generation.',
      'Michigan’s brown trout','https://www.michigan.gov/dnr/education/michigan-species/fish-species/brown-trout'],
    ['November','What rides home',
      'A bit of the river goes home with us in the cuffs of our waders, in the welt of a boot and in the mesh of the landing net.',
      'A brush in the truck earns its keep. Clear the mud and weeds, drain the gear and give it a proper cleaning and time to dry before taking it to another watershed.',
      'Michigan’s advice on cleaning gear','https://www.michigan.gov/egle/newsroom/mi-environment/2025/05/13/preventing-the-spread-of-invasive-species'],
    ['December','The little pencil marks',
      'There’s a difference between writing “good day on the Manistee” and writing “water 41, up two degrees by lunch, one fish on the second drift.” Come next December, only one of those entries will tell you when to leave the house.',
      'Save the gauge reading. Make the pencil mark about the fish yourself. The gauge will never know about the second drift.',
      'Keep a reading in My Water','/#my-water']
  ];
  const month=()=>Number(new Intl.DateTimeFormat('en-US',{month:'numeric',timeZone:'America/Detroit'}).format(new Date()))-1;
  section.innerHTML='<div class="ry-label">A year on Michigan water</div>'+
    '<div class="ry-copy" aria-live="polite"><h3 id="ry-title"></h3><p></p><p></p><a></a></div>'+
    '<div class="ry-pages"><button type="button" aria-label="Previous month">←</button>'+
    '<select aria-label="Read another month"></select><button type="button" aria-label="Next month">→</button></div>'+
    '<div class="ry-stewards"><a href="https://michigantu.org/core-values/restore/river-stewards-program-overview/">Help Michigan Trout Unlimited monitor a stream ↗</a></div>';
  const menu=section.querySelector('select'),link=section.querySelector('.ry-copy a');
  const [first,last]=section.querySelectorAll('p');
  const [back,next]=section.querySelectorAll('button');
  notes.forEach(([label],i)=>menu.add(new Option(label,i)));
  function show(i){
    const [,title,a,b,label,url]=notes[i];
    menu.selectedIndex=i;
    section.querySelector('h3').textContent=title;first.textContent=a;last.textContent=b;
    link.href=url;link.textContent=label+' →';
  }
  menu.onchange=()=>show(menu.selectedIndex);
  back.onclick=()=>show((menu.selectedIndex+11)%12);
  next.onclick=()=>show((menu.selectedIndex+1)%12);
  show(month());section.hidden=false;
})();
