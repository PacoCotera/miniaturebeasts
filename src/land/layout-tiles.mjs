// The layout's tiles (reference: gen7/adapt7.mjs, from the start to the covered tiles): the terrain bytes read as tile kinds, the steep
// rock under a raised land's lip, the rim bits, what a prop stands on,
// the scree a Tuliko crosses, the set pieces, the shelter, the tiles no crown hangs over and the tiles a picture covers. Every part is one
// function that fills the context `c` (layout.mjs lay_ctx).
import {
  LAND_W, LAND_H, T_GRASS, T_TALL, T_WATER, T_ROCK, T_TRUNK, T_WADE, T_SCREE, T_BLOCK, SIDE_N, SIDE_S, SIDE_W, SIDE_E, SIDE_WORDS, SIDE_DIR, PRESS_PROPS, DRAWN_PIECES, CROWN_MARGIN,
} from './layout-k.mjs';

// the tile of the cell's (x, y) in the baked place (one tile of apron before the cell)
function place_at(c, x, y) {
  return (y + 1) * c.place.w + x + 1;
}

function inside(x, y) {
  return x >= 0 && y >= 0 && x < LAND_W && y < LAND_H;
}

// the tile kinds from the terrain bytes; the mud a Tuliko wades turns the water tiles of the narrowest crossing into wade tiles
export function tiles_base(c) {
  for (let y = 0; y < LAND_H; y++) for (let x = 0; x < LAND_W; x++) c.tiles[y * LAND_W + x] = c.rules.tile_of[c.place.terrain[place_at(c, x, y)]];
  const soft = c.ir.soft, wade = soft ? soft.wade : [];
  for (let k = 0; k < wade.length; k++) {
    const x = wade[k][0] - 1, y = wade[k][1] - 1;
    if (inside(x, y) && c.tiles[y * LAND_W + x] === T_WATER) c.tiles[y * LAND_W + x] = T_WADE;
  }
}

// the steep rock of a raised land's edge: a set bit on a cliff tile is rock that presses and is steep; on a walkable tile that is no cliff
// it is the cell under a south lip, which blocks too
export function tiles_steep(c) {
  const mask = c.place.blockMask, cliff = c.rules.cliff;
  if (cliff < 0 || !mask) return;
  for (let y = 0; y < LAND_H; y++) for (let x = 0; x < LAND_W; x++) {
    const b = place_at(c, x, y), i = y * LAND_W + x;
    if (!((mask[b >> 3] >> (b & 7)) & 1)) continue;
    if (c.place.terrain[b] === cliff) {
      c.tiles[i] = T_ROCK; c.press[i] = 1; c.steep[i] = 1;
    } else if (!T_BLOCK[c.tiles[i]]) {
      c.tiles[i] = T_ROCK; c.steep[i] = 1;
    }
  }
}

// the steps a rim line refuses: a ring cell walks, the step across its drawn line does not
export function tiles_rim_bits(c) {
  if (!c.place.rimSteps) return;
  for (let y = 0; y < LAND_H; y++) for (let x = 0; x < LAND_W; x++) c.rimBits[y * LAND_W + x] = c.place.rimSteps[place_at(c, x, y)];
}

function press_kind(kind) {
  if (PRESS_PROPS.includes(kind)) return 1;
  return String(kind).startsWith('tree-') || kind === 'great-root' ? 2 : 0;
}

// one prop's footprint: its tiles block (a trunk under a crown, else a rock) and take the press of the prop
function prop_foot(c, s, cx, cy) {
  for (let i = 0; i + 1 < s.footprint.length; i += 2) {
    const x = cx + s.footprint[i], y = cy + s.footprint[i + 1];
    if (x < 0 || y < 0 || x >= LAND_W || y >= LAND_H) continue;
    const t = y * LAND_W + x;
    c.propFoot[t] = 1;
    c.tiles[t] = s.canopy >= 0 ? T_TRUNK : T_ROCK;
    const press = press_kind(s.kind);
    if (press === 1) c.press[t] = 1;
    else if (press === 2) c.press[t] = 2;
  }
}

// what a prop stands on: tall grass with no footprint thickens the grass tile it is on, every other prop blocks its footprint
export function tiles_props(c) {
  const props = c.place.props;
  for (let k = 0; k < props.length; k++) {
    const p = props[k], s = c.rules.sprites[p.kind], cx = Math.floor(p.x / 48) - 1, cy = Math.floor(p.y / 48) - 1;
    if (s.kind === 'tall-grass' && !s.footprint.length) {
      if (cx >= 0 && cy >= 0 && cx < LAND_W && cy < LAND_H && c.tiles[cy * LAND_W + cx] === T_GRASS) c.tiles[cy * LAND_W + cx] = T_TALL;
      continue;
    }
    prop_foot(c, s, cx, cy);
  }
}

// the cell of a scree line's step d in: side code, line j, depth d (x, y into c.sx, c.sy)
function scree_at(c, side, j, d) {
  if (side === SIDE_S) { c.sx = j; c.sy = LAND_H - 1 - d; } else if (side === SIDE_N) { c.sx = j; c.sy = d; } else if (side === SIDE_E) { c.sx = LAND_W - 1 - d; c.sy = j; } else { c.sx = d; c.sy = j; }
}

// walks one line of scree inwards from the border over the steep rock to the first ground that walks; run gets the steep tiles. Returns 1
// when the line is whole; the entry (line js only) is left in c.entry
function scree_line(c, side, j, isFirst, run) {
  for (let d = 0; d <= 5; d++) {
    scree_at(c, side, j, d);
    if (c.sx < 0 || c.sy < 0 || c.sx >= LAND_W || c.sy >= LAND_H) return 0;
    const i = c.sy * LAND_W + c.sx;
    if (c.steep[i]) { run.push(i); continue; }
    if (T_BLOCK[c.tiles[i]]) return 0;
    if (isFirst) { c.entryX = c.sx; c.entryY = c.sy; c.entryOk = 1; }
    return 1;
  }
  return 0;
}

// the scree the Tuliko crosses: two lines of tiles from the cell's border inwards, the same pair from either cell of the edge. A line that
// meets walking ground at the border has no steep rock here: its other cell lays the scree
function scree_one(c, sc) {
  const side = SIDE_WORDS.indexOf(sc.side), js = sc.s - 1, run = [];
  c.entryOk = 0;
  const a = scree_line(c, side, js, true, run), b = scree_line(c, side, js + 1, false, run);
  if (!a || !b || !c.entryOk) return;
  for (let r = 0; r < run.length; r++) { c.tiles[run[r]] = T_SCREE; c.press[run[r]] = 0; }
  c.cross.push({ dir: SIDE_DIR[side], kind: 'scree', s: js, ei: sc.ei, off: 0, entry: { x: c.entryX, y: c.entryY } });
}

export function tiles_scree(c) {
  const soft = c.ir.soft, list = soft ? soft.scree : [];
  for (let k = 0; k < list.length; k++) scree_one(c, list[k]);
  for (let i = 0; i < LAND_W * LAND_H; i++) if (c.tiles[i] === T_WADE || c.tiles[i] === T_SCREE) c.rim.push(i);
}

// the set pieces the page draws (the slab of a sleepers' bed) block like a rock; a piece with no signed picture is not placed. Shelter
// tiles (under an overhang) keep strikes off whoever stands on them
function piece_lay(c, p) {
  const x = p.x - 1, y = p.y - 1, pw = p.w || 1;
  if (!DRAWN_PIECES.includes(p.piece) || !inside(x, y)) return;
  for (let i = 0; i < pw && x + i < LAND_W; i++) c.tiles[y * LAND_W + x + i] = T_ROCK;
  c.pieces.push({ piece: p.piece, x, y, w: pw });
}

export function tiles_pieces(c) {
  const list = c.ir.pieces;
  for (let k = 0; k < list.length; k++) piece_lay(c, list[k]);
  const sh = c.ir.shelter;
  for (let k = 0; k < sh.length; k++) {
    const x = sh[k][0] - 1, y = sh[k][1] - 1;
    if (inside(x, y) && !T_BLOCK[c.tiles[y * LAND_W + x]]) c.shelter[y * LAND_W + x] = 1;
  }
}

// one crown's box at 48 px, a tile's pawn as its centre and a margin round it: the tiles under it are not clear
function crown_clear(c, k, fx, fy) {
  const s = c.rules.sprites[k], left = fx - s.anchor48[0] - 48, top = fy - s.anchor48[1] - 48;
  for (let y = 0; y < LAND_H; y++) for (let x = 0; x < LAND_W; x++) {
    const px = x * 48 + 24, py = y * 48 + 28;
    if (px > left - CROWN_MARGIN && px < left + s.w48 + CROWN_MARGIN && py > top - CROWN_MARGIN && py < top + s.h48 + CROWN_MARGIN) c.clear[y * LAND_W + x] = 0;
  }
}

// the tiles no crown hangs over: the crowns of the props that have one, then the canopy layer's
export function tiles_clear(c) {
  c.clear.fill(1);
  const props = c.place.props, canopy = c.place.canopy;
  for (let k = 0; k < props.length; k++) {
    const cr = c.rules.sprites[props[k].kind].canopy;
    if (cr >= 0) crown_clear(c, cr, props[k].x, props[k].y);
  }
  for (let k = 0; k < canopy.length; k++) crown_clear(c, canopy[k].kind, canopy[k].x, canopy[k].y);
}

// the tiles a prop's picture is drawn over (a bush, a boulder, a crown, a trunk's foot): a fruit that drops is never laid on one. A tile is
// covered when a prop's box meets the tile's box, 4 px in from its edge; tall grass is walked through and draws no cover
function prop_cover(c, s, p) {
  const left = p.x - s.anchor48[0] - 48, top = p.y - s.anchor48[1] - 48;
  for (let y = Math.max(0, Math.floor((top - 44) / 48)); y < LAND_H && y * 48 + 4 < top + s.h48; y++) {
    for (let x = Math.max(0, Math.floor((left - 44) / 48)); x < LAND_W && x * 48 + 4 < left + s.w48; x++) {
      if (x * 48 + 44 > left && y * 48 + 44 > top) c.covered[y * LAND_W + x] = 1;
    }
  }
}

export function tiles_covered(c) {
  const props = c.place.props;
  for (let k = 0; k < props.length; k++) {
    const s = c.rules.sprites[props[k].kind];
    if (s && s.kind !== 'tall-grass' && s.w48) prop_cover(c, s, props[k]);
  }
}

// the tile part of the layout, in the reference's order
export function tiles_all(c) {
  tiles_base(c);
  tiles_steep(c);
  tiles_rim_bits(c);
  tiles_props(c);
  tiles_scree(c);
  tiles_pieces(c);
  tiles_clear(c);
  tiles_covered(c);
}
