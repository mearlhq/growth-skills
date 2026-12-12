const origin = 'https://linux.do';

async function get(app, path) {
  const { status, body } = await app.invoke('send_request', {
    method: 'GET', url: origin + path, responseType: 'auto', withCookies: false,
  });
  if (status === 429) throw new Error('LINUX DO rate limit reached. Try again later.');
  if (status !== 200) throw new Error('LINUX DO request failed (HTTP ' + status + ').');
  if (!body || typeof body !== 'object' || body.errors) throw new Error('LINUX DO public data unavailable.');
  return body;
}

function idFrom(value) {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return value;
  if (typeof value === 'string') {
    const link = /^https?:\/\/linux\.do\/t\/(?:(?!\d+\/)[^/?#]+\/)?([1-9]\d*)(?:\/\d+)?\/?(?:[?#].*)?$/.exec(value);
    const id = link?.[1] ?? value;
    if (/^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id))) return Number(id);
  }
  throw new Error('Expected a topic ID or a linux.do/t/ link.');
}

function summarize(row) {
  if (!Number.isSafeInteger(row?.id) || row.id <= 0 || typeof row.title !== 'string' ||
      row.visible !== true || row.deleted_at || !Number.isFinite(Date.parse(row.created_at)) ||
      ![row.views, row.like_count, row.posts_count].every(n => Number.isSafeInteger(n) && n >= 0)) {
    throw new Error('Invalid or hidden LINUX DO topic.');
  }
  return {
    id: row.id, title: row.title, url: origin + '/t/' + row.id,
    createdAt: row.created_at, views: row.views, likes: row.like_count, posts: row.posts_count,
  };
}

export async function topic(app, input) {
  if (Object.keys(input).length !== 1) throw new Error('Expected only topic.');
  const id = idFrom(input.topic);
  const row = await get(app, '/t/' + id + '.json');
  if (row.id !== id) throw new Error('LINUX DO returned a different topic.');
  return summarize(row);
}

export async function feed(app, input) {
  const { view = 'latest', ...extra } = input;
  if (Object.keys(extra).length || !['latest', 'hot'].includes(view)) {
    throw new Error('Expected latest or hot.');
  }
  const data = await get(app, '/' + view + '.json');
  const rows = data.topic_list?.topics;
  if (!Array.isArray(rows)) throw new Error('Expected a LINUX DO topic list.');
  return { view, items: rows.map(summarize) };
}
