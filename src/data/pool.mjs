// The Tuikis's pool of light (art signed 12-22, mibi-art art/desk art-jobs/2026-12-22-tuikis-pool/pool-signed.json): while her glow habit
// plays its second and third beat at dusk and at night, the ground round her takes the gold of her tail. Two tables of 256 numbers, one
// pair for dusk and night: each is indexed by the palette number already on the screen (after the light), and 0 stays 0. The outer one is
// the pool's rim, the inner one its heart; the rim table alone is also what a low stone standing in the pool goes through.

// The pools one view shows at most (a Tuikis who glows has one each).
export const POOL_MAX = 4;
// Her glow habit's beats (data/habit.mjs BEATS: the first is 0): the second shows the small pool, the third the large one; no other beat.
export const POOL_BEAT_SMALL = 1;
export const POOL_BEAT_LARGE = 2;
// The pool's size by step (0 none, 1 small, 2 large): its width and its height in pixels, both even.
export const POOL_W = [0, 56, 88];
export const POOL_H = [0, 32, 48];
// Its centre in her 32 x 32 picture: 28 down, and 12 from her tail's side. Facing right her tail is on the picture's left, so the
// centre is 12 from its left; facing left it is 20 from its left, 12 from its right.
export const POOL_AT_Y = 28;
export const POOL_AT_X_RIGHT = 12;
export const POOL_AT_X_LEFT = 20;
// The Bayer matrix the dither reads is data/walk.mjs BAYER4 (0 to 15); the pool's depth is divided by 8 at the rim and by 6 at the heart,
// whose oval is 6 tenths the size of the rim's.
export const POOL_DEPTH_OUTER = 8;
export const POOL_DEPTH_INNER = 6;
export const POOL_INNER_TENTHS = 6;

export const POOL_OUTER = Uint8Array.from([
  0, 153, 50, 50, 151, 5, 6, 7, 8, 9, 87, 11, 111, 104, 254, 168,
  199, 133, 18, 19, 3, 4, 98, 100, 24, 167, 122, 27, 28, 29, 31, 31,
  32, 33, 34, 35, 36, 37, 38, 39, 85, 135, 42, 43, 44, 45, 5, 6,
  13, 160, 51, 53, 58, 57, 54, 251, 61, 117, 61, 184, 182, 63, 70, 63,
  64, 76, 122, 213, 73, 134, 77, 71, 72, 73, 74, 75, 76, 77, 234, 97,
  112, 81, 82, 83, 140, 85, 86, 87, 88, 89, 90, 254, 173, 78, 188, 213,
  96, 97, 46, 219, 100, 139, 169, 164, 12, 175, 175, 173, 177, 179, 184, 117,
  112, 120, 200, 200, 119, 127, 200, 76, 126, 206, 122, 130, 129, 217, 244, 77,
  220, 129, 217, 230, 137, 232, 134, 82, 136, 137, 138, 139, 140, 141, 142, 143,
  144, 145, 146, 51, 167, 116, 51, 191, 191, 13, 254, 254, 160, 169, 50, 169,
  254, 173, 52, 173, 173, 173, 12, 180, 173, 251, 178, 182, 111, 252, 181, 178,
  176, 116, 190, 117, 62, 190, 193, 126, 243, 185, 195, 200, 191, 209, 197, 207,
  200, 198, 201, 204, 200, 204, 208, 130, 244, 201, 202, 71, 212, 205, 130, 220,
  214, 215, 223, 128, 215, 216, 215, 224, 216, 227, 137, 219, 220, 137, 138, 234,
  229, 225, 84, 227, 228, 229, 230, 235, 138, 236, 234, 235, 240, 140, 142, 239,
  240, 241, 242, 208, 214, 136, 151, 147, 50, 50, 153, 181, 190, 195, 251, 254,
]);

export const POOL_INNER = Uint8Array.from([
  0, 13, 50, 51, 65, 132, 6, 7, 8, 9, 87, 96, 63, 12, 254, 173,
  125, 18, 19, 19, 3, 46, 46, 100, 24, 55, 134, 27, 28, 162, 31, 31,
  32, 56, 35, 35, 36, 37, 38, 39, 85, 82, 42, 43, 44, 45, 5, 6,
  13, 254, 109, 179, 61, 185, 38, 181, 63, 117, 68, 126, 198, 63, 127, 74,
  64, 76, 71, 216, 73, 134, 77, 81, 72, 36, 85, 101, 228, 96, 234, 97,
  203, 87, 82, 10, 140, 85, 86, 87, 88, 89, 90, 251, 178, 78, 210, 213,
  96, 97, 46, 219, 6, 139, 178, 173, 61, 183, 178, 178, 60, 185, 126, 63,
  71, 126, 126, 126, 76, 11, 126, 76, 217, 206, 221, 131, 129, 217, 214, 96,
  220, 96, 227, 230, 137, 233, 134, 82, 136, 239, 240, 139, 140, 141, 142, 143,
  144, 145, 146, 53, 174, 116, 180, 65, 207, 104, 169, 173, 53, 173, 51, 252,
  57, 252, 56, 252, 252, 252, 61, 180, 189, 253, 189, 193, 61, 195, 190, 189,
  202, 203, 204, 63, 70, 202, 198, 126, 244, 11, 202, 126, 211, 215, 202, 76,
  126, 204, 72, 204, 217, 215, 212, 217, 214, 72, 11, 81, 224, 72, 217, 220,
  215, 224, 223, 220, 224, 225, 229, 229, 225, 227, 137, 219, 81, 239, 138, 237,
  231, 97, 239, 240, 228, 141, 240, 238, 240, 236, 237, 142, 240, 140, 142, 239,
  240, 241, 242, 215, 229, 136, 65, 51, 51, 51, 13, 190, 204, 202, 181, 173,
]);

