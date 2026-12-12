import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

test('each installable Skill appears exactly once in both platform tables', async () => {
  const root = new URL('../', import.meta.url);
  const entries = await readdir(new URL('skills/', root), { withFileTypes: true });
  const skills = entries.filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  for (const file of ['README.md', 'README.en.md']) {
    const text = await readFile(new URL(file, root), 'utf8');
    const rows = text.split('\n').filter(line => line.startsWith('| ['));
    assert.equal(rows.length, skills.length);
    for (const skill of skills) {
      assert.equal(rows.filter(row => row.includes('](skills/' + skill + '/SKILL.md) | `' + skill + '` |')).length, 1);
    }
  }
  for (const skill of skills) {
    const dir = new URL('skills/' + skill + '/', root);
    const definition = await readFile(new URL('SKILL.md', dir), 'utf8');
    assert.equal(definition.match(/^name: (.+)$/m)?.[1], skill);
    const entry = await import(new URL('scripts/main.mjs', dir));
    assert.equal(entry.name, skill);
    assert.equal(typeof entry.default, 'function');
  }
});
