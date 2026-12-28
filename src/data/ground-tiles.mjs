// What each ground tile of the tile set paints, one byte a tile (the pairs of assets/tiles/tileset.json: the first pair that lists the tile
// wins): bits 0 to 3 the corners it paints (an 'over' tile its mask, a whole tile 15; bit 0 the cell to the point's lower right, bit 1 the
// one to its lower left, bit 2 upper right, bit 3 upper left), bit 4 set when it paints turf, bit 5 when it paints scree. The Hills'
// heather is made from it when a place loads (store/heather.mjs: where is open turf).
const HEX =
  '0f0f0f0f0f0102030405060708090a0b0c0d0e0f0f0f0f0102030405060708090a0b0c0d0e0f0102030405060708090a0b0c0d0e0102030405060708' +
  '090a0b0c0d0e0f0f0f0f0102030405060708090a0b0c0d0e0f0102030405060708090a0b0c0d0e0f0102030405060708090a0b0c0d0e010203040506' +
  '0708090a0b0c0d0e0f0f0f0102030405060708090a0b0c0d0e1f1f1f1112131415161718191a1b1c1d1e0f0f0f0102030405060708090a0b0c0d0e2f' +
  '2f2f2122232425262728292a2b2c2d2e2f2122232425262728292a2b2c2d2e0102030405060708090a0b0c0d0e0f0f0f0f0f0102030405060708090a' +
  '0b0c0d0e01020304050607080a0b0c0d0e0102030405060708090a0b0c0d0e0f0102030405060708090a0b0c0d0e0f0102030405060708090a0b0c0d' +
  '0e0f0102030c0c0102030405060708090a0b0c0d0e010203040507080a0b0c0d0e0c0c0102030405060708090a0b0c0d0e020406080a010405080904' +
  '08010308090a0808020304050604040102030405060708090a0b0c0d0e';

export const GROUND_TILES = Uint8Array.from({ length: HEX.length / 2 }, (_, i) => parseInt(HEX.slice(2 * i, 2 * i + 2), 16));
export const GROUND_MASK = 15;
export const GROUND_TURF = 16;
export const GROUND_SCREE = 32;
