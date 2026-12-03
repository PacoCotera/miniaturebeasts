// A cell's IR as the reference's object, words and all (reference gen7/place.mjs irOf and gen7/sea.mjs seaIR: the record they return): what
// `land_bake` and `land_ir_read` take, so the chain runs on the port's own IR. The one place the IR's codes become words; the baker and the
// checker both call it.
//   land_ir_words(O)   the object of the record O (ir.mjs) as land_ir left it: origin, seed, id, w, h, type, names, tileset, mirror, mood,
//                      terrain, top (only when some raised tile holds a ground other than grass), land (a land cell's), props, decals,
//                      canopy, hearts, clues, finds, landmarks, openings, spawns, wayups, reedbanks, tone, inner, ground, signs, traces,
//                      strikes, pieces, shelter, stamps, soft, falls, banks (only when there are some)
// The words a prop's or a decal's kind takes are the decor rules' (O.K.words, ir-decor.mjs); a family's are decor-k.mjs's. The bake takes
// the record whole and may change it, so it is a copy: no array of it is shared with O.
import { FAM_WORDS } from './decor-k.mjs';
import { PX, IR_TYPE, IR_TILESET } from './ir-k.mjs';
import { ir_hold_words } from './ir-words-hold.mjs';

function rects_words(L) {
  const list = [];
  for (let i = 0; i < L.n; i++) list.push({ x: L.x[i], y: L.y[i], w: L.w[i], h: L.h[i] });
  return list;
}

function props_words(L, words) {
  const list = [];
  for (let i = 0; i < L.n; i++) {
    list.push({
      kind: words[L.kind[i]], x: L.x[i], y: L.y[i], sortY: L.y[i], cx: Math.floor(L.x[i] / PX), cy: Math.floor(L.y[i] / PX), tx: L.tx[i],
      ty: L.ty[i], fam: FAM_WORDS[L.fam[i]], cluster: L.cluster[i],
    });
  }
  return list;
}

function decals_words(L, words) {
  const list = [];
  for (let i = 0; i < L.n; i++) {
    list.push({
      kind: words[L.kind[i]], x: L.x[i], y: L.y[i], sortY: L.y[i], cx: Math.floor(L.x[i] / PX), cy: Math.floor(L.y[i] / PX), tx: L.tx[i],
      ty: L.ty[i],
    });
  }
  return list;
}

function copy_bytes(bytes, n) {
  return Uint8Array.from(bytes.subarray(0, n));
}

// What a wide-water cell holds: nothing.
function sea_hold() {
  return {
    inner: null, names: [], openings: [], finds: [], spawns: [], landmarks: [], signs: [], traces: [], strikes: [], pieces: [], shelter: [],
    stamps: [], soft: null, ground: null,
  };
}

function land_keys(ir, O) {
  if (O.has_top === 1) ir.top = copy_bytes(O.top, O.w * O.h);
  if (O.has_land === 1) ir.land = { m: O.land.m, w: O.land.w, h: O.land.h, raised: Uint8Array.from(O.land.raised) };
  ir.props = props_words(O.props, O.K.words);
  ir.decals = decals_words(O.decals, O.K.words);
}

export function land_ir_words(O) {
  const hold = O.sea === 1 ? sea_hold() : ir_hold_words(O.S);
  const ir = {
    origin: { x: O.x0, y: O.y0 }, seed: O.seed, id: `g7-${O.X}-${O.Y}`, w: O.w, h: O.h, type: IR_TYPE, names: hold.names, tileset: IR_TILESET,
    mirror: false, mood: '', terrain: copy_bytes(O.terrain, O.w * O.h),
  };
  land_keys(ir, O);
  Object.assign(ir, {
    canopy: [], hearts: [], clues: [], finds: hold.finds, landmarks: hold.landmarks, openings: hold.openings, spawns: hold.spawns,
    wayups: rects_words(O.wayups), reedbanks: rects_words(O.reeds), tone: copy_bytes(O.tone, O.w * O.h), inner: hold.inner,
    ground: hold.ground, signs: hold.signs, traces: hold.traces, strikes: hold.strikes, pieces: hold.pieces, shelter: hold.shelter,
    stamps: hold.stamps, soft: hold.soft, falls: rects_words(O.falls),
  });
  if (O.banks.n > 0) ir.banks = rects_words(O.banks);
  return ir;
}
