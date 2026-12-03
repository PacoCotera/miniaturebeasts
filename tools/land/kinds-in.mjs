// Copies the tables the life of a region reads out of the reference's tree into src/land/life-k.mjs, with the pin in the file's head: the kinds of
// each biome by kind version (logic/regions.mjs BIOME_KINDS, BIOME_KINDS_V2, SP_ORDER, STARTERS, landKinds, regionKinds), the lands each kind
// lives on (FAMILY_GROUND, ROSTER) and the herd numbers (logic/world.mjs HERD). A kind is its place in SP_ORDER; a biome is a code of the port's
// biome.mjs; a land is a code of realm-level-k.mjs and a set of lands is a bit mask of those codes.
//   node tools/land/kinds-in.mjs            write src/land/life-k.mjs
//   node tools/land/kinds-in.mjs --check    say whether the file holds the reference's tables
// The reference tree is LAND_REF, else .scratch/refx (tools/land/ref.mjs). The sha is of the table lines of the file.
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { ref_root } from './ref.mjs';
import { BIOME_WORDS } from '../../src/land/biome.mjs';

const OUT = new URL('../../src/land/life-k.mjs', import.meta.url);
const KINDS_PER_BIOME = 4;
const NONE = -1;

function mask_of(lands) {
  let m = 0;
  for (const l of lands) m |= 1 << l;
  return m;
}

// The kinds a biome draws at a kind version, as places of SP_ORDER, padded with -1: what regionKinds reads for a region that is not the home.
function biome_rows(RG, version) {
  const rows = [];
  for (const biome of BIOME_WORDS) {
    const ids = RG.regionKinds({ n: 2, biome }, version).map((k) => k.sp);
    if (ids.length > KINDS_PER_BIOME) throw new Error('a biome has more than ' + KINDS_PER_BIOME + ' kinds: ' + biome);
    while (ids.length < KINDS_PER_BIOME) ids.push(NONE);
    rows.push(ids);
  }
  return rows;
}

// The lands of each kind: by the family's ground, and as a starter of the home region (and of the Loika's last place from version 3).
function lands_of(RG, W, version) {
  const family = RG.KIND_INFO.map((k) => mask_of(k.hab));
  const starter = RG.regionKinds({ n: 1, biome: 'mixed' }, version).map((k) => [k.sp, mask_of(k.hab)]);
  const other = RG.regionKinds({ n: 2, biome: 'mixed' }, 3).find((k) => k.sp === 0);
  return { family, starter, loika_other: mask_of(other.hab), roster: W.ROSTER.map((r) => mask_of(r.hab)) };
}

function rows_text(name, rows) {
  const lines = rows.map((r, i) => `  ${r.join(', ')},   // ${BIOME_WORDS[i]}`);
  return [`export const ${name} = Int8Array.of(`, ...lines, ');'];
}

export async function tables_text(ref = ref_root()) {
  const src = ref.replace(/\/$/, '') + '/prototypes/exploration/src/logic/';
  const RG = await import(pathToFileURL(src + 'regions.mjs').href);
  const W = await import(pathToFileURL(src + 'world.mjs').href);
  const now = lands_of(RG, W, 3);
  const starters = now.starter.map((s) => s[1]);
  const nests = RG.KIND_INFO.map((k, sp) => (sp === 1 ? 1 : 0));
  const body = [
    `export const LIFE_KIND_COUNT = ${RG.SP_ORDER.length};`,
    `export const LIFE_KIND_WORDS = ${JSON.stringify(RG.SP_ORDER)};   // the kinds' ids, by place: written only by the baker`,
    `export const LIFE_KIND_NAMES = ${JSON.stringify(RG.KIND_INFO.map((k) => (k.name || '').toLowerCase()))};   // a spawn area's species word`,
    `export const LIFE_KINDS_PER_BIOME = ${KINDS_PER_BIOME};`,
    `export const LIFE_NONE = ${NONE};`,
    `export const LIFE_GROUND_WORDS = ${JSON.stringify(Array.from({ length: 6 }, (_, l) => W.groundName(l, false)))};   // the land's word, by land code`,
    `export const LIFE_HERD_SIZE = ${W.HERD.SIZE};`,
    `export const LIFE_HERD_FLOOR = ${W.HERD.FLOOR};`,
    `export const LIFE_FAMILY_LANDS = Uint8Array.of(${now.family.join(', ')});   // the lands of each kind by its family, as a mask of land codes`,
    `export const LIFE_STARTER_LANDS = Uint8Array.of(${starters.join(', ')});   // the roster's lands of the kinds 0, 1 and 2, which the home region holds`,
    `export const LIFE_STARTERS = Int8Array.of(${now.starter.map((s) => s[0]).join(', ')});   // the home region's kinds, in order`,
    `export const LIFE_LOIKA_LANDS = ${now.loika_other};   // the Loika's lands from version 3 in any region: the roster's, not its family's`,
    `export const LIFE_NEST = Uint8Array.of(${nests.join(', ')});   // 1: the kind holds the glow cells and the cave under the cliff`,
    `export const LIFE_V3 = 3;   // the kind version from which the lists below are read`,
    ...rows_text('LIFE_BIOME_KINDS_OLD', biome_rows(RG, 2)),
    ...rows_text('LIFE_BIOME_KINDS_V3', biome_rows(RG, 3)),
  ];
  const sha = createHash('sha256').update(body.join('\n')).digest('hex');
  const head = [
    '// The tables the life of a region reads, copied by tools/land/kinds-in.mjs (never edited by hand) from the reference at f901589:',
    '// logic/regions.mjs (BIOME_KINDS, BIOME_KINDS_V2, SP_ORDER, STARTERS, KIND_INFO, regionKinds) and logic/world.mjs (ROSTER, FAMILY_GROUND, HERD, groundName).',
    `// sha256 of the lines below: ${sha}`,
  ];
  return [...head, ...body, ''].join('\n');
}

async function main() {
  const text = await tables_text();
  if (process.argv.includes('--check')) {
    const same = readFileSync(OUT, 'utf8') === text;
    console.log('life-k.mjs ' + (same ? 'holds the reference tables' : 'differs from the reference tables'));
    process.exit(same ? 0 : 1);
  }
  writeFileSync(OUT, text);
  console.log('wrote src/land/life-k.mjs');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
