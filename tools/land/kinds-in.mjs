// Copies the tables the life of a region reads out of the reference's tree into src/land/life-k.mjs, with the pin in the file's head:
// the kinds of each biome by kind version (logic/regions.mjs BIOME_KINDS, BIOME_KINDS_V2, SP_ORDER, landKinds, regionKinds),
// the lands each kind lives on (FAMILY_GROUND, ROSTER) and the herd numbers (logic/world.mjs HERD). A kind is its place in SP_ORDER; a
// biome is a code of the port's biome.mjs; a land is a code of realm-level-k.mjs and a set of lands is a bit mask of those codes.
//   node tools/land/kinds-in.mjs            write src/land/life-k.mjs
//   node tools/land/kinds-in.mjs --check    say whether the file holds the reference's tables
// The reference tree is LAND_REF, else .scratch/refx (tools/land/ref.mjs). The sha is of the table lines of the file.
import { writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { ref_root } from './ref.mjs';
import { BIOME_WORDS } from '../../src/land/biome.mjs';
import { HOME_KINDS, HOME_KIND_LANDS } from '../../src/data/home-kinds.mjs';

const OUT = new URL('../../src/land/life-k.mjs', import.meta.url);
const KINDS_PER_BIOME = 4;
const NONE = -1;
const WORDS_A_LINE = 6;

function mask_of(lands) {
  let mask = 0;
  for (const land of lands) mask |= 1 << land;
  return mask;
}

// The kinds a biome draws at a kind version, as places of SP_ORDER, padded
// with -1: what regionKinds reads for a region that is not the home.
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
// The starters are the reference's three home kinds; the port's own table (data/home-kinds.mjs) must begin with them.
function lands_of(RG, world, version) {
  const family = RG.KIND_INFO.map((k) => mask_of(k.hab));
  const starter = RG.regionKinds({ n: 1, biome: 'mixed' }, version).map((k) => [k.sp, mask_of(k.hab)]);
  const other = RG.regionKinds({ n: 2, biome: 'mixed' }, 3).find((k) => k.sp === 0);
  return { family, starter, loika_other: mask_of(other.hab), roster: world.ROSTER.map((kind) => mask_of(kind.hab)) };
}

function rows_text(name, rows) {
  const lines = rows.map((row, i) => `  ${row.join(', ')},   // ${BIOME_WORDS[i]}`);
  return [`export const ${name} = Int8Array.of(`, ...lines, ');'];
}

// A constant with its note on the line before; an array of words is wrapped, a few to a line.
function note(comment, ...code) {
  return [`// ${comment}`, ...code];
}

function words_text(name, words) {
  const lines = [];
  for (let i = 0; i < words.length; i += WORDS_A_LINE) {
    lines.push(`  ${words.slice(i, i + WORDS_A_LINE).map((word) => JSON.stringify(word)).join(', ')},`);
  }
  return [`export const ${name} = [`, ...lines, '];'];
}

export async function tables_text(ref = ref_root()) {
  const src = ref.replace(/\/$/, '') + '/prototypes/exploration/src/logic/';
  const RG = await import(pathToFileURL(src + 'regions.mjs').href);
  const world = await import(pathToFileURL(src + 'world.mjs').href);
  const now = lands_of(RG, world, 3);
  // The reference's home kinds the port keeps (the Loika, the Untuva) have the reference's lands; the others it dropped are not checked.
  now.starter.forEach(([sp, lands]) => {
    const row = HOME_KINDS.indexOf(sp);
    if (row >= 0 && HOME_KIND_LANDS[row] !== lands) {
      throw new Error('data/home-kinds.mjs lists a home kind of the reference on other lands');
    }
  });
  const nests = RG.KIND_INFO.map((k, sp) => (sp === 1 ? 1 : 0));
  const names = RG.KIND_INFO.map((k) => (k.name || '').toLowerCase());
  const grounds = Array.from({ length: 6 }, (_, land) => world.groundName(land, false));
  const u8 = (list) => `Uint8Array.of(${list.join(', ')})`;
  const body = [
    `export const LIFE_KIND_COUNT = ${RG.SP_ORDER.length};`,
    ...note("the kinds' ids, by place: written only by the baker", ...words_text('LIFE_KIND_WORDS', RG.SP_ORDER)),
    ...note("a spawn area's species word", ...words_text('LIFE_KIND_NAMES', names)),
    `export const LIFE_KINDS_PER_BIOME = ${KINDS_PER_BIOME};`,
    `export const LIFE_NONE = ${NONE};`,
    ...note("the land's word, by land code", ...words_text('LIFE_GROUND_WORDS', grounds)),
    `export const LIFE_HERD_SIZE = ${world.HERD.SIZE};`,
    `export const LIFE_HERD_FLOOR = ${world.HERD.FLOOR};`,
    ...note('the lands of each kind by its family, as a mask of land codes', `export const LIFE_FAMILY_LANDS = ${u8(now.family)};`),
    ...note("the Loika's lands from version 3: the roster's, not its family's", `export const LIFE_LOIKA_LANDS = ${now.loika_other};`),
    ...note('1: the kind holds the glow cells and the cave under the cliff', `export const LIFE_NEST = ${u8(nests)};`),
    ...note('the kind version from which the lists below are read', 'export const LIFE_V3 = 3;'),
    ...rows_text('LIFE_BIOME_KINDS_OLD', biome_rows(RG, 2)),
    ...rows_text('LIFE_BIOME_KINDS_V3', biome_rows(RG, 3)),
  ];
  const sha = createHash('sha256').update(body.join('\n')).digest('hex');
  const head = [
    '// The tables the life of a region reads, copied by tools/land/kinds-in.mjs (never edited by hand) from the reference at f901589:',
    '// logic/regions.mjs (BIOME_KINDS, BIOME_KINDS_V2, SP_ORDER, KIND_INFO, regionKinds)',
    '// and logic/world.mjs (ROSTER, FAMILY_GROUND, HERD, groundName).',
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
