import test from 'node:test';
import assert from 'node:assert/strict';
import { plugin } from '../test-support/fake-host.mjs';

const topic = {
  id: 42, title: 'Example', created_at: '2025-01-01T00:00:00Z', visible: true,
  posts_count: 10, reply_count: 2, like_count: 5, views: 34, post_stream: { posts: [] },
};

test('topic distinguishes topic ID from post position and keeps the post total', async () => {
  for (const value of [42, '42', 'https://linux.do/t/42/9', 'https://linux.do/t/topic/42/9?u=demo']) {
    const api = plugin(topic);
    const row = await api['linux-do']({ operation: 'topic', topic: value });
    assert.equal(api.calls[0].url, 'https://linux.do/t/42.json');
    assert.deepEqual(row, {
      id: 42, title: 'Example', createdAt: topic.created_at, url: 'https://linux.do/t/42',
      posts: 10, views: 34, likes: 5,
    });
  }
});

test('feed respects view selection, API ordering and empty batches', async () => {
  const api = plugin({ topic_list: { topics: [topic, { ...topic, id: 17 }] } });
  assert.deepEqual((await api['linux-do']({ operation: 'feed', view: 'hot' })).items.map(t => t.id), [42, 17]);
  assert.equal(api.calls[0].url, 'https://linux.do/hot.json');
  assert.deepEqual(await plugin({ topic_list: { topics: [] } })['linux-do']({ operation: 'feed' }), { view: 'latest', items: [] });
});

test('hidden, unrelated and failed topics do not become empty results', async () => {
  const api = plugin(topic);
  await assert.rejects(api['linux-do']({ operation: 'feed', view: '../private' }), /latest or hot/);
  await assert.rejects(api['linux-do']({ operation: 'topic', topic: 'https://linux.do.example/t/42' }), /topic ID/);
  assert.equal(api.calls.length, 0);
  await assert.rejects(api['linux-do']({ operation: 'topic', topic: 7 }), /different/);
  await assert.rejects(plugin({ ...topic, visible: false })['linux-do']({ operation: 'topic', topic: 42 }), /hidden/);
  await assert.rejects(plugin('<html>', 429)['linux-do']({ operation: 'feed' }), /rate limit/);
  await assert.rejects(plugin({ errors: ['private'] })['linux-do']({ operation: 'feed' }), /unavailable/);
});
