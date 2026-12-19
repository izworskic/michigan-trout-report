import assert from 'node:assert/strict';
export const valid=([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&x>-87&&x<-83&&y>43&&y<46.2;
// Retain contiguous runs inside the river corridor. Include both ends of crossing road segments.
export function nearby(lines,roads){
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
