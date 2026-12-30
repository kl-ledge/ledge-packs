// The gallery's list, index.json, made from one file per pack: packs/<id>/entry.json. A pull request adds or changes only its own
// pack's folder, so two packs waiting at once never meet in the same file; publish.yml writes index.json after each merge.
//   node robot/index.mjs entry <id>   takes the pack's line out of the index.json Ledge's robot wrote, into packs/<id>/entry.json
//   node robot/index.mjs check        every pack's entry matches its files (exit 1 and the reasons when not)
//   node robot/index.mjs build        checks, then writes index.json; writes nothing when a pack is wrong
// It runs in the gallery's checkout, or in the folder GALLERY names.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
const json = file => JSON.parse(readFileSync(file, 'utf8'));
const write = (file, value) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);

export function entry(root, id) {
  if (!ID.test(id)) throw new Error(`not a pack's folder name: ${id}`);
  const found = json(join(root, 'index.json')).packs.find(p => p.id === id);
  if (!found) throw new Error(`index.json has no pack ${id}`);
  write(join(root, 'packs', id, 'entry.json'), found);
}

/** Every pack's entry in the list's order, and what is wrong. */
export function read(root) {
  const packs = [], problems = [];
  const folders = existsSync(join(root, 'packs')) ? readdirSync(join(root, 'packs'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort() : [];
  for (const id of folders) {
    const wrong = why => problems.push(`packs/${id}: ${why}`);
    if (!ID.test(id)) { wrong('not a valid folder name'); continue; }
    let e;
    try { e = json(join(root, 'packs', id, 'entry.json')); } catch (x) { wrong(x.code === 'ENOENT' ? 'no entry.json' : 'entry.json is not valid JSON'); continue; }
    if (e === null || typeof e !== 'object' || Array.isArray(e)) { wrong('entry.json is not an object'); continue; }
    const before = problems.length;
    if (e.id !== id) wrong(`entry.json names another pack: ${e.id}`);
    if (typeof e.name !== 'string' || !e.name.trim()) wrong('no name');
    if (typeof e.author !== 'string' || !/^@[A-Za-z0-9-]{1,39}$/.test(e.author)) wrong('author is not a GitHub account');
    if (e.license !== 'CC-BY-4.0') wrong('the licence is not CC-BY-4.0');
    if (!Number.isInteger(e.version) || e.version < 1) wrong('version is not a whole number from 1');
    else if (e.zip !== `packs/${id}/${id}-${e.version}.zip`) wrong(`zip is not packs/${id}/${id}-${e.version}.zip`);
    else if (!existsSync(join(root, e.zip))) wrong(`${e.zip} is missing`);
    else {
      const zip = readFileSync(join(root, e.zip));
      if (zip.length !== e.bytes) wrong('bytes is not the size of the .zip');
      if (createHash('sha256').update(zip).digest('hex') !== e.sha256) wrong('sha256 is not that of the .zip');
    }
    for (const [theme, path] of Object.entries(e.previews ?? {})) {
      if (path !== `packs/${id}/preview-${theme}.png` || !existsSync(join(root, path))) wrong(`the ${theme} preview is missing`);
    }
    if (problems.length === before) packs.push(e);
  }
  packs.sort((x, y) => x.name.localeCompare(y.name, 'fr') || x.id.localeCompare(y.id));
  return { packs, problems };
}

export function build(root) {
  const { packs, problems } = read(root);
  if (!problems.length) write(join(root, 'index.json'), { gallery: 1, packs });
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, id] = process.argv.slice(2), root = process.env.GALLERY ?? '.';
  if (command === 'entry' && id) entry(root, id);
  else if (command === 'check' || command === 'build') {
    const { problems } = command === 'build' ? { problems: build(root) } : read(root);
    for (const p of problems) console.error(p);
    if (problems.length) process.exitCode = 1;
  } else { console.error('usage: index.mjs entry <id> | check | build'); process.exitCode = 64; }
}
