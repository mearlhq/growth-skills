import test from 'node:test';
import assert from 'node:assert/strict';
import { plugin } from '../test-support/fake-host.mjs';

test('build a tagged link locally, preserving query parameters and the fragment', () => {
  const api = plugin();
  const result = api.campaign({
    operation: 'link', url: 'https://example.org/start?lang=zh#demo', source: 'juejin', campaign: '新版本', content: 'demo 1',
  });
  const url = new URL(result.url);
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    lang: 'zh', utm_source: 'juejin', utm_campaign: '新版本', utm_medium: 'social', utm_content: 'demo 1',
  });
  assert.equal(url.hash, '#demo');
  assert.equal(api.calls.length, 0);
});

test('never overwrite existing attribution or accept credentials and unsafe schemes', () => {
  const create = input => plugin().campaign({ operation: 'link', ...input });
  for (const url of ['https://example.org/?UTM_Source=a', 'https://example@example.org/', 'data:text/html,test']) {
    assert.throws(() => create({ url, source: 'a', campaign: 'new' }));
  }
});

test('post changes preserve decreases and unavailable counters', () => {
  const before = { url: 'https://example.org/p/1', id: '1', views: 120, likes: 8, replies: null };
  const after = { ...before, views: 180, likes: 7, replies: 3, bookmarks: 6 };
  const compare = input => plugin().campaign({ operation: 'delta', ...input });
  assert.deepEqual(compare({ before, after }).change, { views: 60, likes: -1, replies: null, bookmarks: null });
  assert.throws(() => compare({ before, after: { ...after, id: '2' } }), /same post/);
  assert.throws(() => compare({ before, after: { ...after, url: 'https://example.org/p/2' } }), /same post/);
  const rounded = { id: '1', url: before.url, likes: '1万+' };
  assert.throws(() => compare({ before: rounded, after: rounded }), /comparable/);
});

test('channel conversion rates use actual denominators and rank by converted visits', () => {
  const api = plugin();
  const result = api.campaign({ operation: 'report', campaign: 'launch', channels: [
    { source: 'empty', visits: 0, conversions: 0 },
    { source: 'twitter', visits: 100, conversions: 7 },
    { source: 'juejin', visits: 250, conversions: 10 },
  ] });
  assert.deepEqual(result.totals, { visits: 350, conversions: 17, conversionRatePct: 4.86 });
  assert.deepEqual(result.channels.map(row => [row.source, row.conversionRatePct]), [
    ['juejin', 4], ['twitter', 7], ['empty', null],
  ]);
  assert.equal(api.calls.length, 0);
});

test('report rejects duplicated sources, missing or impossible counts and unrelated platform data', () => {
  const report = channels => plugin().campaign({ operation: 'report', campaign: 'launch', channels });
  const row = { source: 'juejin', visits: 1, conversions: 0 };
  for (const inputs of [[], [row, row], [{ ...row, visits: -1 }], [{ ...row, conversions: 2 }],
    [{ ...row, visits: 2.3 }], [{ source: 'x', views: 2, likes: 1 }]]) {
    assert.throws(() => report(inputs));
  }
});
