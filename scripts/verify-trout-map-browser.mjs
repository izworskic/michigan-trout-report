// Local fixtures only. Never load a live map, analytics, ad or production endpoint.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {extname,resolve} from 'node:path';

const origin='http://trout.test';
const start=Date.now(), hour=3600000;
const c=flow=>({flow,tempF:54,stats:{p50:144},flowPct:100,observationStates:{flow:'fresh',temp_c:'fresh'},
  observationTimes:{flow:new Date(start-24*hour+60000).toISOString(),temp_c:new Date(start-hour).toISOString()},
  ratingKey:'PRIME',evidenceState:'complete'});
const reports=[
  {id:'ausable',name:'Au Sable River',region:'Northern Michigan',conditions:c(811),allGauges:[
    {id:'04136500',conditions:c(811)},{id:'04135800',conditions:c(192)}]},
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
      return route.fulfill({body:readFileSync(file),contentType:({'.js':'application/javascript','.html':'text/html','.json':'application/json'})[extname(file)]||'application/octet-stream'});
    });
    const visit=async url=>{
      await page.clock.setSystemTime(new Date(start));
      await page.goto(origin+url,{waitUntil:'load'});
    };
    const toggle=()=>width<721?page.locator('#toggle').click():Promise.resolve();
    const shot=async label=>{if(process.env.QA_SCREENSHOTS)await page.screenshot({path:process.env.QA_SCREENSHOTS+'/'+width+'-'+label+'.png'});};
    const popup=page.locator('.leaflet-popup-content');
    await page.clock.install({time:new Date(start)});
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
    const trib=rows.filter({hasText:'Gamble Creek'});
    assert.doesNotMatch(await trib.innerText(),/537 cfs|Prime/);
    assert.match(await trib.locator('a').getAttribute('href'),/gamble-creek-michigan/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await shot('home');
    api=false;
    await visit('/map.html?site=183');
    await popup.getByText(/Delta County/).waitFor();
    assert.doesNotMatch(await popup.innerText(),/WOLVERINE|cfs/);
    assert.equal(await page.locator('.row').count(),401);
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
    await visit('/map.html?river=ausable');
    await popup.getByText('811 cfs').waitFor();
    assert.equal(await page.locator('.row').count(),91);
    await visit('/');
    await page.locator('#sourcesNotice').getByText(/listings are unavailable/).waitFor();
    assert.equal(await rows.filter({hasText:'811 cfs'}).count(),1);
    assert.deepEqual(errors,[]);
    console.log('PASS '+width+'px map, directory, clicks, guides, expiry, failed API/catalog/Leaflet and cluster fallback');
    await context.close();
  }
}finally{await browser.close();}
