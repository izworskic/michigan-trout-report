import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { GA4_TAG, NETWORK_TAG, NETWORK_SRC } from '../lib/site-tags.js';

const read = file => readFileSync(file, 'utf8');
const site = path => read('public/' + path);
const origin = 'https://michigantroutreport.com';
const policies = ['/about/', '/contact/', '/editorial-policy/', '/advertising/', '/privacy.html', '/terms/'];
const pages = readdirSync('public', { recursive: true }).filter(f => f.endsWith('.html')).map(f => f.replaceAll('\\','/'));

test('Publisher verification, declared seller, robots and policy URLs agree', () => {
  const [seller] = site('ads.txt').match(/pub-\d{16}/);
  assert.match(site('ads.txt'), /^google\.com,\s*pub-\d{16},\s*DIRECT,\s*f08c47fec0942fa0/m);
  const head = site('index.html').split('</head>')[0];
  assert.equal((head.match(/name="google-adsense-account"/g) || []).length, 1);
  assert.ok(head.includes('name="google-adsense-account" content="ca-' + seller + '"'));
  assert.match(site('robots.txt'), /^Allow: \/\s*$/m);
  assert.doesNotMatch(site('robots.txt'), /^Disallow:\s*\/\s*$/m);
  const sitemap = site('sitemap.xml');
  for (const path of [...policies, '/stream/']) {
    const html = site(path.slice(1) + (path.endsWith('/') ? 'index.html' : ''));
    assert.ok(sitemap.includes('<loc>' + origin + path + '</loc>'), path);
    assert.ok(html.includes('rel="canonical" href="' + origin + path + '"'), path);
    assert.doesNotMatch(html, /<meta[^>]*noindex/i);
    assert.match(html, /<h1\b/);
  }
});

test('Every guide is findable without scripts and every page offers publisher links', () => {
  const shelf = site('stream/index.html').split('id="river-shelf"')[1].split('</ul>')[0];
  const links = [...shelf.matchAll(/href="\/(stream\/[^"]+\.html)"/g)].map(m => m[1]);
  const guides = pages.filter(p => p.startsWith('stream/') && p !== 'stream/index.html');
  assert.ok(guides.length >= 70);
  assert.deepEqual(links.sort(), guides.sort());
  const views = [...pages.map(p => 'public/' + p), 'api/river/[id].js', 'public/trout-river-view.js'];
  for (const view of views) {
    const nav = read(view).match(/<nav class="publication-links"[^>]*>[\s\S]*?<\/nav>/)?.[0];
    for (const path of policies) assert.ok(nav?.includes('href="' + path + '"'), view + ' needs ' + path);
  }
});

test('Production injection is idempotent and respects sensitive and utility pages', t => {
  const dir = mkdtempSync(join(tmpdir(), 'trout-publisher-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const path of pages) {
    const copy = join(dir, 'public', path);
    mkdirSync(dirname(copy), {recursive:true});
    writeFileSync(copy, site(path));
  }
  for (let i = 0; i < 2; i++) {
    for (const name of ['ga4', 'network-ads']) {
      execFileSync(process.execPath, [resolve('scripts/inject-' + name + '.mjs')], {cwd:dir});
    }
  }
  for (const path of pages) {
    const html = read(join(dir, 'public', path));
    const analytics = (html.match(/googletagmanager\.com\/gtag\/js/g) || []).length;
    const network = html.split(NETWORK_SRC).length - 1;
    assert.ok(analytics <= 1 && network <= 1, path);
    assert.doesNotMatch(html, /\/adsbygoogle\.js/);
    if (['alerts.html','privacy.html','contact/index.html','advertising/index.html','terms/index.html'].includes(path)) {
      assert.equal(analytics + network, 0, path);
    }
    if (['map.html','river.html','editorial-policy/index.html','about/index.html'].includes(path)) assert.equal(network, 0, path);
    if (['index.html','stream/muskegon-river.html'].includes(path)) assert.equal(analytics + network, 2, path);
  }
});

test('Optional scripts honor the same browser choices, URL and referrer guard on every page', () => {
  function open({href = origin, referrer = '', off = false, gpc = false, denied = false} = {}) {
    const src = [];
    const env = {
      navigator: {globalPrivacyControl:gpc}, location: {href},
      localStorage: {getItem(key) {
        if (denied) throw new Error('Storage unavailable');
        return off && key === 'mtr.blockOptional.v1' ? '1' : null;
      }},
      document: {referrer, readyState:'complete', createElement:()=>({}), head:{appendChild(el){src.push(el.src);}}}
    };
    env.window = env;
    for (const tag of [GA4_TAG, NETWORK_TAG]) runInNewContext(tag.replace(/^<script[^>]*>|<\/script>$/g,''),env);
    return {src, events:env.dataLayer || []};
  }
  const normal = open();
  assert.equal(normal.src.length, 2);
  assert.equal(normal.events[0][0], 'consent');
  assert.equal(normal.events[0][2].ad_personalization, 'denied');
  assert.ok(normal.events[0][2].region.includes('GB') && normal.events[0][2].region.includes('CH'));
  for (const options of [{off:true},{gpc:true},{denied:true},{href:origin+'/?session_id=dummy'},
    {href:origin+'/#unsubscribe=reader%40example.invalid'}, {referrer:origin+'/?email=reader%40example.invalid'}]) {
    assert.deepEqual(open(options), {src:[],events:[]});
  }
});

test('Alert links and checkout returns avoid sending private IDs with page requests', () => {
  const alerts = site('alerts.html');
  assert.match(alerts, /name="referrer" content="no-referrer"/);
  assert.match(alerts, /history\.replaceState/);
  assert.match(alerts, /alerts-manage\?action=unsubscribe'[\s\S]*?method:'POST'/);
  assert.match(read('lib/alerts.js'), /alerts\.html#unsubscribe=/);
  assert.doesNotMatch(read('lib/alerts.js'), /alerts\.html\?unsubscribe=/);
  assert.doesNotMatch(read('api/create-checkout.js'), /CHECKOUT_SESSION_ID/);
});

test('retired trout field notes lead straight to the signed guide', () => {
  const old = '/chris-izworski-michigan-trout-field-notes';
  const path = '/how-to-read-michigan-trout-water/';
  const { redirects } = JSON.parse(read('vercel.json'));
  const entries = redirects.filter(row => row.source.startsWith(old));
  assert.deepEqual(entries.map(row => row.source).sort(), [old, old + '/', old + '.html'].sort());
  for (const row of entries) {
    assert.deepEqual(row, { source: row.source, destination: origin + path, permanent: true });
  }
  assert.ok(!redirects.some(row => [path, path.slice(0, -1), '/chris-izworski/'].includes(row.source)));
  const article = site(path.slice(1) + 'index.html');
  assert.ok(article.includes('rel="canonical" href="' + origin + path + '"'));
  assert.match(article, /<h2 id="au-sable">/);
  assert.match(article, /href="\/chris-izworski\/">Chris Izworski<\/a>/);
  assert.ok(site('sitemap-authored.xml').includes('<loc>' + origin + path + '</loc>'));
  assert.ok(!site('sitemap-authored.xml').includes(old));
});
