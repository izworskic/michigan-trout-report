// Local vector inset for the river view. Roads are context only. No tile fetches.
(function(root){
  'use strict';
  const R=6378137, rad=Math.PI/180;
  const project=([lon,lat])=>[R*rad*lon,-R*Math.log(Math.tan(Math.PI/4+rad*lat/2))];
  const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  function create(canvas,data,branch,places,station,choose){
    const lines=data.lines.map(line=>line.map(project));
    const streets=data.streets.map(([layer,name,p])=>({layer,name,p:p.map(project)}));
    const towns=data.towns.map(([name,x,y])=>[name,project([x,y])]);
    const pins=places.map(({id,lon,lat,source})=>({id,source,pos:project([lon,lat]),name:branch.mapped.find(s=>s[0]===id)[1]}));
    const boundaries=branch.changes.flatMap((name,i)=>name?[{name,pos:lines[i+1][0]}]:[]);
    if(branch.ends)boundaries.push({name:branch.ends[0],pos:lines[0][0]},{name:branch.ends[1],pos:lines.at(-1).at(-1)});
    const other=(data.context||[]).map(line=>line.map(project));
    const junction=data.junction && project(data.junction);
    const bound=boundaries[0]?.pos;
    let gauge=station?project([station.lon,station.lat]):null;
    const allPoints=[...lines.flat(),...other.flat(),...pins.map(p=>p.pos)];
    const limits=[0,1].map(k=>[Math.min(...allPoints.map(p=>p[k])),Math.max(...allPoints.map(p=>p[k]))]);
    const byId=id=>pins.find(p=>String(p.id)===String(id));
    const zoomLabel=document.getElementById('frame');
    let side=null,active=branch.start,markers=true,showGauge=true,overview=false;
    let width,height,cx,cy,scale,spatial,localScale,scheduled;
    const px=([x,y])=>[(x-cx)*scale+width/2,(y-cy)*scale+height/2];
    function reset(wide){
      if(!byId(active)){canvas.replaceChildren();return;}
      overview=wide;
      const pos=byId(active).pos;
      const cosine=Math.cos((places.find(p=>p.id===active)?.lat||45)*rad);
      localScale=cosine;
      if(wide){
        const fit=pins.map(p=>p.pos).concat(boundaries.map(b=>b.pos));
        if(junction)fit.push(junction);
        if(pins.length===1)fit.push(...lines.flat());
        const [x,y]=[0,1].map(k=>fit.map(p=>p[k]));
        cx=(Math.min(...x)+Math.max(...x))/2;
        cy=(Math.min(...y)+Math.max(...y))/2;
        scale=Math.min((width-125)/(Math.max(...x)-Math.min(...x)),(height-108)/(Math.max(...y)-Math.min(...y)));
      }else{
        [cx,cy]=pos;
        const stretch=!!branch.choices[active];
        scale=height*cosine/(stretch?(height<400?2500:3900):(height<400?3200:7200));
        // At these two landmarks the normal extent hides the distinction between sides.
        if(['bas-657','bas-659',174].includes(active))scale=cosine*Math.min(width/1030,height/800);
        if(active==='rule-weir')scale=cosine*Math.min(width/470,height/375);
        if(active===71||active===67||active===66)scale=cosine*Math.min(width/1120,height/830);
        if(active===94||active===72)scale=cosine*Math.min(width/1440,height/1220);
        if(active===205||active==='rule-webb'||active==='bas-365'||active===147)scale=cosine*Math.min(width/890,height/640);
        if(active===237)cy=(cy+bound[1])/2;
      }
      spatial=false;
      draw();
    }
    function draw(){
      if(!width||!height||!byId(active))return;
      const path=points=>points.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join('');
      const pin=px(byId(active).pos),st=gauge&&px(gauge);
      let roadLines='',labels='',water='',arrows='',dots='',buttons='';
      const boxes=[[6,6,148,58],[width-59,5,width,154],[0,height-34,150,height],[width-165,height-28,width,height]];
      const free=b=>b[0]>3 && b[1]>3 && b[2]<width-3 && b[3]<height-3 &&
        !boxes.some(p=>p[0]<b[2] && p[2]>b[0] && p[1]<b[3] && p[3]>b[1]);
      const on=([x,y],pad=0)=>x>=pad && x<=width-pad && y>=pad && y<=height-pad;
      const box=(x,y,w,h)=>[x-w/2,y-h/2,x+w/2,y+h/2];
      function labelAt([x,y],name,cls,importance=0){
        const w=name.length*(importance===2?7.6:6.5)+21,h=importance===2?30:22;
        for(const [dx,dy] of [[0,-39],[0,39],[w/2+22,0],[-w/2-22,0],[w/2+10,-30],[-w/2-10,-30],[w/2+10,31],[-w/2-10,31]]){
          const b=box(x+dx,y+dy,w+6,h+5);
          if(!free(b))continue;
          boxes.push(b);
          labels+=`<g class="${cls}" transform="translate(${x+dx} ${y+dy})"><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="4"/><text y="4">${esc(name)}</text></g>`;
          return;
        }
      }
      const point=(p,id,text,kind)=>`<button type="button" class="map-dot ${kind}" data-pin="${id}" style="left:${p[0]}px;top:${p[1]}px" title="${esc(text)}" aria-label="${esc(text)}"><i></i></button>`;
      // Reserve every hit target first. A cluster includes its selected place in the count.
      // Reserve the station even when its exact position is under a listing.
      const groups=[];
      for(const p of [byId(active),...pins.filter(p=>p.id!==active)]){
        const [x,y]=px(p.pos);
        if((!markers && p.id!==active)||!on([x,y]))continue;
        let g=groups.find(g=>Math.hypot(x-g.x,y-g.y)<42);
        if(!g){g={x,y,members:[]};groups.push(g);}
        g.members.push(p);
      }
      const clustered=st && groups.some(g=>g.members.length>1 && Math.hypot(g.x-st[0],g.y-st[1])<38);
      const gaugeVisible=showGauge && st && on(st,2) && !clustered;
      for(const g of groups)boxes.push(box(g.x,g.y,32,32));
      if(gaugeVisible)boxes.push(box(...st,17,17));
      const detailed=scale>=.016;
      const visible=(detailed?boundaries:[]).map(b=>({point:px(b.pos),name:b.name})).filter(b=>on(b.point,2));
      for(const {point} of visible)boxes.push(box(...point,17,17));
      const selected=groups.find(g=>g.members[0].id===active);
      if(selected)labelAt(pin,byId(active).name,'selected-label',2);
      for(const {point:change,name} of visible){
        const [x,y]=change;
        const near=groups.some(g=>Math.hypot(g.x-x,g.y-y)<14);
        dots+=`<path class="change-mark" d="M${x-6} ${y-6}l12 12m-12 0l12 -12"/>`;
        labelAt(change,near?'× DNR boundary':'× '+name,'change-label',1);
      }
      if(junction){
        const p=px(junction);
        if(on(p))labelAt(p,'Branches meet','place-label',1);
      }
      if(data.contextNames){
        other.forEach((line,i)=>{
          const p=line.map(px).filter(pt=>on(pt,20));
          if(p.length>2)labelAt(p[Math.floor(p.length*.5)],data.contextNames[i],'place-label');
        });
      }else if(junction){
        const mid=other.length===1?other[0]:other[2];
        const at=px(mid[Math.floor(mid.length*.6)]);
        if(on(at))labelAt(at,other.length===1?'East Branch':'Main Branch','place-label');
      }
      if(gaugeVisible){
        labelAt(st,'USGS gauge','gauge-label',1);
        buttons+=point(st,'station','See USGS readings at '+station.gauge,'gauge-pin');
      }
      for(const g of groups){
        const {x,y,members}=g;
        const multiple=members.length>1;
        const name=multiple?members.length+' places':members[0].name;
        if(g!==selected && (detailed||!multiple) && (detailed||!towns.length))labelAt([x,y],name,'place-label');
        if(multiple){
          buttons+=`<button type="button" class="map-dot group${g===selected?' with-selection':''}" data-group="${members.map(r=>r.id).join(',')}" style="left:${x}px;top:${y}px" aria-label="Zoom to ${name}"><i>${members.length}</i></button>`;
        }else{
          const caption=g===selected?'Selected · '+name:name;
          buttons+=point([x,y],members[0].id,caption,(g===selected?'chosen':'other')+(['rule','junction'].includes(members[0].source)?' rule-marker':branch.walk?.includes(members[0].id)?' approach-marker':''));
        }
      }
      for(const [name,pos] of towns){
        const [x,y]=px(pos),w=name.length*10+15;
        if(!on([x,y]))continue;
        for(const dy of (detailed?[0]:[44,-44,69,-69])){
          const tx=clamp(x,5+w/2,width-5-w/2),b=box(tx,y+dy,w,27);
          if(!free(b))continue;
          boxes.push(b);
          if(dy)dots+=`<path d="M${x} ${y}L${tx} ${y+dy-Math.sign(dy)*13}" stroke="#687e65"/>`;
          labels+=`<text class="town" x="${tx}" y="${y+dy+4}">${esc(name.toUpperCase())}</text>`;
          break;
        }
      }
      const roadLabels=[],seen=new Set();
      const roadPaths={main:'',local:''};
      for(const {name,p,layer} of streets){
        const main=layer!==18;
        if(!detailed || (!main && scale<0.029))continue;
        const pts=p.map(px);
        if([0,1].some(k=>pts.every(v=>v[k]<-30)||pts.every(v=>v[k]>(k?height:width)+30)))continue;
        roadPaths[main?'main':'local']+=path(pts);
        if(!name||name==='Private Ln')continue;
        const text=layer===15 && /^\d+$/.test(name)?(name==='131'?'US 131':'M-'+name):name;
        const needed=6.5*text.length+7;
        for(let i=1;i<pts.length;i++){
          const [x0,y0]=pts[i-1],[x1,y1]=pts[i];
          const length=Math.hypot(x1-x0,y1-y0);
          if(length<needed*.84 && !/North Down River|Graves Crossing|Bridge|Lovells|Webster|South Branch|Evans|4001/.test(name))continue;
          if(length<24)continue;
          const angle=(Math.atan2(y1-y0,x1-x0)/rad+270)%180-90;
          for(const t of [.5,.25,.75,.125,.875]){
            const x=x0+(x1-x0)*t,y=y0+(y1-y0)*t;
            if(!on([x,y],16))continue;
            const w=Math.abs(Math.cos(rad*angle))*needed+15,h=Math.abs(Math.sin(rad*angle))*needed+15;
            const priority=Number(/North Down River|Graves Crossing|Bridge|Lovells|Webster|South Branch|Evans|4001/.test(name))*4+Number(main)*2+1/(1+Math.hypot(x-width/2,y-height/2));
            roadLabels.push({name:text,x,y,w,h,angle,priority});
          }
        }
      }
      for(const k of ['local','main'])roadLines+=`<path d="${roadPaths[k]}" class="${k} road-case"/><path d="${roadPaths[k]}" class="${k} road"/>`;
      for(const r of roadLabels.sort((a,b)=>b.priority-a.priority)){
        const b=box(r.x,r.y,r.w+4,r.h+3);
        if(seen.has(r.name)||!free(b))continue;
        boxes.push(b);seen.add(r.name);
        labels+=`<text class="road-label" transform="translate(${r.x} ${r.y}) rotate(${r.angle})" y="4">${esc(r.name)}</text>`;
        if(seen.size>Math.max(4,width*height/50000))break;
      }
      for(const line of other)water+=`<path class="river-line neighbor" d="${path(line.map(px))}"/>`;
      lines.forEach((line,i)=>{
        const points=line.map(px),d=path(points),chosen=side===i;
        const dim=side!==null && side!==i;
        water+=`<path class="river-bank" d="${d}"/><path class="river-line${branch.uncertain===i?' unresolved':chosen?' lit':dim?' dim':''}" d="${d}"/>`;
        if(branch.uncertain===i) return;
        let distance=0;
        for(let j=1;j<points.length;j++){
          const [x,y]=points[j],[a,b]=points[j-1];
          distance+=Math.hypot(x-a,y-b);
          if(distance<125||Math.hypot(x-a,y-b)<2 || !on([x,y],16))continue;
          distance=0;
          arrows+=`<path class="flow-arrow" transform="translate(${x} ${y}) rotate(${Math.atan2(y-b,x-a)/rad})" d="M-4 -2.4L2 0l-6 2.4"/>`;
        }
      });
      const unit=[10,25,50,100,200,500,1000,2000,5000,10000].filter(n=>n*scale/localScale<=98).pop()||10;
      const length=unit*scale/localScale;
      const bar=`<g class="bar" transform="translate(17 ${height-17})"><path d="M0 -5v5h${length}v-5"/><text x="1" y="-9">${unit>=1000?unit/1000+' km':unit+' m'}</text></g>`;
      canvas.innerHTML=`<svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 ${width} ${height}">${roadLines}${water}${arrows}${dots}${labels}${bar}</svg>${buttons}`;
      zoomLabel.textContent=overview||spatial?(branch.tributary?'Show mouth':'Center place'):pins.length===1?'Show stream':'Show '+places.length+' pins';
    }
    function paint(){
      if(scheduled)return;
      scheduled=requestAnimationFrame(()=>{scheduled=null;draw();});
    }
    function clampCenter(){
      cx=clamp(cx,...limits[0]);cy=clamp(cy,...limits[1]);
    }
    function zoom(k,x=width/2,y=height/2){
      const next=clamp(scale*k,.00065,1.4);
      cx+=(x-width/2)*(1/scale-1/next);cy+=(y-height/2)*(1/scale-1/next);
      scale=next;clampCenter();spatial=true;paint();
    }
    function resize(){
      width=canvas.clientWidth;height=canvas.clientHeight;
      if(width&&height){if(!spatial)reset(overview);else draw();}
    }
    new ResizeObserver(resize).observe(canvas);
    document.getElementById('zoomIn').onclick=()=>zoom(1.7);
    document.getElementById('zoomOut').onclick=()=>zoom(1/1.7);
    zoomLabel.onclick=()=>reset(!overview&&!spatial);
    canvas.addEventListener('wheel',e=>{
      if(!e.ctrlKey && !e.metaKey)return;
      e.preventDefault();const b=canvas.getBoundingClientRect();
      zoom(Math.exp(-e.deltaY*.004),e.clientX-b.left,e.clientY-b.top);
    },{passive:false});
    canvas.addEventListener('keydown',e=>{
      if(e.key==='+' || e.key==='-'){zoom(e.key==='+'?1.5:1/1.5);return;}
      const move={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
      if(!move)return;
      e.preventDefault();cx+=move[0]*width*.18/scale;cy+=move[1]*height*.18/scale;
      clampCenter();spatial=true;paint();
    });
    const pointers=new Map();
    let dragged=false;
    canvas.onpointerdown=e=>{
      if(e.target.closest('button')||e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,[e.clientX,e.clientY]);dragged=false;
    };
    canvas.onpointermove=e=>{
      const last=pointers.get(e.pointerId);if(!last)return;
      const dx=e.clientX-last[0],dy=e.clientY-last[1];
      if(!dragged && Math.hypot(dx,dy)<3)return;
      dragged=true;
      const other=[...pointers].find(([id])=>id!==e.pointerId)?.[1];
      if(other){
        const d=Math.hypot(last[0]-other[0],last[1]-other[1]);
        if(d>1)zoom(Math.hypot(e.clientX-other[0],e.clientY-other[1])/d);
      }else{
        cx-=dx/scale;cy-=dy/scale;clampCenter();spatial=true;paint();
      }
      pointers.set(e.pointerId,[e.clientX,e.clientY]);
    };
    canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
    canvas.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.dataset.group){
        const members=b.dataset.group.split(',').map(id=>byId(id).pos);
        cx=members.reduce((t,p)=>t+p[0],0)/members.length;cy=members.reduce((t,p)=>t+p[1],0)/members.length;
        zoom(3);return;
      }
      if(b.classList.contains('chosen')){choose('selected');return;}
      choose(b.dataset.pin);
    };
    resize();
    return {
      setStation(row){
        station=row;
        gauge=row?project([row.lon,row.lat]):null;
      },
      select(id,value){active=id;side=value;reset(!!branch.tributary);},
      reach(value){side=value;draw();},
      layers(s,g){markers=s;showGauge=g;draw();},
      centerGauge(){if(!gauge)return;[cx,cy]=gauge;spatial=true;scale=localScale*height/2600;draw();},
    };
  }
  root.TroutRiverChart={create,project};
})(globalThis);
