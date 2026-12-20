// Unsubscribe via POST with JSON. Accept prior GET links for older clients.
// The count and status lookups are server-only. An email is not authentication.

import { removeSubscriber, getSubscriber } from '../lib/alerts.js';
import { ToolState } from '../lib/tool-state.cjs';

function makeState() {
      if (!process.env.TOOL_STATE_URL) return null;
  return new ToolState();
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') return res.status(200).end();

  res.setHeader('Cache-Control','private, no-store');
  const { action }=req.query;
  if (action === 'check' || action === 'count') {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  }
  const email = req.method === 'POST' ? req.body?.email : req.query.email;
  if(action==='unsubscribe' && (typeof email!=='string'||!email.trim().includes('@'))){
    return res.status(400).json({error:'Provide the subscription email.'});
  }

  if (action === 'unsubscribe' && email) {
    try {
      await removeSubscriber(email.trim());
      return res.status(200).json({ success: true, message: 'Unsubscribed successfully' });
    } catch(e) {
      return res.status(500).json({ error: 'Unable to confirm the change' });
    }
  }

  if (action === 'count') {
    try {
      const r = makeState();
      const emails = r ? await r.smembers('alerts:emails') : [];
      return res.status(200).json({ count: emails?.length || 0 });
    } catch(e) {
      return res.status(500).json({ error: 'Count unavailable' });
    }
  }

  if (action === 'check' && email) {
    const sub = await getSubscriber(email);
    if (!sub) return res.status(404).json({ found: false });
    return res.status(200).json({
      found: true,
      rivers: sub.rivers,
      paidThrough: sub.paidThrough,
      active: sub.paidThrough && new Date(sub.paidThrough) > new Date(),
    });
  }

  return res.status(400).json({ error: 'Invalid action' });
}
