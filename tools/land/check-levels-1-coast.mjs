// The coast part of the levels checker: coastSide and inlandOf on every tile of the border band and on 100,000 tiles inland.
import { land_coast_side, land_inland } from '../../src/land/levels-coast.mjs';
import { WTW, WTH } from '../../src/land/levels-k.mjs';
import { dice_stream_new, dice_stream_next, dice_stream_below } from '../../src/rules/dice.mjs';

const BAND = 44;
const INLAND_TILES = 100000;
const OUT = new Int32Array(2);

function tile_equal(ref, gx, gy) {
  const want = ref.levels.coastSide(gx, gy);
  const side = land_coast_side(gx, gy, OUT);
  if (want[0] !== side || want[0] !== OUT[0] || want[1] !== OUT[1])
    return 'coastSide (' + gx + ',' + gy + ') want ' + want + ' got ' + [OUT[0], OUT[1]];
  const wi = ref.levels.inlandOf(gx, gy);
  const gi = land_inland(gx, gy);
  if (wi !== gi) return 'inlandOf (' + gx + ',' + gy + ') want ' + wi + ' got ' + gi;
  return null;
}

// Every tile within BAND of the realm's edge (past the ring, the sea and the beyond-the-realm tiles too).
function band_check(ref) {
  let count = 0;
  const x0 = -BAND, x1 = WTW + BAND, y0 = -BAND, y1 = WTH + BAND;
  for (let gy = y0; gy < y1; gy++) {
    const inside_y = gy >= BAND && gy < WTH - BAND;
    for (let gx = x0; gx < x1; gx++) {
      if (inside_y && gx >= BAND && gx < WTW - BAND) {
        gx = WTW - BAND - 1;
        continue;
      }
      const bad = tile_equal(ref, gx, gy);
      if (bad) return { bad, n: count };
      count++;
    }
  }
  return { bad: null, n: count };
}

function inland_check(ref) {
  const st = dice_stream_new(4177);
  for (let k = 0; k < INLAND_TILES; k++) {
    const gx = dice_stream_below(st, WTW);
    const gy = dice_stream_below(st, WTH);
    const bad = tile_equal(ref, gx, gy);
    if (bad) return bad;
  }
  dice_stream_next(st);
  return null;
}

export async function coast_part(ref) {
  const band = band_check(ref);
  const bad = band.bad || inland_check(ref);
  if (bad) {
    console.log('levels-1 coast: DIFFERENT ' + bad);
    return 1;
  }
  console.log('levels-1 coast: equal on ' + band.n + ' tiles of the border band and ' + INLAND_TILES + ' inland, coastSide and inlandOf');
  return 0;
}
