// What the robot writes on GitHub, from what Ledge's gallery robot found (packages/ledge/scripts/gallery-robot.ts in kl-ledge/ledge).
//   node robot/answer.mjs comment <result.json> [<accept.json>] [<pull request URL>]   the answer in the request
//   node robot/answer.mjs pr <result.json> <accept.json>                                the pull request's title, a blank line, its body
//   node robot/answer.mjs merged                                                       the answer once the pull request is merged
// Its words are design-ux's (docs/mockups/ledge-packs-robot.md in kl-ledge/ledge), word for word. A request is written in its sender's
// language, so the robot answers in French, then in English; the pull request is read by the gallery's maintainer alone, in French.
// Nothing a sender wrote is put in a shell command: it is only printed into a file.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const GUIDE = 'https://github.com/kl-ledge/ledge/blob/main/docs/guides/packs.md';
const RULES = 'https://github.com/kl-ledge/ledge-packs#the-rules';
const read = file => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return undefined; } };
/**
 * Text a sender chose (a pack's name, its sentence, a reason's place), kept from breaking the Markdown it is put in and from
 * mentioning anyone: an `@` is followed by a word joiner, so GitHub neither notifies nor links the account or team it names.
 */
export const plain = (text, max = 100) => [...String(text ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ')].slice(0, max).join('')
  .replace(/[\\`*_[\]<>#|~]/g, m => `\\${m}`).replace(/@/g, '@\u2060');
const reasons = problems => problems.map(p => `- \`${p.reason}\`${p.where ? ` : ${plain(p.where)}` : ''}`).join('\n');
/** A size as Ledge writes it: « 0,8 Mo » (decimal units). */
const megabytes = bytes => `${(bytes / 1e6).toFixed(1).replace('.', ',')} Mo`;

export function comment(result, accept, pr) {
  if (!result) return 'Le robot n\'a pas pu lire cette demande. Le responsable de la galerie va la regarder.\n\nThe robot could not read this request. The gallery\'s maintainer will look at it.';
  if (result.zips === 0) return 'Aucun fichier .zip dans la demande. Modifiez-la et déposez-y le .zip créé par Ledge.\n\nNo .zip file in this request. Edit it and drop the .zip Ledge made into it.';
  if (result.zips > 1) return 'Un seul .zip par demande. Modifiez-la pour n\'en garder qu\'un.\n\nOne .zip per request. Edit it to keep only one.';
  if (result.download) return 'Le .zip n\'a pas pu être téléchargé. Modifiez la demande et déposez-le à nouveau.\n\nThe .zip could not be downloaded. Edit the request and drop it again.';
  if (!result.ok) return `Ledge ne peut pas installer ce pack :\n\n${reasons(result.problems ?? [])}\n\nChaque raison est expliquée dans [le guide des packs](${GUIDE}). Corrigez le pack, refaites le .zip depuis Ledge, puis modifiez cette demande pour y déposer le nouveau.\n\nLedge cannot install this pack. Each reason is explained in [the pack guide](${GUIDE}) (in French). Fix the pack, make the .zip again from Ledge, then edit this request and drop the new one.`;
  if (accept?.owner) return `Un pack nommé \`${plain(result.id)}\` est déjà dans la galerie, envoyé par ${plain(accept.owner)}. Renommez le dossier de votre pack, refaites le .zip, puis modifiez cette demande.\n\nA pack named \`${plain(result.id)}\` is already in the gallery, sent by ${plain(accept.owner)}. Rename your pack's folder, make the .zip again, then edit this request.`;
  if (!accept?.ok || !pr) return 'Le pack est vérifié, mais le robot n\'a pas pu préparer son ajout. Le responsable de la galerie va regarder.\n\nThe pack is checked, but the robot could not prepare adding it. The gallery\'s maintainer will look at it.';
  const update = accept.entry.version > 1 ? ` (version ${accept.entry.version})` : '';
  return `Ledge a vérifié « ${plain(accept.entry.name)} »${update} : il s'installe sans erreur. Son aperçu et son ajout sont dans ${pr}. Le responsable de la galerie l'accepte en fusionnant, ou explique ici pourquoi il le refuse. [Les règles de la galerie](${RULES}).\n\nLedge checked “${plain(accept.entry.name)}”${update}: it installs without error. Its preview and its addition are in ${pr}. The gallery's maintainer accepts it by merging, or explains here why not. [The gallery's rules](${RULES}).`;
}

export function pullRequest(result, accept) {
  const e = accept.entry;
  // The author is the account GitHub says sent the request: naming it there tells them, as a pull request about their pack should.
  const title = `${e.version > 1 ? 'Mise à jour' : 'Nouveau pack'} : ${plain(e.name)} (${e.author})`;
  const previews = Object.values(e.previews).map(p => `![](../blob/HEAD/${p}?raw=true)`).join(' ');
  return `${title}\n\nDemande #${result.issue}, par ${e.author}${e.about ? ` : « ${plain(e.about)} »` : ''}.\n\n- Dossier \`${e.id}\`, version ${e.version}, ${e.images} images, ${megabytes(e.bytes)}, thèmes : ${e.themes.join(', ') || '—'}.\n- Licence ${e.license}, ajoutée au pack.json avec son auteur.\n- Vérifié par Ledge ; aperçus dessinés par Ledge Desktop.\n\n${previews}\n\nFusionner accepte le pack : le robot répond dans la demande et la ferme. Fermer sans fusionner le refuse ; dites pourquoi dans la demande.\n\nSi GitHub signale un conflit, ne le résolvez pas à la main : un autre pack est entré dans la galerie entre-temps. Modifiez la demande (ajouter un mot suffit) pour que le robot la vérifie à nouveau.\n`;
}

export const MERGED = 'Le pack est dans la galerie : Ledge le propose dès maintenant dans « Découvrir des packs ». Merci !\n\nThe pack is in the gallery: Ledge offers it in “Discover packs” from now on. Thank you!\n';

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, ...args] = process.argv.slice(2);
  if (command === 'comment') process.stdout.write(`${comment(read(args[0]), args[1] ? read(args[1]) : undefined, args[2])}\n`);
  else if (command === 'pr') process.stdout.write(pullRequest(read(args[0]), read(args[1])));
  else if (command === 'merged') process.stdout.write(MERGED);
  else { process.stderr.write('usage: answer.mjs comment <result.json> [<accept.json>] [<pr>] | pr <result.json> <accept.json> | merged\n'); process.exitCode = 64; }
}
