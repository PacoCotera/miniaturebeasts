// The names of the wild Loikas, the rewrite's against the reference's (commit f901589, unpacked by ref-unpack.sh), printed beside each other.
// For each seed: the reference makes the world (newWorld) and names Loikas with its own freeName into an empty S.named; the rewrite makes the same with rules/loika-names.mjs from the seed and its manifest.
// Three runs a seed: every Loika alone (the name she takes first), the first 16 by id met in order, and 16 chosen so that the seeded names collide (a Loika and the one 44 ranks on, met one after the other).
// Prints a table (seed, Loikas, names compared, differences) and the first ten names of each seed beside each other; exits 1 on any difference.
// usage: node parity/check-names.mjs [seed ...]      (default: ten seeds, 1 and three the old saves use first)
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makePage } from './ref-plain.mjs';
import { names_order, names_free } from '../src/rules/loika-names.mjs';
import { night_new, night_met_add } from '../src/state/night.mjs';
import { creatures_ranks, manifest_load } from '../src/store/creatures.mjs';
import { manifest_json_bytes } from '../tools/seed-pack.mjs';
import { loika_name } from '../src/data/loika-names.mjs';
import { ID_MAX } from '../src/data/night.mjs';
import { LOIKA_NAME_COUNT } from '../src/data/loika-names.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const LAND = join(HERE, '..', 'baked', 'land', 'f901589-1', 'seeds');
const RUN = 44;   // Loikas met in one run: every name of the table (the 45th takes the reference's nameFull, which the harness cannot call)
const seeds = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [1, 6, 20, 24, 2, 3, 10, 33, 59, 75];

// The rewrite's names for Loikas met in `ids`'s order (at most RUN): name by id.
function rewrite_names(seed, manifest, ids) {
  const n = night_new();
  const realm = { loika_rank: new Int16Array(ID_MAX), name_order: new Uint8Array(LOIKA_NAME_COUNT) };
  creatures_ranks(manifest, realm.loika_rank);
  names_order(seed, realm.name_order);
  const out = {};
  for (const id of ids) {
    night_met_add(n, id, names_free(realm, n, id, n.met_n));
    out[id] = loika_name(n.name_no, id);
  }
  return out;
}

// The reference's, through its own freeName: each Loika in turn, into S.named.
function reference_names(p, seed, ids) {
  p.run('newWorld(' + seed + '); S.named = {};');
  return JSON.parse(p.run('JSON.stringify((() => { const out = {}; for (const id of ' + JSON.stringify(ids) + ') { const c = S.cr.find((w) => w.id === id); S.named[id] = freeName(c); out[id] = S.named[id]; } return out; })())'));
}

function diff(a, b) {
  const bad = [];
  for (const id of Object.keys(a)) if (a[id] !== b[id]) bad.push(id + ': rewrite ' + b[id] + ', reference ' + a[id]);
  return bad;
}

const p = makePage({ console: 'silent' });
let wrong = 0;
const rows = [];
const beside = [];
for (const seed of seeds) {
  const baked = JSON.parse(readFileSync(join(LAND, String(seed), 'creatures.json'), 'utf8'));
  const manifest = manifest_load(manifest_json_bytes(baked)).manifest;
  const ids = [];
  for (const row of Object.values(baked.places)) for (const id of row.loika) ids.push(id);
  ids.sort((a, b) => a - b);
  if (ids[ids.length - 1] >= ID_MAX) { console.log('seed ' + seed + ': an id (' + ids[ids.length - 1] + ') is past ID_MAX'); wrong += 1; }
  let compared = 0;
  const bad = [];
  for (const id of ids) {     // each alone
    const mine = rewrite_names(seed, manifest, [id]);
    const theirs = reference_names(p, seed, [id]);
    compared += 1;
    bad.push(...diff(theirs, mine));
  }
  const first = ids.slice(0, RUN);                                  // the first 44 by id: the whole table of names
  const collide = [];                                                // a Loika, and the one 44 ranks on, and 88: the seeded name is taken
  for (let r = 0; collide.length < RUN && r < ids.length; r++) for (const k of [0, 44, 88]) if (r + k < ids.length && collide.length < RUN) collide.push(ids[r + k]);
  for (const run of [first, collide]) {
    const mine = rewrite_names(seed, manifest, run);
    const theirs = reference_names(p, seed, run);
    compared += run.length;
    bad.push(...diff(theirs, mine));
    if (run === first) beside.push([seed, run.slice(0, 10).map((id) => id + ' ' + theirs[id] + (theirs[id] === mine[id] ? '' : ' != ' + mine[id])).join(' | ')]);
  }
  wrong += bad.length;
  rows.push([seed, ids.length, compared, bad.length]);
  for (const line of bad.slice(0, 5)) console.log('seed ' + seed + ' ' + line);
}
console.log('seed  loikas  names compared  differences');
for (const r of rows) console.log(String(r[0]).padEnd(6) + String(r[1]).padEnd(8) + String(r[2]).padEnd(16) + r[3]);
console.log('\nthe first ten Loikas of each seed, id and the reference\'s name (a difference would read "!= the rewrite\'s"):');
for (const b of beside) console.log('seed ' + b[0] + ': ' + b[1]);
console.log(wrong === 0 ? '\nALL NAMES EQUAL' : '\n' + wrong + ' DIFFERENCES');
process.exit(wrong === 0 ? 0 : 1);
