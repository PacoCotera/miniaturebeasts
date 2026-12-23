// The Tuliko's game frames for tools/bake-creature-art.mjs (signed by the art desk, slots pixel/tuliko-game/<name>; the signs are the art
// ledger's ids): her idle (4, one a beat) and her walk (6: walk-0 to walk-5, one picture each 8 px of ground, render/foot-walk.mjs).
// Her eat (3: down, bite, bite; played as 0, 1, 2, 0), her hop (3: crouch, in the air, landing), her air (3: the scales' top row, all
// rows, settling) and her asleep (2: the curled four are asleep-0, asleep-1, asleep-1, asleep-0, made by the reader) are lists of their
// own. Her mini is 12 x 12 (slot pixel/tuliko-game/mini_tuliko), her page picture 96 x 88 (slot pixel/tuliko-game/page-card-96x88) is
// put in the probe pack by tools/art-pack.mjs. Her colours are her signed frames' own, as the Wickle's are.
import { colours_of, kept, mini_pixels } from './bake-peplos-frames.mjs';

export const TULIKO_FOLDER = 'tools/credit-runner/runs/tuliko-frames-place-1/frames/';
export const TULIKO_FRAMES = [
  { name: 'idle-0', sign: '03cc36165f',
    sha256: 'abea102128f380c494e6364d7ca50cb1feb722b199ad81a4f1fd7879f59320eb' },
  { name: 'idle-1', sign: '9ded600d00',
    sha256: '3433363716a2b48da2174b08cf2f4af7213904df96f781588cef95ce162253b9' },
  { name: 'idle-2', sign: 'af6a6ae860',
    sha256: 'e9656a6d2998abcdaf454c1536d437839cbaa22b63821accf3293952127a0218' },
  { name: 'idle-3', sign: 'c6d6bb7873',
    sha256: '24482980faf560b4e2620c64a10602cf5b71555d6866961e39fa26952faa3c36' },
  { name: 'walk-0', sign: '28b0b0dd25',
    sha256: '85f9ddbbe71061faf80f5d3a0ecdac64228caf7d5451d87ea4ac41560cac6856' },
  { name: 'walk-1', sign: '53fab91c2b',
    sha256: 'b0cb7f83497991d4b892a235749fc9eb14a1407ba52233a2d1b3761799a5d618' },
  { name: 'walk-2', sign: 'fd056ac990',
    sha256: 'e475ab16c1d0cd02db2bcf6cdd6273f557d4e5737a54389bc2d2dcba110ac174' },
  { name: 'walk-3', sign: 'f41a58e51d',
    sha256: 'fdc515cecf858ba7a6979c822cab56c20e478472457bde0fd554dcdb81d0acbe' },
  { name: 'walk-4', sign: 'ec43c49c86',
    sha256: 'e1e8c058eac32e7dc3c72c8b5e64f69e2ee4308896508cfbf10d548327cc3939' },
  { name: 'walk-5', sign: 'eefbac8052',
    sha256: '109a5991abf8f8b5dd74c3a48753a07c2d0e5781f25d736715efbeef80b79401' },
];
export const TULIKO_EAT_FRAMES = [
  { name: 'eat-0', sign: '715d168b2d',
    sha256: '7d449241b2df0d762ca2066924d4117bc6437fd80bf0493ee6474df13fedb13d' },
  { name: 'eat-1', sign: '871afac841',
    sha256: 'c333372184958c23cadfb0e5e46a569082ce455eb2dcc436e880a26319adc06d' },
  { name: 'eat-2', sign: '9cd578a342',
    sha256: 'c8d5cffcf51e2faa4c5d87281c6a4f1703d3d9e598ad3c6617b43f2389063b00' },
];
export const TULIKO_HOP_FRAMES = [
  { name: 'hop-0', sign: 'a3f61b2543',
    sha256: '2cac32413579ce6de550b21cab85f6e90face3b1881afaf433f95993f70af397' },
  { name: 'hop-1', sign: 'c86ab62191',
    sha256: '29a684e100e4b94ce9f2f1b6a2283aaa73c8c23f11132c520ec17032493e3331' },
  { name: 'hop-2', sign: 'c020a0f745',
    sha256: 'fece053f5b5e9ee0d0c8fe2775a1c252647506a9b1449713b65b0a463b3029d2' },
];
export const TULIKO_AIR_FRAMES = [
  { name: 'air-0', sign: 'd2a7c23879',
    sha256: 'abf8c43c163088f45251718243d83e7a7bdc60f5a5c9967f7210758a5a74c8cf' },
  { name: 'air-1', sign: 'fec661c78c',
    sha256: 'ef703ef65417733888bde714797393c5f39560debfb3568ccba48525d94b8270' },
  { name: 'air-2', sign: '5a3e011d0c',
    sha256: '25f4be8aa9bf4806b8def3f5166b47b6c98fcee33ed8412c04cb4cd4266d174f' },
];
export const TULIKO_ASLEEP_FRAMES = [
  { name: 'asleep-0', sign: '14e0f7f128',
    sha256: '90ed541406f3c2d8dfac6d53c21b3f095259fdda5850144cd8f714bf3a1363b7' },
  { name: 'asleep-1', sign: '4ee534bb7d',
    sha256: '5daacb9b6a1f8c989eab43f12e5e3c8a90cc1e4c661c436383fe6f16ae697109' },
];
export const TULIKO_MINI = {
  name: 'mini_tuliko', sign: '6b6501efed', sha256: '80917c2ed809c73b1795d3a0b980c1cc7df41f7c163bb8009d5559b9ca22118c',
};
export const TULIKO_PAGE = {
  name: 'her_tuliko', sign: '9e9763ddcf', sha256: '05a34e022dfad5a1ed633e158aaf526d4ca481e37d45e7af4dc13c0e32b9a4c0',
};

// Her light tables, as art signed them (bus 12-22, notes of kind-tuliko-life-1; her nine colours, day to dusk and day to night, 0xRRGGBB):
// the baker's own rule gives other colours for six of them, so these are set for her. Every target is a colour the palette holds.
const TULIKO_DUSK = new Map([
  [0x343840, 0x36252c], [0x5e6e60, 0x584b46], [0x667b59, 0x54603e], [0x8a937e, 0x8a7e72], [0xadb5a6, 0xb3957f],
  [0xd0c9ba, 0xc9b090], [0xdfd387, 0xc3a56a], [0xc3b86e, 0xa88a58], [0x242626, 0x36252c],
]);
const TULIKO_NIGHT = new Map([
  [0x343840, 0x1d2531], [0x5e6e60, 0x2b333f], [0x667b59, 0x333b47], [0x8a937e, 0x3e444e], [0xadb5a6, 0x4a5f78],
  [0xd0c9ba, 0x627289], [0xdfd387, 0x878045], [0xc3b86e, 0x555c64], [0x242626, 0x1a1725],
]);

// Her light as the baker takes it: for each of her colours the signed one, else `other`'s answer. No other kind (`others_use`, the
// colours its pictures hold) may use one of her colours, or its look at dusk and at night would move with hers.
export function tuliko_light(others_use) {
  if ([...TULIKO_DUSK.keys()].some((colour) => others_use.has(colour))) throw new Error('another kind uses a Tuliko light colour');
  return { dusk: (k, other) => TULIKO_DUSK.get(k) ?? other(k), night: (k, other) => TULIKO_NIGHT.get(k) ?? other(k) };
}

const TULIKO_LISTS = [TULIKO_FRAMES, TULIKO_EAT_FRAMES, TULIKO_HOP_FRAMES, TULIKO_AIR_FRAMES, TULIKO_ASLEEP_FRAMES];

// Everything of hers the baker reads, from `folder`, with the baker's own helpers in `use` ({ game_file, packed, own (a token to take the
// size from), mini_size, ext }). Returns { colours, frames (idle, then walk), mini_rgb, rows(game_row): her manifest rows, in the pack's
// order: frames, mini, eat, hop, air, asleep }.
export function tuliko_load(folder, use) {
  const { game_file, packed, own, mini_size, ext } = use;
  const colours = colours_of(TULIKO_LISTS, folder, ext, packed);
  const token = { ...own, page: [...colours.keys()].map(() => -1), rgb: [...colours.values()] };
  const [frames, eat, hop, air, asleep] = TULIKO_LISTS.map((list) => list.map((frame) => game_file(frame, folder, token)));
  const mini = kept(folder, TULIKO_MINI, [mini_size, mini_size], ext);
  const named = (frame) => 'tuliko_' + frame.name.replace('-', '_');
  const rows = (game_row) => [
    ...frames.map((frame) => game_row(frame, named(frame), TULIKO_FOLDER)),
    game_row({ ...TULIKO_MINI, bytes: mini.bytes }, 'mini_tuliko', TULIKO_FOLDER),
    ...eat.map((frame) => game_row(frame, named(frame), TULIKO_FOLDER)),
    ...hop.map((frame) => game_row(frame, named(frame), TULIKO_FOLDER)),
    ...air.map((frame) => game_row(frame, named(frame), TULIKO_FOLDER)),
    ...asleep.map((frame) => game_row(frame, 'tuliko_curl_' + frame.name.slice(-1), TULIKO_FOLDER)),
  ];
  return { colours, frames, mini_rgb: mini_pixels(mini.file, colours, packed), rows };
}
