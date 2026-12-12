function fields(value, allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key => !allowed.includes(key))) {
    throw new Error('Unexpected campaign input. Check the documented fields.');
  }
}

function label(value, key) {
  if (typeof value !== 'string' || !value.trim() || /[\u0000-\u001f]/.test(value)) {
    throw new Error('Expected a non-empty ' + key + '.');
  }
  return value.trim();
}

export function link(input) {
  fields(input, ['url', 'source', 'campaign', 'medium', 'content']);
  const url = new URL(label(input.url, 'destination URL'));
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Expected an HTTP(S) destination without credentials.');
  }
  if ([...url.searchParams.keys()].some(key => /^utm_/i.test(key))) {
    throw new Error('Destination already has UTM tags. Start from the original link.');
  }
  const tags = {
    utm_source: label(input.source, 'source'), utm_medium: label(input.medium ?? 'social', 'medium'),
    utm_campaign: label(input.campaign, 'campaign'),
  };
  if (input.content !== undefined) tags.utm_content = label(input.content, 'content variant');
  for (const [key, value] of Object.entries(tags)) url.searchParams.set(key, value);
  return { url: url.href, ...tags };
}

const counters = [
  'views', 'likes', 'comments', 'replies', 'posts', 'shares', 'reposts', 'quotes',
  'bookmarks', 'favorites', 'coins', 'danmaku', 'upvotes',
];

function count(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

export function delta(input) {
  fields(input, ['before', 'after']);
  const { before, after } = input;
  if (typeof before?.url !== 'string' || before.url !== after?.url ||
      !before.url.startsWith('https://') || before.id !== after.id || before.bvid !== after.bvid ||
      (!before.id && !before.bvid)) {
    throw new Error('Provide two snapshots of the same post or video, oldest first.');
  }
  const change = {};
  for (const key of counters) {
    if (key in before || key in after) {
      change[key] = count(before[key]) && count(after[key]) ? after[key] - before[key] : null;
    }
  }
  if (!Object.values(change).some(Number.isSafeInteger)) throw new Error('No comparable exact counters.');
  return { url: before.url, change };
}

function totals(visits, conversions) {
  if (!count(visits) || !count(conversions) || conversions > visits) {
    throw new Error('Expected non-negative visit counts with at most one conversion per visit.');
  }
  const conversionRatePct = visits ? Number((conversions / visits * 100).toFixed(2)) : null;
  return { visits, conversions, conversionRatePct };
}

export function report(input) {
  fields(input, ['campaign', 'channels']);
  const campaign = label(input.campaign, 'campaign');
  if (!Array.isArray(input.channels) || !input.channels.length) throw new Error('Provide channel data.');
  const seen = new Set();
  let visits = 0;
  let conversions = 0;
  const channels = input.channels.map(row => {
    fields(row, ['source', 'visits', 'conversions']);
    const source = label(row.source, 'source');
    if (seen.has(source)) throw new Error('Combine duplicate sources before comparing channels.');
    seen.add(source);
    const metrics = totals(row.visits, row.conversions);
    visits += row.visits;
    conversions += row.conversions;
    return { source, ...metrics };
  });
  channels.sort((a, b) => b.conversions - a.conversions || b.visits - a.visits);
  return { campaign, totals: totals(visits, conversions), channels };
}
