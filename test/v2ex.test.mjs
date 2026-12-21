import assert from 'node:assert/strict';
import test from 'node:test';
import { plugin } from '../test-support/fake-host.mjs';

const topic = {
  id: 42, node: { name: 'create' }, title: 'Sample project', replies: 0,
  created: 1704067200, deleted: 0, content: 'Omit body', member: { username: 'example' },
};

test('IDs and links use the same cookie-free lookup and omit personal data', async () => {
  for (const input of [42, '42', 'https://www.v2ex.com/t/42?p=2#reply4', 'https://v2ex.com/t/42/']) {
    const api = plugin([topic]);
    assert.deepEqual(await api.v2ex({ operation: 'topic', topic: input }), {
      id: 42, title: 'Sample project', url: 'https://www.v2ex.com/t/42',
      node: 'create', replies: 0, createdAt: '2024-01-01T00:00:00.000Z',
    });
    assert.deepEqual(api.calls, [{
      url: 'https://www.v2ex.com/api/topics/show.json',
      method: 'GET', params: { id: '42' }, withCookies: false, responseType: 'auto',
    }]);
  }
});

test('invalid targets and unexpected options fail before any request', async () => {
  const api = plugin([topic]);
  for (const value of [0, -1, 1.5, '9007199254740992', ['42'], '42?x', 'https://v2ex.com.example.org/t/42']) {
    await assert.rejects(api.v2ex({ operation: 'topic', topic: value }), /positive topic ID/);
  }
  await assert.rejects(api.v2ex({ operation: 'topic', topic: 42, other: 1 }), /only/);
  await assert.rejects(api.v2ex({ operation: 'node', node: 'create&page=2' }), /node name/);
  assert.equal(api.calls.length, 0);
});

test('a node query preserves API order and excludes deleted topics', async () => {
  const api = plugin([topic, { ...topic, deleted: 1, id: 41 }, { ...topic, id: 40, replies: 8 }]);
  const result = await api.v2ex({ operation: 'node', node: 'create' });
  assert.equal(result.node, 'create');
  assert.deepEqual(result.items.map(item => item.id), [42, 40]);
  assert.equal(api.calls.length, 1);
  assert.deepEqual(api.calls[0].params, { node_name: 'create' });
  assert.equal(api.calls[0].withCookies, false);
});

test('empty node, missing topic and zero replies have distinct results', async () => {
  assert.deepEqual(await plugin([]).v2ex({ operation: 'node', node: 'create' }), { node: 'create', items: [] });
  await assert.rejects(plugin([]).v2ex({ operation: 'topic', topic: 42 }), /unavailable/);
  await assert.rejects(plugin([{ ...topic, deleted: 1 }]).v2ex({ operation: 'topic', topic: 42 }), /unavailable/);
  assert.equal((await plugin([topic]).v2ex({ operation: 'topic', topic: 42 })).replies, 0);
});

test('mismatched targets and malformed responses fail closed', async () => {
  await assert.rejects(plugin([topic]).v2ex({ operation: 'topic', topic: 43 }), /different topic/);
  await assert.rejects(plugin([topic]).v2ex({ operation: 'node', node: 'other' }), /another node/);
  for (const changes of [{ replies: -1 }, { created: null }, { node: {} }, { title: null }]) {
    await assert.rejects(plugin([{ ...topic, ...changes }]).v2ex({ operation: 'topic', topic: 42 }), /Invalid/);
  }
});

test('HTTP and protocol errors do not leak response bodies or trigger retries', async () => {
  for (const [status, reason] of [[403, /denied/], [404, /find/], [429, /rate limit/], [503, /503/], [200, /topic list/]]) {
    const api = plugin('<html>private response</html>', status);
    await assert.rejects(api.v2ex({ operation: 'topic', topic: 42 }), error => {
      assert.match(error.message, reason);
      assert.doesNotMatch(error.message, /private response/);
      return true;
    });
    assert.equal(api.calls.length, 1);
  }
});
