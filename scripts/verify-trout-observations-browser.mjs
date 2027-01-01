import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {verifyToday} from './verify-trout-today-browser.mjs';
const origin='http://trout.test';
const start=Date.parse('2026-11-29T17:00:00Z'),H=3600000;
const at=ms=>new Date(start+ms).toISOString();
const c={flow:432,flowPct:100,flowLabel:'Normal',tempC:12,tempF:54,tempLabel:'Prime range',gage:2.34,
 turbidity_fnu:null,do_mgl:null,ratingKey:'PRIME',evidenceState:'complete',
 observationTimes:{flow:at(-24*H+60000),temp_c:at(-H),gage:at(-23*H)},
 observationStates:{flow:'fresh',temp_c:'fresh',gage:'fresh'},stats:{p50:432}};
const river={id:'manistee',name:'Manistee River',region:'Northwest Lower Michigan',notes:'Fixture',conditions:c,trend:{overall:'improving'}};
const detail={success:true,name:river.name,region:river.region,notes:river.notes,primaryConditions:c,gauges:[{id:'qa',name:'QA gauge',conditions:c}],history:{totalDays:50,hasEnough:true,similarDays:[],message:'Historical records'},reports:{sources:[]}};
const rec={success:true,conditions:{...c,adviceSupported:true},recommendation:'QA current fishing advice',staticRec:{topFlies:[]}};
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'});
try{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  let calls=0;
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin)return route.abort();
   const p=u.pathname;
   if(p==='/api/generate'){calls++;return route.fulfill({json:{success:true,rivers:[river],brief:{lead:'QA current summary',rivers:{manistee:'QA note'}},generated_at:at(0)}});}
   if(p==='/api/river/manistee'){calls++;return route.fulfill({json:detail});}
   if(p==='/api/recommend'){calls++;return route.fulfill({json:rec});}
   if(p==='/api/weekend'){calls++;return route.fulfill({status:503,json:{success:false}});}
   if(p==='/water-bodies.json')return route.fulfill({json:[{id:'manistee',usgs_id:'manistee',name:river.name,region:river.region,rc:'NLE',species:['brown'],count:0}]});
   const file=resolve('public',p==='/'?'index.html':'.'+p);
   if(!file.startsWith(resolve('public')+'/')||!existsSync(file))return route.fulfill({status:404,body:''});
   return route.fulfill({body:readFileSync(file),contentType:extname(file)==='.html'?'text/html':extname(file)==='.js'?'application/javascript':'application/octet-stream'});
  });
  await page.clock.install({time:new Date(start)});
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#riverList')?.textContent.includes('432'));
  // Sticky controls must end with the river list, even when there's just one river.
  const shortcuts=page.locator('#au-sable-gauges');
  await shortcuts.evaluate(section=>section.scrollIntoView({block:'start',behavior:'instant'}));
  assert.ok(await shortcuts.evaluate(section=>
    document.querySelector('.controls').getBoundingClientRect().bottom<=section.getBoundingClientRect().top+1 &&
    section.scrollWidth<=section.clientWidth+1));
  for(const station of ['04135800','04136500']){
    const link=shortcuts.locator('a[href="/map.html?station='+station+'"]');
    assert.ok(await link.isVisible() && (await link.boundingBox()).height>=44);
  }
  await page.locator('.river-row').filter({hasText:'Manistee River'}).first().click();
  await page.waitForFunction(()=>document.querySelector('#modalBody')?.textContent.includes('QA current fishing advice'));
  const initial=calls;
  await page.clock.fastForward(120000);
  const modal=page.locator('#modalBody');
  assert.equal(await modal.locator('.ms-val').first().innerText(),'-');
  assert.doesNotMatch(await modal.innerText(),/QA current fishing advice/);
  assert.match(await modal.innerText(),/54°F/);
  assert.match(await modal.innerText(),/2\.34 ft/);
  assert.match(await modal.innerText(),/Not rated/);
  assert.equal(await page.locator('#brief').isVisible(),false);
  assert.equal(calls,initial);
  await page.clock.setSystemTime(new Date(start+H+60000));
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  assert.doesNotMatch(await modal.innerText(),/2\.34 ft/);
  assert.match(await modal.innerText(),/54°F/);
  assert.equal(calls,initial);
  await page.clock.setSystemTime(new Date(start));
  await page.goto(origin+'/river.html?id=manistee',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('.gauges-grid')?.textContent.includes('432 cfs'));
  const detailCalls=calls;
  await page.clock.fastForward(120000);
  assert.doesNotMatch(await page.locator('.gauges-grid').innerText(),/432 cfs/);
  assert.match(await page.locator('.gauges-grid').innerText(),/54°F/);
  assert.doesNotMatch(await page.locator('#mainContent').innerText(),/QA current fishing advice/);
  await page.clock.setSystemTime(new Date(start+24*H));
  await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  assert.doesNotMatch(await page.locator('.gauges-grid').innerText(),/54°F|2\.34 ft/);
  assert.equal(calls,detailCalls);
  assert.deepEqual(errors,[]);
  console.log('PASS Trout Report '+width+'px home, modal, detail, independent expiry, advice withdrawal and no polling');
  // Old bookmarks land on this static guide. Exercise the real page with all outside requests blocked.
  const guide = '/how-to-read-michigan-trout-water/';
  await context.route(origin + guide, route => route.fulfill({
    path:resolve('public', '.' + guide, 'index.html'), contentType:'text/html'
  }));
  await context.route(/\/river-(press|pages)\.css(\?.*)?$/, route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    return route.fulfill({path:resolve('public', '.' + url.pathname), contentType:'text/css'});
  });
  await page.goto(origin + guide, {waitUntil:'load'});
  assert.match(await page.locator('h1').innerText(), /Michigan Trout Water/i);
  const summary = page.locator('.river-press summary');
  await summary.click({timeout:4500});
  assert.ok(await page.locator('.press-pages a[href="/map.html"]').isVisible());
  await summary.click();
  await page.locator('#au-sable').scrollIntoViewIfNeeded();
  assert.ok(await page.locator('#au-sable').isVisible());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  assert.deepEqual(errors,[]);
  console.log('PASS signed guide, menu and Au Sable example at ' + width + 'px');
  // Follow the guide to the author and exercise the historic comparison offline.
  const authorPath = '/chris-izworski/';
  await context.route(origin + authorPath, route => route.fulfill({
    path:resolve('public', '.' + authorPath, 'index.html'), contentType:'text/html'
  }));
  await context.route(origin + '/au-sable-week.css', route => route.fulfill({
    path:resolve('public/au-sable-week.css'), contentType:'text/css'
  }));
  await page.goto(origin + authorPath, {waitUntil:'load'});
  assert.equal(await page.locator('h1').innerText(), 'Chris Izworski');
  for (const field of ['meta[property="og:description"]','meta[name="twitter:description"]']) {
    assert.match(await page.locator(field).getAttribute('content'), /Chris Izworski/);
  }
  assert.ok(await page.getByRole('link',{name:'A River Will Tell You When Not to Go'}).isVisible());
  assert.ok(await page.getByRole('link',{name:'Michigan APCO and NENA award list'}).isVisible());
  await page.locator('.river-press summary').press('Enter');
  assert.ok(await page.locator('.press-pages a[href="/map.html"]').isVisible());
  await page.locator('.river-press summary').press('Enter');
  await page.locator('#flow-week button[aria-label="September 23, 2025"]').press('Enter');
  assert.match(await page.locator('#flow-week .delta').innerText(),/up 5 cfs, Mio down 16 cfs/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  assert.deepEqual(errors,[]);
  console.log('PASS author profile, sources, menu and gauge comparison at ' + width + 'px');
  await context.close();
 }
 await verifyToday(browser);
}finally{await browser.close();}
