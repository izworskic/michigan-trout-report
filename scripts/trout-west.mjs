// Build from reviewed, local Michigan DNR, Forest Service and StreetMap exports only.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {nearby,valid} from './trout-road-context.mjs';
const dir=process.argv[2];
assert(dir,'Pass the private review directory');
const read=file=>JSON.parse(readFileSync(join(dir,file+'.json'),'utf8'));
const bas=read('launch'),forest=read('fs');
const places=[],files=[];
const cities=read('towns').concat(read('r-little-7-0'),read('r-pm-7-0'),read('r-manistee-7-0'));
const county={20:'Crawford',40:'Kalkaska',43:'Lake',51:'Manistee',53:'Mason',57:'Missaukee',83:'Wexford'};
const sheets={
  manistee:{
    water:4966,name:'Manistee River', towns:['Sherman','Mesick','Baxter','Fife Lake','Wellston'],
    // Each line represents ONE reviewed reach. Do not join the braided side channels.
    paths:[
      [[392776,0,'Type 2',415]],[[395933,0,'GR14']],[[395934,0,'GR15']],[[392778,1,'Type 4']],
      [[392775,2,'Unclassified']],[[392778,0,'Type 4']],[[392775,1,'Unclassified']],[[392777,3,'Type 3 - RBT1']]
    ],
    markers:[['cr612','County Road 612','Crawford',1],['m115','M-115 crossing','Wexford',4],['hodenpyl','Hodenpyl Dam','Manistee',5]],
    launches:[1108,1107,1106,1105,1234,1104,1130,516,1221,518,1131,1202,520,519,515,739,1172,1171,1074,1073,657,659,1142],
    federal:{49178:'Manistee',49179:'Manistee',49170:'Manistee',49168:'Manistee',49169:'Manistee'}
  },
  'little-manistee':{
    water:4937,name:'Little Manistee River',towns:['Peacock','Irons','Stronach'],
    paths:[
      [[392584,0,'Type 1',902]],[[395928,0,'GR13']],
      [[392587,0,'Type 4 - RBT1'],[392586,0,'Type 4 - RBT1'],[392587,1,'Type 4 - RBT1']],
      [[392585,0,'Type 4'],[392589,0,'Type 4 - RBT1']],[[392588,0,'Type 4 - RBT1']]
    ],
    markers:[['johnson','Johnson’s Bridge','Lake',2],['weir','Little Manistee weir zone','Manistee',3,2]],
    launches:[561,560,549,652],federal:{47650:'Lake',49161:'Lake'}
  },
  'pere-marquette':{
    water:5115,name:'Pere Marquette River',towns:['Baldwin','Branch','Walhalla','Scottville'],
    paths:[
      [[393717,0,'Type 1']],[[395945,6,'GR18']],[[395950,0,'GR19']],
      [[393719,14,'Type 4 - RBT1']],[[393718,12,'Type 3 - RBT1']]
    ],
    markers:[],launches:[558,547,696,703],
    federal:{47686:'Lake',47658:'Lake',47657:'Lake',47661:'Lake',47687:'Lake',47662:'Lake',
      47665:'Lake',47652:'Lake',47664:'Mason',47688:'Mason',47663:'Mason'}
  }
};
for(const [key,s] of Object.entries(sheets)){
  const tag=key==='little-manistee'?'little':key==='pere-marquette'?'pm':key;
  const roads=readdirSync(dir).sort().filter(f=>f.startsWith('r-'+tag+'-')&&!f.includes('-7-')&&f.endsWith('.json'))
    .flatMap(f=>read(f.slice(0,-5)));
  const lines=s.paths.map(parts=>{
    const line=[];
    for(const [id,path,kind,skip=0] of parts){
      const {attributes:a,geometry:g}=read('feat-'+id);
      assert.deepEqual([a.OBJECTID,a.WaterID,a.DNRName,a.GearRestriction||a.StreamType],[id,s.water,s.name,kind]);
      const p=g.paths[path].slice(skip);
      assert.ok(p.length>1 && p.every(valid));
      if(line.length)assert.deepEqual(line.at(-1),p[0]);
      line.push(...p.slice(line.length?1:0));
    }
    return line;
  });
  for(let i=1;i<lines.length;i++)assert.deepEqual(lines[i-1].at(-1),lines[i][0]);
  const towns=s.towns.map(n=>cities.find(t=>t[0]===n));
  assert.ok(towns.every(t=>t && valid(t.slice(1))));
  for(const layer of [15,18,19])assert.ok(roads.some(([l])=>l===layer));
  files.push(['trout-'+key+'.json',JSON.stringify({lines,streets:nearby(lines,roads),towns})]);
  function add(id,n,c,source,[lon,lat],meta={}){
    assert.ok(valid([lon,lat]) && n && c && !places.some(r=>r.id===id));
    assert.ok(lines.flat().some(([x,y])=>Math.hypot((lon-x)*79700,(lat-y)*111100)<300),'Review moved point '+id);
    places.push({id,n:s.name+' · '+n,c,source,lon,lat,waterId:key+'-river',s:[],locationStatus:'catalog',...meta});
  }
  for(const id of s.launches){
    const {attributes:a,geometry:g}=bas.find(f=>f.attributes.OBJECTID===id);
    assert.equal(a.waterbody,id===657?'Tippy Dam Pond - Manistee River':s.name);
    assert.equal(a.launch_status,'Open','Review launch status before reuse');
    add('bas-'+id,a.name,county[a.county],'launch',[g.x,g.y],{globalId:a.globalid,carry:a.carrydown==='Yes'});
  }
  for(const [id,c] of Object.entries(s.federal)){
    const {attributes:a,geometry:g}=forest.find(f=>f.attributes.SITE_ID===id);
    assert.match(a.USDA_PORTAL_URL,/^https:\/\/www\.fs\.usda\.gov\/r09\/huron-manistee\/recreation\/[a-z0-9-]+$/);
    assert.ok([null,'open','closed','temp_closed'].includes(a.REC_STATUS));
    add('fs-'+id,a.PUBLIC_SITE_NAME||a.SITE_NAME,c,'forest',[g.x,g.y],
      {url:a.USDA_PORTAL_URL,closure:a.REC_STATUS?.includes('closed')?a.REC_STATUS:null});
  }
  for(const [id,n,c,line,i=0] of s.markers){
    if(id==='weir')assert.deepEqual(lines[line][i],read('feat-392585').geometry.paths[0].at(-1));
    add('rule-'+id,n,c,'rule',lines[line][i]);
  }
}
// Keep agency namespaces separate from Trout Trails and USGS identifiers.
files.push(['trout-west-places.js','// Generated by scripts/trout-west.mjs. Reviewed 2026-12-19.\nglobalThis.TroutWestPlaces=[\n'+
  places.map(p=>'  '+JSON.stringify(p)).join(',\n')+'\n];']);
for(const [path,content] of files)writeFileSync('public/'+path,content+'\n');
