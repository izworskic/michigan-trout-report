// Reuse the browser acceptance job. No external fetches, credentials or live ads.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {hatchWindows} from '../api/trout-today.js';

export async function verifyToday(browser){
  const origin='http://trout.test',initial=Date.parse('2026-12-19T13:00Z');
  const stamp=ms=>new Date(ms).toISOString();
  const gauge=(id,flow,tempF,now,values,mode='good')=>({id,conditions:{flow,tempF,stats:{p25:80,p50:100,p75:135},
    forecast:!values||mode==='weather-out'?null:{station:id,point:'43.4347,-85.6653',grid:'GRR/40,69',
      issued:stamp(now-3600000),hours:Array.from({length:8},(_,i)=>{
        const rain=['rain','showers'].includes(mode)&&i>=2||mode==='clearing'&&i<2;
        return {at:stamp((Math.floor(now/3600000)+i)*3600000),air:37,wind:6,gust:12,sky:81,
          type:mode==='storm'&&i===1?'thunder':rain?'rain':'unspecified',pop:rain?(mode==='showers'?40:75):10};
      })},
    trace:values?{station:id,end:stamp(now-3600000),values}:null,
    temperature:mode!=='temperature-out'&&tempF!=null?{station:id,end:stamp(now-1800000),
      values:tempF===43?[...Array(89).fill(42.4),...Array(8).fill(43)]:Array(25).fill(tempF),
      days:tempF===43?[18,17,16].map(d=>({day:'2026-12-'+d,morning:40,afternoon:d===16?40:41})):[],
      light:{sunriseMin:460,sunsetMin:1020}}:null,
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
        if(u.searchParams.has('field')){
          const station=u.searchParams.get('field');
          const weather=gauge(station,105,42,now,[1]).conditions.forecast;
          if(station==='04142000')Object.assign(weather.hours[1],{pop:55,type:'rain'});
          return route.fulfill({json:{station,weather,day:'2026-12-19',checkedAt:stamp(now)}});
        }
        if(u.searchParams.has('monitors')){
          const river=u.searchParams.get('monitors');
          return route.fulfill({json:{river,checkedAt:stamp(now),readings:[
            {code:'PMTU37-1',at:stamp(now-1800000),tempF:39.4,change2h:0.5},
            {code:'PMTU60-1',at:stamp(now-10800000),tempF:71,change2h:null},
            {code:'Maple Leaf',at:stamp(now-1800000),tempF:38.8,change2h:0.1}]}});
        }
        requests++;
        if(mode==='fail')return route.fulfill({status:503,json:{}});
        if(mode==='partial'){
          const rifle=gauge('04142000',241,null,now,Array(25).fill(241));
          rifle.conditions.stats={p25:200,p50:234,p75:298,sampleCount:4};
          const little=gauge('04126195',128,39,now,Array(25).fill(128));
          little.conditions.stats=null;
          for(const g of [rifle,little])g.conditions.forecast=null;
          return route.fulfill({json:{version:1,day:'2026-12-19',checkedAt:stamp(now),windows:hatchWindows(new Date(now)),rivers:[
            {id:'rifle-river',allGauges:[rifle]},{id:'little-manistee',allGauges:[little]}]}});
        }
        if(mode==='showers'||mode==='pulse'){
          const steady=id=>gauge(id,100,49,now,Array(25).fill(100),mode);
          const croton=mode==='pulse'?gauge('04121970',100,49,now,Array.from({length:25},(_,i)=>76+i),mode):steady('04121970');
          return route.fulfill({json:{version:1,day:'2026-12-19',checkedAt:stamp(now),windows:[],rivers:[
            {id:'muskegon',allGauges:[croton,steady('04122001')]},
            {id:'little-manistee',allGauges:[steady('04126195')]},
            {id:'rifle-river',allGauges:[steady('04142000')]}]}});
        }
        return route.fulfill({json:{version:1,day:'2026-12-19',checkedAt:stamp(now),windows:hatchWindows(new Date(now)),
          rivers:[{id:'muskegon',allGauges:[gauge('04121970',100,mode==='hot'?70:['rain','clearing','storm'].includes(mode)?49:43,now,
            mode==='history-out'?null:Array.from({length:97},(_,i)=>Math.max(100,118-i*.25)),mode)]},
            {id:'manistee',allGauges:[gauge('04124200',109,41,now,mode==='hot'?Array(25).fill(109):Array.from({length:25},(_,i)=>85+i))]},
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
    const flies=lead.locator('.fly-box'),answer=flies.locator('.fly-result');
    assert.match(await answer.innerText(),/Pack for 1 pm ET/i);
    const drive=page.locator('.mw-panel'),saved=page.locator('#mw-saved');
    await lead.locator('.mw-check').click();
    await drive.waitFor();
    assert.equal(await page.inputValue('#mw-place'),'muskegon/156');
    await page.selectOption('#mw-drive','90');
    assert.match(await drive.locator('.mw-preview').innerText(),/Leave about 11:30 am.*2 hr/);
    await drive.locator('.mw-save').click();
    await saved.locator('[data-remember]').click();
    assert.match(await saved.innerText(),/Kept from/);
    await page.selectOption('#mw-place','north-branch/247');
    await page.selectOption('#mw-drive','30');
    await drive.locator('.mw-save').click();
    await page.selectOption('#mw-method','bait');
    assert.match(await saved.innerText(),/Artificial flies only/);
    assert.equal(await saved.locator('[data-stop="north-branch/247"][data-result="fits"]').count(),0);
    assert.ok(await drive.evaluate(el=>el.scrollWidth<=el.clientWidth));
    await page.keyboard.press('Escape');
    await page.locator('#mw-return').click();
    assert.equal(await saved.locator('article').count(),2);
    await drive.locator('.mw-close').click();
    await page.locator('.ry-pages button').last().click();
    assert.match(await page.locator('#ry-title').innerText(),/gloves/);
    await page.locator('.ry-pages button').first().click();
    assert.match(await page.locator('#ry-title').innerText(),/pencil/);
    await fits();
    const kit=page.locator('.fb-panel'),library=page.locator('.fb-bar [data-fly-library]');
    await library.click();
    assert.equal(await kit.locator('.fb-pattern').count(),50);
    await kit.getByRole('searchbox').fill('Zebra');
    await kit.getByLabel('Zebra Midge #18',{exact:true}).click();
    await kit.getByRole('searchbox').fill('RS2');
    await kit.getByLabel('RS2 #20',{exact:true}).click();
    await kit.locator('[data-view=saved]').click();
    assert.equal(await kit.locator('.fb-pattern').count(),2);
    assert.ok(await kit.evaluate(el=>el.scrollWidth<=el.clientWidth));
    await page.keyboard.press('Escape');
    assert.match(await answer.innerText(),/#18 Zebra Midge/);
    assert.match(await flies.locator('.fly-next').innerText(),/#20 RS2 from your box/);
    assert.equal(await flies.locator('.fly-gear').count(),0);
    await flies.getByLabel('Trout activity').selectOption('surface');
    assert.match(await answer.innerText(),/No saved dry fly/);
    assert.match(await flies.locator('summary').innerText(),/Fill this gap/);
    await flies.locator('[data-fly-add]').click();
    assert.match(await answer.innerText(),/from my box/i);
    assert.equal(await flies.locator('.fly-gear').count(),0);
    await flies.locator('[data-fly-library]').click();
    await kit.locator('[data-view=custom]').click();
    await kit.locator('[name=pattern]').fill('Black & Tan');
    await kit.locator('[name=roleIndex]').selectOption('2');
    await kit.locator('[name=hook]').fill('20');
    await kit.locator('form button').click();
    await kit.locator('[data-pair="griffiths-gnat:20"]').click();
    assert.match(await answer.innerText(),/Compare your #20 Black & Tan/);
    assert.equal(await flies.locator('.fly-gear').count(),0);
    for(const fly of ['Black & Tan #20','Zebra Midge #18','RS2 #20'])await kit.getByLabel(fly,{exact:true}).click();
    assert.equal(await kit.locator('.fb-pattern').count(),0);
    await kit.locator('.fb-close').click();
    await flies.getByLabel('Trout activity').selectOption('bulges');
    assert.match(await answer.innerText(),/#20 RS2/);
    await flies.getByLabel('Water clarity').selectOption('clear');
    assert.match(await answer.innerText(),/#22 RS2/);
    const shop=flies.locator('.fly-gear a');
    assert.equal(await shop.isVisible(),false);
    await flies.locator('summary').press('Enter');
    assert.match(await flies.locator('.fly-spare').innerText(),/WD-40/);
    assert.equal(await shop.isVisible(),true);
    assert.match(await flies.locator('.fly-gear').innerText(),/As an Amazon Associate I earn from qualifying purchases/);
    const url=new URL(await shop.getAttribute('href'));
    assert.equal(url.origin+url.pathname,'https://www.amazon.com/s');
    assert.deepEqual([...url.searchParams],[['k','RS2 trout flies size 22'],['tag','michigantrout-20']]);
    assert.match(await shop.getAttribute('rel'),/sponsored nofollow noopener/);
    await fits();
    await flies.getByLabel('Trout activity').selectOption('surface');
    assert.match(await answer.innerText(),/Griffith’s Gnat/);
    assert.match(await shop.getAttribute('href'),/Griffith/);
    assert.equal(await flies.locator('.fly-options>a').getAttribute('href'),'/technique/dry-fly-presentation.html');
    await flies.getByLabel('Water clarity').selectOption('muddy');
    assert.match(await answer.innerText(),/Check visibility first/);
    assert.equal(await flies.locator('a,h4').count(),0);
    await flies.getByLabel('Water clarity').selectOption('stained');
    await flies.getByLabel('Trout activity').selectOption('chase');
    assert.match(await answer.innerText(),/#6 Black Woolly Bugger/);
    await fits();
    assert.match(await lead.innerText(),/7:30 AM/);
    assert.match(await lead.innerText(),/7:00 AM/);
    const temp='.temp-detail',temperatureToggle=temp+' summary';
    const tempPlot=await lead.locator(temp+' polyline').getAttribute('points');
    assert.equal(tempPlot.split(' ').length,97);
    assert.match(await lead.locator('.temp-call').innerText(),/Aim for 1–3 pm ET.*2 of 3/);
    const weather='.wx-hours',weatherToggle=weather+' summary';
    await lead.locator(weatherToggle).press('Enter');
    const wx=await lead.locator(weather).innerText();
    assert.match(wx,/Wind \/ gust/);assert.match(wx,/81%/);
    assert.equal(await lead.locator('.wx-pick').count(),2);
    assert.match(await lead.locator('.wx-pick').first().innerText(),/1 pm/);
    await fits();
    await lead.locator(weatherToggle).press('Space');
    assert.equal(await lead.locator(weather+' table').isVisible(),false);
    assert.match(await lead.locator(temperatureToggle).innerText(),/Warming/);
    await lead.locator(temperatureToggle).press('Enter');
    const readings=await lead.locator(temp).innerText();
    assert.match(readings,/24h change \+0.6°F/);
    assert.match(readings,/Dec 18/);
    await fits();
    await lead.locator(temperatureToggle).press('Space');
    assert.equal(await lead.locator(temp+' svg').isVisible(),false);
    const plot='.flow-plot polyline',toggle='.flow-figure summary';
    const points=await lead.locator(plot).getAttribute('points');
    assert.equal(points.split(' ').length,97);
    assert.match(await lead.innerText(),/Leveling off/);
    assert.match(await lead.innerText(),/24h −15.3%/);
    await lead.locator(toggle).press('Enter');
    assert.match(await lead.locator('.flow-figure table').innerText(),/Dec 18, 7:00 AM EST/);
    assert.match(await lead.locator('.flow-figure table').innerText(),/-18/);
    await fits();
    await lead.locator(toggle).press('Space');
    assert.equal(await lead.locator('.flow-figure table').isVisible(),false);
    await pick(176);
    assert.equal(await flies.count(),0);
    assert.match(await lead.innerText(),/Main stem at Woodpecker Creek/);
    assert.match(await lead.innerText(),/Rising rapidly/);
    assert.match(await lead.locator('.temp-call').innerText(),/Recheck before leaving/);
    assert.equal((await lead.locator(temp+' polyline').getAttribute('points')).split(' ').length,25);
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
    assert.equal(await flies.count(),0);
    assert.match(await lead.innerText(),/spinner/);
    assert.doesNotMatch(await lead.innerText(),/Zebra Midge/);
    assert.equal(requests,1);
    await page.locator('.trip-action a').click();
    await panel.waitFor();
    assert.match(page.url(),/reach=muskegon&site=156&method=lure/);
    assert.match(await panel.innerText(),/spinner/);
    assert.equal(await panel.locator('.fly-box').count(),0);
    assert.match(await panel.innerText(),/Aim for 1–3 pm/);
    await panel.locator(weatherToggle).click();
    assert.equal(await panel.locator(weather).innerText(),wx);
    assert.equal(await panel.locator(temp+' polyline').getAttribute('points'),tempPlot);
    await panel.locator(temperatureToggle).click();
    assert.equal(await panel.locator(temp).innerText(),readings);
    assert.equal(await panel.locator(plot).getAttribute('points'),points);
    assert.equal(await page.locator('#gaugeRows .gauge-trend').count(),1);
    assert.match(await page.locator('[data-gauge-place="156"] .gauge-trend').textContent(),/Leveling off/);
    await panel.locator(toggle).click();
    await page.clock.fastForward(60000);
    assert.equal(await panel.locator(weather+' table').isVisible(),true);
    assert.equal(await panel.locator(temp+' svg').isVisible(),true);
    assert.equal(await panel.locator('.flow-figure table').isVisible(),true);
    await page.locator('#canvas svg').waitFor();
    await fits();
    await page.fill('#when','2026-12-20');
    assert.equal(await panel.isVisible(),false);
    assert.equal(await panel.locator(weather).count(),0);
    assert.equal(await panel.locator(temp).count(),0);
    assert.equal(await panel.locator(plot).count(),0);
    assert.equal(await page.locator('#gaugeRows .gauge-trend').count(),0);
    await page.fill('#when','2026-12-19');
    await panel.waitFor();
    await page.click('#browse');
    await page.click('[data-place="165"]');
    assert.equal(await panel.locator(weather).count(),0);
    assert.equal(await panel.locator(temp).count(),0);
    assert.doesNotMatch(await panel.innerText(),/spinner|43°F/);
    assert.equal(await panel.locator(plot).count(),0);
    await page.goto(origin+'/?fish=muskegon&method=fly');
    await page.locator('#tripName').waitFor();
    assert.equal(await flies.getByLabel('Water clarity').inputValue(),'stained');
    assert.match(await answer.innerText(),/#6 Black Woolly Bugger/);
    const count=requests;
    await page.clock.setSystemTime(new Date(initial+3601000));
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    assert.equal(await page.locator('#tripName').isVisible(),false);
    assert.equal(requests,count);
    assert.match(await page.locator('#tripStatus').innerText(),/paused/);
    assert.equal(await flies.count(),0);
    assert.equal(await lead.locator(weather).count(),0);
    assert.equal(await lead.locator(plot).count(),0);
    assert.equal(await lead.locator(temp).count(),0);
    now=initial+3601000;mode='history-out';
    await page.click('#tripRefresh');
    await lead.getByText(/Flow trend unavailable/).waitFor();
    assert.equal(await lead.locator(temp).count(),1);
    assert.match(await lead.locator('.temp-call').innerText(),/Recheck before leaving/);
    assert.doesNotMatch(await lead.innerText(),/Zebra Midge/);
    assert.equal(await flies.count(),0);
    assert.equal(await lead.locator(plot).count(),0);
    mode='temperature-out';
    await page.click('#tripRefresh');
    await lead.getByText(/Temperature trend unavailable/).waitFor();
    assert.equal(await lead.locator(temp).count(),0);
    assert.equal(await lead.locator(plot).count(),1);
    for(const [scenario,message] of [['rain',/Fish before 11 am/],['clearing',/Aim for 11 am–1 pm/],
      ['storm',/Postpone this trip/],['weather-out',/hourly forecast is incomplete/]]){
      mode=scenario;
      await page.click('#tripRefresh');
      await lead.locator('.temp-call').filter({hasText:message}).waitFor();
      if(mode==='rain')assert.match(await answer.innerText(),/Tie on now/i);
      if(mode==='clearing')assert.match(await answer.innerText(),/Pack for 11 am ET/i);
      if(mode==='storm'||mode==='weather-out')assert.equal(await flies.count(),0);
      assert.equal(await lead.locator(plot).count(),1);
      assert.equal(await lead.locator(temp).count(),1);
      if(mode==='storm'||mode==='weather-out')assert.equal(await lead.locator('.wx-pick').count(),0);
      if(mode==='weather-out')assert.equal(await lead.locator(weather).count(),0);
    }
    mode='hot';
    await page.click('#tripRefresh');
    await page.locator('[data-reason="hot"]').waitFor();
    assert.doesNotMatch(await lead.innerText(),/Zebra Midge/);
    assert.equal(await lead.locator('.temp-call').count(),0);
    assert.equal(await lead.locator(weather).count(),0);
    await lead.locator(temperatureToggle).click();
    assert.match(await lead.locator(temp).innerText(),/70°F/);
    await fits();
    const tryInstead=lead.locator('.temp-other');
    assert.match(await tryInstead.innerText(),/Manistee River/);
    assert.match(await tryInstead.getAttribute('href'),/reach=manistee&site=176&method=fly/);
    await tryInstead.click();
    await panel.locator('[data-window="go"]').waitFor();
    assert.match(await panel.innerText(),/Artificial fly/);
    assert.match(await panel.innerText(),/41°F/);
    await page.goto(origin+'/map.html?reach=muskegon&site=156&method=lure');
    await panel.locator('.temp-other').waitFor();
    assert.match(await panel.locator('.temp-other').getAttribute('href'),/site=176&method=lure/);
    assert.equal(await panel.locator('.temp-call').count(),0);
    await page.goto(origin+'/?fish=muskegon');
    await page.locator('[data-reason="hot"]').waitFor();
    // A hold travels with the selected stretch. Do not substitute the river
    // widget or a fly lesson for a supported recommendation.
    await page.goto(origin+'/stream/muskegon-river.html');
    await page.selectOption('#field-stop','muskegon/156');
    await page.locator('.field-advice').getByText(/Give trout a break/).waitFor();
    assert.equal(await page.locator('.field-water .fly-box').count(),0);
    assert.equal(await page.locator('#condWidget').isVisible(),false);
    await page.locator('.field-reading a[href$="#my-water"]').click();
    await drive.waitFor();
    assert.equal(await page.inputValue('#mw-place'),'muskegon/156');
    assert.equal(await page.inputValue('#mw-drive'),'90');
    await page.keyboard.press('Escape');
    await page.goto(origin+'/stream/pigeon-river-ottawa-county.html');
    assert.equal(await page.locator('[data-field-water="pigeon"]').count(),0);
    mode='showers';
    await page.goto(origin+'/stream/muskegon-river.html');
    await page.selectOption('#field-stop','muskegon/156');
    await page.locator('.field-water .fly-result').getByText(/Tie on now/i).first().waitFor();
    await fits();
    await page.selectOption('#field-stop','muskegon/168');
    assert.match(await page.locator('.field-reading nav a').first().getAttribute('href'),/site=168/);
    assert.equal(await page.locator('.field-water .fly-box').count(),0);
    await page.selectOption('#field-stop','');
    await page.locator('a[href="/?fish=muskegon#today"]').click();
    await lead.locator('.temp-call').filter({hasText:/Croton Dam.*40% rain/}).waitFor();
    const crotonAdvice=await lead.locator('.temp-call').innerText();
    assert.match(crotonAdvice,/Go now/);
    assert.equal(await flies.getByLabel('Trout activity').inputValue(),'unknown');
    await flies.getByLabel('Trout activity').selectOption('bulges');
    await flies.locator('[data-fly-add]').click();
    const crotonFly=await answer.innerText();
    assert.match(crotonFly,/from my box/i);
    assert.equal(await page.locator('#tripRiver').inputValue(),'muskegon');
    await fits();
    await page.locator('.trip-action a').click();
    await panel.locator('.temp-call').waitFor();
    assert.equal(await panel.locator('.temp-call').innerText(),crotonAdvice);
    assert.equal(await panel.locator('.fly-result').innerText(),crotonFly);
    assert.equal(await panel.locator('.fly-gear').count(),0);
    await panel.locator('.fly-seen').selectOption('chase');
    assert.match(await panel.locator('.fly-result').innerText(),/Woolly Bugger/);
    await page.click('#browse');
    await page.click('[data-place="165"]');
    await panel.locator('.temp-call').filter({hasText:/Fish before.*Newaygo/}).waitFor();
    assert.doesNotMatch(await panel.locator('.temp-call').innerText(),/Croton Dam/);
    assert.equal(await panel.locator('.fly-seen').inputValue(),'unknown');
    await page.goto(origin+'/?fish=little-manistee#today');
    await lead.locator('.temp-call').filter({hasText:/Fish before.*Nine Mile Bridge/}).waitFor();
    await page.selectOption('#tripRiver','rifle');
    assert.match(await lead.locator('.temp-call').innerText(),/Rifle can rise/);
    await fits();
    mode='pulse';
    await page.goto(origin+'/map.html?reach=muskegon&site=165');
    await panel.locator('.temp-call').filter({hasText:/Upstream at Croton.*Newaygo/}).waitFor();
    assert.equal(await panel.locator('.fly-box').count(),0);
    assert.equal(await panel.locator('.wx-pick').count(),0);
    await fits();
    mode='partial';
    now=Date.parse('2026-12-19T17:00Z');
    await page.clock.setSystemTime(new Date(now));
    await page.goto(origin+'/#today');
    await page.locator('#fieldLinks a[href*="site=bas-69"]').waitFor();
    assert.equal(await page.locator('#fieldLinks a').count(),2);
    await fits();
    await page.goto(origin+'/?fish=rifle#today');
    await lead.locator('.trip-observed').waitFor();
    const seen=await lead.locator('.trip-observed').innerText();
    assert.match(seen,/Sterling.*241 cfs/);
    assert.match(await lead.innerText(),/Short record · 4 daily averages/);
    assert.match(await lead.innerText(),/No fishing window.*Water temperature is missing/);
    assert.equal(await lead.locator('.wx-hours,.temp-detail,[data-window="go"]').count(),0);
    assert.equal(await flies.count(),0);
    const field=lead.locator('.field-check'),reading=field.locator('input');
    // A preceding click can leave the pointer over this control after navigation.
    // Check the two visual states deliberately at each viewport width.
    await page.mouse.move(1,1);
    const fieldButton=field.locator('button');
    await page.waitForFunction(()=>!document.querySelector('#tripLead .field-entry button')?.matches(':hover'));
    assert.equal(await fieldButton.evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(23, 77, 64)');
    await fieldButton.hover();
    assert.equal(await fieldButton.evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(15, 59, 50)');
    await page.mouse.move(1,1);
    await field.locator('.field-weather').filter({hasText:/55% chance of rain.*Rifle/}).waitFor();
    assert.doesNotMatch(await field.innerText(),/midge/i);
    const calls=[];
    page.on('request',req=>calls.push(req.url()));
    await reading.fill('141');await field.locator('button').click();
    assert.equal(await reading.evaluate(node=>node.validity.valid),false);
    await reading.fill('42.7');await reading.press('Enter');
    assert.match(await field.innerText(),/Your reading.*42.7°F.*midge/);
    assert.equal(await lead.locator('[data-window="go"],.wx-pick').count(),0);
    await field.locator('button').click();
    assert.equal(await reading.inputValue(),'');
    await reading.fill('69');await field.locator('button').click();
    assert.match(await field.innerText(),/Give trout a break/);
    assert.doesNotMatch(await field.innerText(),/midge/i);
    await page.selectOption('#tripMethod','fly');
    assert.equal(await reading.inputValue(),'');
    await reading.fill('42.7');await reading.press('Enter');
    assert.ok(!calls.some(url=>url.includes('42.7')));
    await page.clock.fastForward(1801000);
    assert.equal(await reading.inputValue(),'');
    assert.doesNotMatch(await field.innerText(),/Your reading|midge/i);
    now+=1801000;
    await fits();
    await lead.locator('a[href*="site=bas-69"]').click();
    await panel.locator('.trip-observed').waitFor();
    assert.equal(await panel.locator('.trip-observed').innerText(),seen);
    const mapCheck=panel.locator('.field-check');
    await mapCheck.locator('.field-weather').filter({hasText:/Rifle/}).waitFor();
    await mapCheck.locator('input').fill('45');
    await mapCheck.locator('button').click();
    assert.match(await mapCheck.innerText(),/midge/);
    await page.locator('#when').fill('2026-12-20');
    assert.equal(await mapCheck.isVisible(),false);
    await page.goto(origin+'/?fish=little-manistee#today');
    await lead.locator('.trip-observed').waitFor();
    assert.match(await lead.innerText(),/No fishing window.*No historical/);
    assert.equal(await lead.locator('.temp-detail').count(),1);
    assert.equal(await lead.locator('.flow-range,.wx-hours').count(),0);
    await field.locator('.field-note').filter({hasText:/midge/}).waitFor();
    assert.equal(await reading.count(),0);
    await fits();
    await page.selectOption('#tripRiver','pere-marquette');
    const monitors=page.locator('#riverTemps');
    await monitors.getByText('39.4°F',{exact:true}).waitFor();
    await monitors.locator('.field-note').filter({hasText:/midge/}).waitFor();
    assert.equal(await monitors.locator('.field-sensor').count(),2);
    assert.equal(await monitors.locator('.field-note').filter({hasText:/midge/}).count(),1);
    assert.match(await monitors.innerText(),/Up 0.5° in 2h/);
    assert.equal(await monitors.getByText('No recent reading').count(),1);
    assert.doesNotMatch(await monitors.innerText(),/71\.0/);
    assert.equal(await lead.locator('[data-window="go"],.wx-hours').count(),0);
    await fits();
    await page.selectOption('#tripRiver','rifle');
    assert.equal(await monitors.isVisible(),false);
    await page.goto(origin+'/map.html?reach=pere-marquette&site=fs-47662');
    await monitors.getByText('38.8°F',{exact:true}).waitFor();
    assert.doesNotMatch(await monitors.innerText(),/midge/i);
    assert.equal(await panel.locator('.wx-hours').count(),0);
    await fits();
    mode='good';
    await page.goto(origin+'/?fish=muskegon');
    await page.locator('#tripName').waitFor();
    await page.goto(origin+'/?method=fly&plan=muskegon%2F156#my-water');
    await drive.waitFor();
    assert.equal(await page.inputValue('#mw-drive'),'90');
    assert.equal(await saved.locator('article').count(),2);
    await saved.locator('[data-remove="north-branch/247"]').click();
    assert.equal(await saved.locator('article').count(),1);
    mode='fail';
    await drive.locator('.mw-refresh').click();
    await page.locator('#tripStatus').getByText(/paused/).waitFor();
    assert.equal(await drive.locator('[data-result="fits"],.mw-fly').count(),0);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#tripName').isVisible(),false);
    await page.goto(origin+'/#my-fly-box');
    await kit.waitFor();
    assert.equal(await kit.locator('.fb-pattern').count(),1);
    assert.equal(await kit.locator('a').count(),0);
    await kit.locator('.fb-close').click();
    // Native dialog close is queued. Wait for the handler to remove the fragment.
    await page.waitForURL(url=>url.hash==='');
    assert.equal(new URL(page.url()).hash,'');
    await page.goto(origin+'/hatches/hendrickson-hatch.html');
    await page.locator('[data-pattern]').click();
    const emerger=kit.getByLabel('Hendrickson Emerger #14',{exact:true});
    await emerger.click();
    assert.equal(await emerger.getAttribute('aria-pressed'),'true');
    await kit.locator('.fb-close').click();
    await page.locator('.field-pattern [data-rise-key]').click();
    await page.selectOption('#rise-sign','1');
    assert.match(await page.locator('#field-key').innerText(),/under the film/);
    await page.keyboard.press('Escape');
    assert.equal(new URL(page.url()).pathname,'/hatches/hendrickson-hatch.html');
    await page.goto(origin+'/stream/ausable-river.html');
    await page.locator('.field-links a[href="/#my-fly-box"]').first().click();
    assert.equal(await emerger.getAttribute('aria-pressed'),'true');
    await kit.locator('.fb-close').click();
    await page.selectOption('#field-stop','north-branch/247');
    assert.match(await page.locator('.field-reading nav a').first().getAttribute('href'),/north-branch&site=247/);
    await page.locator('.field-end a[href="/#riverYear"]').click();
    await page.selectOption('#riverYear select','4');
    assert.match(await page.locator('#riverYear h3').innerText(),/Au Sable/);
    await page.keyboard.press('Escape');
    await fits();
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('Storage disabled');}}));
    await page.goto(origin+'/?method=fly#my-fly-box');
    await kit.waitFor();
    await kit.getByLabel('Zebra Midge #20',{exact:true}).click();
    assert.match(await kit.locator('.fb-storage').innerText(),/only on this page/);
    assert.match(await kit.locator('[data-view=saved]').innerText(),/1/);
    assert.equal(await flies.count(),0);
    await kit.locator('.fb-close').click();
    await page.locator('#mw-open').click();
    assert.match(await drive.locator('.mw-storage').innerText(),/only on this page/);
    await page.selectOption('#mw-place','muskegon/156');
    await page.selectOption('#mw-drive','20');
    await drive.locator('.mw-save').click();
    assert.equal(await saved.locator('article').count(),1);
    await drive.locator('.mw-close').click();
    // The creek and main stem share an API response. Only one of these
    // stations belongs on the creek page, even as observations age out.
    {
      const calls=[];
      const sample=Date.parse('2026-12-19T19:00Z');
      await page.clock.setSystemTime(new Date(sample));
      const observed=flow=>({flow,tempF:53,tempC:11.7,flowPct:100,ratingKey:'PRIME',evidenceState:'complete',
        observationStates:{flow:'fresh',temp_c:'fresh'},observationTimes:{flow:stamp(sample),temp_c:stamp(sample-86350000)}});
      await page.route('**/api/**',async route=>{
        const path=new URL(route.request().url()).pathname;calls.push(path);
        if(path==='/api/river/dowagiac-river')return route.fulfill({json:{
          success:true,id:'dowagiac-river',primaryGauge:'04101535',primaryConditions:observed(233),
          gauges:[{id:'04101535',conditions:observed(233)},{id:'04101590',conditions:observed(9)}]
        }});
        return route.fallback();
      });
      await page.goto(origin+'/stream/dowagiac-creek-michigan.html');
      const creek=page.locator('#widgetContent');
      await creek.getByText(/9 cfs/).waitFor();
      assert.match(await creek.innerText(),/04101590/);
      assert.doesNotMatch(await creek.innerText(),/233 cfs/);
      assert.ok(!calls.includes('/api/recommend'));
      await page.clock.fastForward(65000);
      assert.match(await creek.innerText(),/9 cfs/);
      assert.doesNotMatch(await creek.innerText(),/53°F|Prime/i);
      await fits();
    }
    assert.deepEqual(errors,[]);
    console.log('PASS '+width+'px fly inventory, custom flies, affiliate gaps, storage fallback, weather, flow, map, gear, outages, heat and expiry');
    await ctx.close();
  }
}
