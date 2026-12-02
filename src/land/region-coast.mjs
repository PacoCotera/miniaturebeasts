// The coast: the realm's border ring is wide water (gen7/region.mjs taperCoast, coastOf). The outermost ring of the realm's cells (356
// of 8,000) is water nobody crosses; the ring inside it is
// low ground. It is laid AFTER every region has passed its checks, so no region is drawn again, `tries` stay as the checks left them and
// the nine inner regions are as they were. Only the
// sixteen regions on the rim are made again, from the realm with its coast: the same hashes, so the land away from the rim is the same.
import { RW, RH, ATLAS } from './realm-k.mjs';
import { L_WATER } from './realm-level-k.mjs';
import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';
import { level_close, level_fix_saddles } from './realm-level.mjs';
import { land_edit_e0 } from './realm.mjs';
import { land_region } from './region.mjs';
import { region_swap } from './region-rec.mjs';
import { LAND_SHAPE_MASK, PORT_TRIES } from './region-k.mjs';

const TAPER = 3;
const TAPER_KNOT = 1;

// knot(side, i): a value of the hash of the seed, in [0, 1), in steps of 1/1024.
function knot(seed, side, i) {
  return (dice_end(dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), 'taper'), side), i)) % 1024) / 1024;
}

// A plateau cell in the first TAPER cells inside the ring is lowered to the low ground, so the drop to the shore happens inland and
// follows the shapes of cells; how many cells (1 to TAPER)
// varies along each side by value noise of the seed. A cell's rank only ever falls, and the cells further in keep theirs.
function taper_cell(realm, x, y) {
  const c = y * RW + x;
  if (realm.level[c] === 0) return;
  const kx = Math.min(x, RW - 1 - x);
  const ky = Math.min(y, RH - 1 - y);
  const k = Math.min(kx, ky);
  if (k > TAPER) return;
  const along_x = ky < kx;
  const s = along_x ? x : y;
  const side = along_x ? (y < RH / 2 ? 0 : 1) : x < RW / 2 ? 2 : 3;
  const i = Math.floor(s / TAPER_KNOT);
  const f = (s % TAPER_KNOT) / TAPER_KNOT;
  const v = knot(realm.seed, side, i) * (1 - f) + knot(realm.seed, side, i + 1) * f;
  if (k <= 1 + Math.floor(v * TAPER * 0.999)) realm.level[c] = 0;
}

export function coast_taper(realm) {
  for (let y = 1; y < RH - 1; y++) for (let x = 1; x < RW - 1; x++) taper_cell(realm, x, y);
  level_close(realm.level, RW, RH);
  level_fix_saddles(realm.level, RW, RH);
}

// The ring becomes wide water; the taper; the raising height edited again; the realm now has its coast.
export function coast_lay(realm) {
  for (let c = 0; c < RW * RH; c++) {
    if (realm.coast[c] === 1) {
      realm.land[c] = L_WATER;
      realm.wkind[c] = 2;
      realm.ford[c] = 0;
      realm.level[c] = 0;
    }
  }
  coast_taper(realm);
  land_edit_e0(realm);
  realm.coast_on = 1;
}

// What the ring cuts off is not drawn again (that would move the neighbours): the fails of the land's shape are dropped.
function drop_shape_fails(G) {
  let n = 0;
  G.fail_mask = 0;
  for (let i = 0; i < G.nfails; i++) {
    const f = G.fails[i];
    if ((LAND_SHAPE_MASK >> f) & 1) continue;
    G.fails[n++] = f;
    G.fail_mask |= 1 << f;
  }
  G.nfails = n;
}

// A rim region: made again with its coast, then up to eleven piece attempts, keeping the one with fewer fails (the first of equal). sc
// is two scratch records; the kept one swaps into regions[s].
function rim_region(realm, regions, sc, ax, ay) {
  const s = ay * ATLAS + ax;
  land_region(realm, ax, ay, 0, sc[0]);
  for (let pt = 1; pt < PORT_TRIES && sc[0].nfails > 0; pt++) {
    land_region(realm, ax, ay, pt, sc[1]);
    if (sc[1].nfails < sc[0].nfails) region_swap(sc, 0, sc, 1);
  }
  drop_shape_fails(sc[0]);
  region_swap(regions, s, sc, 0);
}

export function coast_regions(realm, regions, sc) {
  for (let ay = 0; ay < ATLAS; ay++) {
    for (let ax = 0; ax < ATLAS; ax++) {
      if (ax === 0 || ay === 0 || ax === ATLAS - 1 || ay === ATLAS - 1) rim_region(realm, regions, sc, ax, ay);
    }
  }
}
