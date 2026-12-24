// The species table and the kinds' names, written from the reference (the pinned commit, unpacked), so no value is retyped: src/data/species.mjs and src/data/species-words.mjs.
// usage: node parity/bake-species.mjs <reference tree>           writes the two files
//        node parity/bake-species.mjs <reference tree> --check   writes nothing; compares what it would write with the files on disk, exit 1 on a difference
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const check = args.includes('--check');
const ref = args.find((a) => !a.startsWith('--'));
if (!ref) {
  console.error('usage: node parity/bake-species.mjs <reference tree> [--check]');
  process.exit(2);
}
const root = join(ref, 'prototypes/exploration');
const load = (p) => import(pathToFileURL(join(root, p)).href);
const { SPECIES } = await load('src/logic/species.mjs');
const { L, ROSTER } = await load('src/logic/world.mjs');
const { routineBase } = await load('src/data/walk-data.mjs');
const here = (p) => new URL('../' + p, import.meta.url).pathname;

const SETTLE = [null, 'burrow', 'any', 'fog'];
const SETTLE_CONST = ['SETTLE_NONE', 'SETTLE_BURROW', 'SETTLE_ANY', 'SETTLE_FOG'];
// 'air' is read, and dropped for the Tuliko (MOMENT_DROPPED): her airing is her habit.
const MOMENT = [null, 'shake', 'calm', 'meal', 'grab', 'warm', 'air'];
const MOMENT_CONST = ['MOMENT_NONE', 'MOMENT_SHAKE', 'MOMENT_CALM', 'MOMENT_MEAL', 'MOMENT_GRAB', 'MOMENT_WARM'];
const FLAG_EATS = 1;
const FLAG_DRINKS = 2;
const FLAG_NEST = 4;
const FLAG_ROUTINE = 8;
const FLAG_DIVES = 16;
const FLAG_NAMED = 32;
const FLAG_ROUND = 64;
const FLAG_PLACES = 128;
const FLAG_DIGS = 256;
const FLAG_SUNS = 512;
// The kinds named one by one at first sight (SPF_NAMED): the Loika, the Tuikis, the Untuva, the Azkon, the Rupar, the Peplos, the Wickle
// and the Tuliko.
const NAMED = [0, 1, 2, 6, 7, 11, 16, 19];
// The kinds that keep a round (SPF_ROUND): the Untuva of the place's fruit bushes, the Tuikis of three places of her own (SPF_PLACES); the
// Rupar keeps four places of her own (SPF_PLACES) and no round; the Peplos, the Azkon, the Wickle and the Tuliko keep three places of their
// own and a round, as the Tuikis does.
// Ours, not the reference's (the reference's Untuva and Tuikis wander).
const ROUND = [1, 2, 6, 11, 16, 19];
const PLACES = [1, 6, 7, 11, 16, 19];
// The kinds that dig their own hole where they stand when startled (SPF_DIGS): the Rupar (ours, not the reference's).
const DIGGERS = [7];
// The kinds that tip their slats to the sun at midday, a habit of their own (SPF_SUNS): the Rupar (ours, not the reference's).
const SUNNERS = [7];
// The kinds whose moment is a meal, beyond the reference's: the Azkon and the Rupar nap after a fruit they ate, as the Untuva does
// (rules/moment.mjs). Ours, not the reference's (the reference's Azkon has no moment, its Rupar digs).
const MEAL_ADDED = [6, 7];
// The kinds whose reference moment is not played here: the Peplos's pod comes of a fog settle (rules/moment.mjs), not of a moment; the
// Tuliko's airing is her habit (rules/air.mjs), and her pod comes of it, not of a moment.
const MOMENT_DROPPED = [11, 19];
// The kinds whose reference moment 'still' is a calm here: the Wickle's settle pays its one Data once a place an expedition, as the
// Tuikis's does (rules/moment.mjs). It never bonds her: her pod comes of her dusk gaze (rules/moment.mjs).
const CALM_ADDED = [16];
// The lands a kind lives on beyond the reference's: the Wickle lives on the pond's edge as well as the meadow (data/home-kinds.mjs).
const HAB_ADDED = { 16: [0, 1] };
// The tiles an action a round kind of places walks (the reference's Tuikis has no routine, so no pace).
const PLACES_PACE = 1;
// The reference keeps no row for it: hideOrFlee tests `c.sp === 1` (index.html f901589 :3607), the Tuikis, as it does for the wet's curl.
const DIVER = 1;
// The editor's plurals (12-22): every kind takes an s but the Tuikis, the Peplos and the Belatz, which stay as the reference has them.
const PLURAL_S = (n) => (n.endsWith('s') || n === 'Belatz' ? n : n + 's');

// A chance as the first draw that fails it: the reference's `rnd(...) < p` over a 32-bit draw is `draw < ceil(p * 2^32)` (data/turn.mjs keeps its shares the same way)
const share_below = (chance) => Math.ceil(chance * 4294967296);

// The land codes the reference names in a kind's habitat: a name of L or a code
const land_bit = (h) => 1 << (typeof h === 'string' ? L[h] : h);
const rows = SPECIES.map((s, sp) => {
  const settle = SETTLE.indexOf(s.settle ?? null);
  if (settle < 0) throw new Error('kind ' + sp + ': a settle this does not read: ' + s.settle);
  // What a wet one does is not a row of the reference's table: creatureTick codes it by kind (the Loika shakes dry in shelter and after the
  // rain, the Tuikis curls up in shelter) and by moment (an aired scale shakes after the rain, as the Loika does).
  const wet = sp === 0 ? 1 : sp === 1 ? 2 : s.shed === 'air' ? 3 : 0;
  const moment_of = (word) => MOMENT.indexOf(word);
  let moment = moment_of(s.shed ?? null);
  if (MOMENT_DROPPED.includes(sp)) moment = 0;
  if (CALM_ADDED.includes(sp)) moment = moment_of('calm');
  if (MEAL_ADDED.includes(sp)) moment = moment_of('meal');
  if (moment < 0) throw new Error('kind ' + sp + ': a moment this does not read: ' + s.shed);
  const nest = ROSTER[sp] && ROSTER[sp].nest ? FLAG_NEST : 0;
  const routine = routineBase(sp);
  return {
    hab: (HAB_ADDED[sp] ?? s.hab).reduce((m, h) => m | land_bit(h), 0),
    flags: (s.eats ? FLAG_EATS : 0) | (s.drinks ? FLAG_DRINKS : 0) | nest | (routine ? FLAG_ROUTINE : 0) | (sp === DIVER ? FLAG_DIVES : 0)
      | (NAMED.includes(sp) ? FLAG_NAMED : 0) | (ROUND.includes(sp) ? FLAG_ROUND : 0)
      | (PLACES.includes(sp) ? FLAG_PLACES : 0) | (DIGGERS.includes(sp) ? FLAG_DIGS : 0)
      | (SUNNERS.includes(sp) ? FLAG_SUNS : 0),
    pace: routine ? routine.pace : PLACES.includes(sp) ? PLACES_PACE : 0,
    creep: s.notice[0],
    walk: s.notice[1],
    flee: s.flee,
    wander: share_below(s.wander),
    shed: share_below(s.shedP),
    settle,
    moment,
    wet,
    name: s.name,
    plural: PLURAL_S(s.plural),
  };
});

const list = (key) => '[' + rows.map((r) => r[key]).join(', ') + ']';
// A column of ten-digit numbers, five a line, so no line of the file is long
const list_wrapped = (key) => {
  const lines = [];
  for (let from = 0; from < rows.length; from += 5) lines.push('  ' + rows.slice(from, from + 5).map((row) => row[key]).join(', ') + ',');
  return '[\n' + lines.join('\n') + '\n]';
};
const table = [
  '// The species table, one row for each kind; the index is the kind\'s number (the game\'s sp). Written by parity/bake-species.mjs',
  '// from the reference\'s species.mjs and world.mjs (commit f901589); never edited by hand. A column lands with the rule that reads it.',
  '// How many kinds there are.',
  'export const SP_N = ' + rows.length + ';',
  '// The kinds the draw tells apart by number: the Loika, the only one with a curled picture, and the Tuikis, whose calm poses',
  '// stop its idle bob in the place; and the Untuva and the Azkon, whose game frames the draw reads as the Loika\'s idle and walk.',
  'export const SP_LOIKA = 0;',
  'export const SP_TUIKIS = 1;',
  'export const SP_UNTUVA = 2;',
  'export const SP_AZKON = 6;',
  'export const SP_RUPAR = 7;',
  'export const SP_PEPLOS = 11;',
  '// The land kinds the kind lives on: one bit for each land code of the reference\'s L (0 meadow .. 3 wood), from SPECIES[sp].hab.',
  'export const SP_HAB = Uint8Array.from(' + list('hab') + ');',
  '// The bits of SP_FLAGS: the kind takes the fruit (SPECIES[sp].eats).',
  'export const SPF_EATS = ' + FLAG_EATS + ';',
  '// The kind drinks dew (SPECIES[sp].drinks).',
  'export const SPF_DRINKS = ' + FLAG_DRINKS + ';',
  '// The kind keeps the nest, the one that goes into the cave at the gate (world.mjs ROSTER[sp].nest).',
  'export const SPF_NEST = ' + FLAG_NEST + ';',
  '// The kind keeps individuals with haunts, a bed and a routine (walk-data.mjs routineBase(sp)): the Loika alone today.',
  'export const SPF_ROUTINE = ' + FLAG_ROUTINE + ';',
  '// The kind dives into a free hole near by when it is startled out of a cave (hideOrFlee, index.html f901589 :3607): the Tuikis.',
  'export const SPF_DIVES = ' + FLAG_DIVES + ';',
  '// The kind\'s creatures are named one by one at first sight (a Log row, a label over her).',
  'export const SPF_NAMED = ' + FLAG_NAMED + ';',
  '// The kind keeps a round by the part of day (rules/round.mjs): the Untuva and the Tuikis.',
  'export const SPF_ROUND = ' + FLAG_ROUND + ';',
  '// The day of a kind that keeps places is its own places by the part of day, not fruit bushes (rules/round.mjs): the Tuikis, the Rupar.',
  'export const SPF_PLACES = ' + FLAG_PLACES + ';',
  '// The kind digs its own hole where it stands when startled on open ground and goes down it (rules/dig.mjs): the Rupar.',
  'export const SPF_DIGS = ' + FLAG_DIGS + ';',
  '// The kind lies in the sun at midday and tips its slats to it, a habit of its own (rules/sun.mjs): the Rupar.',
  'export const SPF_SUNS = ' + FLAG_SUNS + ';',
  '// The flag bits of each kind.',
  'export const SP_FLAGS = Uint16Array.from(' + list('flags') + ');',
  '// Where a quiet settle can happen (SPECIES[sp].settle): never, by a burrow, anywhere, in fog only.',
  ...SETTLE_CONST.map((c, i) => 'export const ' + c + ' = ' + i + ';'),
  '// The settle of each kind.',
  'export const SP_SETTLE = Uint8Array.from(' + list('settle') + ');',
  '// Tiles an action it walks toward its haunt (routineBase(sp).pace); 0 for a kind without a routine.',
  'export const SP_PACE = Uint8Array.from(' + list('pace') + ');',
  '// Tiles at which the kind notices his creeping step and his walking step (SPECIES[sp].notice).',
  'export const SP_NOTICE_CREEP = Uint8Array.from(' + list('creep') + ');',
  'export const SP_NOTICE_WALK = Uint8Array.from(' + list('walk') + ');',
  '// Tiles of flight before it stops (SPECIES[sp].flee); a run covers one more.',
  'export const SP_FLEE = Uint8Array.from(' + list('flee') + ');',
  '// The chance of a random step in an action when nothing else has it (SPECIES[sp].wander), as the first draw that fails it: ceil(p * 2^32).',
  'export const SP_WANDER_BELOW = Uint32Array.from(' + list_wrapped('wander') + ');',
  '// The moment a kind sheds a pod at (SPECIES[sp].shed): never, a shake dry, a long calm, a meal, a grab, a warm stone.',
  ...MOMENT_CONST.map((c, i) => 'export const ' + c + ' = ' + i + ';'),
  '// The moment of each kind.',
  'export const SP_MOMENT = Uint8Array.from(' + list('moment') + ');',
  '// A kind whose moment is a meal naps after it, where it stopped, and leaves its own pod (rules/moment.mjs).',
  'export const sp_naps = (sp) => (SP_MOMENT[sp] === MOMENT_MEAL ? 1 : 0);',
  '// What a wet one does (creatureTick :3697-3711): dries at once, shakes dry in shelter and after the rain, curls up',
  '// in shelter, airs after the rain.',
  'export const WET_DRIES = 0;',
  'export const WET_SHAKES = 1;',
  'export const WET_CURLS = 2;',
  'export const WET_AIRS = 3;',
  'export const SP_WET = Uint8Array.from(' + list('wet') + ');',
  '// The chance that a creature made in a place is ready to shed (SPECIES[sp].shedP), as the first draw that fails it: ceil(p * 2^32).',
  'export const SP_SHED_BELOW = Uint32Array.from(' + list_wrapped('shed') + ');',
];
const q = (s) => JSON.stringify(s);
const words = [
  '// The kinds\' names in the kind\'s order, as the reference writes them (SPECIES[sp].name, commit f901589).',
  '// Written by parity/bake-species.mjs; never edited by hand.',
  'export const WORD_SPECIES = [',
  ...rows.map((r) => '  ' + q(r.name) + ','),
  '];',
  '// The same kinds, said of several (SPECIES[sp].plural): "two Loikas wander".',
  'export const WORD_SPECIES_PLURAL = [',
  ...Array.from({ length: Math.ceil(rows.length / 5) }, (_, line) => '  ' + rows.slice(line * 5, line * 5 + 5).map((r) => q(r.plural)).join(', ') + ','),
  '];',
];
const files = [
  { path: 'src/data/species.mjs', text: table.join('\n') + '\n' },
  { path: 'src/data/species-words.mjs', text: words.join('\n') + '\n' },
];

if (!check) {
  for (const f of files) writeFileSync(here(f.path), f.text);
  console.log('wrote', files.map((f) => f.path).join(', '), rows.length, 'kinds');
  process.exit(0);
}

// --check: parse each file's arrays back and name the first row and column that differ
const columns = { hab: 'SP_HAB', flags: 'SP_FLAGS', settle: 'SP_SETTLE', moment: 'SP_MOMENT', wet: 'SP_WET', pace: 'SP_PACE', creep: 'SP_NOTICE_CREEP', walk: 'SP_NOTICE_WALK', flee: 'SP_FLEE', wander: 'SP_WANDER_BELOW', shed: 'SP_SHED_BELOW' };
const on_disk = (path) => readFileSync(here(path), 'utf8');
const numbers = (text, name) => {
  const m = text.match(new RegExp('export const ' + name + ' = Uint(?:8|16|32)Array\\.from\\(\\[([^\\]]*)\\]'));
  return m ? m[1].split(',').filter((v) => v.trim() !== '').map((v) => Number(v)) : [];   // a wrapped column ends with a comma
};
const disk = on_disk('src/data/species.mjs');
for (const [key, name] of Object.entries(columns)) {
  const got = numbers(disk, name);
  for (let sp = 0; sp < rows.length; sp++) {
    if (got[sp] !== rows[sp][key]) {
      console.error('species: row ' + sp + ' (' + rows[sp].name + '), column ' + name + ': reference ' + rows[sp][key] + ', file ' + got[sp]);
      process.exit(1);
    }
  }
  if (got.length !== rows.length) {
    console.error('species: column ' + name + ' has ' + got.length + ' rows, reference ' + rows.length);
    process.exit(1);
  }
}
for (const f of files) {
  if (on_disk(f.path) !== f.text) {
    console.error('species: ' + f.path + ' differs from what this script writes (a name, a constant or a comment)');
    process.exit(1);
  }
}
console.log('species: ' + rows.length + ' of ' + rows.length + ' rows equal');
