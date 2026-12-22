// The Wickle's game frames for tools/bake-creature-art.mjs (signed by the art desk, slots pixel/wickle-game/<name>; the signs are the art
// ledger's ids): her idle (4, one a beat) and her walk (2: walk-left and walk-right, her two feet; the draw sets her down by her sole,
// render/wickle-walk.mjs). Her gaze (3, her dusk habit) and her drink (3: down, low, up) are lists of their own, and her asleep (2: the
// curled four are asleep-0, asleep-1, asleep-1, asleep-0, made by the reader). Her mini is 12 x 12 (slot pixel/wickle-game/mini_wickle),
// and her page picture 96 x 88 (slot pixel/wickle-game/page-card-96x88) is baked into the probe pack by tools/bake-probe.mjs.
// Her colours are her signed frames' own, as the Peplos's are.
import { colours_of, kept, mini_pixels } from './bake-peplos-frames.mjs';

export const WICKLE_FOLDER = 'tools/credit-runner/runs/wickle-frames-place-1/frames/';
export const WICKLE_FRAMES = [
  { name: 'idle-0', sign: '5b8270b454',
    sha256: '7e8329d53f7b81654014ed7e20b2d9f0988dc7fb2abab71f0eef6b8f10fa797a' },
  { name: 'idle-1', sign: '3fac79f358',
    sha256: 'b1c85ef0948a82fd8eb7832863675f8afcc580563c15349cdc5193c5459277c7' },
  { name: 'idle-2', sign: '6f26c8d5db',
    sha256: '21b3d94ebe561115f4b9a79ada0159211446b62a9e414b32b76767858537b5ee' },
  { name: 'idle-3', sign: 'e413f756c6',
    sha256: 'b4183bf60b713d4a5e03c4ac68ff8b65f6cd20822ee2b8c2c268a3be81c98f0e' },
  { name: 'walk-left', sign: 'f450e7e6b8',
    sha256: 'b4636a83992d75734a2458b92a2a61eaf24a4240583bcc556bab03a66e789546' },
  { name: 'walk-right', sign: '735c6c0064',
    sha256: '72713a85cc1290059e236ef0b7261999855d829261f7dbf9b843914182b4172c' },
];
export const WICKLE_GAZE_FRAMES = [
  { name: 'gaze-0', sign: '85f42d0ae7',
    sha256: '6e60fc6b54fb7a6915b298af4363b4c3a72d2089c31566ffb52fe309499653cc' },
  { name: 'gaze-1', sign: '79c03a8aab',
    sha256: '2c455081ea04ee16c197bc8f69987466f4a6579be876c5233a8c27fe1dfc03c3' },
  { name: 'gaze-2', sign: '8229e96e4f',
    sha256: 'aa32fd7c2b217b5fe70c6796e1c2a8700a276dec80ccbd4724df047471cf13bc' },
];
export const WICKLE_DRINK_FRAMES = [
  { name: 'drink-0', sign: 'a18e8809c0',
    sha256: 'e03a0d22775d5629af089bcb411404a79145e229c009fb27428b4fb053e9369f' },
  { name: 'drink-1', sign: '2061c2da5b',
    sha256: '98ed9119e8a317a9994a9d3efa16105f3dd142cfd95c9d0bd14901cc3ea77719' },
  { name: 'drink-2', sign: 'faad25ed28',
    sha256: '090b16dc93fc2ae3be59f95e3d2a913e2a29c99824981144f3ebcccfcc78151f' },
];
export const WICKLE_ASLEEP_FRAMES = [
  { name: 'asleep-0', sign: '6aa318db9b',
    sha256: '46e780517411fde0256cfe6be0f21411ae2b24f33c10a669cee413c0d432ec81' },
  { name: 'asleep-1', sign: '63afb53941',
    sha256: '52c8cc14e67ed8ebd32c5d6f6d7902de3019ac006130668403c67dd36b55f22c' },
];
export const WICKLE_MINI = {
  name: 'mini_wickle', sign: '61aa0443f0', sha256: '7da347a2c7680efefe3886672e03f854a0123966fe19ad04566b79499347bbd3',
};
export const WICKLE_PAGE = {
  name: 'her_wickle', sign: '3dcbc703a2', sha256: 'f6fb7572910f7f421a8a6f26731c0a9407f2c73713baede93bea9ab6442240fd',
};

const WICKLE_LISTS = [WICKLE_FRAMES, WICKLE_GAZE_FRAMES, WICKLE_DRINK_FRAMES, WICKLE_ASLEEP_FRAMES];

// Everything of hers the baker reads, from `folder`, with the baker's own helpers in `use` ({ game_file, packed, own (a token to take the
// size from), mini_size, ext }). Returns { colours, frames (idle, then walk), mini_rgb, rows(game_row): her manifest rows, in the pack's
// order: frames, mini, gaze, drink, asleep }.
export function wickle_load(folder, use) {
  const { game_file, packed, own, mini_size, ext } = use;
  const colours = colours_of(WICKLE_LISTS, folder, ext, packed);
  const token = { ...own, page: [...colours.keys()].map(() => -1), rgb: [...colours.values()] };
  const [frames, gaze, drink, asleep] = WICKLE_LISTS.map((list) => list.map((frame) => game_file(frame, folder, token)));
  const mini = kept(folder, WICKLE_MINI, [mini_size, mini_size], ext);
  const named = (frame) => 'wickle_' + frame.name.replace('-', '_');
  const rows = (game_row) => [
    ...frames.map((frame) => game_row(frame, named(frame), WICKLE_FOLDER)),
    game_row({ ...WICKLE_MINI, bytes: mini.bytes }, 'mini_wickle', WICKLE_FOLDER),
    ...gaze.map((frame) => game_row(frame, named(frame), WICKLE_FOLDER)),
    ...drink.map((frame) => game_row(frame, named(frame), WICKLE_FOLDER)),
    ...asleep.map((frame) => game_row(frame, 'wickle_curl_' + frame.name.slice(-1), WICKLE_FOLDER)),
  ];
  return { colours, frames, mini_rgb: mini_pixels(mini.file, colours, packed), rows };
}
