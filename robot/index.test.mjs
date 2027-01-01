import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { build, entry, read } from './index.mjs';

let root;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'gallery-')); });
afterEach(() => rmSync(root, { recursive: true, force: true }));
const file = name => join(root, name);
function pack(id, name, change = {}) {
  const zip = Buffer.from(`zip of ${id}`);
  mkdirSync(file(`packs/${id}`), { recursive: true });
  writeFileSync(file(`packs/${id}/${id}-1.zip`), zip);
  writeFileSync(file(`packs/${id}/preview-dark.png`), 'png');
  const e = { id, name, author: '@someone', version: 1, bytes: zip.length, zip: `packs/${id}/${id}-1.zip`, sha256: createHash('sha256').update(zip).digest('hex'), previews: { dark: `packs/${id}/preview-dark.png` }, license: 'CC-BY-4.0', ...change };
  writeFileSync(file(`packs/${id}/entry.json`), JSON.stringify(e));
  return e;
}

test('builds the list from every pack, by name', () => {
  const b = pack('b', 'Écureuils'), a = pack('a', 'Zèbres');
  assert.deepEqual(build(root), []);
  assert.deepEqual(JSON.parse(readFileSync(file('index.json'), 'utf8')), { gallery: 1, packs: [b, a] });
});
test('repairs a list broken by hand', () => {
  pack('a', 'A'); writeFileSync(file('index.json'), '{ "gallery": 1, "packs": [ { "id"');
  assert.deepEqual(build(root), []);
  assert.equal(JSON.parse(readFileSync(file('index.json'), 'utf8')).packs.length, 1);
});
test('leaves the list alone when a pack is wrong', () => {
  pack('a', 'A'); build(root); const before = readFileSync(file('index.json'), 'utf8');
  pack('b', 'B', { sha256: '0'.repeat(64) });
  assert.deepEqual(build(root), ['packs/b: sha256 is not that of the .zip']);
  assert.equal(readFileSync(file('index.json'), 'utf8'), before);
});
test('says what is wrong with an entry', () => {
  mkdirSync(file('packs/none'), { recursive: true });
  pack('broken', 'B'); writeFileSync(file('packs/broken/entry.json'), '{');
  pack('other', 'O', { id: 'a' }); pack('out', 'O', { zip: '../x.zip' }); pack('by', 'B', { author: 'nobody' });
  assert.deepEqual(read(root).problems, ['packs/broken: entry.json is not valid JSON', 'packs/by: author is not a GitHub account', 'packs/none: no entry.json', 'packs/other: entry.json names another pack: a', 'packs/out: zip is not packs/out/out-1.zip']);
});
test('takes a pack\'s line out of the list', () => {
  const a = pack('a', 'A'); rmSync(file('packs/a/entry.json'));
  writeFileSync(file('index.json'), JSON.stringify({ gallery: 1, packs: [a] }));
  entry(root, 'a');
  assert.deepEqual(read(root), { packs: [a], problems: [] });
  assert.throws(() => entry(root, '../a')); assert.throws(() => entry(root, 'b'));
});
