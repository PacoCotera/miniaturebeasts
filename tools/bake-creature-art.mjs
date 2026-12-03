// Bakes the pictures of the kinds a region holds (REGION_KINDS_HOME: Loika, Tuikis, Untuva) from the reference's own signed tokens (the art desk's: data/tokens.mjs SPECIES_ART idle and mini, STEP_ART step),
// put on the 256-colour palette of baked/walk-art.json as they are: a colour the palette holds exactly keeps its number, a colour it lacks (theirs, and the page's dusk-lit and night colours of them) takes a free
// number, and nothing is redrawn. One row a kind says where its 32 x 32 frames start, how many it has (1: the idle; 2: the idle and the step), whether it has a 12 x 12 mini and whether its step is drawn 1 px higher.
//   node tools/bake-creature-art.mjs --ref <reference tree> [--out baked]          write baked/creature-art.json
//   node tools/bake-creature-art.mjs --ref <reference tree> [--out baked] --check bake again and compare with the file
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { free_slots } from '../parity/palette-free.mjs';
import { REGION_KINDS_HOME } from '../src/data/species.mjs';

const FORMAT = 2;
const SIZE = 32;
const MINI_SIZE = 12;
const a = { ref: '', out: 'baked', check: false };
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--check') a.check = true;
  else if (process.argv[i] === '--ref') a.ref = process.argv[++i];
  else if (process.argv[i] === '--out') a.out = process.argv[++i];
  else throw new Error('unknown argument ' + process.argv[i]);
}
if (!a.ref) throw new Error('--ref <reference tree> is needed');

const harness = await import(pathToFileURL(join(a.ref, 'prototypes/exploration/tests/page-harness.mjs')).href);
const page = harness.makePage({ console: 'silent' });
page.run('newWorld(1);');
const walk = JSON.parse(readFileSync(join(a.out, 'walk-art.json'), 'utf8'));
const palette = walk.palette;
const exact = new Map();
palette.forEach((c, i) => { if (i && c && !exact.has(c)) exact.set(c, i); });
const packed = (c) => (c ? (c[0] << 16) | (c[1] << 8) | c[2] : -1);
const page_index_of = new Map();

// What the page draws of a kind: its token as the page's colour indexes and as rgb (null: clear).
const token = (call, size) => {
  const t = JSON.parse(page.run(`JSON.stringify((() => { const t = ${call}; return { w: t.w, h: t.h, page: Array.from(t.p), rgb: Array.from(t.p).map((i) => (i >= 0 ? RGB[i] : null)) }; })())`));
  if (t.w !== size || t.h !== size) throw new Error('a token of ' + call + ' is not ' + size + ' x ' + size);
  return t;
};
const rgb_of = (t) => t.rgb.map(packed);

// The kinds' frames, as the page draws them: the idle, and the step's second frame for a kind that steps. The step's first frame is the idle picture itself (checked), so it is not kept.
const hoppers = JSON.parse(page.run('JSON.stringify(HOPPER_SP)'));
const kinds = Array.from(REGION_KINDS_HOME).map((sp) => {
  const idle = token(`creatureArt(${sp}, 'idle', 0, 1, false, false)`, SIZE);
  const steps = page.run(`!!stepFrames(STEP_ART[${sp}], false)`) === true;
  const frames = [idle];
  if (steps) {
    const first = token(`creatureArt(${sp}, 'step', 0, 1, false, false)`, SIZE);
    if (rgb_of(first).join() !== rgb_of(idle).join()) throw new Error('the step 0 of kind ' + sp + ' is not its idle picture');
    frames.push(token(`creatureArt(${sp}, 'step', 1, 1, false, false)`, SIZE));
  }
  const mini = token(`miniArt(${sp}, false)`, MINI_SIZE);
  return { sp, frames, mini, hop: hoppers.includes(sp) ? 1 : 0 };
});
const walk_tokens = kinds.flatMap((k) => k.frames);
walk_tokens.forEach((t) => t.rgb.forEach((c, i) => { if (c) page_index_of.set(packed(c), t.page[i]); }));   // the page colour each of their colours is (two page colours can share one rgb: the token's own)

// What the page draws a wild one in: by day its own colours; at dusk the exact dusk-lit colour of each (DUSKLIT_RGB, the colour the seen land is drawn with, never snapped); at night the night table's (NIGHT, a page
// colour). The rewrite's own tables are made for the tile set's colours, so theirs are baked here, over their colours only. A mini is drawn by day only: its colours are the day colours.
const page_colours = JSON.parse(page.run('JSON.stringify({ rgb: RGB.map((c) => c ? (c[0] << 16) | (c[1] << 8) | c[2] : -1), night: NIGHT, dusk_lit: DUSKLIT_RGB.map((c) => c ? (c[0] << 16) | (c[1] << 8) | c[2] : -1) })'));
const own = new Set(walk_tokens.flatMap((t) => rgb_of(t)).filter((k) => k >= 0));
const dusk_of = (k) => page_colours.dusk_lit[page_index_of.get(k)];
const night_of = (k) => page_colours.rgb[page_colours.night[page_index_of.get(k)]];
const wanted = new Set([...own, ...[...own].map(dusk_of), ...[...own].map(night_of), ...kinds.flatMap((k) => rgb_of(k.mini)).filter((c) => c >= 0)]);
// The colours of theirs the palette lacks go to palette numbers nothing can draw and the pawn has not taken (still the tile set's own colour there), so they are the signed file's exactly, and the dusk is the page's exactly.
// They are written with the pictures and put on the palette when it loads: { index, colour }.
const set_palette = JSON.parse(readFileSync(join(a.out, 'tiles', 'ninja-test.json'), 'utf8')).palette;
const in_use = new Set([...wanted].filter((k) => exact.has(k)).map((k) => exact.get(k)));   // a number that holds one of their colours already (a free number can be one of their night colours)
const candidates = free_slots().filter((i) => i >= 48 && palette[i] === set_palette[i - 48] && !in_use.has(i));
// The baked light tables send every other number to a number of the palette (at night most colours go to 247 or 248): a candidate that is such a target is on the view in the dark, so their colour must never take it.
const light = JSON.parse(readFileSync(join(a.out, 'light.json'), 'utf8'));
const is_candidate = new Set(candidates);
const sent_to = new Set();
for (let c = 1; c < 256; c++) {
  if (is_candidate.has(c)) continue;
  for (const name of ['night', 'dusk', 'dusk_lit', 'lit_near', 'dark', 'dark2']) sent_to.add(light[name][c]);
  sent_to.add(light.dark[light.night[c]]);
  sent_to.add(light.dark[light.dusk[c]]);
}
const open_slots = candidates.filter((i) => !sent_to.has(i)).reverse();
const missing = [...wanted].filter((k) => !exact.has(k));
if (missing.length > open_slots.length) throw new Error('the kinds have ' + missing.length + ' colours the palette lacks and only ' + open_slots.length + ' numbers are free');
const extra = missing.sort((x, y) => y - x).map((colour, n) => ({ index: open_slots[n], colour }));
extra.forEach((e) => exact.set(e.colour, e.index));
const numbers = (t) => t.rgb.map((c) => (c ? exact.get(packed(c)) : 0));
const frames = walk_tokens.map(numbers);
const minis = kinds.map((k) => numbers(k.mini));
// The row of the Loika's picture where she starts, for the name tag that goes above her (the reference's tagTop): the higher of her two idle frames' first rows (the bob only moves her down).
const idle_top = (fr) => Number(page.run(`(() => { const t = creatureArt(0, 'idle', ${fr}, 1, false, false); for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (t.p[y * t.w + x] >= 0) return y; return t.h; })()`));
const top = Math.min(idle_top(0), idle_top(1));
const colour_of_number = new Map([...exact].map(([k, n]) => [n, k]));
function table_for(of) {   // each number their walk pictures use goes to the number of the colour the page draws it in
  const t = Array.from({ length: 256 }, (_, i) => i);
  for (const n of new Set(frames.flat().filter((v) => v))) t[n] = exact.get(of(colour_of_number.get(n)));
  return t;
}
const tables = { dusk: table_for(dusk_of), night: table_for(night_of) };
let first = 0;
const rows = kinds.map((k, n) => {
  const row = { sp: k.sp, first, frames: k.frames.length, mini: 1 + n, hop: k.hop };
  first += k.frames.length;
  return row;
});
const about = 'the kinds of the home region: one row a kind (sp, first, frames, mini: 1 + its mini\'s place or 0, hop), '
  + '32 x 32 walk frames and 12 x 12 minis as pictures of palette numbers of walk-art.json (0 is clear); '
  + 'the art desk\'s signed tokens put on the palette as they are; '
  + 'tables: the numbers the walk frames use, as the page draws them at dusk and at night';
const text = '{\n"format":' + FORMAT + ',\n"reference":"f901589",\n"about":"' + about + '",\n'
  + '"palette_extra":' + JSON.stringify(extra) + ',\n"tables":' + JSON.stringify(tables) + ',\n'
  + '"rows":' + JSON.stringify(rows) + ',\n"loika_top":' + top + ',\n'
  + '"frames":{"w":' + SIZE + ',"h":' + SIZE + ',"pics":[\n' + frames.map((f) => JSON.stringify(f)).join(',\n') + '\n]},\n'
  + '"minis":{"w":' + MINI_SIZE + ',"h":' + MINI_SIZE + ',"pics":[\n' + minis.map((f) => JSON.stringify(f)).join(',\n') + '\n]}\n}\n';
const file = join(a.out, 'creature-art.json');
if (a.check) {
  const same = readFileSync(file, 'utf8') === text;
  console.log(same ? 'creature-art.json is what the reference gives' : 'creature-art.json DIFFERS from the reference');
  process.exit(same ? 0 : 1);
}
writeFileSync(file, text);
console.log(JSON.stringify({ out: file, kinds: kinds.length, frames: frames.length, minis: minis.length, colours_wanted: wanted.size, colours_given_a_free_number: extra.length, free_numbers: open_slots.length }));
