// Michigan Trout Report: AI Brief Generator
// Model: claude-haiku-4-5-20251001
// Produces a short daily lead + one-line conditions note per river

import Anthropic from '@anthropic-ai/sdk';
import { RATINGS } from './rater.js';

import { RIVER_VOICE } from './editorial.js';

const SYSTEM_PROMPT = `${RIVER_VOICE}

Lead with the most useful comparison between the waters we can actually read today. In two or three sentences explain what would make you wait or take a closer look. Allow a short lead on a thin day. Give each river one or two sentences with the decisive reading and what to check next. Never extend a station reading statewide. On partial or unrated water say what is missing and give no fishing recommendation. Statistical ratings do not establish bites, clarity, trends, hatches or fishing hours. Stay under 400 words.

OUTPUT FORMAT: strict JSON, no markdown:
{
  "lead": "brief statewide introduction",
  "rivers": {
    "ausable": "1-2 sentence note",
    "manistee": "1-2 sentence note",
    "pere-marquette": "1-2 sentence note",
    "muskegon": "1-2 sentence note",
    "boardman": "1-2 sentence note",
    "jordan": "1-2 sentence note",
    "pigeon": "1-2 sentence note",
    "rifle": "1-2 sentence note",
    "little-manistee": "1-2 sentence note"
  }
}`;

export async function generateBrief(riverData) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY not set');

  const client = new Anthropic({ apiKey });

  // Build context for the AI
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone:'America/Detroit'
  });

  const lines = [`Michigan date: ${today}`, '', 'RIVER CONDITIONS:'];

  for (const r of riverData) {
    const c = r.conditions;
    const rating = RATINGS[c.ratingKey]?.label || 'Not rated';
    lines.push(`\n${r.name.toUpperCase()} (${r.id}):`);
    lines.push(`  Rating: ${rating}; evidence: ${c.evidenceState || 'unknown'}`);
    if (c.flow !== null) lines.push(`  Flow: ${c.flow} cfs (${c.flowLabel}, ${c.flowPct}% of median)`);
    if (c.tempF !== null) lines.push(`  Temp: ${c.tempF}°F / ${c.tempC?.toFixed(1)}°C (${c.tempLabel})`);
    if (c.gage !== null) lines.push(`  Gage: ${c.gage} ft`);
    if (c.stats?.p50) lines.push(`  Median for date: ${c.stats.p50} cfs`);
    if (c.flow === null && c.tempF === null) lines.push('  No live data available');
  }

  const userMessage = lines.join('\n');

  try {
    const result = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1000,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userMessage }],
    });

    const raw = result.content[0].text.trim();
    // Strip any markdown fences
    const clean = raw.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    const brief = JSON.parse(clean);
    if (brief?.rivers && typeof brief.rivers === 'object') for (const r of riverData) {
      if (r.conditions.ratingKey === 'UNRATED') brief.rivers[r.id] = 'We’re short a reading here. I’d check the gauge again before making the drive.';
    }
    return brief;
  } catch(e) {
    console.error('[generator] AI failed:', e.message);
    // Fallback: generate plain descriptions from data
    const fallback = { lead: `For ${today}, start with the gauge nearest your stretch. A river can change a good deal between bridges.`, rivers: {} };
    for (const r of riverData) {
      const c = r.conditions;
      const rating = RATINGS[c.ratingKey]?.label || 'Unknown';
      const parts = [];
      if (c.flow !== null) parts.push(`${c.flow} cfs (${c.flowLabel})`);
      if (c.tempF !== null) parts.push(`${c.tempF}°F`);
      fallback.rivers[r.id] = `${rating}. ${parts.join(', ') || 'Check USGS for a fresh reading'}.`;
    }
    return fallback;
  }
}
