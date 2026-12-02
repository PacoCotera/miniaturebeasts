// The steps of the bake (the reference's places/src/bake/steps.mjs): the find kinds, the sprites by their group and kind, the cells a
// prop's footprint blocks, and the tile codes turned into the
// tile set's tile ids. The tile set arrives in the rules record: rules.sprites: [{ group, kind (the word, kept here), footprint: [dx, dy,
// ...] }], rules.pairs: [{ tiles, full }] (the rows of the baked
// tile set), rules.tone = { on, of, also, row, rowRaised }. A group is a code; a kind is a sprite's index in rules.sprites, and its word
// stays in the table.
import { EMPTY, FILL_CODE, ALT_CODE, splitCode } from './dualgrid.mjs';

export const GROUP_PROP = 0, GROUP_DECAL = 1, GROUP_CANOPY = 2;
// the order the format's `kinds` index (a find's kind is its index here)
export const FIND_KINDS = ['pod', 'fruit', 'dew', 'stone', 'material'];
const NO_TILE = 0xFFFF;

// The index of a find kind's word in FIND_KINDS, -1 when it is none.
export function find_kind_index(word) {
  for (let i = 0; i < FIND_KINDS.length; i++) if (FIND_KINDS[i] === word) return i;
  return -1;
}

// The index of the first sprite of a group with this kind word, -1 when there is none.
export function sprite_for(rules, group, kind) {
  const S = rules.sprites;
  for (let i = 0; i < S.length; i++) if (S[i].group === group && S[i].kind === kind) return i;
  return -1;
}

// Marks in `bits` (one byte a cell, w * h) the cells blocked by prop footprints (flat dx, dy pairs from the prop's cell cx, cy); a prop
// with no sprite blocks nothing.
export function footprint_cells(ir, rules, bits) {
  for (const p of ir.props) {
    const s = sprite_for(rules, GROUP_PROP, p.kind);
    if (s < 0) continue;
    const fp = rules.sprites[s].footprint;
    for (let i = 0; i + 1 < fp.length; i += 2) {
      const x = p.cx + fp[i], y = p.cy + fp[i + 1];
      if (x >= 0 && y >= 0 && x < ir.w && y < ir.h) bits[y * ir.w + x] = 1;
    }
  }
  return bits;
}

function pair_tile(rules, c) {
  return rules.pairs[(c - ALT_CODE) >> 4].tiles[(c - ALT_CODE) & 15];
}

function tile_id(rules, l, c) {
  if (c === EMPTY) return NO_TILE;
  // the tone layer: the code is the corner mask (the raised tone is its own row)
  if (l.tone) return c >= ALT_CODE ? pair_tile(rules, c) : rules.pairs[rules.tone.row].tiles[c];
  const d = rules.lay[l.terrain];
  if (c >= FILL_CODE) return rules.pairs[d.fillRow].full[c - FILL_CODE];   // the terrain's fill
  if (c >= ALT_CODE) return pair_tile(rules, c);   // the cliff's tall tiles, the way up or a variant
  const s = splitCode(c), row = rules.pairs[d.kinds[s.kind].over];
  return s.full >= 0 ? row.full[s.full] : row.tiles[s.slot];
}

// dg: terrainLayers' output after apply_open_edges. Returns [{ tiles: Uint16Array of tile ids }] in draw order (0xFFFF draws nothing).
export function layers_to_tile_ids(dg, rules) {
  const out = [];
  for (const l of dg.layers) {
    const tiles = new Uint16Array(l.tiles.length);
    for (let k = 0; k < tiles.length; k++) tiles[k] = tile_id(rules, l, l.tiles[k]);
    out.push({ tiles });
  }
  return out;
}
