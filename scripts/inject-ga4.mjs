#!/usr/bin/env node

import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.join(process.cwd(), 'public');
import { MEASUREMENT_ID, GA4_TAG as TAG, privatePage } from '../lib/site-tags.js';

let scanned = 0;
let injected = 0;
let alreadyTagged = 0;

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(fullPath);
      continue;
    }
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.html')) continue;

    if(privatePage(path.relative(ROOT,fullPath).replaceAll(path.sep,'/')))continue;
    scanned += 1;
    const html = await readFile(fullPath, 'utf8');
    if (html.includes(MEASUREMENT_ID)) {
      alreadyTagged += 1;
      continue;
    }
    if (!/<\/head>/i.test(html)) {
      throw new Error(`Cannot inject GA4: missing </head> in ${path.relative(ROOT, fullPath)}`);
    }
    await writeFile(fullPath, html.replace(/<\/head>/i, `${TAG}\n</head>`));
    injected += 1;
  }
}

await walk(ROOT);
console.log(JSON.stringify({ measurementId: MEASUREMENT_ID, scanned, injected, alreadyTagged, root: 'public' }));
