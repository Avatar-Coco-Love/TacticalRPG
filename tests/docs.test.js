// § docs: every doc stays small (CLAUDE.md "Keeping context small"), and the
// version in src/version.js matches the top of CHANGELOG.md (D-007).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION } from '../src/version.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const KB = 1024;
const CAPS = { 'docs/PROGRESS.md': 4 * KB };
const CAP = 8 * KB;

const mdIn = (dir) => readdirSync(join(ROOT, dir))
  .filter((f) => f.endsWith('.md'))
  .map((f) => (dir === '.' ? f : `${dir}/${f}`));

test('every doc is under its cap: 8 KB, docs/PROGRESS.md 4 KB', () => {
  const files = [...mdIn('.'), ...mdIn('docs')];
  assert.ok(files.includes('CLAUDE.md') && files.includes('docs/PROGRESS.md'));
  for (const f of files) {
    const size = statSync(join(ROOT, f)).size;
    const cap = CAPS[f] ?? CAP;
    assert.ok(size <= cap, `${f} is ${(size / KB).toFixed(1)} KB, over ${cap / KB} KB: split it or archive old parts`);
  }
});

test('src/version.js VERSION is the top entry of CHANGELOG.md', () => {
  const text = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8');
  const top = text.match(/^## (\d+\.\d+\.\d+)/m);
  assert.ok(top, 'CHANGELOG.md has no "## x.y.z" entry');
  assert.equal(top[1], VERSION, `CHANGELOG.md starts with ${top[1]}, but src/version.js says ${VERSION}`);
});
