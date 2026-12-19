// Local fixtures only. Never load a live map, analytics, ad or production endpoint.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {extname,resolve} from 'node:path';

const origin='http://trout.test';
const start=Date.parse('2026-12-17T14:00:00Z'), hour=3600000;
const c=flow=>({flow,tempF:54,stats:{p50:144},flowPct:100,observationStates:{flow:'fresh',temp_c:'fresh'},
  observationTimes:{flow:new Date(start-24*hour+60000).toISOString(),temp_c:new Date(start-hour).toISOString()},
  ratingKey:'PRIME',evidenceState:'complete'});
const reports=[
  {id:'ausable',name:'Au Sable River',region:'Northern Michigan',conditions:c(811),allGauges:[
    {id:'04136500',conditions:c(811)},{id:'04135700',conditions:c(207)},
    {id:'04136000',conditions:c(850)},{id:'04136900',conditions:c(1142)},{id:'04135800',conditions:c(192)}]},
  {id:'rifle-river',name:'Rifle River',region:'Northern Michigan',conditions:c(537),allGauges:[
    {id:'04142000',conditions:c(537)}]},
  ...['paint-river','paint-river-up'].map(id=>({id,name:'Paint River',region:'UP',conditions:c(458),allGauges:[{id:'04061500',conditions:c(458)}]}))
];
const assets={
  '/ajax/libs/leaflet/1.9.4/leaflet.min.js':'leaflet/dist/leaflet.js',
  '/ajax/libs/leaflet/1.9.4/leaflet.min.css':'leaflet/dist/leaflet.css',
  '/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js':'leaflet.markercluster/dist/leaflet.markercluster.js'
};
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'});
try{
  for(const width of [390,1280]){
    const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});
    const page=await context.newPage();
    page.setDefaultTimeout(7000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    let api=true,leaflet=true,catalog=true,cluster=true,calls=0;
    await context.route('**/*',async route=>{
      const u=new URL(route.request().url()),p=u.pathname;
      if(u.host==='cdnjs.cloudflare.com' && leaflet && assets[p] && (cluster||!p.includes('markercluster'))){
        return route.fulfill({body:readFileSync('node_modules/'+assets[p]),contentType:p.endsWith('.js')?'application/javascript':'text/css'});
      }
      if(u.host==='tile.openstreetmap.org')return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#e4ede6"/></svg>'});
      if(u.origin!==origin)return route.abort();
      if(p==='/api/generate'){
        calls++;
        return api?route.fulfill({json:{success:true,rivers:reports}}):route.fulfill({status:503,json:{}});
      }
      if(p.startsWith('/api/') || (!catalog && ['/water-bodies.json','/trout-access-points.json'].includes(p)))return route.fulfill({status:503,json:{}});
      const file=resolve('public',p==='/'?'index.html':'.'+p);
      if(!file.startsWith(resolve('public')+'/')||!existsSync(file))return route.fulfill({status:404,body:''});
      return route.fulfill({body:readFileSync(file),contentType:({'.js':'application/javascript','.html':'text/html','.json':'application/json','.css':'text/css'})[extname(file)]||'application/octet-stream'});
    });
    const visit=async url=>{
      await page.clock.setSystemTime(new Date(start));
      await page.goto(origin+url,{waitUntil:'load'});
    };
    const toggle=()=>width<721?page.locator('#toggle').click():Promise.resolve();
    const shot=async label=>{if(process.env.QA_SCREENSHOTS)await page.screenshot({path:process.env.QA_SCREENSHOTS+'/'+width+'-'+label+'.png'});};
    const popup=page.locator('.leaflet-popup-content');
    await page.clock.install({time:new Date(start)});
    await visit('/map.html?reach=north-branch&site=247');
    await page.locator('#canvas svg').waitFor();
    await page.locator('#water').getByText(/192/).first().waitFor();
    await shot('pilot');
    const view=page.locator('#riverView'),rules=page.locator('#ruleText'),water=page.locator('#water');
    assert.match(await rules.innerText(),/Artificial flies only/);
    assert.match(await rules.innerText(),/Release brook and brown/);
    assert.match(await water.innerText(),/33% above/);
    assert.doesNotMatch(await view.innerText(),/811|Mio|Prime/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.locator('#frame').click();
    await page.locator('#canvas .map-dot.other,#canvas .map-dot.group').first().waitFor();
    const markerIds=await page.locator('#canvas .map-dot:not(.gauge-pin)').evaluateAll(nodes=>nodes.flatMap(el=>(el.dataset.group||el.dataset.pin).split(',')));
    assert.equal(markerIds.length,13);
    assert.equal(new Set(markerIds).size,13);
    await shot('overview');
    await page.locator('#frame').click();
    await page.locator('#zoomIn').click();
    await page.locator('#layers').click();
    await page.locator('#showGauge').uncheck();
    assert.equal(await page.locator('.gauge-pin').count(),0);
    await page.locator('#showGauge').check();
    await page.locator('#layers').click();
    await page.locator('#down').click();
    assert.match(await page.locator('#place').innerText(),/Morley/);
    assert.equal(await page.locator('#down').isDisabled(),true);
    assert.doesNotMatch(await water.innerText(),/192/);
    await page.goBack();
    assert.match(await page.locator('#place').innerText(),/Kellogg/);
    const before=calls;
    await page.clock.fastForward(120000);
    assert.doesNotMatch(await water.innerText(),/192|33% above/);
    assert.match(await water.innerText(),/54/);
    assert.equal(calls,before);
    await page.locator('#browse').click();
    assert.equal(await page.locator('[data-place]').count(),13);
    await page.locator('#match').fill('twin');
    assert.equal(await page.locator('[data-place]').count(),1);
    await page.locator('[data-place="243"]').click();
    await shot('twin');
    assert.doesNotMatch(await rules.innerText(),/Artificial flies only/);
    await page.locator('[data-side="1"]').click();
    assert.match(await rules.innerText(),/Artificial flies only/);
    assert.match(page.url(),/side=down/);
    await shot('twin2');
    await visit('/map.html?reach=jordan&site=45');
    await page.locator('#canvas svg').waitFor();
    await page.locator('[data-side="0"]').click();
    assert.match(await rules.innerText(),/Trout season closed/);
    await shot('jordan');
    await page.locator('#when').fill('2026-05-14');
    assert.match(await rules.innerText(),/Within trout season/);
    await page.locator('[data-side="1"]').click();
    assert.match(await rules.innerText(),/Type 4/);
    await page.locator('#when').fill('2027-04-01');
    assert.match(await rules.innerText(),/No reviewed rules/);
    assert.doesNotMatch(await rules.innerText(),/Year-round|Type 4/);
    const openList=async term=>{
      await page.locator('#browse').click();
      await page.locator('#match').fill(term);
    };
    const choosePlace=async id=>{
      await openList(String(id));
      await page.locator('[data-place="'+id+'"]').click();
    };
    const overview=async count=>{
      await page.locator('#frame').click();
      const ids=await page.locator('#canvas .map-dot:not(.gauge-pin)').evaluateAll(nodes=>nodes.flatMap(el=>(el.dataset.group||el.dataset.pin).split(',')));
      assert.equal(ids.length,count);
      assert.equal(new Set(ids).size,count);
      assert.equal(ids.some(id=>['175','206','210','226'].includes(id)),false);
      await shot(count+'-places');
      await page.locator('#frame').click();
    };
    await visit('/map.html?reach=south-branch&site=208');
    await page.locator('#canvas svg').waitFor();
    await shot('chase');
    await overview(17);
    assert.match(await water.innerText(),/Near Luzerne/);
    await page.locator('#remoteStation summary').click();
    await water.getByText(/207/).first().waitFor();
    assert.doesNotMatch(await water.innerText(),/811|Prime|192/);
    await page.locator('[data-side="0"]').click();
    assert.match(await rules.innerText(),/Trout season closed/);
    await page.locator('[data-side="1"]').click();
    assert.match(await rules.innerText(),/Release all trout/);
    await openList('');
    assert.equal(await page.locator('[data-place]').count(),20);
    await page.locator('#match').fill('Lower High');
    await page.locator('[data-place="223"]').click();
    assert.match(await rules.innerText(),/disagree/);
    await page.locator('[data-side="2"]').click();
    assert.match(page.url(),/side=down/);
    assert.match(await rules.innerText(),/Release brook and brown/);
    assert.equal(await page.locator('.change-mark,.river-line.lit').count(),0);
    await shot('lower');
    for(const id of [206,210,226]){
      await choosePlace(id);
      await page.locator('#hold').waitFor();
      assert.equal(await page.locator('#canvas [data-pin],#accessLinks a[href*="site="],[data-side]').count(),0);
      assert.equal(await page.locator('#up').isDisabled(),true);
      assert.equal(await page.locator('#down').isDisabled(),true);
      assert.equal(await water.isVisible(),false);
      assert.doesNotMatch(await rules.innerText(),/Release|Year-round|Type [124]/);
      if(id===206)await shot('review');
    }
    await page.locator('#returnMap').click();
    await page.locator('#canvas .chosen').waitFor();
    await page.locator('#when').fill('2026-05-14');
    await page.locator('#riverChoice').selectOption('main-stem');
    await page.waitForURL(/reach=main-stem.*date=2026-05-14/);
    await page.locator('#canvas svg').waitFor();
    assert.equal(await page.locator('#when').inputValue(),'2026-05-14');
    await overview(37);
    await page.locator('[data-side="2"]').click();
    assert.match(await rules.innerText(),/under 12/);
    await shot('burton');
    await openList('holy water');
    assert.equal(await page.locator('[data-place]').count(),10);
    await shot('holy');
    await page.locator('[data-place="262"]').click();
    await page.locator('[data-side="3"]').click();
    assert.match(await rules.innerText(),/Artificial lures only/);
    assert.match(page.url(),/side=down/);
    await page.reload();
    await page.locator('#canvas svg').waitFor();
    assert.match(await rules.innerText(),/10 inches for brook/);
    await page.locator('#remoteStation summary').click();
    await water.getByText(/04136000/).waitFor();
    assert.doesNotMatch(await water.innerText(),/811|Prime|192/);
    await page.locator('[data-side="2"]').click();
    assert.match(page.url(),/side=up/);
    assert.match(await rules.innerText(),/Release all/);
    await choosePlace(269);
    await page.locator('[data-side="5"]').click();
    assert.match(await rules.innerText(),/Mio Pond · No reviewed rules/);
    await choosePlace(274);
    await page.locator('#remoteStation summary').click();
    assert.match(await water.innerText(),/811/);
    assert.match(await rules.innerText(),/Type 4/);
    await page.locator('#down').click();
    assert.match(await rules.innerText(),/7 inches for brook/);
    await choosePlace(273);
    await page.locator('#remoteStation summary').click();
    assert.match(await water.innerText(),/04136900/);
    assert.doesNotMatch(await water.innerText(),/811|Prime/);
    await page.locator('#locateGauge').click();
    await page.locator('#canvas .gauge-pin').waitFor();
    await shot('gauge4001');
    await choosePlace(291);
    await page.locator('[data-side="9"]').click();
    assert.match(await rules.innerText(),/Below 4001 Bridge · No reviewed rules/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await visit('/map.html?water=au-sable-river');
    await page.waitForFunction(()=>document.querySelectorAll('.row').length===37);
    assert.match(await page.locator('#pilotLink').getAttribute('href'),/reach=main-stem/);
    await visit('/map.html?reach=manistee');
    await page.locator('#canvas svg').waitFor();
    assert.match(await water.innerText(),/Wellston/);
    assert.match(await rules.innerText(),/Type 3/);
    await page.locator('[data-pin="bas-659"]').waitFor();
    await page.locator('[data-pin="bas-657"]').waitFor();
    await shot('tippy');
    await overview(33);
    await choosePlace('bas-657');
    assert.match(await water.innerText(),/No pond reading/);
    assert.equal(await page.locator('#remoteStation').count(),0);
    await choosePlace('175');
    assert.equal(await page.locator('#mapArea').isVisible(),false);
    assert.match(await page.locator('#hold').innerText(),/two DNR launch/);
    await page.locator('#returnMap').click();
    await page.locator('#browse').click();
    await page.locator('[data-jump="bas-1107"]').click();
    await page.locator('[data-side="1"]').click();
    assert.match(await rules.innerText(),/Artificial lures only/);
    await page.locator('[data-side="2"]').click();
    assert.match(await rules.innerText(),/Artificial flies only/);
    await visit('/map.html?reach=little-manistee&site=rule-weir&date=2026-09-01');
    await page.locator('#canvas svg').waitFor();
    await overview(8);
    assert.match(await rules.innerText(),/Closed to fishing/);
    assert.match(await page.locator('#advisory').innerText(),/orientation only/);
    await page.locator('[data-side="2"]').click();
    assert.doesNotMatch(await rules.innerText(),/Closed to fishing/);
    await page.locator('[data-side="4"]').click();
    assert.match(await rules.innerText(),/Closed to fishing/);
    await page.locator('[data-side="3"]').click();
    assert.equal(new URL(page.url()).searchParams.has('side'),false);
    await shot('weir');
    await visit('/map.html?reach=pere-marquette&site=fs-47661&date=2026-08-31');
    await page.locator('#canvas svg').waitFor();
    await overview(15);
    await page.locator('[data-side="1"]').click();
    assert.match(await rules.innerText(),/Artificial flies only/);
    await page.locator('[data-side="2"]').click();
    assert.match(await rules.innerText(),/Artificial lures only/);
    await page.locator('#when').fill('2026-09-01');
    assert.match(await rules.innerText(),/Type 4 with exceptions/);
    await shot('gleasons');
    await choosePlace('fs-47657');
    assert.match(await page.locator('#advisory').innerText(),/flagged a closure/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await visit('/map.html?site=fs-47661');
    await popup.locator('a[href*="reach=pere-marquette"]').waitFor({state:'attached'});
    assert.doesNotMatch(await popup.textContent(),/Trout Trails/);
    await visit('/map.html?reach=jordan&site=247');
    assert.match(await view.innerText(),/could not be matched/);
    api=false;
    await visit('/map.html?reach=north-branch&site=247');
    await view.getByText(/Current readings unavailable/).waitFor();
    await page.locator('#canvas svg').waitFor();
    assert.match(await rules.innerText(),/Artificial flies only/);
    api=true;
    await visit('/map.html?water=north-branch-au-sable-river');
    await page.waitForFunction(()=>document.querySelectorAll('.row').length===13 && !!window.L?.markerClusterGroup);
    await shot('north');
    await toggle();
    assert.match(await page.locator('#listHeader').innerText(),/13 listings · 0 gauges/);
    assert.doesNotMatch(await page.locator('#sbList').innerText(),/811|192 cfs|Mio|Prime/);
    await page.locator('[data-key="site-247"]').click();
    await popup.waitFor();
    assert.match(await popup.innerText(),/Local reading unavailable/);
    assert.doesNotMatch(await popup.innerText(),/811|192 cfs/);
    await shot('site');
    await popup.locator('a[href*="04135800"]').click();
    await popup.getByText('192 cfs').waitFor();
    assert.doesNotMatch(await popup.innerText(),/811|MIO/);
    await shot('gauge');
    const initial=calls;
    await page.clock.fastForward(120000);
    assert.doesNotMatch(await popup.innerText(),/192 cfs|Prime/);
    assert.match(await popup.innerText(),/54 °F/);
    assert.equal(initial,calls);
    await toggle();
    await page.locator('#search').fill('dogtown');
    assert.equal(await page.locator('.row').count(),1);
    assert.equal(await page.locator('.leaflet-marker-icon').count(),0);
    await page.locator('.row').click();
    assert.match(await page.locator('#detail').innerText(),/Location under review/);
    await shot('held');
    await page.locator('#back').click();
    await page.locator('#clear').click();
    await page.locator('#species').selectOption('brown');
    assert.equal(await page.locator('.row[data-key^="station-"]').count(),0);
    await page.locator('[data-mode="stations"]').click();
    assert.equal(await page.locator('.row').count(),91);
    await page.locator('#search').fill('04142000');
    await toggle();
    await page.locator('.leaflet-marker-icon[title*="04142000"]').click();
    assert.match(await popup.innerText(),/STERLING/);
    await visit('/map.html?river=paint-river-up');
    await popup.getByText('458 cfs').waitFor();
    assert.equal(await page.locator('.row[data-key="station-04061500"]').count(),1);
    await visit('/');
    await page.waitForFunction(()=>document.querySelectorAll('.river-row').length===133);
    const rows=page.locator('.river-row');
    assert.equal(await rows.filter({hasText:'458 cfs'}).count(),1);
    const main=rows.filter({hasText:'Main Branch Black River'});
    assert.doesNotMatch(await main.innerText(),/811|Au Sable|Prime/);
    assert.match(await main.locator('a').getAttribute('href'),/water=main-branch-black-river/);
    for(const [k,id] of [['south-branch',208],['main-stem',252]]){
      assert.equal(await page.locator('.river-row a[href*="reach='+k+'&site='+id+'"]').count(),1);
    }
    const trib=rows.filter({hasText:'Gamble Creek'});
    assert.doesNotMatch(await trib.innerText(),/537 cfs|Prime/);
    assert.match(await trib.locator('a').getAttribute('href'),/gamble-creek-michigan/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await shot('home');
    // Exercise the stored city groups directly, without location permission or routing requests.
    const filterCity=(city,hours)=>page.evaluate(([c,h])=>{_nearMeCity=c;setNearMe(h);},[city,hours]);
    for(const [city,hours,count] of [['marquette','1hr',1],['marquette','2hr',1],
      ['traverse_city','2hr',0],['traverse_city','3hr',1],['traverse_city','OFF',1]]){
      await filterCity(city,hours);
      assert.equal(await rows.filter({hasText:'458 cfs'}).count(),count,city+' '+hours);
    }
    api=false;
    await visit('/map.html?site=183');
    await popup.getByText(/Delta County/).waitFor();
    assert.doesNotMatch(await popup.innerText(),/WOLVERINE|cfs/);
    assert.equal(await page.locator('.row').count(),455);
    await visit('/');
    await page.locator('#sourcesNotice').getByText(/readings are unavailable/).waitFor();
    assert.equal(await rows.filter({hasText:'North Branch Au Sable'}).count(),1);
    leaflet=false;
    await visit('/map.html?site=210');
    await page.locator('#detail').getByText(/Location under review/).waitFor();
    await page.locator('#back').click();
    await page.locator('#search').fill('North Branch AuSable');
    assert.match(await page.locator('#listHeader').innerText(),/13 listings/);
    leaflet=true;api=true;catalog=false;cluster=false;
    await visit('/map.html?reach=north-branch&site=247');
    await view.getByText(/River drawing unavailable/).waitFor();
    assert.match(await water.innerText(),/192/);
    await visit('/map.html?river=ausable');
    await popup.getByText('811 cfs').waitFor();
    assert.equal(await page.locator('.row').count(),91);
    await visit('/');
    await page.locator('#sourcesNotice').getByText(/listings are unavailable/).waitFor();
    assert.equal(await rows.filter({hasText:'811 cfs'}).count(),1);
    assert.deepEqual(errors,[]);
    console.log('PASS '+width+'px seven river maps, location, dates, rules, anchor, history, map, directory, clicks, guides, expiry, failed API/catalog/Leaflet and cluster fallback');
    await context.close();
  }
}finally{await browser.close();}
