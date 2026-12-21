import test from 'node:test';
import assert from 'node:assert/strict';
import { plugin } from '../test-support/fake-host.mjs';

const bvid = 'BV1234567890';
const data = { bvid, title: 'Demo', pubdate: 1704067200, stat: {
  view: 12, like: 4, reply: 0, danmaku: 1, favorite: 2, share: 3, coin: 5,
} };

test('video maps counters and strips all URL parameters', async () => {
  const api = plugin({ code: 0, data });
  const result = await api.bilibili({ operation: 'video', video: 'https://www.bilibili.com/video/' + bvid + '/?p=2' });
  assert.deepEqual(api.calls, [{
    url: 'https://api.bilibili.com/x/web-interface/view', method: 'GET',
    withCookies: false, responseType: 'auto', params: { bvid },
  }]);
  assert.deepEqual(result, {
    bvid, url: 'https://www.bilibili.com/video/' + bvid, title: 'Demo', createdAt: '2024-01-01T00:00:00.000Z',
    views: 12, likes: 4, comments: 0, danmaku: 1, favorites: 2, shares: 3, coins: 5,
  });
});

test('video handles missing stats and rejects bad input, challenges and mismatches', async () => {
  const partial = plugin({ code: 0, data: { ...data, stat: { view: '--', like: 0 } } });
  await assert.rejects(partial.bilibili({ operation: 'video', video: 'https://other.example/video/' + bvid }), /BV ID/);
  assert.equal(partial.calls.length, 0);
  assert.equal((await partial.bilibili({ operation: 'video', video: bvid })).views, null);
  const read = body => plugin(body).bilibili({ operation: 'video', video: bvid });
  await assert.rejects(read({ code: -352 }), /verification/);
  await assert.rejects(read({ code: 0, data: { ...data, bvid: 'other' } }), /mismatched/);
  await assert.rejects(read({ code: 0, data: { ...data, stat: {} } }), /metrics/);
});
