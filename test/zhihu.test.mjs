import test from 'node:test';
import assert from 'node:assert/strict';
import register from '../skills/growth-skills/scripts/main.mjs';

function articleHost() {
  const api = {};
  const article = { url: 'https://zhuanlan.zhihu.com/p/1234567890123456789',
    title: 'Example article', author: 'Example author', hasText: true, imageCount: 1, votes: '赞同 0' };
  const draft = { url: article.url + '/edit', title: article.title, account: article.author,
    images: ['image'], links: [], topics: ['Topic'], blocks: [['DIV', 'Paragraph']], declaration: 'Example' };
  const actions = [];
  let loaded = false;
  register({
    command(signature, handler) { api[signature.split(' ')[0]] = handler; },
    async invoke(action, args) {
      actions.push(action);
      assert.equal(args.tabId, 7);
      if (action === 'page_eval') return { result: loaded ? article : draft };
      if (action === 'page_click') {
        assert.equal(args.text, '发布');
        return { action: { success: true } };
      }
      if (action === 'page_wait') {
        if (api.timeout) throw new Error('timeout');
        loaded = true;
        return { matched: true };
      }
      throw new Error(action);
    },
  });
  return { api, actions, draft, article, async prepare() {
    const { url, account, revision } = await api.zhihu({ operation: 'review', tabId: '7' });
    return { operation: 'publish', url, account, revision, tabId: 7 };
  } };
}

test('article review fails closed on changed draft, cover, declaration or identity', async () => {
  for (const change of [{ account: 'Other' }, { url: 'https://zhuanlan.zhihu.com/p/8/edit' },
    { cover: 'different' }, { declaration: 'Changed' }, { blocks: [['DIV', 'Edited']] }]) {
    const { api, prepare, draft, actions } = articleHost();
    const input = await prepare();
    Object.assign(draft, change);
    await assert.rejects(api.zhihu(input), /changed/);
    assert.deepEqual(actions, ['page_eval', 'page_eval']);
  }
});

test('article publication waits for navigation, checks the permalink and allows read-only verification', async () => {
  const { api, article, prepare, actions } = articleHost();
  assert.deepEqual(await api.zhihu(await prepare()), { url: article.url, status: 'visible-to-account' });
  assert.deepEqual(actions, ['page_eval', 'page_eval', 'page_click', 'page_wait', 'page_eval']);
  const post = await api.zhihu({ operation: 'article', tabId: '7' });
  assert.equal(post.id, '1234567890123456789');
  assert.equal(post.upvotes, 0);
  assert.equal(post.comments, null);
  assert.equal(post.imageCount, 1);
});

test('a preview, wrong author, failed readback or timeout cannot trigger another publication', async () => {
  for (const change of [{ author: 'Other' }, { hasText: false },
    { url: 'https://zhuanlan.zhihu.com/p/1234567890123456789/preview' }, { timeout: true }]) {
    const { api, prepare, article, actions } = articleHost();
    Object.assign(article, change);
    api.timeout = change.timeout;
    await assert.rejects(api.zhihu(await prepare()), /unconfirmed/);
    assert.equal(actions.filter(a => a === 'page_click').length, 1);
  }
});

const url = 'https://www.zhihu.com/question/123/answer/9876543210123456789';
const root = '/api/v4/comment_v5/answers/9876543210123456789/';
const input = { tabId: 17, url, account: 'Demo Profile', author: 'Writer', text: 'A sample comment.' };

function host(options = {}) {
  const commands = {};
  const clicks = [];
  const page = { url, author: input.author, account: input.account, title: 'Demo question',
    matched: true, trigger: '42 条评论', votes: '赞同 19', saved: '7', ...options.page };
  register({
    command(signature, handler) { commands[signature.split(' ')[0]] = handler; },
    async invoke(action, args) {
      assert.equal(args.tabId, 17);
      switch (action) {
        case 'tab_checkpoint': return { cursor: 'boundary' };
        case 'page_wait': return { matched: true };
        case 'page_eval':
          if (!args.args) return { result: page };
          if (args.observe) return { action: { data: { result: !options.occupied } } };
          return { result: args.args[1] === false ? !options.stale : !options.missing };
        case 'page_click':
          clicks.push(args.text);
          if (args.text === '发布' && options.timeout) throw new Error('sensitive response');
          return { action: { success: true } };
        case 'get_requests':
          assert.equal(args.after, 'boundary');
          if (!args.includeBody) {
            return { requests: [{ apiName: root + 'root_comment', status: options.denied ? 403 : 200 }] };
          }
          return { requests: [{ method: 'POST', apiName: root + 'comment', status: options.status ?? 200,
            responseBody: { id: '98765', author: { name: input.account }, is_author: true,
              is_delete: false, reply_comment_id: '0', content: '<p>A sample comment.</p>', ...options.receipt } }] };
        default: throw new Error(action);
      }
    },
  });
  return { ...commands, clicks };
}

test('read only the requested answer and keep large IDs and unavailable counters intact', async () => {
  const api = host();
  const result = await api.zhihu({ operation: 'answer', tabId: '17' });
  assert.deepEqual(result, { id: '9876543210123456789', title: 'Demo question', author: input.author,
    url, account: input.account, upvotes: 19, favorites: 7, comments: 42 });
  assert.deepEqual(api.clicks, []);
  const after = await host({ page: { trigger: '收起评论', panelCount: '43 条评论', saved: '收藏',
    votes: '赞同 1.2 万' } }).zhihu({ operation: 'answer', tabId: 17 });
  assert.deepEqual(api.campaign({ operation: 'delta', before: result, after }).change,
    { comments: 1, favorites: null, upvotes: null });
  await assert.rejects(host({ page: { matched: false } }).zhihu({ operation: 'answer', tabId: 17 }), /canonical/);
  await assert.rejects(api.zhihu({ operation: 'answer', tabId: 'xyz' }), /tabId/);
});

test('wrong account, target, editor state and ambiguous text block submission', async () => {
  for (const change of [{ author: 'Another' }, { url: url + '0' }, { account: '' },
    { text: '<p>bad</p>' }, { account: 'Someone else' }, { text: 'a\nb' }, { extra: true }]) {
    const api = host();
    await assert.rejects(api.zhihu({ operation: 'comment', ...input, ...change }));
    assert.deepEqual(api.clicks, []);
  }
  for (const options of [{ denied: true }, { occupied: true }, { stale: true }, { page: { editor: true } }]) {
    const api = host(options);
    await assert.rejects(api.zhihu({ operation: 'comment', ...input }));
    assert.ok(!api.clicks.includes('发布'));
  }
});

test('one top-level comment checks receipt and visibility, with distinct moderation state', async () => {
  const api = host();
  assert.deepEqual(await api.zhihu({ operation: 'comment', ...input }), { url, commentId: '98765', status: 'visible-to-account' });
  assert.deepEqual(api.clicks, ['42 条评论', '发布']);
  const pending = await host({ receipt: { reviewing: true } }).zhihu({ operation: 'comment', ...input });
  assert.equal(pending.status, 'pending-or-collapsed');
});

test('a rejected, timed out, mismatched or unverified comment never triggers a retry', async () => {
  for (const options of [{ timeout: true }, { status: 403 }, { status: 429 }, { missing: true },
    { receipt: { author: { name: 'other' } } }, { receipt: { reply_comment_id: '2' } },
    { receipt: { content: 'other' } }, { receipt: { is_delete: true } }]) {
    const api = host(options);
    await assert.rejects(api.zhihu({ operation: 'comment', ...input }), error => {
      assert.match(error.message, /unconfirmed/);
      assert.doesNotMatch(error.message, /sensitive/);
      return true;
    });
    assert.deepEqual(api.clicks, ['42 条评论', '发布']);
  }
});
