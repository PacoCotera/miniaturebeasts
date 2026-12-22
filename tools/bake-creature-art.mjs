// Bakes the pictures of the kinds a region holds (data/home-kinds.mjs: Loika, Tuikis, Untuva) and the Azkon's from the reference's own
// signed tokens (the
// art desk's: data/tokens.mjs SPECIES_ART idle and mini, STEP_ART step) and saves them as sources of assets/creature/: each frame and
// mini as a picture in the token's own colours, and the tables as one table source (docs/assets.md, 'A kind comes in'). The pictures are
// put on the 256-colour palette of assets/walk/palette.json by `tools/art-pack.mjs`: a colour the palette holds exactly keeps its number,
// a colour it lacks (theirs, and the page's dusk-lit and night colours of them) takes a free number, and nothing is redrawn. One row a
// kind says where its 32 x 32 frames start, how many it has (1: the idle; 2: the idle and the step), whether it has a 12 x 12 mini and
// whether its step is drawn 1 px higher.
//   node tools/bake-creature-art.mjs --ref <tree> --beats <folder> --frames <folder> --eat <folder> --poses <folder> --azkon <folder>
//     --azkon-mini <folder> --untuva <folder> --tuikis <folder> --rupar <folder> --untuva-eat <folder> --untuva-sleep <folder>
//     --tuikis-eat-sleep <folder> --rupar-eat <folder> --rupar-sleep <folder> --rupar-ground <folder> --rupar-mini <folder>
//     --azkon-sleep <folder> --azkon-eat <folder> --azkon-planted <folder> --untuva-sniff <folder>
//   write assets/creature/; add --check to bake again and compare with the files
// <tree> is the reference's tree, the first <folder> the pixel desk's marks folder of the beats, then the Loika's game frames (idle-0..3,
// walk-0..5, sleep-0..3 as signed by the art director; tools/credit-runner/runs/loika-game-frames-4/frames/), her eat frames (eat-0..3;
// loika-eat-frames-1/sel/), her alert (alert-0..1) and shake (shake-0..3) frames (loika-alert-shake-frames-2/sel/), the Azkon's game
// frames (idle-0..3, walk-0..5; azkon-game-frames-3/frames/), the Untuva's (untuva-game-frames-1/sel/), her eat frames (eat-0..3;
// untuva-eat-sleep-frames-1/frames/) and curled frames (untuva_curl_0..3; untuva-curl-frames-2/frames-d/), and the Azkon's sleep frames
// (sleep-0..3; azkon-eat-sleep-frames-1/frames/) and the Tuikis's game frames (idle-0..3, walk-0..5;
// tuikis-game-frames-3/sel/), her eat (eat-0..3) and sleep (sleep-0..3) frames (tuikis-eat-sleep-frames-1/sel/)
// and the Rupar's game frames (idle-0..3, walk-0..5; rupar-game-frames-2/sel/), her eat (eat-1, eat-2; rupar-eat-frames-2/frames/),
// sleep (sleep-0, sleep-1; rupar-eat-sleep-frames-1/frames/) and her mini (mini_rupar; rupar-mini-3/), all signed the same way.
// It ends with a line when the numbers the colours take are not the `kinds` range of the palette's source: move them there.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { join, extname } from 'node:path';
import { free_slots, range_numbers } from '../parity/palette-free.mjs';
import { table_read, picture_read, sources_write } from './art-source.mjs';
import { png_decode } from './png.mjs';
import { HOME_KINDS } from '../src/data/home-kinds.mjs';
import { SP_TUIKIS, SP_AZKON, SP_UNTUVA, SP_RUPAR, SP_PEPLOS } from '../src/data/species.mjs';
import { CREATURE_ROWS } from '../src/data/creatures.mjs';
import { grade, GRADES } from '../parity/bake-day-light.mjs';
import {
  TUIKIS_FRAMES, TUIKIS_FOLDER, TUIKIS_EAT_FRAMES, TUIKIS_SLEEP_FRAMES, TUIKIS_EAT_SLEEP_FOLDER, TUIKIS_DRINK_FRAMES, TUIKIS_DRINK_FOLDER,
  TUIKIS_FLEE_FRAMES, TUIKIS_FLEE_FOLDER,
} from './bake-tuikis-frames.mjs';
import {
  RUPAR_FRAMES, RUPAR_FOLDER, RUPAR_EAT_FRAMES, RUPAR_SLEEP_FRAMES, RUPAR_EAT_FOLDER, RUPAR_SLEEP_FOLDER, RUPAR_MINI, RUPAR_MINI_FOLDER,
  RUPAR_GROUND_FOLDER as GROUND_AT, ground_read,
} from './bake-rupar-frames.mjs';
import { peplos_load } from './bake-peplos-frames.mjs';
import {
  AZKON_FRAMES, AZKON_FOLDER, AZKON_MINI, AZKON_MINI_FOLDER, AZKON_SLEEP_FRAMES, AZKON_SLEEP_FOLDER, AZKON_EAT_FRAMES, AZKON_EAT_FOLDER,
  UNTUVA_FRAMES, UNTUVA_FOLDER, UNTUVA_FLINCH_FRAMES, UNTUVA_FLINCH_FOLDER, UNTUVA_SNIFF_FRAMES, UNTUVA_SNIFF_FOLDER,
  UNTUVA_EAT_FRAMES, UNTUVA_SLEEP_FRAMES, UNTUVA_EAT_FOLDER, UNTUVA_SLEEP_FOLDER, AZKON_PLANTED_FRAMES, AZKON_PLANTED_FOLDER,
} from './bake-azkon-untuva-frames.mjs';

const SIZE = 32, MINI_SIZE = 12;
const options = {
  ref: '', beats: '', frames: '', eat: '', poses: '', azkon: '', azkon_mini: '', untuva: '', tuikis: '', tuikis_eat_sleep: '',
  tuikis_drink: '', tuikis_flee: '', flee: '', rupar: '', rupar_eat: '', rupar_sleep: '', rupar_ground: '', rupar_mini: '', peplos: '',
  peplos_shadow: '', untuva_flinch: '', untuva_sniff: '', untuva_eat: '', untuva_sleep: '', azkon_sleep: '', azkon_eat: '',
  azkon_planted: '', check: false,
};
for (let i = 2; i < process.argv.length; i++) {
  const name = process.argv[i].replace(/^--/, '').replace(/-/g, '_');   // --azkon-mini sets options.azkon_mini
  if (!process.argv[i].startsWith('--') || !(name in options)) throw new Error('unknown argument ' + process.argv[i]);
  options[name] = name === 'check' ? true : process.argv[++i];
}
if (Object.entries(options).some(([name, value]) => name !== 'check' && !value)) {
  throw new Error('--ref <reference tree>, --beats <the pixel desk\'s beat marks folder>, --frames <her game frames folder> '
    + '--eat <her eat frames folder>, --poses <her alert and shake frames folder> --azkon <the Azkon\'s frames folder>, '
    + '--azkon-mini <her signed mini\'s folder>, --untuva <the Untuva\'s game frames folder>, --tuikis <the Tuikis\'s game frames folder> '
    + '--tuikis-eat-sleep <the Tuikis\'s eat and sleep frames folder> '
    + '--tuikis-drink <her drink frames folder> --flee <her flee frames folder> '
    + '--tuikis-flee <the Tuikis\'s flee frames folder> --rupar <the Rupar\'s game frames folder> '
    + '--rupar-eat <her eat folder> --rupar-sleep <her sleep folder> --rupar-ground <her ground folder> --rupar-mini <her mini folder> '
    + '--peplos <the Peplos\'s frames and mini folder> --peplos-shadow <her shadow folder> '
    + '--untuva-flinch <her flinch frame folder> --untuva-sniff <her sniff frame folder> --untuva-eat <her eat frames folder> '
    + '--untuva-sleep <her sleep frames folder> --azkon-sleep <the Azkon\'s sleep frames folder> '
    + '--azkon-planted <her planted frames folder> and --azkon-eat <her eat frames folder> are needed');
}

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
// The kinds the pack holds: every kind a baked land holds (the home region's, the Tuikis and the Azkon of the Cliffs), in the pack's order.
const kinds = [...new Set([...HOME_KINDS, SP_TUIKIS, SP_AZKON])].sort((lo, hi) => lo - hi).map((sp) => {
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
// The Loika's game frames (the art director's signed ones, kept byte for byte): her idle (4, one a beat), her walk (6, one a half step),
// her sleep (4, one a beat), her eat (4, one a beat, in --eat's folder), her alert (2) and her shake (4, in --poses' folder; shake-3 is
// the file of shake-1). They are 32 x 32 pictures of the 8 colours of her signed idle, not in the
// reference's tree: the pixel desk's frames folder is given with --frames. Each file's sha256 is the one the art desk signed it by
// (slot pixel/loika-game/<name>). The
// page colour of each colour is the signed idle's own, so the dusk and night tables are the page's. They take the place of her idle and
// step tokens and of her two curled pictures.
const GAME_FRAMES = [
  { name: 'idle-0', sign: 'fe6506ec47', sha256: '7022e3af38dbeebb1ea71b85ff2dd46878f6cec0eb40c6231e0800024e42fa13' },
  { name: 'idle-1', sign: '441f0924a3', sha256: 'dd9e0729444b5cfdb70e0c9c23878b79c01e2d55736cc21edd2b52f900d57d35' },
  { name: 'idle-2', sign: '88addf47a5', sha256: '0fd7b6f4aa07afaa4100adcbecfc18b12823af498b90b4c54b9415851c9d5838' },
  { name: 'idle-3', sign: 'c4dfe8bb10', sha256: '09ff292c37dffa353bc2050b67081b2ace0b517496980560921e4e7f22becb02' },
  { name: 'walk-0', sign: 'fda3f37199', sha256: '83a4d4a14893d6a915d6df3728142d27e3c5c4cb62e66d2bb11b2a0e121a9747' },
  { name: 'walk-1', sign: '75bc89a171', sha256: '0035621031db25a1463c611e8c66e4de00b52f89a7d625e9569671347ff2b9a6' },
  { name: 'walk-2', sign: 'c12819d15e', sha256: 'a861fb93db3d51e87ec59e2e224a75d2490606f0e58cd03824b806c5c12b1424' },
  { name: 'walk-3', sign: '191b31a301', sha256: '621e7de5bb59234806fef716b7b26e50c6b914723e11f5b568c06107357285c8' },
  { name: 'walk-4', sign: 'e81edae470', sha256: 'f28654cb0c9456ec945945f95cd993d70f6f9caaaea50e6f6fa49b087eb56f42' },
  { name: 'walk-5', sign: 'b4b12fb417', sha256: 'ddaafe245b9ca194f5ad37bcb1176591c3776f61a88d120e9bfa9a6a3855e0ff' },
  { name: 'sleep-0', sign: 'f5cac0ac90', sha256: '5a16503032807d03a5801ef3e3052bd0440a196532143477db5edfd1a6004683' },
  { name: 'sleep-1', sign: '7afead0908', sha256: '73b20d266e46e9b48a2771a5b80608590a93b6c6d64eae732b76081036d6754b' },
  { name: 'sleep-2', sign: '5006e9b3ec', sha256: 'b2c3acc9e0211f9ff8be3b8065411bba52dab8f38fa66ed893ebf6b8a5a60a8d' },
  { name: 'sleep-3', sign: '1d5e932711', sha256: '73b20d266e46e9b48a2771a5b80608590a93b6c6d64eae732b76081036d6754b' },
  { name: 'eat-0', sign: '1ed3ce9c41', sha256: '0f4f7777a0da76795695fb5c2976acf98d6b7e9a2e5aee339c04f152ca7d7517' },
  { name: 'eat-1', sign: 'f415e3dcea', sha256: '8547728589ff2839c6f98cdab11643595126539be61c41762a1e638eef296d43' },
  { name: 'eat-2', sign: '2b838754a5', sha256: 'f73fd7d9e5eadebf37aa9499c31c561c4d5a255e564779c97f5d94877c475612' },
  { name: 'eat-3', sign: 'a7f8a34d89', sha256: 'de2c49469375c97d86dc4a4e64ca06f164fc9f4f8624f30e1bb26cdaae6989da' },
  { name: 'alert-0', sign: '18ac98ff6d', sha256: '48688bf072b569541a3ed5d9d4b8f9657d88e51dbd2006029c6a1a046dc467b7' },
  { name: 'alert-1', sign: '716aa576e1', sha256: '3f89460e625bd13a205a655f8dc6e0851f246c0cfdc1f05de06e890006ef9706' },
  { name: 'shake-0', sign: 'ee7c84860a', sha256: '9974ea589266cb35732f7eca93c1ca42a8d75b8c5a78893dab04eec8e8252cce' },
  { name: 'shake-1', sign: '7c2fa394e9', sha256: '570ebdbcc78937f7f25b6705bbdbea710b04a2ecb5d39f94b760a1168b968432' },
  { name: 'shake-2', sign: '2afb1117fc', sha256: '585e0598b40d7bb014a4ef5873d8486f4246612c34e3dd19678d65d5fd661950' },
  { name: 'shake-3', sign: '7c2fa394e9', sha256: '570ebdbcc78937f7f25b6705bbdbea710b04a2ecb5d39f94b760a1168b968432' },
  { name: 'flee-0', sign: '8bc55dad82', sha256: '07c8d9487e02f26499238cc369b0975e9f8e0c0e769a76be2fd22f2a3d6fc5f5' },
  { name: 'flee-1', sign: '33c51fb235', sha256: 'a33846942a97c9d58ebdc1e125d54d0547d033929a60be555db17a9b1e1bdab9' },
  { name: 'flee-2', sign: 'c64a3ad3f0', sha256: '8ac5f7de7a9f72287fb19c75da17dfd8762b13500a9155f34935f3c791d5f7e3' },
  { name: 'flee-3', sign: '39b6b37975', sha256: 'c0f33285a9a4fd7411b5de7900d70f18b4f9fe39fad803e494c11d8134648aa3' },
];
const LOIKA_IDLE_FRAMES = 4;   // her frames in the pack: these idle ones, then 6 of her walk
const GAME_FOLDER = 'tools/credit-runner/runs/loika-game-frames-4/frames/';
const EAT_FOLDER = 'tools/credit-runner/runs/loika-eat-frames-1/sel/';
const POSE_FOLDER = 'tools/credit-runner/runs/loika-alert-shake-frames-2/sel/';
const FLEE_FOLDER = 'tools/credit-runner/runs/loika-flee-frames-3/frames/';
// Where a signed frame is: its folder in the job that made it, and the folder the baker is given for it.
const is_pose = (name) => name.startsWith('alert-') || name.startsWith('shake-');
const given_of = (name) => (name.startsWith('eat-') ? options.eat : name.startsWith('flee-') ? options.flee
  : is_pose(name) ? options.poses : options.frames);
const signed_rows = JSON.parse(readFileSync(join(options.ref, 'art/signed.json'), 'utf8'));
const EXT = extname(signed_rows.signed[0].path);   // the reference's picture files all carry one extension
const loika_kind = kinds.find((k) => k.sp === 0);
const azkon_kind = kinds.find((k) => k.sp === SP_AZKON);
const untuva_kind = kinds.find((k) => k.sp === SP_UNTUVA);
const tuikis_kind = kinds.find((k) => k.sp === SP_TUIKIS);
const rupar_kind = kinds.find((k) => k.sp === SP_RUPAR);
const peplos_kind = kinds.find((k) => k.sp === SP_PEPLOS);
// A signed frame as the pictures of the pack take it: the file read from `folder`, its sha256 the signed one, 32 x 32, whole pixels, and
// every colour one of the kind's own token (`own`: the page's token of its idle, whose colours' page numbers the frame takes; the dusk
// and night tables are the page's).
function game_file(frame, folder, own) {
  const page_of_rgb = new Map();
  own.rgb.forEach((colour, i) => { if (colour) page_of_rgb.set(packed(colour), own.page[i]); });
  const bytes = readFileSync(join(folder, frame.name + EXT));
  if (createHash('sha256').update(bytes).digest('hex') !== frame.sha256) throw new Error(frame.name + ' is not its signed file');
  const file = png_decode(bytes);
  if (file.width !== SIZE || file.height !== SIZE) throw new Error(frame.name + ' is not ' + SIZE + ' x ' + SIZE);
  const rgb = [], page_numbers = [];
  for (let i = 0; i < SIZE * SIZE; i++) {
    const pixel = Array.from(file.data.subarray(i * 4, i * 4 + 4));
    if (pixel[3] === 0) { rgb.push(null); page_numbers.push(-1); continue; }
    if (pixel[3] !== 255) throw new Error(frame.name + ' has a part-clear pixel');
    const at = page_of_rgb.get(packed(pixel));
    if (at === undefined) throw new Error(frame.name + ' has a colour her signed idle does not');
    rgb.push(pixel.slice(0, 3)); page_numbers.push(at);
  }
  return { ...frame, bytes, token: { ...own, page: page_numbers, rgb } };
}
const game_files = GAME_FRAMES.map((frame) => game_file(frame, given_of(frame.name), loika_kind.frames[0]));
const untuva_files = UNTUVA_FRAMES.map((frame) => game_file(frame, options.untuva, untuva_kind.frames[0]));
const tuikis_files = TUIKIS_FRAMES.map((frame) => game_file(frame, options.tuikis, tuikis_kind.frames[0]));
const tuikis_eat_files = TUIKIS_EAT_FRAMES.map((frame) => game_file(frame, options.tuikis_eat_sleep, tuikis_kind.frames[0]));
const tuikis_sleep_files = TUIKIS_SLEEP_FRAMES.map((frame) => game_file(frame, options.tuikis_eat_sleep, tuikis_kind.frames[0]));
const tuikis_drink_files = TUIKIS_DRINK_FRAMES.map((frame) => game_file(frame, options.tuikis_drink, tuikis_kind.frames[0]));
const tuikis_flee_files = TUIKIS_FLEE_FRAMES.map((frame) => game_file(frame, options.tuikis_flee, tuikis_kind.frames[0]));
const rupar_files = RUPAR_FRAMES.map((frame) => game_file(frame, options.rupar, rupar_kind.frames[0]));
const rupar_eat_files = RUPAR_EAT_FRAMES.map((frame) => game_file(frame, options.rupar_eat, rupar_kind.frames[0]));
const rupar_sleep_files = RUPAR_SLEEP_FRAMES.map((frame) => game_file(frame, options.rupar_sleep, rupar_kind.frames[0]));
// The Peplos's pictures, mini and shadow (tools/bake-peplos-frames.mjs): her colours are her signed frames' own.
const use = { game_file, packed, own: peplos_kind.frames[0], mini_size: MINI_SIZE, ext: EXT };
const peplos = peplos_load(options.peplos, options.peplos_shadow, use);
const untuva_flinch_files = UNTUVA_FLINCH_FRAMES.map((frame) => game_file(frame, options.untuva_flinch, untuva_kind.frames[0]));
const untuva_sniff_files = UNTUVA_SNIFF_FRAMES.map((frame) => game_file(frame, options.untuva_sniff, untuva_kind.frames[0]));
const untuva_eat_files = UNTUVA_EAT_FRAMES.map((frame) => game_file(frame, options.untuva_eat, untuva_kind.frames[0]));
const untuva_sleep_files = UNTUVA_SLEEP_FRAMES.map((frame) => game_file(frame, options.untuva_sleep, untuva_kind.frames[0]));
const azkon_files = AZKON_FRAMES.map((frame) => game_file(frame, options.azkon, azkon_kind.frames[0]));
const azkon_sleep_files = AZKON_SLEEP_FRAMES.map((frame) => game_file(frame, options.azkon_sleep, azkon_kind.frames[0]));
const azkon_eat_files = AZKON_EAT_FRAMES.map((frame) => game_file(frame, options.azkon_eat, azkon_kind.frames[0]));
const azkon_mini_bytes = readFileSync(join(options.azkon_mini, AZKON_MINI.name + EXT));
if (createHash('sha256').update(azkon_mini_bytes).digest('hex') !== AZKON_MINI.sha256) throw new Error('her mini is not its signed file');
const azkon_mini_file = png_decode(azkon_mini_bytes);
azkon_kind.mini.rgb.forEach((colour, i) => {
  const pixel = Array.from(azkon_mini_file.data.subarray(i * 4, i * 4 + 4));
  const same = colour ? pixel[3] === 255 && colour.every((part, at) => part === pixel[at]) : pixel[3] === 0;
  if (azkon_mini_file.width !== MINI_SIZE || !same) throw new Error('her signed mini is not the reference\'s token of her');
});
// The Rupar has no mini in the reference: hers is the signed file, 12 x 12, whole pixels, of her own idle's colours only.
const rupar_mini_bytes = readFileSync(join(options.rupar_mini, RUPAR_MINI.name + EXT));
if (createHash('sha256').update(rupar_mini_bytes).digest('hex') !== RUPAR_MINI.sha256) throw new Error('her mini is not its signed file');
const rupar_mini_file = png_decode(rupar_mini_bytes);
if (rupar_mini_file.width !== MINI_SIZE || rupar_mini_file.height !== MINI_SIZE) throw new Error('her signed mini is not 12 x 12');
const rupar_own = new Set(rgb_of(rupar_kind.frames[0]));
rupar_kind.mini = { ...rupar_kind.mini, rgb: Array.from({ length: MINI_SIZE * MINI_SIZE }, (_, i) => {
  const pixel = Array.from(rupar_mini_file.data.subarray(i * 4, i * 4 + 4));
  if (pixel[3] === 0) return null;
  if (pixel[3] !== 255 || !rupar_own.has(packed(pixel))) throw new Error('her signed mini has a pixel that is not one of her own colours');
  return pixel.slice(0, 3);
}) };
peplos_kind.mini = { ...peplos_kind.mini, rgb: peplos.mini_rgb };
const game_of = (prefix) => game_files.filter((frame) => frame.name.startsWith(prefix));
const azkon_of = (prefix) => azkon_files.filter((frame) => frame.name.startsWith(prefix));
loika_kind.frames = [...game_of('idle-'), ...game_of('walk-')].map((frame) => frame.token);
untuva_kind.frames = untuva_files.map((frame) => frame.token);
tuikis_kind.frames = tuikis_files.map((frame) => frame.token);
rupar_kind.frames = rupar_files.map((frame) => frame.token);
peplos_kind.frames = peplos.frames.map((frame) => frame.token);
azkon_kind.frames = [...azkon_of('idle-'), ...azkon_of('walk-')].map((frame) => frame.token);
const curls = game_of('sleep-').map((frame) => frame.token);
const curl_files = game_of('sleep-');
// The saddled Loika's four frames (the pixel desk's signed pictures, kept byte for byte): her idle (also her step's
// first frame), her step's second frame and her two curled frames. Each is found in the signed list by the path the list gives it,
// its file is read from where the reference keeps it, and the page's token of the same frame must be the file's pixels. Her
// left-facing files are not kept: the draw turns the right-facing one, as the page does for every kind.
const SADDLED_WALK = 'prototypes/exploration/index.html#STEP_ART/loika-s01-';
const SADDLED_DIR = 'art/walk-token-saddle-2/frames/loika-s01-';
const CURL_SADDLED = 'prototypes/exploration/art/walk/loika-curl-loika-s01-idle-right-saddled-curl-';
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
// The Loika's 17 idle-beat pictures (the pixel desk's signed exports of the reference's WILD_BEAT rows, kept byte for byte): the look's
// seven frames of each coat and the groom's two plain and one saddled. They are not in the reference's tree: the pixel desk's marks folder
// is given with --beats. The page's token of each row must be the file's pixels. Each is drawn through the same dusk and night tables.
const BEAT_SIGNS = [
  { beat: 'look', coat: 'plain', signs: ['c284737199', '80d93e9503', '4712ce0fd0', 'd80f237323',
    'e79142031c', '1ed394d6b5', 'e034556639'] },
  { beat: 'look', coat: 'saddled', signs: ['1b1a768db6', '145d045352', 'baeeb1bca6', '7c2d87d9ab',
    '69c7e8e0eb', '479d0d893b', 'c079b57920'] },
  { beat: 'groom', coat: 'plain', signs: ['1392498dd4', 'be6d835d61'] },
  { beat: 'groom', coat: 'saddled', signs: ['710a7e85df'] },
];
const BEAT_FOLDER = 'tools/credit-runner/runs/pixel-beats-1/marks/';
const beat_files = BEAT_SIGNS.flatMap(({ beat, coat, signs }) => signs.map((sign, i) => {
  const stem = 'beat_' + beat + '_' + coat + '_' + (i + 1) + '_32';   // the signed file's own name
  const bytes = readFileSync(join(options.beats, stem + EXT));
  const made_token = token(`tokenPB(WILD_BEAT.${beat}.${coat}[${i}], 32)`, SIZE);
  const file = png_decode(bytes);
  const same = made_token.rgb.every((colour, at) => {
    const pixel = Array.from(file.data.subarray(at * 4, at * 4 + 4));
    return colour === null ? pixel[3] === 0 : pixel[3] === 255 && colour.join() === pixel.slice(0, 3).join();
  });
  if (!same) throw new Error('the page\'s token ' + stem + ' is not its signed file');
  return { name: 'loika-beat_' + beat + '-' + coat + '_' + i, sign, bytes, token: made_token,
    path: BEAT_FOLDER + stem + EXT, file: stem + EXT };
}));
const walk_tokens = [...kinds.flatMap((k) => k.frames), ...curls, ...saddled_files.map((one) => one.token),
  ...beat_files.map((one) => one.token)];
// the page colour each of their colours is (two page colours can share one rgb: the token's own)
walk_tokens.forEach((token) => token.rgb.forEach((colour, i) => {
  if (colour && token.page[i] >= 0) page_index_of.set(packed(colour), token.page[i]);
}));

// What the page draws a wild one in: by day its own colours; at dusk the exact dusk-lit colour of each (DUSKLIT_RGB, the colour the seen
// land is drawn with, never snapped); at night the night grade of its colour (below).
// The rewrite's own tables are made for the tile set's colours, so theirs are baked here, over their colours only. A mini is
// drawn by day only: its colours are the day colours.
const page_colours = JSON.parse(page.run('JSON.stringify({ rgb: RGB.map((c) => c ? (c[0] << 16) | (c[1] << 8) | c[2] : -1), night: NIGHT, '
  + 'dusk_lit: DUSKLIT_RGB.map((c) => c ? (c[0] << 16) | (c[1] << 8) | c[2] : -1) })'));
// The numbers the palette has left are the home kinds' (their dusk colours, then their night colours): the Azkon's frames come after them
// and take what is left, so no colour of a home kind moves when she comes in. Her day colours and her mini are the palette's exactly.
const colours_of = (tokens) => new Set(tokens.flatMap((token) => rgb_of(token)).filter((k) => k >= 0));
// The Peplos's day colours take numbers as the minis' do; her dusk and her night take the nearest the palette holds, as the Azkon's.
const own = colours_of(walk_tokens.filter((token) => !azkon_kind.frames.includes(token) && !peplos_kind.frames.includes(token)));
const azkon_own = colours_of(azkon_kind.frames);
// A colour of the reference's: the page's dusk-lit colour of it. The Peplos's own are the page's function of the colour (duskLitRgb).
const amber_dark = JSON.parse(page.run('JSON.stringify(RGB[DARK[C.amber]])'));
const dusk_script = (k) => `JSON.stringify(duskLitRgb([${k >> 16}, ${(k >> 8) & 255}, ${k & 255}], ${JSON.stringify(amber_dark)}))`;
const dusk_page = (k) => packed(JSON.parse(page.run(dusk_script(k))).map(Math.round));
const dusk_of = (k) => (page_index_of.has(k) ? page_colours.dusk_lit[page_index_of.get(k)] : dusk_page(k));
// At night the colours are the night grade of the day colours, the grade the ground is drawn with (parity/bake-day-light.mjs), kept exact:
// the reference's own night table sent them to the page's darkest colours (luma 25 to 58), darker than the ground in the lamp (AD 12-07).
const night_graded = (k) => packed(grade([k >> 16, (k >> 8) & 255, k & 255], GRADES.night).map(Math.round));
const night_page = (k) => (page_index_of.has(k) ? page_colours.rgb[page_colours.night[page_index_of.get(k)]]
  : nearest_held(night_graded(k)));
// Her dusk colour the palette has no number for: the nearest colour the palette holds (squared distance in rgb, the lower number first).
const distance = (one, other) => [16, 8, 0].reduce((sum, shift) => sum + (((one >> shift) & 255) - ((other >> shift) & 255)) ** 2, 0);
const nearest_held = (k) => [...exact].reduce((best, entry) => (distance(k, entry[0]) < distance(k, best[0]) ? entry : best))[0];
const dusk_held = (k) => (exact.has(dusk_of(k)) ? dusk_of(k) : nearest_held(dusk_of(k)));
const minied = kinds;
const base = new Set([...own, ...[...own].map(dusk_of), ...minied.flatMap((k) => rgb_of(k.mini)).filter((packed) => packed >= 0),
  ...peplos.colours.keys()]);
// The colours of theirs the palette lacks go to palette numbers nothing can draw and the explorer has not taken (the palette source's
// ranges `kinds` and `free`: free_slots), so they are the signed file's exactly, and the dusk is the page's exactly.
// They are written with the pictures and put on the palette when it loads: { index, colour }.
// The baked light tables send every other number to a number of the palette (at night most colours go to 247 or 248): a candidate that is
// such a target is on the view in the dark, so their colour must never take it.
const light_tables = { ...table_read(ROOT, 'light/tables').tables, ...table_read(ROOT, 'light/day').tables };
const LIGHT_NAMES = ['night', 'dusk', 'crown', 'lit_near', 'dark'];
const light = Object.fromEntries(LIGHT_NAMES.map((name) => [name, light_tables['light/table_' + name.replace('_', '-')]]));
// The numbers a set of wanted colours may take, highest first, and the colours of it the palette lacks.
function slots_for(wanted) {
  // a number that holds one of their colours already (a free number can be one of their night colours)
  const in_use = new Set([...wanted].filter((k) => exact.has(k)).map((k) => exact.get(k)));
  const candidates = free_slots().filter((i) => !in_use.has(i));
  const is_candidate = new Set(candidates);
  const sent_to = new Set();
  for (let colour_index = 1; colour_index < 256; colour_index++) {
    if (is_candidate.has(colour_index)) continue;
    for (const name of LIGHT_NAMES) sent_to.add(light[name][colour_index]);
    sent_to.add(light.dark[light.night[colour_index]]);
    sent_to.add(light.dark[light.dusk[colour_index]]);
  }
  return { open_slots: candidates.filter((i) => !sent_to.has(i)).reverse(), missing: [...wanted].filter((k) => !exact.has(k)) };
}
// A night colour takes a number only where one is left after the day, the dusk and the minis (the brightest first); every other night
// colour is the colour the reference's night table gave it, a colour the palette holds.
const base_slots = slots_for(base);
const room = base_slots.open_slots.length - base_slots.missing.length;
const night_lacking = [...own].map(night_graded).filter((k) => !exact.has(k) && !base.has(k));
const night_taken = new Set([...new Set(night_lacking)].sort((x, y) => y - x).slice(0, Math.max(room, 0)));
// The Untuva's frill and its shade keep a rose and a brown at night: two colours the palette already holds (art 12-11), the night grade
// would send them to blue-grey and the curled frill is lost. Nothing new on the palette.
// The Tuikis's lit tail ball (gold ffd441, only hers and her mini's) keeps one dim warm amber, an ember, instead of the slate (art 12-13):
// b36f3c is on the palette already (number 63). Its shade d89b14 is the Azkon's too, so it keeps the night grade.
const NIGHT_HELD = new Map([[0xff80c0, 0x6b1e33], [0xc3387e, 0x4b3023], [0xffd441, 0xb36f3c], [0x954625, 0x7b473c]]);
function night_of(k) {
  if (NIGHT_HELD.has(k)) return NIGHT_HELD.get(k);
  const graded = night_graded(k);
  return exact.has(graded) || base.has(graded) || night_taken.has(graded) ? graded : night_page(k);
}
const wanted = new Set([...base, ...[...own].map(night_of)]);
const { open_slots, missing } = slots_for(wanted);
if (missing.length > open_slots.length) throw new Error('the kinds have ' + missing.length + ' colours the palette lacks and only '
  + open_slots.length + ' numbers are free');
const extra = missing.sort((x, y) => y - x).map((colour, slot) => ({ index: open_slots[slot], colour }));
extra.forEach((extra_colour) => exact.set(extra_colour.colour, extra_colour.index));
const numbers = (token) => token.rgb.map((colour) => (colour ? exact.get(packed(colour)) : 0));
const frames = walk_tokens.map(numbers);
const minis = minied.map((k) => numbers(k.mini));
// The row of the Loika's picture where she starts, for the name tag that goes above her (the reference's tagTop): the highest first row.
const first_row = (token) => Math.floor(token.rgb.findIndex((colour) => colour !== null) / SIZE);
const top = Math.min(...loika_kind.frames.slice(0, LOIKA_IDLE_FRAMES).map(first_row));
const colour_of_number = new Map([...exact].map(([k, number]) => [number, k]));
const SLAT = exact.get(0xf2671b); page_index_of.set(0xf2671b, SLAT);   // slat-2's explorer orange, palette 39: dusk and night as the page's
function table_for(of) {   // each number their walk pictures use goes to the number of the colour the page draws it in
  const table = Array.from({ length: 256 }, (_, i) => i);
  for (const number of new Set([...frames.flat(), SLAT].filter((number) => number))) table[number] = exact.get(of(colour_of_number.get(number)));
  return table;
}
const tables = { dusk: table_for(dusk_held), night: table_for(night_of) };
let first = 0;
// One row for each kind number up to the Azkon's, so a reader finds a kind's row by its number (data/creatures.mjs creature_row_get); a
// kind the pack has no pictures of has a row of zeros.
const rows = Array.from({ length: CREATURE_ROWS }, (_, sp) => {
  const index = kinds.findIndex((k) => k.sp === sp);
  if (index < 0) return { first: 0, frames: 0, mini: 0, hop: 0 };
  const hops = ![rupar_kind, peplos_kind].includes(kinds[index]);
  const row = { first, frames: kinds[index].frames.length, mini: index + 1, hop: hops ? kinds[index].hop : 0 };
  first += row.frames;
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
const kind_frames = (k) => k.frames.map((token, i) => ({ name: k.name + (i === 0 ? '_idle' : '_step'), token }));
const own_frames = [loika_kind, untuva_kind, tuikis_kind, rupar_kind, peplos_kind, azkon_kind];
const pictures = [...kinds.filter((k) => !own_frames.includes(k)).flatMap(kind_frames),
  ...kinds.filter((k) => ![azkon_kind, rupar_kind, peplos_kind].includes(k)).map((k) => ({ name: 'mini_' + k.name, token: k.mini }))];
const made = pictures.map(({ name, token }) => ({
  row: { name: 'creature/' + name, ...PICTURE_SOURCE }, picture: { width: token.w, height: token.h, data: rgba_of(token) },
}));
// The curled and saddled frames are the reference's signed files as they are: its own path, pixel desk and signed list's id.
const signed_row = (name, path, sign) => ({
  name: 'creature/' + name, origin: 'game', path, made: 'pixel', desk: 'pixel', sign, licence: 'ours',
});
const game_row = (frame, name, folder) => ({
  row: { ...signed_row(name, folder + frame.name + EXT, frame.sign),
    origin: 'pixel-desk' },
  bytes: frame.bytes, file: name + EXT,
});
const curl_made = [
  ...game_of('idle-').map((frame, i) => game_row(frame, 'loika_idle_' + i, GAME_FOLDER)),
  ...game_of('walk-').map((frame, i) => game_row(frame, 'loika_walk_' + i, GAME_FOLDER)),
  ...tuikis_files.map((frame) => game_row(frame, 'tuikis_' + frame.name.replace('-', '_'), TUIKIS_FOLDER)),
  ...untuva_files.map((frame) => game_row(frame, 'untuva_' + frame.name.replace('-', '_'), UNTUVA_FOLDER)),
  ...azkon_files.map((frame) => game_row(frame, 'azkon_' + frame.name.replace('-', '_'), AZKON_FOLDER)),
  ...rupar_files.map((frame) => game_row(frame, 'rupar_' + frame.name.replace('-', '_'), RUPAR_FOLDER)),
  game_row({ ...AZKON_MINI, bytes: azkon_mini_bytes }, 'mini_azkon', AZKON_MINI_FOLDER),
  game_row({ ...RUPAR_MINI, bytes: rupar_mini_bytes }, 'mini_rupar', RUPAR_MINI_FOLDER),
  ...peplos.rows(game_row),
  ...curl_files.map((frame, i) => game_row(frame, 'loika_curl_' + i, GAME_FOLDER)),
  ...saddled_files.map((one) => ({ row: signed_row('loika_' + one.name, one.path, one.sign), bytes: one.bytes, file: one.file })),
  ...beat_files.map((one) => ({
    row: { ...signed_row(one.name, one.path, one.sign), origin: 'pixel-desk' }, bytes: one.bytes, file: one.file,
  })),
  ...game_of('eat-').map((frame, i) => game_row(frame, 'loika_eat_' + i, EAT_FOLDER)),
  ...game_of('alert-').map((frame, i) => game_row(frame, 'loika_alert_' + i, POSE_FOLDER)),
  ...game_of('shake-').map((frame, i) => game_row(frame, 'loika_shake_' + i, POSE_FOLDER)),
  ...game_of('flee-').map((frame, i) => game_row(frame, 'loika_flee_' + i, FLEE_FOLDER)),
  ...tuikis_flee_files.map((frame, i) => game_row(frame, 'tuikis_flee_' + i, TUIKIS_FLEE_FOLDER)),
  ...untuva_flinch_files.map((frame, i) => game_row(frame, 'untuva_flinch_' + i, UNTUVA_FLINCH_FOLDER)),
  ...AZKON_PLANTED_FRAMES.map((frame, i) => game_row(game_file(frame, options.azkon_planted, azkon_kind.frames[0]), 'azkon_planted_' + i,
    AZKON_PLANTED_FOLDER)),
  ...untuva_eat_files.map((frame, i) => game_row(frame, 'untuva_eat_' + i, UNTUVA_EAT_FOLDER)),
  ...untuva_sleep_files.map((frame, i) => game_row(frame, 'untuva_curl_' + i, UNTUVA_SLEEP_FOLDER)),
  ...azkon_sleep_files.map((frame, i) => game_row(frame, 'azkon_curl_' + i, AZKON_SLEEP_FOLDER)),
  ...tuikis_eat_files.map((frame, i) => game_row(frame, 'tuikis_eat_' + i, TUIKIS_EAT_SLEEP_FOLDER)),
  ...tuikis_sleep_files.map((frame, i) => game_row(frame, 'tuikis_curl_' + i, TUIKIS_EAT_SLEEP_FOLDER)),
  ...tuikis_drink_files.map((frame, i) => game_row(frame, 'tuikis_drink_' + i, TUIKIS_DRINK_FOLDER)),
  ...azkon_eat_files.map((frame, i) => game_row(frame, 'azkon_eat_' + i, AZKON_EAT_FOLDER)),
  ...rupar_eat_files.map((frame, i) => game_row(frame, 'rupar_eat_' + i, RUPAR_EAT_FOLDER)),
  ...rupar_sleep_files.map((frame, i) => game_row(frame, 'rupar_curl_' + i, RUPAR_SLEEP_FOLDER)),
  ...ground_read(options.rupar_ground, EXT).map((frame, i) => game_row(frame, 'rupar_ground_' + i, GROUND_AT)),
  ...untuva_sniff_files.map((frame, i) => game_row(frame, 'untuva_sniff_' + i, UNTUVA_SNIFF_FOLDER)),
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
