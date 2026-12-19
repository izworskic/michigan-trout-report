// Build a compact local vector layer. Retain exact vertices around both rule changes.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const [featuresFile,roadsFile]=process.argv.slice(2);
assert(featuresFile && roadsFile,'Pass the four DNR features and the Michigan StreetMap extract');
const features=read(featuresFile),[roads,towns]=read(roadsFile);
const specs={
  'north-branch':{
    bounds:[-84.545,44.649,-84.334,44.88],
    name:'North Branch Au Sable River',
    streams:[[393364,'596ae3e9-603a-4c4b-9eb2-d087a5da7b26','Type 1'],[395969,'bd5dead7-b180-4346-a0f0-3a5a978b898f','GR4']]
  },
  jordan:{
    bounds:[-85.168,44.99,-84.985,45.155],
    name:'Jordan River',
    streams:[[392192,'01198270-c22f-4884-9823-0c9fd8097eea','Type 1'],[392193,'f0b1eba0-6a37-46c8-9069-f07cf14ce363','Type 4']]
  }
};
const output={};
for(const [key,spec] of Object.entries(specs)){
  const [w,s,e,n]=spec.bounds;
  const inside=([lon,lat])=>lon>=w && lon<=e && lat>=s && lat<=n;
  const lines=spec.streams.map(([id,uuid,code])=>{
    const feature=features.find(f=>f.attributes.OBJECTID===id);
    const a=feature?.attributes;
    assert(a?.GlobalID===uuid && a.isActive===1 && a.DNRName===spec.name && (a.StreamType||a.GearRestriction)===code,'Review DNR source '+id);
    const paths=feature.geometry.paths;
    assert.equal(paths.length,1);
    assert(paths[0].every(([x,y])=>x>-86 && x<-83 && y>44 && y<46),'Expect EPSG:4326');
    const i=paths[0].findIndex(inside);
    assert(i>=0);
    return paths[0].slice(Math.max(0,i-1));
  });
  assert.deepEqual(lines[0].at(-1),lines[1][0],'Review boundary alignment');
  const streets=[];
  for(const [layer,name,paths] of roads){
    if(![15,18,19].includes(layer))continue;
    for(const line of paths){
      if(line.length<2||!line.some(inside))continue;
      const first=line.findIndex(inside),last=line.findLastIndex(inside);
      streets.push([layer,String(name||''),line.slice(Math.max(0,first-1),last+2)]);
    }
  }
  assert(streets.length>10);
  output[key]={lines,streets,towns:towns.filter(([name,x,y])=>name && inside([x,y]))};
}
writeFileSync('public/trout-corridors.json',JSON.stringify(output)+'\n');
