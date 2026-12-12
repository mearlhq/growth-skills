function argument(input, key) {
  if (Object.keys(input).length !== 1 || !Object.hasOwn(input, key)) {
    throw new Error('Expected only the ' + key + ' argument.');
  }
  return input[key];
}

function topicId(value) {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return value;
  if (typeof value === 'string') {
    const match = /^https?:\/\/(?:www\.)?v2ex\.com\/t\/([1-9]\d*)\/?(?:[?#].*)?$/i.exec(value);
    const id = match?.[1] ?? value;
    if (/^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id))) return Number(id);
  }
  throw new Error('Expected a positive topic ID or a https://www.v2ex.com/t/... URL.');
}

async function requestTopics(app, params) {
  const { status, body } = await app.invoke('send_request', {
    url: 'https://www.v2ex.com/api/topics/show.json',
    method: 'GET',
    params,
    withCookies: false,
    responseType: 'auto',
  });
  if (status === 429) throw new Error('V2EX rate limit reached. Try again later.');
  if (status === 401 || status === 403) throw new Error('V2EX denied public access.');
  if (status === 404) throw new Error('V2EX could not find that topic or node.');
  if (status !== 200) throw new Error('V2EX request failed (HTTP ' + status + ').');
  if (!Array.isArray(body)) throw new Error('Expected a V2EX topic list. Check public API access.');
  return body;
}

function summarize(topic) {
  if (!Number.isSafeInteger(topic?.id) || topic.id <= 0 ||
      typeof topic.title !== 'string' || typeof topic.node?.name !== 'string' ||
      !Number.isSafeInteger(topic.replies) || topic.replies < 0 ||
      !Number.isSafeInteger(topic.created) || !Number.isFinite(new Date(topic.created * 1000).getTime())) {
    throw new Error('Invalid V2EX topic data.');
  }
  return {
    id: topic.id,
    url: 'https://www.v2ex.com/t/' + topic.id,
    title: topic.title,
    node: topic.node.name,
    replies: topic.replies,
    createdAt: new Date(topic.created * 1000).toISOString(),
  };
}

export async function readTopic(app, input) {
  const id = topicId(argument(input, 'topic'));
  const topics = await requestTopics(app, { id: String(id) });
  if (!topics.length || topics[0]?.deleted) throw new Error('V2EX topic unavailable.');
  if (topics.length !== 1 || topics[0]?.id !== id) throw new Error('V2EX returned a different topic.');
  return summarize(topics[0]);
}

export async function readNode(app, input) {
  const node = argument(input, 'node');
  if (typeof node !== 'string' || !/^[a-z0-9]+$/i.test(node)) {
    throw new Error('Expected a V2EX node name such as create.');
  }
  const topics = await requestTopics(app, { node_name: node });
  const items = topics.filter(topic => !topic?.deleted).map(summarize);
  if (items.some(item => item.node.toLowerCase() !== node.toLowerCase())) {
    throw new Error('V2EX returned topics from another node.');
  }
  return { node, items };
}
