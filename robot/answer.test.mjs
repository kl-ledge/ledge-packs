// The robot's words, checked with Node's own test runner (no dependency): node --test robot/answer.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comment, plain, pullRequest } from './answer.mjs';

const result = { issue: 12, author: '@mila-r', ok: true, id: 'port', name: 'Port' };
const accept = (entry = {}) => ({ ok: true, entry: { id: 'port', name: 'Port', author: '@mila-r', themes: ['dark'], images: 3, bytes: 797327, version: 1, previews: { dark: 'packs/port/preview-dark.png' }, license: 'CC-BY-4.0', ...entry } });
/** Every `@` the text shows that GitHub would read as a mention: one not followed by the word joiner. */
const mentions = text => text.match(/@(?!\u2060)[A-Za-z0-9-]/g) ?? [];

test('a name or a sentence with an @ mentions no one, in the request or in the pull request', () => {
  const entry = { name: '@kl-ledge/maintainers', about: 'Fait avec @quelqu-un et @autre' };
  const said = comment(result, accept(entry), 'https://github.com/kl-ledge/ledge-packs/pull/3');
  assert.deepEqual(mentions(said), []);
  assert.match(said, /@\u2060kl-ledge\/maintainers/);
  const pr = pullRequest(result, accept(entry));
  // The sender alone is named, by the account GitHub says sent the request.
  assert.deepEqual(mentions(pr), ['@m', '@m']);
  assert.match(pr, /@\u2060quelqu-un et @\u2060autre/);
});

test('another account\'s name in a refusal mentions no one either', () => {
  assert.deepEqual(mentions(comment({ ...result }, { ok: false, owner: '@someone' })), []);
  assert.deepEqual(mentions(comment({ ...result, ok: false, problems: [{ reason: 'bad_image', where: '@x.png' }] })), []);
});

test('text a sender chose is cut, then kept from breaking the Markdown', () => {
  assert.equal(plain('a*b_[c](d)'), 'a\\*b\\_\\[c\\](d)');
  assert.equal(plain('x'.repeat(150)).length, 100);
  assert.equal(plain('deux\nlignes'), 'deux lignes');
});

test('the pull request gives the size as Ledge writes it', () => {
  assert.match(pullRequest(result, accept()), /3 images, 0,8 Mo, thèmes : dark/);
});
