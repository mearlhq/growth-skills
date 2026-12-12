import assert from 'node:assert/strict';
import register from '../skills/growth-skills/scripts/main.mjs';

export function plugin(body, status = 200, withCookies = false) {
  const commands = {};
  const calls = [];
  register({
    command(signature, handler) {
      const [name] = signature.split(' ');
      assert.equal(commands[name], undefined);
      commands[name] = handler;
    },
    async invoke(action, payload) {
      assert.equal(action, 'send_request');
      assert.equal(payload.withCookies, withCookies);
      assert.equal(new URL(payload.url).protocol, 'https:');
      calls.push(payload);
      return { status, body };
    },
  });
  assert.equal(calls.length, 0, 'registration must stay offline');
  return { ...commands, calls };
}
