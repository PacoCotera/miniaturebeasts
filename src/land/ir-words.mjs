// A cell's IR as the reference's object, words and all (reference gen7/place.mjs irOf and gen7/sea.mjs seaIR: the record they return): what
// `land_bake` and `land_ir_read` take, so the chain runs on the port's own IR. The one place the IR's codes become words; the baker and the
// checker both call it.
//   land_ir_words(record)   the object of the record (ir.mjs) as land_ir left it: origin, seed, id, w, h, type, names, tileset, mirror,
//                      mood, terrain, drawn (the terrain with the path laid to a crossing's mouth: only the picture's ground reads it),
//                      top (only when some raised tile holds a ground other than grass), land (a land cell's), props,
//                      decals,
//                      canopy, hearts, clues, finds, landmarks, openings, spawns, wayups, reedbanks, tone, inner, ground, signs, traces,
//                      strikes, pieces, shelter, stamps, soft, falls, banks (only when there are some)
// The words a prop's or a decal's kind takes are the decor rules' (record.K.words, ir-decor.mjs); a family's are decor-k.mjs's. The bake
// takes the record whole and may change it, so it is a copy: no array of it is shared with the record.
import { FAM_WORDS } from './decor-k.mjs';
import { PX, IR_TYPE, IR_TILESET } from './ir-k.mjs';
import { ir_hold_words } from './ir-words-hold.mjs';
import { TV_PATH, TV_FORD, TV_SAND, LAND_GRASS_FAMILY } from './terrain-k.mjs';

function rects_words(rects) {
  const list = [];
  for (let i = 0; i < rects.n; i++) list.push({ x: rects.x[i], y: rects.y[i], w: rects.w[i], h: rects.h[i] });
  return list;
}

function props_words(props, words) {
  const list = [];
  for (let i = 0; i < props.n; i++) {
    list.push({
      kind: words[props.kind[i]], x: props.x[i], y: props.y[i], sortY: props.y[i], cx: Math.floor(props.x[i] / PX),
      cy: Math.floor(props.y[i] / PX), tx: props.tx[i], ty: props.ty[i], fam: FAM_WORDS[props.fam[i]], cluster: props.cluster[i],
    });
  }
  return list;
}

function decals_words(decals, words) {
  const list = [];
  for (let i = 0; i < decals.n; i++) {
    list.push({
      kind: words[decals.kind[i]], x: decals.x[i], y: decals.y[i], sortY: decals.y[i], cx: Math.floor(decals.x[i] / PX),
      cy: Math.floor(decals.y[i] / PX), tx: decals.tx[i], ty: decals.ty[i],
    });
  }
  return list;
}

// The terrain as it is drawn: the tiles of the path laid to a crossing's mouth hold path where the terrain still holds grass
// (a heart's patch that took the tile keeps its ground); a ford no road crosses is sand, as the reference draws it.
function drawn_of(record, terrain) {
  const drawn = Uint8Array.from(terrain);
  for (let tile = 0; tile < drawn.length; tile++) {
    if (record.mouth[tile] === 1 && LAND_GRASS_FAMILY[terrain[tile]] === 1) drawn[tile] = TV_PATH;
    if (record.dry[tile] === 1 && terrain[tile] === TV_FORD) drawn[tile] = TV_SAND;
  }
  return drawn;
}

function copy_bytes(bytes, count) {
  return Uint8Array.from(bytes.subarray(0, count));
}

// What a wide-water cell holds: nothing.
function sea_hold() {
  return {
    inner: null, names: [], openings: [], finds: [], spawns: [], landmarks: [], signs: [], traces: [], strikes: [], pieces: [], shelter: [],
    stamps: [], soft: null, ground: null,
  };
}

function land_keys(ir, record) {
  if (record.has_top === 1) ir.top = copy_bytes(record.top, record.w * record.h);
  const land = record.land;
  if (record.has_land === 1) ir.land = { m: land.m, w: land.w, h: land.h, raised: Uint8Array.from(land.raised) };
  ir.props = props_words(record.props, record.K.words);
  ir.decals = decals_words(record.decals, record.K.words);
}

export function land_ir_words(record) {
  const hold = record.sea === 1 ? sea_hold() : ir_hold_words(record.S);
  const ir = {
    origin: { x: record.x0, y: record.y0 }, seed: record.seed, id: `g7-${record.X}-${record.Y}`, w: record.w, h: record.h, type: IR_TYPE,
    names: hold.names, tileset: IR_TILESET, mirror: false, mood: '', terrain: copy_bytes(record.terrain, record.w * record.h),
  };
  ir.drawn = drawn_of(record, ir.terrain);
  land_keys(ir, record);
  Object.assign(ir, {
    canopy: [], hearts: [], clues: [], finds: hold.finds, landmarks: hold.landmarks, openings: hold.openings, spawns: hold.spawns,
    wayups: rects_words(record.wayups), reedbanks: rects_words(record.reeds), tone: copy_bytes(record.tone, record.w * record.h),
    inner: hold.inner, ground: hold.ground, signs: hold.signs, traces: hold.traces, strikes: hold.strikes, pieces: hold.pieces,
    shelter: hold.shelter, stamps: hold.stamps, soft: hold.soft, falls: rects_words(record.falls),
  });
  if (record.banks.n > 0) ir.banks = rects_words(record.banks);
  return ir;
}
