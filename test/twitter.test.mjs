import test from 'node:test';
import assert from 'node:assert/strict';
import { plugin } from '../test-support/fake-host.mjs';

const post = '9007199254740993';

test('compose returns a local review link with encoded text and intact attribution', () => {
  const api = plugin();
  const text = '试用 #Demo & feedback\nLine two';
  const url = 'https://example.org/try?utm_source=twitter&utm_campaign=v1#demo';
  const draft = api.twitter({ operation: 'compose', text, url });
  const intent = new URL(draft.composerUrl);
  assert.equal(draft.status, 'preview');
  assert.equal(intent.origin + intent.pathname, 'https://x.com/intent/tweet');
  assert.deepEqual(Object.fromEntries(intent.searchParams), { text, url });
  assert.throws(() => api.twitter({ operation: 'compose', text, url: 'data:text/plain,test' }), /destination/);
  assert.throws(() => api.twitter({ operation: 'compose', text, publish: true }), /text/);
  assert.equal(api.calls.length, 0);
});

const tweet = {
  rest_id: post, __typename: 'Tweet', counts: {
    favorite_count: 3, reply_count: 0, quote_count: 1, retweet_count: 5, bookmark_count: 4,
  }, views: { count: '1200' }, details: { full_text: 'Untrusted "quoted" content' },
};

function page(result) {
  const record = data => 'value:' + JSON.stringify(JSON.stringify({ data }));
  return '<script>' + record({ timeline: [tweet] }) + ',' +
    record({ tweet_result_by_rest_id: { result } }) + '</script>';
}

test('X selects only the requested post, with no timeline or tracking data', async () => {
  const api = plugin(page(tweet));
  const result = await api.twitter({ operation: 'stats', post: 'https://twitter.com/example/status/' + post + '?s=20' });
  assert.equal(api.calls[0].url, 'https://x.com/i/status/' + post);
  assert.deepEqual(result, {
    id: post, url: api.calls[0].url, likes: 3, replies: 0, quotes: 1, reposts: 5, bookmarks: 4, views: 1200,
  });
  const old = plugin(page({ ...tweet, views: {} }));
  assert.equal((await old.twitter({ operation: 'stats', post })).views, null);
});

test('X rejects unrelated posts, login pages and imprecise input', async () => {
  const api = plugin(page(tweet));
  await assert.rejects(api.twitter({ operation: 'stats', post: Number(post) }), /string/);
  await assert.rejects(api.twitter({ operation: 'stats', post: 'https://example.org/x.com/a/status/1' }), /link/);
  assert.equal(api.calls.length, 0);
  await assert.rejects(api.twitter({ operation: 'stats', post: '9' }), /mismatched/);
  await assert.rejects(plugin('<html>login</html>').twitter({ operation: 'stats', post }), /unavailable/);
  await assert.rejects(plugin(page({ ...tweet, counts: {}, views: {} })).twitter({ operation: 'stats', post }), /metrics/);
});

test('oEmbed verifies the post ID and returns no HTML', async () => {
  const data = { url: 'https://x.com/example/status/' + post, type: 'rich', html: '<blockquote>Sample</blockquote>' };
  const api = plugin(data);
  assert.deepEqual(await api.twitter({ operation: 'embed', post }), { id: post, url: data.url, author: 'example', embeddable: true });
  assert.equal(api.calls[0].url, 'https://publish.twitter.com/oembed');
  await assert.rejects(api.twitter({ operation: 'embed', post: '9' }), /matching/);
  await assert.rejects(plugin(null, 429).twitter({ operation: 'embed', post }), /rate limit/);
});
