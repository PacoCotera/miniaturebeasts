// A cell's IR to its place (the reference's exploration/src/gen7/bake7.mjs bakeCell): the three ground layers, the cliff pieces, the
// block mask and the rim steps, with the props, decals and
// canopy as sprite indexes. Pure: no page state. Names stay numbers inside: a prop's, a decal's and a canopy's sprite is its index in the
// tile set's sprite table, a find's kind its index in FIND_KINDS;
// land_bake_words writes the words out for the baker and the checker.
// ir: what the reference's cellIR makes (docs/land-maker-port.md, the seam `land_ir`; the kinds of its props, decals, canopy and
// landmarks are the sprites' words). rules: the record
// tools/land/rules-read.mjs builds (dualgrid.mjs, cliff.mjs and bake-steps.mjs name its fields).
import { terrainLayers, packDepth } from './dualgrid.mjs';
import { apply_open_edges, cliff_info, rim_steps, cliff_decals } from './cliff.mjs';
import { FIND_KINDS, GROUP_PROP, GROUP_DECAL, GROUP_CANOPY } from './bake-steps.mjs';
import { find_kind_index, sprite_for, footprint_cells, layers_to_tile_ids } from './bake-steps.mjs';

export const FORMAT_VERSION = 2;   // the place format (2: the cell carries the bake's hold outputs): the one place it is set

// The terrain's bit set: a cell the terrain blocks or that is deep water, the relief's face and flank cells (a ring cell is drawn as top
// grass and walks, only the step across its rim line is refused:
// rim_steps), and every cell a prop's footprint covers.
function block_mask(ir, rules, info) {
  const n = ir.w * ir.h, bits = new Uint8Array(n), mask = new Uint8Array((n + 7) >> 3);
  footprint_cells(ir, rules, bits);
  for (let i = 0; i < n; i++) {
    if (rules.tblock[ir.terrain[i]] || (info.block[i] && !info.ring[i]) || bits[i]) mask[i >> 3] |= 1 << (i & 7);
  }
  return mask;
}

function placed(rules, group, list) {
  return list.map((p) => ({ kind: sprite_for(rules, group, p.kind), x: p.x, y: p.y, sortY: p.sortY }));
}

function cliff_placed(rules, list) {
  return list.map((d) => ({ kind: rules.pieceSprite[d.kind], x: d.x, y: d.y, sortY: d.y }));
}

function landmarks_of(ir, rules) {
  const out = [];
  for (const l of ir.landmarks) {
    const s = l.prop ? sprite_for(rules, GROUP_PROP, l.prop) : -1;
    if (s >= 0) out.push({ prop: s, x: l.x, y: l.y, label: l.label });
  }
  return out;
}

function finds_of(ir) {
  return ir.finds.map((f) => ({ x: f.x, y: f.y, kinds: f.kinds.map(find_kind_index), chance: f.chance }));
}

function ground_of(ir, rules) {
  // the picture's ground reads the terrain as it is drawn
  const terrain = ir.drawn || ir.terrain;
  const dg = terrainLayers({ id: ir.id, w: ir.w, h: ir.h, terrain, origin: ir.origin, tone: ir.tone, top: ir.top }, rules);
  if (dg.errors > 0) return { dg, ground: [] };
  apply_open_edges(dg, ir, rules);
  return { dg, ground: packDepth(layers_to_tile_ids(dg, rules), dg.w1, dg.h1).map((tiles) => ({ tiles })) };
}

// land_bake(ir, rules): the place of a cell's IR, with every key of the reference's bakeCell: id, formatVersion, set, w, h, type, names,
// mirrorOf, terrain, ground, decals, props, canopy, heart, clues, finds, landmarks, openings, spawns, blockMask, rimSteps, top. A fault of
// the dual grid (dg.errors) is in `dgErrors` and `dgCode` and the ground is empty.
export function land_bake(ir, rules) {
  const g = ground_of(ir, rules), info = cliff_info(ir, rules);
  return {
    id: ir.id, formatVersion: FORMAT_VERSION, set: ir.tileset, w: ir.w, h: ir.h, type: ir.type, names: ir.names, mirrorOf: '',
    terrain: ir.terrain, ground: g.ground,
    decals: cliff_placed(rules, cliff_decals(ir, info.A, rules)).concat(placed(rules, GROUP_DECAL, ir.decals)),
    props: placed(rules, GROUP_PROP, ir.props), canopy: placed(rules, GROUP_CANOPY, ir.canopy),
    heart: { x: 0, y: 0, kinds: [], species: [], revealLine: '', reachBy: 'none' }, clues: [],
    finds: finds_of(ir), landmarks: landmarks_of(ir, rules),
    openings: ir.openings.map((o) => ({ side: o.side, from: o.from, to: o.to })),
    spawns: ir.spawns.map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h, species: s.species, count: s.count })),
    blockMask: block_mask(ir, rules, info), rimSteps: rim_steps(ir, info), top: ir.top || new Uint8Array(0),
    dgErrors: g.dg.errors, dgCode: g.dg.code,
  };
}

function words_of(rules, list) {
  return list.map((p) => ({ kind: rules.sprites[p.kind].kind, x: p.x, y: p.y, sortY: p.sortY }));
}

// The place with its names written out (used only by the baker and the checker): the sprite indexes of the props, decals and canopy and the
// landmarks' props become the sprites' words, the finds' kinds the words of FIND_KINDS.
export function land_bake_words(place, rules) {
  return {
    ...place, props: words_of(rules, place.props), decals: words_of(rules, place.decals), canopy: words_of(rules, place.canopy),
    landmarks: place.landmarks.map((l) => ({ ...l, prop: rules.sprites[l.prop].kind })),
    finds: place.finds.map((f) => ({ ...f, kinds: f.kinds.map((k) => FIND_KINDS[k]) })),
  };
}
