// Reuse the browser acceptance job. No external fetches, credentials or live ads.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {hatchWindows} from '../api/trout-today.js';

export async function verifyToday(browser){
  const origin='http://trout.test',initial=Date.parse('2026-12-19T13:00Z');
  const stamp=ms=>new Date(ms).toISOString();
  const gauge=(id,flow,tempF,now,values)=>({id,conditions:{flow,tempF,stats:{p25:80,p50:100,p75:135},
    trace:values?{station:id,end:stamp(now-3600000),values}:null,
    observationStates:{flow:'fresh',temp_c:'fresh'},
    observationTimes:{flow:stamp(now-3600000),temp_c:stamp(now-1800000)}}});
  for(const width of [340,390,1280]){
    const ctx=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});
    const page=await ctx.newPage(),errors=[];
    let now=initial,requests=0,mode='good';
    page.setDefaultTimeout(7000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.clock.install({time:new Date(initial)});
    await ctx.route('**/*',async route=>{
      const u=new URL(route.request().url());
      if(u.origin!==origin)return route.abort();
      if(u.pathname==='/api/trout-today'){
        requests++;
        if(mode==='fail')return route.fulfill({status:503,json:{}});
        return route.fulfill({json:{version:1,day:'2026-12-19',checkedAt:stamp(now),windows:hatchWindows(new Date(now)),
          rivers:[{id:'muskegon',allGauges:[gauge('04121970',100,mode==='hot'?70:43,now,
            mode==='history-out'?null:Array.from({length:97},(_,i)=>Math.max(100,118-i*.25)))]},
            {id:'manistee',allGauges:[gauge('04124200',109,41,now,Array.from({length:25},(_,i)=>85+i))]},
            {id:'ausable',allGauges:[gauge('04135800',119,39,now)]},
            {id:'rifle-river',allGauges:[gauge('04142000',98,null,now)]}]}});
      }
      if(u.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{}});
      const file=resolve('public',u.pathname==='/'?'index.html':'.'+u.pathname);
      if(!file.startsWith(resolve('public')+'/')||!existsSync(file))return route.abort();
      const mime={'.js':'application/javascript','.css':'text/css','.json':'application/json','.html':'text/html'};
      return route.fulfill({body:readFileSync(file),contentType:mime[extname(file)]||'application/octet-stream'});
    });
    await page.goto(origin+'/');
    await page.locator('#tripName').waitFor();
    const lead=page.locator('#tripLead'),panel=page.locator('#tripOnMap');
    const fits=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    const pick=async id=>page.locator('[data-select="'+id+'"]').click();
    await fits();
    assert.match(await lead.innerText(),/Muskegon River/);
    assert.match(await lead.innerText(),/Zebra Midge/);
    assert.match(await lead.innerText(),/7:30 AM/);
    assert.match(await lead.innerText(),/7:00 AM/);
    const plot='.flow-plot polyline',toggle='.flow-figure summary';
    const points=await lead.locator(plot).getAttribute('points');
    assert.equal(points.split(' ').length,97);
    assert.match(await lead.innerText(),/Leveling off/);
    assert.match(await lead.innerText(),/24h −15.3%/);
    await lead.locator(toggle).press('Enter');
    assert.match(await lead.locator('table').innerText(),/Dec 18, 7:00 AM EST/);
    assert.match(await lead.locator('table').innerText(),/-18/);
    await fits();
    await lead.locator(toggle).press('Space');
    assert.equal(await lead.locator('table').isVisible(),false);
    await pick(176);
    assert.match(await lead.innerText(),/Main stem at Woodpecker Creek/);
    assert.match(await lead.innerText(),/Rising rapidly/);
    assert.match(await lead.innerText(),/24h unavailable/);
    assert.equal((await lead.locator(plot).getAttribute('points')).split(' ').length,25);
    await fits();
    assert.equal(await page.locator('#tripName').evaluate(el=>document.activeElement===el),true);
    await page.selectOption('#tripRiver','north-branch');
    assert.match(await lead.innerText(),/Artificial flies only/);
    assert.match(await lead.innerText(),/Flow trend unavailable/);
    assert.equal(await lead.locator(plot).count(),0);
    await page.selectOption('#tripMethod','bait');
    assert.equal(await page.locator('#tripName').isVisible(),false);
    assert.match(await page.locator('#tripOthers').innerText(),/Artificial flies only/);
    await page.selectOption('#tripRiver','rifle');
    assert.match(await page.locator('#tripOthers').innerText(),/season closed/);
    assert.match(await page.locator('#tripOthers').innerText(),/Water temperature is missing/);
    await page.locator('[data-reset]').click();
    await page.selectOption('#tripMethod','lure');
    assert.match(await lead.innerText(),/spinner/);
    assert.doesNotMatch(await lead.innerText(),/Zebra Midge/);
    assert.equal(requests,1);
    await page.locator('.trip-action a').click();
    await panel.waitFor();
    assert.match(page.url(),/reach=muskegon&site=156&method=lure/);
    assert.match(await panel.innerText(),/spinner/);
    assert.equal(await panel.locator(plot).getAttribute('points'),points);
    assert.equal(await page.locator('#gaugeRows .gauge-trend').count(),1);
    assert.match(await page.locator('[data-gauge-place="156"] .gauge-trend').textContent(),/Leveling off/);
    await panel.locator(toggle).click();
    await page.clock.fastForward(60000);
    assert.equal(await panel.locator('table').isVisible(),true);
    await page.locator('#canvas svg').waitFor();
    await fits();
    await page.fill('#when','2026-12-20');
    assert.equal(await panel.isVisible(),false);
    assert.equal(await panel.locator(plot).count(),0);
    assert.equal(await page.locator('#gaugeRows .gauge-trend').count(),0);
    await page.fill('#when','2026-12-19');
    await panel.waitFor();
    await page.click('#browse');
    await page.click('[data-place="165"]');
    assert.doesNotMatch(await panel.innerText(),/spinner|43°F/);
    assert.equal(await panel.locator(plot).count(),0);
    await page.goto(origin+'/?fish=muskegon&method=fly');
    await page.locator('#tripName').waitFor();
    const count=requests;
    await page.clock.setSystemTime(new Date(initial+3601000));
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    assert.equal(await page.locator('#tripName').isVisible(),false);
    assert.equal(requests,count);
    assert.match(await page.locator('#tripStatus').innerText(),/paused/);
    assert.equal(await lead.locator(plot).count(),0);
    now=initial+3601000;mode='history-out';
    await page.click('#tripRefresh');
    await lead.getByText(/Flow trend unavailable/).waitFor();
    assert.match(await lead.innerText(),/Zebra Midge/);
    assert.equal(await lead.locator(plot).count(),0);
    now=initial+3601000;mode='hot';
    await page.click('#tripRefresh');
    await page.locator('[data-reason="hot"]').waitFor();
    assert.doesNotMatch(await lead.innerText(),/Zebra Midge/);
    mode='fail';
    await page.click('#tripRefresh');
    await page.locator('#tripStatus').getByText(/paused/).waitFor();
    assert.equal(await page.locator('#tripName').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('PASS '+width+'px trip filters, local evidence, station times, flow charts, map, date, gear, outage, heat and expiry');
    await ctx.close();
  }
}
