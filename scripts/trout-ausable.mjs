// Input is the private review directory. Publish only the selected paths and road labels.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const dir=process.argv[2];
if(!dir)throw Error('Pass the directory containing feat-*.json and roads-r*.json');
const read=file=>JSON.parse(readFileSync(join(dir,file),'utf8'));
const roads=readdirSync(dir).sort().filter(p=>/^roads-r(15|18|19)-\d+\.json$/.test(p)).flatMap(read);
const data={
  'south-branch':[5238,[
    [394715,0,'Type 1',710],[395970,0,'GR5'],[395972,0,'GR6']
  ]],
  'main-stem':[4525,[
    [389400,0,'Type 1',335],[389401,1,'Type 2'],[395924,0,'GR1'],[395951,0,'GR2'],
    [389404,2,'Type 4'],[389399,2,'Unclassified'],[389404,1,'Type 4'],
    [395960,0,'GR3'],[389401,0,'Type 2'],[389399,1,'Unclassified',0,27]
  ]]
};
const valid=([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&x>-86&&x<-83&&y>44&&y<45;
// Retain contiguous runs inside the river corridor. Include both ends of crossing road segments.
function nearby(lines){
  const cells=new Set();
  const cell=([x,y])=>[Math.floor(x*160),Math.floor(y*222)];
  for(const p of lines.flat()){
    const [x,y]=cell(p);
    for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)cells.add([x+i,y+j].join());
  }
  const near=(a,b,layer)=>{
    const [x,y]=cell(a),[u,v]=cell(b),steps=Math.max(1,Math.abs(x-u),Math.abs(y-v));
    for(let k=0;k<=steps;k++){
      const i=Math.round(x+(u-x)*k/steps),j=Math.round(y+(v-y)*k/steps);
      if(cells.has([i,j].join()) && (layer!==18 ||
        [[3,3],[3,-3],[-3,3],[-3,-3]].every(([dx,dy])=>cells.has([i+dx,j+dy].join()))))return true;
    }
    return false;
  };
  const out=new Map();
  for(const [layer,label,paths] of roads){
    if(!label || ![15,18,19].includes(layer) || /^(Private|Unnamed)\b/i.test(label))continue;
    for(const points of paths){
      let run=[];
      const flush=()=>{
        if(run.length){
          const street=[layer,String(label),run];
          out.set(JSON.stringify(street),street);
          run=[];
        }
      };
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i];
        if(!valid(a)||!valid(b)||!near(a,b,layer)){flush();continue;}
        if(!run.length)run.push(a);
        run.push(b);
      }
      flush();
    }
  }
  assert.ok(out.size>30,'Incomplete Michigan StreetMap coverage');
  return [...out.values()];
}
const result=[];
for(const [key,[water,parts]] of Object.entries(data)){
  const lines=parts.map(([id,index,type,from=0,to])=>{
    const {attributes:a,geometry:g}=read('feat-'+id+'.json');
    assert.deepEqual([a.OBJECTID,a.WaterID,a.GearRestriction||a.StreamType],[id,water,type]);
    const p=g.paths[index].slice(from,to);
    assert.ok(p.length>=2 && p.every(valid));
    return p;
  });
  for(let i=1;i<lines.length;i++)assert.deepEqual(lines[i-1].at(-1),lines[i][0]);
  const streets=nearby(lines);
  const towns=key==='main-stem'?read('towns.json'):[];
  assert.ok(towns.every(([name,...p])=>['Grayling','Mio','McKinley'].includes(name) && valid(p)));
  result.push([key,{lines,streets,towns}]);
}
for(const [key,shape] of result)writeFileSync('public/trout-'+key+'.json',JSON.stringify(shape)+'\n');
