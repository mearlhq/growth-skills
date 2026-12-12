async function request(app, path, options) {
  const { status, body } = await app.invoke('send_request', {
    url: 'https://api.juejin.cn/content_api/v1/' + path,
    withCookies: false, responseType: 'auto', ...options,
  });
  if (status !== 200) throw new Error('Juejin request failed (HTTP ' + status + ').');
  if (body?.err_no === 403) throw new Error('Juejin denied public access.');
  if (body?.err_no !== 0 || !Array.isArray(body.data)) throw new Error('Invalid Juejin article response.');
  return body;
}

function isId(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value);
}

function summary(id, title, user, views, likes, comments, favorites) {
  if (!isId(id) || !isId(user) || typeof title !== 'string' ||
      ![views, likes, comments, favorites].every(n => Number.isSafeInteger(n) && n >= 0)) {
    throw new Error('Invalid Juejin article or counters.');
  }
  return {
    id, title, url: 'https://juejin.cn/post/' + id, authorUrl: 'https://juejin.cn/user/' + user,
    views, likes, comments, favorites,
  };
}

export async function hot(app, input) {
  const { category = '1', ...extra } = input;
  if (Object.keys(extra).length || !isId(category)) throw new Error('Expected a numeric category ID as a string.');
  const { data } = await request(app, 'content/article_rank', {
    method: 'GET', params: { category_id: category, type: 'hot' },
  });
  const items = data.map(({ content, content_counter: counts }) => {
    if (category !== '1' && content?.category_id !== category) throw new Error('Unexpected Juejin category.');
    return summary(content?.content_id, content?.title, content?.author_id,
      counts?.view, counts?.like, counts?.comment_count, counts?.collect);
  });
  return { category, items };
}

export async function articles(app, input) {
  const { user, cursor = '0', ...extra } = input;
  const match = typeof user === 'string' && /^https?:\/\/juejin\.cn\/user\/([1-9]\d*)(?:\/posts)?\/?(?:[?#].*)?$/.exec(user);
  const id = match?.[1] ?? user;
  if (Object.keys(extra).length || !isId(id) || typeof cursor !== 'string' || !/^\d+$/.test(cursor)) {
    throw new Error('Expected a Juejin user ID or profile URL and an optional numeric cursor. Use strings.');
  }
  const page = await request(app, 'article/query_list', {
    method: 'POST', body: { user_id: id, sort_type: 2, cursor },
  });
  if (typeof page.has_more !== 'boolean' || (page.has_more &&
      (typeof page.cursor !== 'string' || !/^\d+$/.test(page.cursor) || page.cursor === cursor))) {
    throw new Error('Invalid Juejin pagination.');
  }
  const items = page.data.map(({ article_info: info, article_id }) => {
    if (info?.user_id !== id || info.article_id !== article_id) throw new Error('Unexpected Juejin author or article.');
    return summary(article_id, info.title, id, info.view_count, info.digg_count, info.comment_count, info.collect_count);
  });
  return { user: id, items, nextCursor: page.has_more ? page.cursor : null };
}
