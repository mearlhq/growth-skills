import test from 'node:test';
import assert from 'node:assert/strict';
import { plugin } from '../test-support/fake-host.mjs';

const author = '9007199254740993';
const id = '9007199254740997';
const article = {
  article_id: id,
  article_info: { article_id: id, user_id: author, title: 'Example', view_count: 10, digg_count: 0, collect_count: 2, comment_count: 3 },
};
const page = { err_no: 0, data: [article], has_more: true, cursor: '10' };

test('Juejin preserves large IDs, uses a read-only query and passes through the cursor', async () => {
  const api = plugin(page);
  const result = await api.juejin({ operation: 'articles', user: 'https://juejin.cn/user/' + author + '/posts' });
  assert.equal(api.calls[0].url, 'https://api.juejin.cn/content_api/v1/article/query_list');
  assert.equal(api.calls[0].method, 'POST');
  assert.deepEqual(api.calls[0].body, { user_id: author, cursor: '0', sort_type: 2 });
  assert.equal(result.nextCursor, '10');
  assert.deepEqual(result.items[0], {
    id, title: 'Example', authorUrl: 'https://juejin.cn/user/' + author, url: 'https://juejin.cn/post/' + id,
    views: 10, likes: 0, favorites: 2, comments: 3,
  });
  const empty = plugin({ err_no: 0, data: [], has_more: false });
  assert.deepEqual(await empty.juejin({ operation: 'articles', user: author, cursor: result.nextCursor }), {
    user: author, items: [], nextCursor: null,
  });
  assert.equal(empty.calls[0].body.cursor, '10');
});

test('hot checks category and distinguishes engagement from ranking', async () => {
  const entry = {
    content: { title: 'Example', content_id: id, author_id: author, category_id: '33' },
    content_counter: { view: 4, like: 3, comment_count: 2, collect: 0, hot_rank: 900 },
  };
  const api = plugin({ err_no: 0, data: [entry] });
  const { items } = await api.juejin({ operation: 'hot' });
  assert.deepEqual(api.calls[0].params, { type: 'hot', category_id: '1' });
  assert.equal(items[0].views, 4);
  assert.equal(items[0].favorites, 0);
  await assert.rejects(api.juejin({ operation: 'hot', category: '44' }), /category/);
});

test('author mismatches, bad pagination and denied responses fail', async () => {
  const api = plugin(page);
  await assert.rejects(api.juejin({ operation: 'articles', user: Number(author) }), /strings/);
  await assert.rejects(api.juejin({ operation: 'articles', user: author, cursor: 'x' }), /cursor/);
  assert.equal(api.calls.length, 0);
  await assert.rejects(api.juejin({ operation: 'articles', user: '7' }), /author/);
  await assert.rejects(api.juejin({ operation: 'articles', user: author, cursor: '10' }), /pagination/);
  await assert.rejects(plugin({ err_no: 403 }).juejin({ operation: 'hot' }), /denied/);
});
