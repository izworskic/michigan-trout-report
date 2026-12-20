import riverHandler from './river/[id].js';

import { MEASUREMENT_ID, GA4_TAG, NETWORK_TAG } from '../lib/site-tags.js';

export default async function handler(req, res) {
  const riverId = req.query?.id;
  if (riverId) req.url = `/rivers/${encodeURIComponent(String(riverId))}`;

  const originalSend = res.send.bind(res);
  res.send = (body) => {
    let output = body;
    if (
      typeof output === 'string' &&
      /<\/head>/i.test(output) &&
      (!res.statusCode || res.statusCode < 400) && !output.includes(MEASUREMENT_ID)
    ) {
      output = output.replace(/<\/head>/i, `${GA4_TAG}\n</head>`);
    }
    if (typeof output === 'string' && /<\/head>/i.test(output) &&
        (!res.statusCode || res.statusCode < 400) && !output.includes('/assets/network-ads-v1.js')) {
      output = output.replace(/<\/head>/i, NETWORK_TAG + '\n</head>');
    }
    return originalSend(output);
  };

  return riverHandler(req, res);
}
