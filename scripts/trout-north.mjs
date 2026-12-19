// Build the two Upper Black branches and the Muskegon and northern Pigeon maps.
// Local copies of Michigan DNR fisheries and StreetMap features only.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {nearby,valid} from './trout-road-context.mjs';
const dir=process.argv[2];
assert(dir,'Pass the review directory');
const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'));
const files=[];
function path(id,water,name,type,index=0){
  const {geometry,attributes:a}=read('feat-'+id);
  assert.deepEqual([a.OBJECTID,a.WaterID,a.DNRName,a.GearRestriction||a.StreamType],[id,water,name,type]);
  const points=geometry.paths[index];
  assert.ok(points.length>1 && points.every(valid));
  return points;
}
function context(key,lines,names){
  const streets=readdirSync(dir).sort().filter(n=>new RegExp('^r-'+key+'-(15|18|19)-[0-9]+[.]json$').test(n))
    .flatMap(n=>read(n.slice(0,-5))).map(([l,name,line])=>[l,l===15 && typeof name==='number'?(name===31?'US-31':name===75?'I-75':'M-'+name):name,line]);
  for(const l of [15,18,19])assert.ok(streets.some(row=>row[0]===l));
  const locations=read('r-'+key+'-7-0');
  const towns=names.map(n=>locations.find(t=>t[0]===n));
  assert.ok(towns.every(t=>t && valid(t.slice(1))));
  return {streets:nearby(lines,streets),towns};
}
function continuous(lines){
  for(let i=1;i<lines.length;i++)assert.deepEqual(lines[i-1].at(-1),lines[i][0]);
  return lines;
}
function output(name,data){
  files.push(['public/trout-'+name+'.json',JSON.stringify(data)+'\n']);
}
const main=continuous([path(389830,400,'Black River','Type 1'),path(395973,400,'Black River','GR7'),
  path(389830,400,'Black River','Type 1',1)]);
const east=[path(390991,1166,'East Branch Black River','Type 1')];
assert.deepEqual(main[2][299],east[0].at(-1),'Recheck the Black River junction');
output('black',{'black-main':main,'black-east':east,...context('black',[...main,...east],['Tower'])});

// Keep the actual Old Vanderbilt Road crossing and the stream layer split distinct.
// The guide names the road. The intervening 538 m (straight line) stays unclassified here.
const upper=path(393777,2998,'Pigeon River','Type 1');
assert.deepEqual(upper[684],[-84.50663,45.128119]);
assert.deepEqual(upper.at(-1),[-84.501424,45.131235]);
const pigeon=continuous([upper.slice(500,685),upper.slice(684),path(393778,2998,'Pigeon River','Type 2'),
  path(395952,2998,'Pigeon River','GR20'),path(393779,2998,'Pigeon River','Type 4')]);
output('pigeon',{lines:pigeon,...context('pigeon',pigeon,['Afton','Legrand'])});
const musk=[path(393281,5050,'Muskegon River','Type 3 - RBT20',3)];
assert.deepEqual(musk[0][0],[-85.664019,43.437238]);
assert.deepEqual(musk[0].at(-1),[-86.2359,43.254402]);
const detail=context('musk',musk,['Croton','Bridgeton','Mill Iron']);
// Use the city polygon for a general label, never for a place or station.
const city=read('city8').find(r=>r.attributes.LABEL==='Newaygo' && r.attributes.TYPE==='city');
const points=city.geometry.rings.flat();
const center=[0,1].map(i=>{
  const coords=points.map(p=>p[i]);
  return Number(((Math.min(...coords)+Math.max(...coords))/2).toFixed(5));
});
assert.ok(valid(center));
detail.towns.push(['Newaygo',...center]);
output('muskegon',{lines:musk,...detail});
for(const [file,data] of files)writeFileSync(file,data);
