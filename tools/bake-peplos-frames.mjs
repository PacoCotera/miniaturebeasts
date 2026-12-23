// The Peplos's game frames for tools/bake-creature-art.mjs (signed by the art desk, slots pixel/peplos-game/<name>; the signs are the art
// ledger's ids): her idle (4, one a beat) and her flutter (6, her walk; played faster, her flee).
// Her bob (4, her habit), her settled (2) and her asleep (2; the curled four are asleep-0, asleep-1, asleep-1, asleep-0) and her
// drink (3: down, low, up) are lists of their own.
// Her shadow (12 x 5, slot pixel/peplos-game/shadow: her outline brown in a checker, the ground showing through the holes) is drawn as a
// picture, like her frames, under her only while her frame is a flutter frame. Her mini is
// 12 x 12 (slot pixel/peplos-game/mini_peplos), her own colours only.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { png_decode } from './png.mjs';

export const PEPLOS_FOLDER = 'tools/credit-runner/runs/peplos-game-frames-7/frames/';   // every picture of hers but her shadow
export const PEPLOS_FRAMES = [
  { name: 'idle-0', sign: '5a73418431',
    sha256: 'c8f05b8131d74451c2b527bc62be1abf799dc4adfa59e4c27a3556714ae8de0c' },
  { name: 'idle-1', sign: '798a4946e7',
    sha256: '4cc12e118c511a3517c56c7a9001ea5e9d3c48ed5927334999ce7cca5090b225' },
  { name: 'idle-2', sign: '2cf699a504',
    sha256: '598bd8b142468119e2384d57e81871bd1ed7957d0c57b8db19699082fcae5783' },
  { name: 'idle-3', sign: '9557875de5',
    sha256: '68f25427eeec15dbcf939fdd65c5984efdb44bfa66108024c52a40546f8b2a16' },
  { name: 'flutter-0', sign: 'af430889a7',
    sha256: 'b54d55075cd3b5b126991633e42484c0c3790f0b18b44aa3574eeb2deb5e313a' },
  { name: 'flutter-1', sign: 'c54276f8e0',
    sha256: '23e95da4aeb30ff1862a6e6aec02207a57919e0de3f74eaf90c347c6db565137' },
  { name: 'flutter-2', sign: '9fba9f2563',
    sha256: '31a419d60ac216f132a779260b62b07c40090991c79f22809ca0209fdbfdd180' },
  { name: 'flutter-3', sign: '80f7d2c720',
    sha256: 'feb1e8951b0f89892a0cd9ec8a13ba280f7ee03e80e7799a3bff4c4eca5bac61' },
  { name: 'flutter-4', sign: '4fc5fa3a58',
    sha256: '33eb1ae0dec016da274b544ba7858159801daaf015f2a76d500deea4c87e309d' },
  { name: 'flutter-5', sign: 'a7d0a342cf',
    sha256: 'a13d2968cbb677331d6777b4481fe5f27fd1eb17e67b26146d778c38601b2fa6' },
];
export const PEPLOS_BOB_FRAMES = [
  { name: 'bob-0', sign: '362b102f07',
    sha256: '525e11e4045d7fef00d1f555897ea6efb93bbc2c49c4b10bb28646b3f6d7979a' },
  { name: 'bob-1', sign: '782328d2ca',
    sha256: 'b7e37fabdf602d92242aab1fd7830577342835c04d683bc8ec0395f99a190914' },
  { name: 'bob-2', sign: '83a5670170',
    sha256: '1fefdb6a42376dbfa8edb6e133ddd4bbdba0089c2df3295b253745c1e6bdc17d' },
  { name: 'bob-3', sign: '0a06799523',
    sha256: '0a32a99c78f8b14462524f9170ef8e1704eb13df757b1032ca975727f01c8bc9' },
];
export const PEPLOS_SETTLED_FRAMES = [
  { name: 'settled-0', sign: 'd2784e32b6',
    sha256: '6f52cbb6045362004ab3becaa08d31a99d80036657ac33b61037f00e327fb9ff' },
  { name: 'settled-1', sign: '82d332a727',
    sha256: '6b1517d3d610a887d806f42d70dae4556fa4e65973c4a11c1cd5e300d1f1d7b3' },
];
export const PEPLOS_ASLEEP_FRAMES = [
  { name: 'asleep-0', sign: '9cd004ca5c',
    sha256: '3ca866668a11620dc8663472736e919af4a9fa4c1decd3f8e6d675519fd31825' },
  { name: 'asleep-1', sign: '67681dc198',
    sha256: '96eb2f3665454cbeb8c9983ad9c6027371c9a520cffbe9d6a2535c1ee0636508' },
  { name: 'asleep-1', sign: '67681dc198',
    sha256: '96eb2f3665454cbeb8c9983ad9c6027371c9a520cffbe9d6a2535c1ee0636508' },
  { name: 'asleep-0', sign: '9cd004ca5c',
    sha256: '3ca866668a11620dc8663472736e919af4a9fa4c1decd3f8e6d675519fd31825' },
];
export const PEPLOS_DRINK_FRAMES = [
  { name: 'drink-0', sign: '8bca921f7e',
    sha256: 'e4b5a61308e0cdcaea8f21e3853905d6912f52f21ab10624b8f2df228788dedf' },
  { name: 'drink-1', sign: 'f139ff570e',
    sha256: '16eba90025f86cc846d68fec616b00bcb18bd2c08f80691cd896023734aaf215' },
  { name: 'drink-2', sign: 'ca11c917d8',
    sha256: '9ac70459f0b9b579a5782060444f0df09cc908a7ebfc3bba9faf3d7b836570e8' },
];
export const PEPLOS_MINI = {
  name: 'mini_peplos', sign: '102bce5142', sha256: '9cfe6c5b6353941f472cf1566626a7005e9b141ae0e3d8881b2d0847582b639a',
};
export const PEPLOS_SHADOW = {
  name: 'shadow_peplos', sign: '26c81fde50', sha256: '2501ecb78945fd22d6a553ff14cbfc2ac5b809ff13813b2d5d403061524d9bbf',
};
export const PEPLOS_SHADOW_FOLDER = 'art-jobs/2026-12-21-peplos-shadow/'   // the art desk's own folder;

const PEPLOS_LISTS = [PEPLOS_FRAMES, PEPLOS_BOB_FRAMES, PEPLOS_SETTLED_FRAMES, PEPLOS_ASLEEP_FRAMES, PEPLOS_DRINK_FRAMES];

// The colours of her signed frames, all of them (packed number to rgb): her own colours, with no page colour of the reference's.
export function colours_of(lists, folder, ext, packed) {
  const colours = new Map();
  lists.forEach((list) => list.forEach((frame) => {
    const file = png_decode(readFileSync(join(folder, frame.name + ext)));
    for (let i = 0; i < file.width * file.height; i++) {
      const pixel = Array.from(file.data.subarray(i * 4, i * 4 + 4));
      if (pixel[3] === 255) colours.set(packed(pixel), pixel.slice(0, 3));
    }
  }));
  return colours;
}

// A signed file kept byte for byte: its sha256 and its size checked. Returns { bytes, file }.
export function kept(dir, one, size, ext) {
  const bytes = readFileSync(join(dir, one.name + ext));
  if (createHash('sha256').update(bytes).digest('hex') !== one.sha256) throw new Error(one.name + ' is not its signed file');
  const file = png_decode(bytes);
  if (file.width !== size[0] || file.height !== size[1]) throw new Error('her signed ' + one.name + ' is not ' + size.join(' x '));
  return { bytes, file };
}

// Her mini's pixels as rgb (null clear): whole pixels, her own colours only.
export function mini_pixels(file, colours, packed) {
  return Array.from({ length: file.width * file.height }, (_, i) => {
    const pixel = Array.from(file.data.subarray(i * 4, i * 4 + 4));
    if (pixel[3] === 0) return null;
    if (pixel[3] !== 255 || !colours.has(packed(pixel))) throw new Error('her signed mini has a pixel that is not one of her own colours');
    return pixel.slice(0, 3);
  });
}

// Everything of hers the baker reads, from `folder` (her pictures) and `shadow_folder`, with the baker's own helpers in `use`
// ({ game_file, packed, own (a token to take the size from), mini_size, ext }). Her colours are not the reference's token of her (it drew
// her in other colours): her own are the colours of her signed frames, with no page colour (-1); her dusk and night come from the colour.
// Returns { colours, frames (idle, then flutter), mini_rgb, rows(game_row): her manifest rows, in the pack's order }.
export function peplos_load(folder, shadow_folder, use) {
  const { game_file, packed, own, mini_size, ext } = use;
  const colours = colours_of(PEPLOS_LISTS, folder, ext, packed);
  const token = { ...own, page: [...colours.keys()].map(() => -1), rgb: [...colours.values()] };
  const files = (list) => list.map((frame) => game_file(frame, folder, token));
  const shadow = kept(shadow_folder, PEPLOS_SHADOW, [12, 5], ext), mini = kept(folder, PEPLOS_MINI, [mini_size, mini_size], ext);
  const [frames, bob, settled, asleep, drink] = PEPLOS_LISTS.map(files);
  const named = (frame) => 'peplos_' + frame.name.replace('-', '_');
  const rows = (game_row) => [
    ...frames.map((frame) => game_row(frame, named(frame), PEPLOS_FOLDER)),
    game_row({ ...PEPLOS_MINI, bytes: mini.bytes }, 'mini_peplos', PEPLOS_FOLDER),
    ...bob.map((frame) => game_row(frame, named(frame), PEPLOS_FOLDER)),
    ...settled.map((frame) => game_row(frame, named(frame), PEPLOS_FOLDER)),
    ...asleep.map((frame, i) => game_row(frame, 'peplos_curl_' + i, PEPLOS_FOLDER)),
    ...drink.map((frame) => game_row(frame, named(frame), PEPLOS_FOLDER)),
    game_row({ ...PEPLOS_SHADOW, bytes: shadow.bytes }, 'peplos_shadow', PEPLOS_SHADOW_FOLDER),
  ];
  return { colours, frames, mini_rgb: mini_pixels(mini.file, colours, packed), rows };
}
