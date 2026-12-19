// Small, north-up locator for the recreation area. Draw the same linework as the full map.
(async function(){
  'use strict';
  const host=document.getElementById('parkLocator');
  const get=async path=>{
    const response=await fetch('/trout-'+path+'.json?v=20261219-3');
    if(!response.ok)throw Error('No map');
    return response.json();
  };
  try{
    const [{lines,streams},sites]=await Promise.all([get('rifle'),get('access-points')]);
    const bridge=sites.find(s=>s.id===204 && s.waterId==='rifle-river' && s.locationStatus==='catalog');
    const launch=globalThis.TroutSystemPlaces.find(p=>p.id==='bas-874');
    if(!bridge||!launch)return;
    const point=([x,y])=>[(x+84.057)*10800,(44.410-y)*15120];
    function path(line,stroke,width){
      const d=line.map(point).map(([x,y],i)=>(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)).join('');
      return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    function mark([lon,lat],x,y,width,title,link,creek=false){
      const [u,v]=point([lon,lat]).map(Math.round);
      if(![u,v].every(Number.isFinite))throw Error('No point');
      return `<a href="/map.html?reach=${link}" aria-label="Open ${title} on the river map">
        <path d="M${u} ${v}L${x} ${y}" stroke="#344f44" stroke-width="1.6"/>
        ${creek?`<rect x="${u-7}" y="${v-7}" width="14" height="14" fill="#a74e16" stroke="white" stroke-width="3"/>`:
          `<circle cx="${u}" cy="${v}" r="9" fill="#123f34" stroke="white" stroke-width="3"/>`}
        <rect class="cap" x="${x-width/2}" y="${y-21}" width="${width}" height="42" rx="6" fill="${creek?'#fffaf0':'#123f34'}"/>
        <text x="${x}" y="${y+6}" fill="${creek?'#603510':'white'}">${title} ›</text></a>`;
    }
    const water=[streams.gamble,streams.houghton,lines[0]];
    host.innerHTML=`<svg viewBox="0 0 480 340" xmlns="http://www.w3.org/2000/svg" aria-labelledby="areaTitle">
      <title id="areaTitle">Gamble Creek joins above Ranch Road Bridge. Houghton Creek enters between the bridge and The Ranch carry-down.</title>
      <defs><pattern id="grid" width="68" height="68" patternUnits="userSpaceOnUse"><path d="M0 68V0H68" fill="none" stroke="#d4dfce"/></pattern></defs>
      <rect width="480" height="340" fill="url(#grid)"/>
      ${water.map((p,i)=>path(p,'#fbfdf5',i===2?12:8)).join('')}
      ${water.map((p,i)=>path(p,i===2?'#16677d':'#34879a',i===2?7:4)).join('')}
      <g text-anchor="middle" style="font:600 18px system-ui" fill="#163c32">
        <text x="31" y="35">N</text><path d="M31 42l-8 21 8-5 8 5Z" fill="#163c32"/>
        <text x="386" y="184" style="font:italic 21px Georgia" fill="#185a71">Rifle River</text>
        ${mark(streams.gamble.at(-1),382,72,174,'Gamble Creek','gamble',true)}
        ${mark([bridge.lon,bridge.lat],143,119,216,'Ranch Road Bridge','rifle&amp;site=204')}
        ${mark(streams.houghton.at(-1),110,257,194,'Houghton Creek','houghton',true)}
        ${mark([launch.lon,launch.lat],337,272,214,'The Ranch launch','rifle&amp;site=bas-874')}
        <path d="M21 309v7h68v-7" fill="none" stroke="#123f34" stroke-width="2"/>
        <text x="55" y="302" style="font:14px system-ui">500 m</text>
      </g></svg>`;
    host.hidden=false;
  }catch{host.hidden=true;}
})();
