// Copies the rule tables the art desk owns from the reference tree into baked/land-rules/, byte for byte, and writes
// baked/land-rules/sources.json: the pin (the reference commit, each file's path in the
// reference and its sha256). No land module reads these files: the baker and the checkers read them and hand
// records in (docs/land-maker-port.md, 'The layer').
//   node tools/land/rules-in.mjs [--ref <tree>]            copy and write the pin (the tree: --ref, else LAND_REF, else .scratch/refx)
//   node tools/land/rules-in.mjs [--ref <tree>] --check    copy again in memory and compare with what is in
//   baked/land-rules/; exit code 1 on a difference
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { ref_root } from './ref.mjs';

const REF_COMMIT = 'f901589';
const OUT = new URL('../../baked/land-rules/', import.meta.url).pathname;

// [path in the reference tree (its root, where art/ and prototypes/ stand), name in baked/land-rules/]
const TABLES = [
  ['art/places/map-rules.json', 'map-rules.json'],
  ['art/places/pieces.json', 'pieces.json'],
  ['art/places/terrain.json', 'terrain.json'],
  ['art/places/sets/ninja-test/set.json', 'set.json'],
  ['prototypes/places/baked/terrain.json', 'terrain-baked.json'],
  ['prototypes/exploration/art/gen7/layers.json', 'layers.json'],
  ['prototypes/exploration/src/gen7/land-rule.json', 'land-rule.json'],
  ['prototypes/exploration/src/gen7/stamps.json', 'stamps.json'],
];

const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

// What the copy holds: each file's bytes and the text of sources.json.
function gather(root) {
  const files = TABLES.map(([from, name]) => ({ from, name, bytes: readFileSync(root + '/' + from) }));
  const pin = { reference: REF_COMMIT, files: files.map((file) => ({ name: file.name, from: file.from, sha256: sha(file.bytes) })) };
  return { files, pinText: JSON.stringify(pin, null, 2) + '\n' };
}

function main() {
  const at = process.argv.indexOf('--ref');
  const root = (at >= 0 ? process.argv[at + 1] : ref_root()).replace(/\/$/, '');
  const check = process.argv.includes('--check');
  const { files, pinText } = gather(root);
  let bad = 0;
  if (!check) mkdirSync(OUT, { recursive: true });
  for (const file of [...files.map((x) => [x.name, x.bytes]), ['sources.json', Buffer.from(pinText)]]) {
    const path = OUT + file[0];
    if (check) {
      const same = existsSync(path) && Buffer.compare(readFileSync(path), Buffer.from(file[1])) === 0;
      console.log((same ? 'same  ' : 'DIFF  ') + 'baked/land-rules/' + file[0]);
      if (!same) bad++;
    } else {
      writeFileSync(path, file[1]);
      console.log('wrote baked/land-rules/' + file[0] + ' (' + file[1].length + ' bytes)');
    }
  }
  if (bad) process.exit(1);
}

main();
