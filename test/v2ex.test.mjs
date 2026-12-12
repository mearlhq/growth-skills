import assert from 'node:assert/strict';
import test from 'node:test';
import register from '../skills/v2ex/scripts/main.mjs';

const topic = {
  id: 42, node: { name: 'create' }, title: 'Sample project', replies: 0,
  created: 1704067200, deleted: 0, content: 'Omit body', member: { username: 'example' },
};

function plugin(body = [topic], status = 200) {
  const commands = {};
  const calls = [];
  register({
    command(signature, run) {
      commands[signature.split(' ')[0]] = run;
    },
    async invoke(action, payload) {
      calls.push({ action, payload });
      return { body, status };
    },
  });
  assert.equal(calls.length, 0, 'registration must be offline');
  return { ...commands, calls };
}

test('IDs and links use the same cookie-free lookup and omit personal data', async () => {
  for (const input of [42, '42', 'https://www.v2ex.com/t/42?p=2#reply4', 'https://v2ex.com/t/42/']) {
    const api = plugin();
    assert.deepEqual(await api.topic({ topic: input }), {
      id: 42, title: 'Sample project', url: 'https://www.v2ex.com/t/42',
      node: 'create', replies: 0, createdAt: '2024-01-01T00:00:00.000Z',
    });
    assert.deepEqual(api.calls, [{
      action: 'send_request',
      payload: {
        url: 'https://www.v2ex.com/api/topics/show.json',
        method: 'GET', params: { id: '42' }, withCookies: false, responseType: 'auto',
      },
    }]);
  }
});

test('invalid targets and unexpected options fail before any request', async () => {
  const api = plugin();
  for (const value of [0, -1, 1.5, '9007199254740992', ['42'], '42?x', 'https://v2ex.com.example.org/t/42']) {
    await assert.rejects(api.topic({ topic: value }), /positive topic ID/);
  }
  await assert.rejects(api.topic({ topic: 42, other: 1 }), /only/);
  await assert.rejects(api.node({ node: 'create&page=2' }), /node name/);
  assert.equal(api.calls.length, 0);
});

test('a node query preserves API order and excludes deleted topics', async () => {
  const api = plugin([topic, { ...topic, deleted: 1, id: 41 }, { ...topic, id: 40, replies: 8 }]);
  const result = await api.node({ node: 'create' });
  assert.equal(result.node, 'create');
  assert.deepEqual(result.items.map(item => item.id), [42, 40]);
  assert.equal(api.calls.length, 1);
  assert.deepEqual(api.calls[0].payload.params, { node_name: 'create' });
  assert.equal(api.calls[0].payload.withCookies, false);
});

test('empty node, missing topic and zero replies have distinct results', async () => {
  assert.deepEqual(await plugin([]).node({ node: 'create' }), { node: 'create', items: [] });
  await assert.rejects(plugin([]).topic({ topic: 42 }), /unavailable/);
  await assert.rejects(plugin([{ ...topic, deleted: 1 }]).topic({ topic: 42 }), /unavailable/);
  assert.equal((await plugin().topic({ topic: 42 })).replies, 0);
});

test('mismatched targets and malformed responses fail closed', async () => {
  await assert.rejects(plugin().topic({ topic: 43 }), /different topic/);
  await assert.rejects(plugin().node({ node: 'other' }), /another node/);
  for (const changes of [{ replies: -1 }, { created: null }, { node: {} }, { title: null }]) {
    await assert.rejects(plugin([{ ...topic, ...changes }]).topic({ topic: 42 }), /Invalid/);
  }
});

test('HTTP and protocol errors do not leak response bodies or trigger retries', async () => {
  for (const [status, reason] of [[403, /denied/], [404, /find/], [429, /rate limit/], [503, /503/], [200, /topic list/]]) {
    const api = plugin('<html>private response</html>', status);
    await assert.rejects(api.topic({ topic: 42 }), error => {
      assert.match(error.message, reason);
      assert.doesNotMatch(error.message, /private response/);
      return true;
    });
    assert.equal(api.calls.length, 1);
  }
});
