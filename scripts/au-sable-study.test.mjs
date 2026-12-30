import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {parse, pair, select} from '../public/au-sable-flow-study/flow.js';

const dir = 'public/au-sable-flow-study/';
const text = readFileSync(dir+'daily.csv', 'utf8');
const rows = parse(text);
const days = rows.slice(1).map((r, i) => pair(rows[i], r));
const on = key => days.find(v => v.date === key);

test('Every calendar day has a row including the baseline. Fail closed on bad data', () => {
  assert.equal(rows.length, 2193);
  assert.equal(rows[0].date,'2019-12-31');
  assert.equal(rows.at(-1).date,'2025-12-31');
  assert.throws(() => parse(text.replace('2020-02-29','2020-02-28')));
  assert.throws(() => parse(text.slice(0,-150)));
  assert.throws(() => parse(text.replace('308,Approved','0,Approved')));
  assert.throws(() => parse(text.replace('Approved','unknown')));
  assert.equal(rows.filter(d => d.north?.qualifier === 'EQUIP,ESTIMATED').length, 6);
  assert.equal(rows.filter(d => !d.north).length,16);
  assert.ok(on('2023-10-16').reason.includes('missing'));
  assert.ok(on('2025-08-26').reason.includes('missing'));
  assert.equal(days.filter(d=>d.reason?.includes('provisional')).length,23);
  assert.equal(days.filter(d=>d.reason?.includes('qualifier')).length,859);
});
test('A flat day stays in the denominator. Both readings must meet the inclusive threshold', () => {
  const r = select(days,'',0);
  assert.deepEqual([r.total,r.kept.length,r.same,r.opposite.length,r.flat],[2192,1292,929,193,170]);
  assert.equal(r.opposite.filter(d=>d.north>0).length,72);
  for (const [year,n,k] of [[2020,330,35],[2021,326,50],[2022,287,42],[2023,250,49],[2024,0,0],[2025,99,17]]) {
    const result = select(days,String(year),0);
    assert.deepEqual([result.kept.length,result.opposite.length],[n,k]);
  }
  for (const [pct,n,k] of [[1,759,80],[2,485,42],[5,169,7],[10,57,0]]) {
    const result = select(days,'',pct);
    assert.deepEqual([result.kept.length,result.opposite.length],[n,k]);
  }
  const d = (n,m) => ({north:{flow:n,status:'Approved'},mio:{flow:m,status:'Approved'}});
  assert.equal(pair(d(100,100),d(95,105)).minimum,5);
  assert.equal(pair(d(100,100),d(95,100)).mode,'flat');
  assert.equal(pair(d(100,100),d(95,101)).minimum,1);
});
test('Examples, public authorship, station links, study and dataset remain connected', () => {
  for (const [key,expected] of [['2025-09-23',[146,744,151,728]],['2023-07-22',[209,890,186,955]]]) {
    const {before,after,mode}=on(key);
    assert.equal(mode,'opposite');
    assert.deepEqual([before.north.flow,before.mio.flow,after.north.flow,after.mio.flow],expected);
  }
  const html = readFileSync(dir+'index.html','utf8');
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1])['@graph'];
  const data = graph.find(d => d['@type']==='Dataset');
  const article = graph.find(d => d['@type']==='Article');
  assert.equal(data.creator['@id'],article.author['@id']);
  assert.equal(article.isBasedOn['@id'],data['@id']);
  assert.equal(data.distribution.contentUrl, article.url+'daily.csv');
  assert.ok(html.includes('rel="canonical" href="'+article.url+'"'));
  assert.ok(readFileSync('public/sitemap-authored.xml','utf8').includes('<loc>'+article.url+'</loc>'));
  for (const station of ['04135800','04136500']) assert.ok(html.includes('href="/map.html?station='+station+'"'));
  for (const file of ['index.html','chris-izworski/index.html','stream/ausable-river.html','how-to-read-michigan-trout-water/index.html']) {
    assert.ok(readFileSync('public/'+file,'utf8').includes('href="/au-sable-flow-study/"'));
  }
});
