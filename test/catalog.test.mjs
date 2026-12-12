import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { sep } from 'node:path';
import register, { name } from '../skills/growth-skills/scripts/main.mjs';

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

test('all commands are documented and each platform has one row in each index', async () => {
  const commands = new Set();
  register({
    command(signature, handler) {
      const [key] = signature.split(' ');
      assert.equal(typeof handler, 'function');
      assert.ok(!commands.has(key), 'duplicate command ' + key);
      commands.add(key);
    },
  });
  const references = (await readdir(new URL('references/', skill))).filter(file => file.endsWith('.md'));
  const platforms = references.filter(file => file !== 'campaign.md');
  const index = await read(new URL('SKILL.md', skill));
  const readmes = await Promise.all(['README.md', 'README.en.md'].map(path => read(new URL(path, root))));
  for (const text of [index, ...readmes]) {
    const rows = text.split('\n').filter(line => line.startsWith('| ['));
    assert.ok(text.includes('references/campaign.md)'));
    assert.equal(rows.length, platforms.length);
    for (const ref of platforms) {
      assert.equal(rows.filter(row => row.includes('references/' + ref + ')')).length, 1, ref);
    }
  }
  const documented = new Set();
  for (const ref of references) {
    const text = await read(new URL('references/' + ref, skill));
    const examples = [...text.matchAll(/mearl growth ([a-z][a-z0-9-]*)/g)];
    assert.ok(examples.length, 'no examples in ' + ref);
    for (const [, command] of examples) {
      assert.ok(command.startsWith(ref.slice(0, -3) + '-'), command);
      for (const guide of [index, ...readmes]) {
        assert.ok(guide.includes('`' + command + '`'), command);
      }
      documented.add(command);
    }
  }
  assert.deepEqual(documented, commands);
});
