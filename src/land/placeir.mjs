// The IR the layout reads (reference: places/src/format/baked.mjs readBaked). The reference lays a place from the IR it rebuilds out of the
// place's bytes, which holds less than the generator's IR
// and some of it in another shape. land_ir_read makes that record from the generator's IR and the baked place without the bytes: the keys
// readBaked returns, and nothing more.
// Each key says what the round trip does to it. The words (a side, a find's kind) stay words: the baker's tables own them.

const CELL_W = 24;   // a generated place's tiles; a cell's baked place has a one-tile apron, so its origin is one tile before the cell's own
const CELL_H = 28;

const FIND_KINDS = ['pod', 'fruit', 'dew', 'stone', 'material'];   // the order the format's `kinds` index (places/src/bake/steps.mjs)

function kinds_read(kinds) {
  const out = [];
  for (let i = 0; i < kinds.length; i++) out.push(FIND_KINDS[kinds[i]]);
  return out;
}

function pt_list(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) out.push([list[i][0], list[i][1]]);
  return out;
}

// the origin comes from the place's id (g7-<X>-<Y>), not from the IR's own
function origin_of(id) {
  const parts = /^g7-(\d+)-(\d+)$/.exec(id);
  return parts ? { x: +parts[1] * CELL_W - 1, y: +parts[2] * CELL_H - 1 } : { x: 0, y: 0 };
}

// openings lose `at`
function openings_read(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) out.push({ side: list[i].side, from: list[i].from, to: list[i].to });
  return out;
}

function spawns_read(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    out.push({ x: s.x, y: s.y, w: s.w, h: s.h, species: s.species.slice(), count: s.count });
  }
  return out;
}

// a find: the place's x, y, kinds and chance, then only what the bytes hold of the IR's (`what` if named, `herd` and `hollow` if 0 or more,
// `forced` if set, `spot` if named)
function finds_read(placeFinds, irFinds) {
  const out = [];
  for (let i = 0; i < placeFinds.length; i++) {
    const f = placeFinds[i], q = irFinds[i] || {};
    const o = { x: f.x, y: f.y, kinds: kinds_read(f.kinds), chance: f.chance };
    if (q.what) o.what = q.what;
    if (q.herd != null && q.herd >= 0) o.herd = q.herd;
    if (q.hollow != null && q.hollow >= 0) o.hollow = q.hollow;
    if (q.forced) o.forced = true;
    if (q.spot) o.spot = q.spot;
    out.push(o);
  }
  return out;
}

function landmarks_read(list) {
  const lm = list[0];
  return lm ? [{ kind: lm.kind, name: lm.name, label: lm.name, slot: lm.slot, x: lm.x, y: lm.y }] : [];
}

function scree_read(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) out.push({ side: list[i].side, s: list[i].s, ei: list[i].ei });
  return out;
}

function pieces_read(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    out.push({ piece: p.piece, x: p.x, y: p.y, w: p.w || 0, spot: p.spot || '' });
  }
  return out;
}

function strikes_read(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    out.push({ x: s.x, y: s.y, age: s.age, glass: !!s.glass, read: !!s.read });
  }
  return out;
}

function banks_read(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) out.push({ x: list[i].x, y: list[i].y, w: list[i].w, h: list[i].h });
  return out;
}

// a sign keeps the keys of its kind
function sign_read(s) {
  if (s.kind === 'moss-hollow') return { kind: s.kind, x: s.x, y: s.y, r: s.r, finds: (s.finds || []).slice() };
  if (s.kind === 'reedline') return { kind: s.kind, banks: banks_read(s.banks || []), pearl: s.pearl };
  return { kind: s.kind, species: s.species, path: pt_list(s.path || []), to: (s.to || []).slice() };
}

function signs_read(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) out.push(sign_read(list[i]));
  return out;
}

function traces_read(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) out.push({ kind: list[i].kind, x: list[i].x, y: list[i].y });
  return out;
}

// a stamp: `tier` only when it is 0 or more, `seenFrom` null when the IR has none
function stamp_read(s) {
  const o = { id: s.id, kind: s.kind, role: s.role, x: s.x, y: s.y, w: s.w, h: s.h, entryDist: s.entryDist, spineDist: s.spineDist, seenFrom: s.seenFrom ? s.seenFrom.slice() : null, cells: [] };
  for (let k = 0; k < s.cells.length; k++) o.cells.push([s.cells[k][0], s.cells[k][1], s.cells[k][2]]);
  if (s.tier != null && s.tier >= 0) o.tier = s.tier;
  return o;
}

function stamps_read(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) out.push(stamp_read(list[i]));
  return out;
}

function or_empty(list) {
  return list || [];
}

function ground_read(g) {
  return g ? { x: g.x, y: g.y } : null;
}

function soft_read(soft) {
  const s = soft || { wade: [], scree: [] };
  return { wade: pt_list(or_empty(s.wade)), scree: scree_read(or_empty(s.scree)) };
}

export function land_ir_read(ir, place) {
  const read = {
    origin: origin_of(place.id), seed: ir.seed,
    names: place.names.slice(), openings: openings_read(place.openings), spawns: spawns_read(place.spawns),
    finds: finds_read(place.finds, or_empty(ir.finds)), landmarks: landmarks_read(or_empty(ir.landmarks)),
    ground: ground_read(ir.ground), soft: soft_read(ir.soft),
    pieces: pieces_read(or_empty(ir.pieces)), shelter: pt_list(or_empty(ir.shelter)), strikes: strikes_read(or_empty(ir.strikes)),
    signs: signs_read(or_empty(ir.signs)), traces: traces_read(or_empty(ir.traces)), stamps: stamps_read(or_empty(ir.stamps)),
  };
  if (ir.banks && ir.banks.length) read.banks = banks_read(ir.banks);
  return read;
}
