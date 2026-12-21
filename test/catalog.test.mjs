import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { sep } from 'node:path';
import register, { commandActions, name } from '../skills/growth-skills/scripts/main.mjs';
import { plugin } from '../test-support/fake-host.mjs';

const root = new URL('../', import.meta.url);
const skill = new URL('skills/growth-skills/', root);
const read = url => readFile(url, 'utf8');

test('one installable Skill and one Mearl entry cover all platforms', async () => {
  const paths = await readdir(new URL('skills/', root), { recursive: true });
  const files = paths.map(path => path.split(sep).join('/'));
  assert.ok(!(await readdir(root)).includes('SKILL.md'));
  assert.deepEqual(files.filter(file => file.endsWith('SKILL.md')), ['growth-skills/SKILL.md']);
  assert.deepEqual(files.filter(file => /scripts\/main\.(mjs|py)$/.test(file)), ['growth-skills/scripts/main.mjs']);
  assert.match(await read(new URL('SKILL.md', skill)), /^name: growth-skills$/m);
  assert.equal(name, 'growth');
});

test('one command per site plus campaign, with all actions documented', async () => {
  const commands = new Set();
  register({
    command(signature, handler) {
      const [key, ...rest] = signature.split(' ');
      assert.equal(typeof handler, 'function');
      assert.deepEqual(rest, ['<action>', '[args...]'], 'expected unified signature for ' + key);
      assert.ok(!commands.has(key), 'duplicate command ' + key);
      commands.add(key);
    },
  });
  const references = (await readdir(new URL('references/', skill))).filter(file => file.endsWith('.md'));
  const expectedCommands = new Set(references.map(file => file.slice(0, -3)));
  assert.deepEqual(commands, expectedCommands);
  assert.deepEqual(new Set(Object.keys(commandActions)), commands);

  const platforms = references.filter(file => file !== 'campaign.md');
  const index = await read(new URL('SKILL.md', skill));
  const readmes = await Promise.all(['README.md', 'README.en.md'].map(path => read(new URL(path, root))));
  for (const text of [index, ...readmes]) {
    const rows = text.split('\n').filter(line => line.startsWith('| ['));
    assert.ok(text.includes('references/campaign.md)'));
    assert.equal(rows.length, platforms.length);
    for (const ref of platforms) {
      const cmd = ref.slice(0, -3);
      const matching = rows.filter(row => row.includes('references/' + ref + ')'));
      assert.equal(matching.length, 1, ref);
      assert.ok(matching[0].includes('`' + cmd + '`'), cmd);
    }
  }
  for (const ref of references) {
    const cmd = ref.slice(0, -3);
    const text = await read(new URL('references/' + ref, skill));
    const cliMatches = [...text.matchAll(new RegExp(`mearl growth ${cmd} ([a-z][a-z0-9-]*)`, 'g'))];
    const jsonMatches = [...text.matchAll(new RegExp(`"command":"${cmd}","input":\\{"action":"([a-z][a-z0-9-]*)"`, 'g'))];
    const documented = new Set([...cliMatches.map(m => m[1]), ...jsonMatches.map(m => m[1])]);
    assert.deepEqual(documented, new Set(commandActions[cmd]), 'actions documented in ' + ref);
    for (const action of commandActions[cmd]) {
      for (const guide of [index, ...readmes]) {
        assert.ok(guide.includes('`' + action + '`') || guide.includes('`' + cmd + ' ' + action + '`'), `${cmd} ${action}`);
      }
    }
  }
});

test('command dispatcher maps positional args and rejects invalid actions or duplicate args', () => {
  const api = plugin();
  const res = api.campaign({
    action: 'link',
    args: ['https://example.org/try', 'juejin', 'spring-launch', 'community', 'tutorial'],
  });
  assert.equal(new URL(res.url).searchParams.get('utm_content'), 'tutorial');

  const mixed = api.campaign({
    action: 'link',
    args: ['https://example.org/try', 'juejin', 'spring-launch'],
    content: 'demo',
  });
  assert.equal(new URL(mixed.url).searchParams.get('utm_content'), 'demo');

  assert.throws(() => api.v2ex({ action: 'unknown' }), /Unknown v2ex action/);
  assert.throws(() => api.v2ex({ action: 'node', args: ['create', 'extra'] }), /Too many positional/);
  assert.throws(() => api.v2ex({ action: 'node', args: ['create'], node: 'other' }), /Duplicate argument: node/);
  assert.throws(() => api.campaign({ action: 'report', args: ['unexpected'] }), /Too many positional/);
  assert.throws(() => api.v2ex(null), /input object/);
});
