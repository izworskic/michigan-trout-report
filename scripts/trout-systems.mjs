// Reviewed DNR fisheries paths, boating inventory and Michigan StreetMap exports.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {nearby,valid} from './trout-road-context.mjs';
const dir=process.argv[2];
assert(dir,'Pass the review directory');
const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'));
const launches=read('launch3'),places=[],files=[];
function line(id,water,name,type=1){
  const {geometry,attributes:a}=read('feat-'+id);
  assert.deepEqual([a.OBJECTID,a.WaterID,a.DNRName,a.GearRestriction||a.StreamType],[id,water,name,'Type '+type]);
  const p=geometry.paths[0];
  assert.ok(p.length>1 && p.every(valid));
  return p;
}
function map(key,tag,lines,labels,context={},city){
  const base='r-'+tag+'-';
  const roads=readdirSync(dir).sort().filter(n=>n.startsWith(base)&&n.endsWith('.json')&&!n.includes('-7-'))
    .flatMap(n=>read(n.slice(0,-5))).map(([l,name,p])=>{
      if(l===15 && typeof name==='number')name=name===75?'I-75':[2,23,27,31,131].includes(name)?'US-'+name:'M-'+name;
      return [l,name,p];
    });
  for(const l of [15,18,19])assert.ok(roads.some(r=>r[0]===l));
  const names=read(base+'7-0'),towns=labels.map(n=>names.find(t=>t[0]===n));
  if(city){
    const p=read('city3-'+tag).find(r=>r.attributes.LABEL===city&&r.attributes.TYPE==='city').geometry.rings.flat();
    towns.push([city,...[0,1].map(i=>{
      const d=p.map(row=>row[i]);return +((Math.min(...d)+Math.max(...d))/2).toFixed(5);
    })]);
  }
  assert.ok(towns.every(t=>t&&valid(t.slice(1))));
  const streams=Object.values(context);
  const streets=nearby([...lines,...streams],roads);
  files.push([key,{lines,streets,towns,streams:context}]);
}
function add(id,n,c,source,waterId,[lon,lat],extra={}){
  assert.ok(valid([lon,lat]) && !places.some(p=>p.id===id));
  places.push({id,n,c,source,waterId,lat,lon,locationStatus:'catalog',s:[],...extra});
}
function launch(id,globalId,water,waterId,lines){
  const {attributes:a,geometry:g}=launches.find(f=>f.attributes.globalid===globalId);
  const county={6:'Arenac',16:'Cheboygan',28:'Grand Traverse',65:'Ogemaw'}[a.county];
  assert.ok(county);
  assert.deepEqual([a.OBJECTID,a.waterbody,a.launch_status],[id,water,'Open']);
  assert.ok(lines.flat().some(([x,y])=>Math.hypot((g.x-x)*79000,(g.y-y)*111200)<100));
  add('bas-'+id,water+' · '+a.name,county,'launch',waterId,[g.x,g.y],{globalId,carry:a.carrydown==='Yes'});
}
const rifle=[line(394106,5161,'Rifle River'),line(394107,5161,'Rifle River',3)];
const board=[line(389889,428,'Boardman River'),line(389890,428,'Boardman River',4).slice(0,453)];
const wolf=[line(395008,3793,'Sturgeon River').slice(185),line(395009,3793,'Sturgeon River',4)];
const west=line(395674,4225,'West Branch Sturgeon River');
const delta=[line(395011,5284,'Sturgeon River').slice(750),line(395012,5284,'Sturgeon River',4)];
for(const [lines,p] of [[rifle,[-84.048567,44.363304]],[board,[-85.630667,44.674978]],
  [wolf,[-84.600696,45.27318]],[delta,[-86.752168,46.039334]]]){
  assert.deepEqual(lines[0].at(-1),p);
  assert.deepEqual(lines[1][0],p);
}
assert.deepEqual(board[1].at(-1),[-85.618874,44.723979]); // Stop before Boardman Lake.
assert.deepEqual(west.at(-1),wolf[0][1346-185]);
const streams={};
for(const [key,id,water,name,part,index] of [
  ['gamble',391415,4804,'Gamble Creek',0,102],['houghton',391970,4862,'Houghton Creek',0,256],
  ['wilkins',395785,5396,'Wilkins Creek','houghton',661],['klacking',392318,2067,'Klacking Creek',1,408],
  ['rifle-west',395663,4216,'West Branch Rifle River',1,933],['eddy',391084,1218,'Eddy Creek',1,1155]
]){
  const p=line(id,water,name);
  const mouth=p.at(-1);
  assert.deepEqual(mouth,(rifle[part]||streams[part])[index]);
  streams[key]=p;
  add('mouth-'+key,name+' · Confluence','Ogemaw','junction',key==='rifle-west'?'west-branch-rifle-river':key+'-creek',mouth);
}
map('rifle','rifle',rifle,['Lupton','Selkirk','Melita','Alger'],streams,'Omer');
const forks={north:line(393373,2732,'North Branch Boardman River').slice(-115),
  south:line(394721,3602,'South Branch Boardman River').slice(-115)};
for(const p of Object.values(forks))assert.deepEqual(p.at(-1),board[0][0]);
map('boardman','board',board,['Mayfield','Keystone','Chums Corner'],forks,'Traverse City');
map('sturgeon','wolv',wolf,['Trowbridge','Rondo','Afton'],{west});
map('sturgeon-delta','delta',delta,['Nahma Jct.','Nahma']);
for(const [id,uid] of [[874,'3aa19bde-3863-4fcb-af08-fff9acace6a9'],[860,'e8e02ff8-b7f4-4b5a-b4ea-38a90cbbe852'],
  [866,'fd33b895-5253-45f7-85a3-3e6fd3c14abe'],[69,'6231f0bd-3dc3-4d9a-8c0c-366282e57df3'],
  [1242,'dc007a72-56bb-4da1-960a-93be078f249d'],[67,'0cb10fa5-3b12-4553-8dfa-82e6c31277f7']]){
  launch(id,uid,'Rifle River','rifle-river',rifle);
}
launch(365,'b72c6091-4f3f-49a5-9d22-9b391bb6c878','Boardman River','boardman-river',board);
add('rule-beitner','Boardman River · Beitner Road','Grand Traverse','rule','boardman-river',board[1][0]);
const nlp='sturgeon-river-northern-lower-peninsula';
for(const [id,uid] of [[232,'11202cf4-8777-4604-a679-df9384f7e456'],[231,'9153faae-140d-4b04-8768-9840bb589033'],[236,'54050711-3f79-4fe5-b531-a8712b6229bc']]){
  launch(id,uid,'Sturgeon River',nlp,wolf);
}
add('rule-webb','Sturgeon River · Afton / Webb Road','Cheboygan','rule',nlp,wolf[1][0]);
for(const [key,data] of files)writeFileSync('public/trout-'+key+'.json',JSON.stringify(data)+'\n');
writeFileSync('public/trout-system-places.js','// Generated by scripts/trout-systems.mjs. Reviewed 2026-12-19.\nglobalThis.TroutSystemPlaces=[\n'+
  places.map(p=>'  '+JSON.stringify(p)).join(',\n')+'\n];\n');
