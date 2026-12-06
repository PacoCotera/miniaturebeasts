// Bakes the pictures of the kinds a region holds (REGION_KINDS_HOME: Loika, Tuikis, Untuva) from the reference's own signed tokens (the
// art desk's: data/tokens.mjs SPECIES_ART idle and mini, STEP_ART step) and saves them as sources of assets/creature/: each frame and
// mini as a picture in the token's own colours, and the tables as one table source (docs/assets.md, 'A kind comes in'). The pictures are
// put on the 256-colour palette of assets/walk/palette.json by `tools/art-pack.mjs`: a colour the palette holds exactly keeps its number,
// a colour it lacks (theirs, and the page's dusk-lit and night colours of them) takes a free number, and nothing is redrawn. One row a
// kind says where its 32 x 32 frames start, how many it has (1: the idle; 2: the idle and the step), whether it has a 12 x 12 mini and
// whether its step is drawn 1 px higher.
//   node tools/bake-creature-art.mjs --ref <reference tree>           write assets/creature/ (the files and their source rows)
//   node tools/bake-creature-art.mjs --ref <reference tree> --check   bake again and compare with the files
// It ends with a line when the numbers the colours take are not the `kinds` range of the palette's source: move them there.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { join, extname } from 'node:path';
import { free_slots, range_numbers } from '../parity/palette-free.mjs';
import { table_read, picture_read, sources_write } from './art-source.mjs';
import { png_decode } from './png.mjs';
import { REGION_KINDS_HOME } from '../src/data/species.mjs';

const SIZE = 32;
const MINI_SIZE = 12;
const options = { ref: '', check: false };
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--check') options.check = true;
  else if (process.argv[i] === '--ref') options.ref = process.argv[++i];
  else throw new Error('unknown argument ' + process.argv[i]);
}
if (!options.ref) throw new Error('--ref <reference tree> is needed');

const harness = await import(pathToFileURL(join(options.ref, 'prototypes/exploration/tests/page-harness.mjs')).href);
const page = harness.makePage({ console: 'silent' });
page.run('newWorld(1);');
const ROOT = new URL('../', import.meta.url).pathname;
const palette_source = table_read(ROOT, 'walk/palette');
const palette = palette_source.tables['walk/palette'];
const exact = new Map();
palette.forEach((colour, i) => { if (i && colour && !exact.has(colour)) exact.set(colour, i); });
const packed = (colour) => (colour ? (colour[0] << 16) | (colour[1] << 8) | colour[2] : -1);
const page_index_of = new Map();

// What the page draws of a kind: its token as the page's colour indexes and as rgb (null: clear).
const token = (call, size) => {
  const result = JSON.parse(page.run(`JSON.stringify((() => { const t = ${call};
    return { w: t.w, h: t.h, page: Array.from(t.p), rgb: Array.from(t.p).map((i) => (i >= 0 ? RGB[i] : null)) }; })())`));
  if (result.w !== size || result.h !== size) throw new Error('a token of ' + call + ' is not ' + size + ' x ' + size);
  return result;
};
const rgb_of = (token) => token.rgb.map(packed);

// The kinds' frames, as the page draws them: the idle, and the step's second frame for a kind that steps. The step's first frame is the
// idle picture itself (checked), so it is not kept.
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
  return { sp, name: page.run(`SPECIES[${sp}].name`).toLowerCase(), frames, mini, hop: hoppers.includes(sp) ? 1 : 0 };
});
// The Loika's curled sleeper: her signed pictures of her asleep on her bed (the reference's own files, kept byte for byte), drawn in place
// of her idle. The page's token of each frame gives the colours' page numbers for the dusk and night tables; it must be the file's pixels.
const signed_rows = JSON.parse(readFileSync(join(options.ref, 'art/signed.json'), 'utf8'));
const curl_files = [0, 1].map((frame) => {
  const stem = 'prototypes/exploration/art/walk/loika-curl-loika-s01-idle-right-plain-curl-' + frame;
  const sign = signed_rows.signed.find((one) => one.path.startsWith(stem + '.'));
  if (sign === undefined) throw new Error(stem + ' is not in the signed list');
  const bytes = readFileSync(join(options.ref, sign.path));
  if (sign.sha256 !== createHash('sha256').update(bytes).digest('hex')) throw new Error(sign.path + ' is not its signed file');
  return { bytes, sign: sign.id, path: sign.path, file: 'loika_curl_' + frame + extname(sign.path) };
});
const curls = [0, 1].map((frame) => {
  const made_token = token(`tokenPB(CURLED_LOIKA.plain[${frame}], 32)`, SIZE);
  const file = png_decode(curl_files[frame].bytes);
  const same = made_token.rgb.every((colour, i) => {
    const pixel = Array.from(file.data.subarray(i * 4, i * 4 + 4));
    return colour === null ? pixel[3] === 0 : pixel[3] === 255 && colour.join() === pixel.slice(0, 3).join();
  });
  if (!same) throw new Error('the page\'s curled token ' + frame + ' is not its signed file');
  return made_token;
});
// The saddled Loika's four frames (the pixel desk's signed pictures, kept byte for byte): her idle (also her step's first frame), her step's
// second frame and her two curled frames. Each is found in the signed list by the path the list gives it, its file is read from where the
// reference keeps it, and the page's token of the same frame must be the file's pixels. Her left-facing files are not kept: the draw turns
// the right-facing one, as the page does for every kind.
const SADDLED_WALK = 'prototypes/exploration/index.html#STEP_ART/loika-s01-';
const SADDLED_DIR = 'art/walk-token-saddle-2/frames/loika-s01-';
const CURL_SADDLED = 'prototypes/exploration/art/walk/loika-curl-loika-s01-idle-right-saddled-curl-';
const EXT = extname(curl_files[0].path);   // the reference's picture files all carry one extension
const saddled_specs = [
  { name: 'saddled-idle', ledger: SADDLED_WALK + 'idle-right-saddled', path: SADDLED_DIR + 'idle-right-saddled' + EXT,
    call: 'creatureArt(0, \'idle\', 0, 1, false, true)' },
  { name: 'saddled-step', ledger: SADDLED_WALK + 'step-b-right-saddled', path: SADDLED_DIR + 'step-b-right-saddled' + EXT,
    call: 'creatureArt(0, \'step\', 1, 1, false, true)' },
  ...[0, 1].map((frame) => ({ name: 'saddled-curl_' + frame, ledger: CURL_SADDLED + frame + EXT, path: CURL_SADDLED + frame + EXT,
    call: 'tokenPB(CURLED_LOIKA.saddled[' + frame + '], 32)' })),
];
const saddled_files = saddled_specs.map((spec) => {
  const sign = signed_rows.signed.find((one) => one.path === spec.ledger);
  if (sign === undefined) throw new Error(spec.ledger + ' is not in the signed list');
  const bytes = readFileSync(join(options.ref, spec.path));
  if (sign.sha256 !== createHash('sha256').update(bytes).digest('hex')) throw new Error(spec.path + ' is not its signed file');
  const made_token = token(spec.call, SIZE);
  const file = png_decode(bytes);
  const same = made_token.rgb.every((colour, i) => {
    const pixel = Array.from(file.data.subarray(i * 4, i * 4 + 4));
    return colour === null ? pixel[3] === 0 : pixel[3] === 255 && colour.join() === pixel.slice(0, 3).join();
  });
  if (!same) throw new Error('the page\'s token ' + spec.name + ' is not its signed file');
  return { ...spec, bytes, sign: sign.id, token: made_token, file: 'loika_' + spec.name + EXT };
});
const walk_tokens = [...kinds.flatMap((k) => k.frames), ...curls, ...saddled_files.map((one) => one.token)];
// the page colour each of their colours is (two page colours can share one rgb: the token's own)
walk_tokens.forEach((token) => token.rgb.forEach((colour, i) => { if (colour) page_index_of.set(packed(colour), token.page[i]); }));

// What the page draws a wild one in: by day its own colours; at dusk the exact dusk-lit colour of each (DUSKLIT_RGB, the colour the seen
// land is drawn with, never snapped); at night the night table's (NIGHT, a page
// colour). The rewrite's own tables are made for the tile set's colours, so theirs are baked here, over their colours only. A mini is
// drawn by day only: its colours are the day colours.
const page_colours = JSON.parse(page.run('JSON.stringify({ rgb: RGB.map((c) => c ? (c[0] << 16) | (c[1] << 8) | c[2] : -1), night: NIGHT, '
  + 'dusk_lit: DUSKLIT_RGB.map((c) => c ? (c[0] << 16) | (c[1] << 8) | c[2] : -1) })'));
const own = new Set(walk_tokens.flatMap((token) => rgb_of(token)).filter((k) => k >= 0));
const dusk_of = (k) => page_colours.dusk_lit[page_index_of.get(k)];
const night_of = (k) => page_colours.rgb[page_colours.night[page_index_of.get(k)]];
const wanted = new Set([...own, ...[...own].map(dusk_of), ...[...own].map(night_of),
  ...kinds.flatMap((k) => rgb_of(k.mini)).filter((packed) => packed >= 0)]);
// The colours of theirs the palette lacks go to palette numbers nothing can draw and the explorer has not taken (the palette source's
// ranges `kinds` and `free`: free_slots), so they are the signed file's exactly, and the dusk is the page's exactly.
// They are written with the pictures and put on the palette when it loads: { index, colour }.
// a number that holds one of their colours already (a free number can be one of their night colours)
const in_use = new Set([...wanted].filter((k) => exact.has(k)).map((k) => exact.get(k)));
const candidates = free_slots().filter((i) => !in_use.has(i));
// The baked light tables send every other number to a number of the palette (at night most colours go to 247 or 248): a candidate that is
// such a target is on the view in the dark, so their colour must never take it.
const light_tables = table_read(ROOT, 'light/tables').tables;
const LIGHT_NAMES = ['night', 'dusk', 'dusk_lit', 'lit_near', 'dark', 'dark2'];
const light = Object.fromEntries(LIGHT_NAMES.map((name) => [name, light_tables['light/table_' + name.replace('_', '-')]]));
const is_candidate = new Set(candidates);
const sent_to = new Set();
for (let colour_index = 1; colour_index < 256; colour_index++) {
  if (is_candidate.has(colour_index)) continue;
  for (const name of LIGHT_NAMES) sent_to.add(light[name][colour_index]);
  sent_to.add(light.dark[light.night[colour_index]]);
  sent_to.add(light.dark[light.dusk[colour_index]]);
}
const open_slots = candidates.filter((i) => !sent_to.has(i)).reverse();
const missing = [...wanted].filter((k) => !exact.has(k));
if (missing.length > open_slots.length) throw new Error('the kinds have ' + missing.length + ' colours the palette lacks and only '
  + open_slots.length + ' numbers are free');
const extra = missing.sort((x, y) => y - x).map((colour, slot) => ({ index: open_slots[slot], colour }));
extra.forEach((extra_colour) => exact.set(extra_colour.colour, extra_colour.index));
const numbers = (token) => token.rgb.map((colour) => (colour ? exact.get(packed(colour)) : 0));
const frames = walk_tokens.map(numbers);
const minis = kinds.map((k) => numbers(k.mini));
// The row of the Loika's picture where she starts, for the name tag that goes above her (the reference's tagTop): the higher of her two
// idle frames' first rows (the bob only moves her down).
const idle_top = (fr) => Number(page.run(`(() => { const t = creatureArt(0, 'idle', ${fr}, 1, false, false);
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (t.p[y * t.w + x] >= 0) return y; return t.h; })()`));
const top = Math.min(idle_top(0), idle_top(1));
const colour_of_number = new Map([...exact].map(([k, number]) => [number, k]));
function table_for(of) {   // each number their walk pictures use goes to the number of the colour the page draws it in
  const table = Array.from({ length: 256 }, (_, i) => i);
  for (const number of new Set(frames.flat().filter((number) => number))) table[number] = exact.get(of(colour_of_number.get(number)));
  return table;
}
const tables = { dusk: table_for(dusk_of), night: table_for(night_of) };
let first = 0;
const rows = kinds.map((k, index) => {
  const row = { sp: k.sp, first, frames: k.frames.length, mini: 1 + index, hop: k.hop };
  first += k.frames.length;
  return row;
});
// What the baker saves, as sources of assets/creature/ (docs/assets.md): each frame and mini as a picture of the token's own colours (the
// art desk's signed pictures, a clear pixel alpha 0), and the tables as one table source. The pack tool puts the pictures back on the
// palette numbers with `colours` `exact`, the kinds' colours on the palette as the `palette-extra` tables say.
const BAKER = 'tools/bake-creature-art.mjs';
const BY = BAKER + ', from the reference\'s tokens (data/tokens.mjs SPECIES_ART and STEP_ART) put on the walk palette';
const TABLES_BY = BY + ': the rows, the dusk and night tables of the numbers the walk frames use as the page draws them, '
  + 'the colours the palette lacks and the numbers they take, the name tag\'s top';
const source_row = (made, sign, by) => ({ origin: 'rewrite', path: BAKER, made, by, desk: 'art', sign, licence: 'ours' });
const PICTURE_SOURCE = source_row('converted', 'pending', BY);
const TABLE_SOURCE = source_row('taken from the reference\'s code', 'table', TABLES_BY);

function rgba_of(token) {
  const data = new Uint8Array(token.w * token.h * 4);
  token.rgb.forEach((colour, i) => {
    if (colour) data.set([colour[0], colour[1], colour[2], 255], i * 4);
  });
  return data;
}

// The frames, then the minis, in the order of the pack's entries: a kind's idle, its step where it has one; then each kind's mini.
const pictures = [...kinds.flatMap((k) => k.frames.map((token, i) => ({ name: k.name + (i === 0 ? '_idle' : '_step'), token }))),
  ...kinds.map((k) => ({ name: 'mini_' + k.name, token: k.mini }))];
const made = pictures.map(({ name, token }) => ({
  row: { name: 'creature/' + name, ...PICTURE_SOURCE }, picture: { width: token.w, height: token.h, data: rgba_of(token) },
}));
// The curled frames and the saddled ones are the reference's signed files as they are: its own path, its pixel desk and its signed list's id.
const signed_row = (name, path, sign) => ({
  name: 'creature/' + name, origin: 'game', path, made: 'pixel', desk: 'pixel', sign, licence: 'ours',
});
const curl_made = [
  ...curl_files.map((file, frame) => ({ row: signed_row('loika_curl_' + frame, file.path, file.sign), bytes: file.bytes, file: file.file })),
  ...saddled_files.map((one) => ({ row: signed_row('loika_' + one.name, one.path, one.sign), bytes: one.bytes, file: one.file })),
];
const tables_of = {
  'creature/rows': rows.flatMap((row) => [row.first, row.frames, row.mini, row.hop]),
  'creature/table_dusk': tables.dusk,
  'creature/table_night': tables.night,
  'creature/palette-extra_at': extra.map((one) => one.index),
  'creature/palette-extra_colour': extra.map((one) => one.colour),
  'creature/top_loika': [top],
};
const tables_text = '{\n"format": 1,\n"tables": {\n'
  + Object.entries(tables_of).map(([name, numbers]) => JSON.stringify(name) + ': ' + JSON.stringify(numbers)).join(',\n') + '\n}\n}\n';

// The numbers the kinds' colours take are the `kinds` range of the palette's source: a species job moves them there.
const taken = extra.map((one) => one.index).sort((one, other) => one - other).join();
const ranged = range_numbers(palette_source, 'kinds').join();
const ranges_say = taken === ranged;
if (!ranges_say) {
  console.log('range `kinds` of assets/walk/palette.json is ' + ranged + ', the colours take ' + taken + ': set `kinds` and `free`');
}

if (options.check) {
  const saved = ({ row }) => Buffer.from(picture_read(ROOT, row.name).data);
  const same_curls = curl_made.every((one) => Buffer.compare(readFileSync(join(ROOT, 'assets/creature', one.file)), one.bytes) === 0);
  const same_pictures = same_curls && made.every((one) => Buffer.compare(saved(one), Buffer.from(one.picture.data)) === 0);
  const same_tables = readFileSync(join(ROOT, 'assets/creature/tables.json'), 'utf8') === tables_text;
  const same = same_pictures && same_tables && ranges_say;
  const words = 'pictures ' + same_pictures + ', tables ' + same_tables + ', palette ranges ' + ranges_say;
  console.log(same ? 'assets/creature/ is what the reference gives' : 'assets/creature/ DIFFERS from the reference (' + words + ')');
  process.exit(same ? 0 : 1);
}
sources_write(ROOT, 'creature', [...made, ...curl_made, { row: { name: 'creature/tables', ...TABLE_SOURCE }, text: tables_text }]);
console.log(JSON.stringify({ kinds: kinds.length, frames: frames.length, minis: minis.length, colours_wanted: wanted.size,
  colours_given_a_free_number: extra.length, free_numbers: open_slots.length, palette_ranges_say_so: ranges_say }));
