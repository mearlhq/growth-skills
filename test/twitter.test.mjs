import test from 'node:test';
import assert from 'node:assert/strict';
import register from '../skills/twitter/scripts/main.mjs';
import { plugin } from '../test-support/fake-host.mjs';

const post = '9007199254740993';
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
  const api = plugin(register, page(tweet));
  const result = await api.stats({ post: 'https://twitter.com/example/status/' + post + '?s=20' });
  assert.equal(api.calls[0].url, 'https://x.com/i/status/' + post);
  assert.deepEqual(result, {
    id: post, url: api.calls[0].url, likes: 3, replies: 0, quotes: 1, reposts: 5, bookmarks: 4, views: 1200,
  });
  const old = plugin(register, page({ ...tweet, views: {} }));
  assert.equal((await old.stats({ post })).views, null);
});

test('X rejects unrelated posts, login pages and imprecise input', async () => {
  const api = plugin(register, page(tweet));
  await assert.rejects(api.stats({ post: Number(post) }), /string/);
  await assert.rejects(api.stats({ post: 'https://example.org/x.com/a/status/1' }), /link/);
  assert.equal(api.calls.length, 0);
  await assert.rejects(api.stats({ post: '9' }), /mismatched/);
  await assert.rejects(plugin(register, '<html>login</html>').stats({ post }), /unavailable/);
  await assert.rejects(plugin(register, page({ ...tweet, counts: {}, views: {} })).stats({ post }), /metrics/);
});

test('oEmbed verifies the post ID and returns no HTML', async () => {
  const data = { url: 'https://x.com/example/status/' + post, type: 'rich', html: '<blockquote>Sample</blockquote>' };
  const api = plugin(register, data);
  assert.deepEqual(await api.embed({ post }), { id: post, url: data.url, author: 'example', embeddable: true });
  assert.equal(api.calls[0].url, 'https://publish.twitter.com/oembed');
  await assert.rejects(api.embed({ post: '9' }), /matching/);
  await assert.rejects(plugin(register, null, 429).embed({ post }), /rate limit/);
});
