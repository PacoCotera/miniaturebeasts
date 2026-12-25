// The marks of the map, drawn from the marks' table (data/map.mjs) for the places of a window: the one drawer of the menu's map
// (render/map.mjs) and of look around (render/peek.mjs). A row of the table says what stands where and at which sizes; what he knows
// decides whether a mark is there (state/map-known.mjs). A mark is drawn with its piece's middle on its tile's middle, or on the middle of
// its side. Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { MAPFILE_CELLS, MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import {
  MAPMARK_ROWS, MAPMARK_FLAG, MAPMARK_LANDMARK_Q, MAPMARK_LANDMARK_FOUND, MAPMARK_POD, MAPMARK_SKULL, MAPMARK_CLEAR,
  MAPMARK_LOIKA_SEEN, MAPMARK_LOIKA_EARLIER, MAPMARK_BED, MAPMARK_TRODDEN, MAPTROD_STEP, MAPTROD_STEP_CLOSE,
  MAPMARK_BED_PIP, MAPMARK_KEEPS, MAPSTAND_ROW, MAPROW_INSET, MAPPIECE_NONE, MAPPIECE_KIND_MINI, MAP_SIZE_CLOSE,
  MAPMARK_KINDS, MAPSTAND_KINDS, MAPMARK_BEAT, MAPMARK_BOLT, SIGN_BEAT, SIGN_BOLT, SIGN_OLD, MAPMARK_OWN, MARK_SHAPES,
  MARKS_MAX, MAPTROD_WHITE, MAPPIECE_FLAG_20,
} from '../data/map.mjs';
import { SP_N, SP_LOIKA } from '../data/species.mjs';
import { creature_row_get, CREATURE_ROW_MINI, CREATURE_MINI_SIZE } from '../data/creatures.mjs';
import { ID_MAX } from '../data/night.mjs';
import {
  known_has_landmark, known_landmark_found, known_pod, known_sighting_tile, known_sighting_today,
  known_sighting_kind, known_place_trodden, known_trodden, known_bed, known_bed_tile, known_kinds, known_keeps, known_keeps_tile,
  KEEPS_SLOTS,
} from '../state/map-known.mjs';
import { strike_skull_at } from '../state/strike.mjs';
import { known_signs } from '../state/map-signs.mjs';

// What a draw is made from. `creature` is the walk art's creature rows and minis and `fade` the set's soft-edge table: both null where
// the page has not loaded the creature art.
const scene = {
  view: null, art: null, game: null, map: null, win: null, size: 0, creature: null, fade: null, signs: null,
  hide: null, trod_colour: -1, own_scale: 1, plate: 0,
  flag_left: 0, flag_top: 0, flag_wide: 0, flag_high: 0, place_left: 0, place_right: 0,   // the flag in the place being drawn (flag_place)
};
// Where the mark being asked about stands: a tile of its place, or a side; and the mini a kind's mark draws.
const spot = { x: 0, y: 0, mini: 0, faded: 0 };   // faded: 1 for a sign the sweep read a turn ago
const row_used = new Uint8Array(MAPFILE_CELLS);   // by place: the pieces of its mark row already stood; the next stands beside them
const kinds_used = new Uint8Array(MAPFILE_CELLS); // by place: the minis of its row of kinds already stood

export const MAPPLATE_LIFT = 14;   // look around: a landmark's plate rests this far above the top of the tile above its tile

// A piece of the map art with its top left on (x, y), clipped to the view.
export function mark_blit(view, art, which, x, y) {
  const width = art.widths[which];
  const height = art.heights[which];
  const pixels = art.pixels[which];
  for (let j = Math.max(0, -y); j < Math.min(height, VIEW_H - y); j++) {
    for (let i = Math.max(0, -x); i < Math.min(width, VIEW_W - x); i++) {
      if (pixels[j * width + i] !== MAPMARK_CLEAR) view[(y + j) * VIEW_W + x + i] = pixels[j * width + i];
    }
  }
}

// One of his own marks' pieces of the scene's art with its middle on the middle of the tile, each pixel of it `scene.own_scale` square.
function own_blit(piece, middle_x, middle_y) {
  const scale = scene.own_scale;
  const width = scene.art.widths[piece];
  const height = scene.art.heights[piece];
  const x = middle_x - ((width * scale) >> 1);
  const y = middle_y - ((height * scale) >> 1);
  for (let j = Math.max(0, -y); j < Math.min(height * scale, VIEW_H - y); j++) {
    for (let i = Math.max(0, -x); i < Math.min(width * scale, VIEW_W - x); i++) {
      const colour = scene.art.pixels[piece][((j / scale) | 0) * width + ((i / scale) | 0)];
      if (colour !== MAPMARK_CLEAR) scene.view[(y + j) * VIEW_W + x + i] = colour;
    }
  }
}

// The same piece of the scene's art through the set's fade table, which dims what the sweep read a turn ago the way the soft edge of the
// land is dimmed; the plain piece where the page has not loaded the table.
function mark_blit_faded(which, x, y) {
  if (scene.fade === null) { mark_blit(scene.view, scene.art, which, x, y); return; }
  const width = scene.art.widths[which];
  for (let j = Math.max(0, -y); j < Math.min(scene.art.heights[which], VIEW_H - y); j++) {
    for (let i = Math.max(0, -x); i < Math.min(width, VIEW_W - x); i++) {
      const colour = scene.art.pixels[which][j * width + i];
      if (colour !== MAPMARK_CLEAR) scene.view[(y + j) * VIEW_W + x + i] = scene.fade[colour];
    }
  }
}

// The trodden dot with its one colour (MAPTROD_WHITE) swapped for the scene's trodden colour: the room's own colour for the line he walked.
function mark_blit_trod(piece, x, y) {
  const art = scene.art;
  const width = art.widths[piece];
  for (let j = Math.max(0, -y); j < Math.min(art.heights[piece], VIEW_H - y); j++) {
    for (let i = Math.max(0, -x); i < Math.min(width, VIEW_W - x); i++) {
      const colour = art.pixels[piece][j * width + i];
      if (colour !== MAPMARK_CLEAR) scene.view[(y + j) * VIEW_W + x + i] = colour === MAPTROD_WHITE ? scene.trod_colour : colour;
    }
  }
}

// The question each mark asks of a place: how many of it the place may hold, and whether its k-th is there, with the tile (or side) it
// stands on in `spot`. Indexed by the table's mark codes.
const ASKS = [];
ASKS[MAPMARK_FLAG] = {
  count: () => 1,
  there: (cell) => {
    if (cell !== scene.game.start_cell || scene.map.ok === 0) return 0;
    spot.x = scene.map.flag_x[cell];
    spot.y = scene.map.flag_y[cell];
    return 1;
  },
};
ASKS[MAPMARK_LANDMARK_Q] = { count: () => 1, there: (cell) => landmark_there(cell, 0) };
ASKS[MAPMARK_LANDMARK_FOUND] = { count: () => 1, there: (cell) => landmark_there(cell, 1) };
ASKS[MAPMARK_POD] = {
  count: (cell) => scene.game.place[cell].pod.count,
  there: (cell, k) => {
    if (known_pod(scene.game, cell, k) === 0) return 0;
    spot.x = scene.game.place[cell].pod.x[k];
    spot.y = scene.game.place[cell].pod.y[k];
    return 1;
  },
};

ASKS[MAPMARK_SKULL] = { count: () => 1, there: (cell) => strike_skull_at(scene.game.strike, cell) };
// A slow beat and a charged stone stand in the place's mark row, faded when the sweep that read them was a turn ago.
function sign_there(cell, sign) {
  if ((scene.signs[cell] & sign) === 0) return 0;
  spot.faded = (scene.signs[cell] & SIGN_OLD) !== 0 ? 1 : 0;
  return 1;
}
ASKS[MAPMARK_BEAT] = { count: () => 1, there: (cell) => sign_there(cell, SIGN_BEAT) };
ASKS[MAPMARK_BOLT] = { count: () => 1, there: (cell) => sign_there(cell, SIGN_BOLT) };
// His own marks: one question a shape, asked of each of the MARKS_MAX slots, which stands on the tile it was dropped on.
function own_asks(shape) {
  return {
    count: () => MARKS_MAX,
    there: (cell, k) => {
      const marks = scene.game.own_marks;
      if (k >= marks.count || marks.cell[k] !== cell || marks.shape[k] !== shape) return 0;
      spot.x = marks.tile_x[k];
      spot.y = marks.tile_y[k];
      return 1;
    },
  };
}
for (let shape = 0; shape < MARK_SHAPES; shape++) ASKS[MAPMARK_OWN + shape] = own_asks(shape);
// The tile Loika `id` was last seen on is where her mark stands; 0 when the tile is gone (she was seen not to be there), so no mark.
function sighting_spot(id) {
  const tile = known_sighting_tile(scene.game, id);
  if (tile < 0) return 0;
  spot.x = tile & 255;
  spot.y = tile >> 8;
  return 1;
}

// Whether Loika `id` is of the Loika's kind (her name's number holds the kind): only she has the seen-today piece.
function is_loika(id) {
  return scene.game.night.name_no[id] >> 8 === SP_LOIKA ? 1 : 0;
}

// A Loika seen today stands on the tile she was last seen on, in the place of that sighting.
ASKS[MAPMARK_LOIKA_SEEN] = {
  count: () => ID_MAX,
  there: (cell, id) => {
    if (scene.game.her.seen_cell[id] !== cell || known_sighting_today(scene.game, id) === 0 || is_loika(id) === 0) return 0;
    return sighting_spot(id);
  },
};
// One seen on an earlier day, or of another kind today, stands as her kind's mini on the same tile,
// if the page has the creature art and her kind has a mini.
ASKS[MAPMARK_LOIKA_EARLIER] = {
  count: () => ID_MAX,
  there: (cell, id) => {
    if (scene.creature === null || scene.game.her.seen_cell[id] !== cell) return 0;
    if (known_sighting_today(scene.game, id) * is_loika(id) === 1) return 0;
    const mini = creature_row_get(scene.creature.rows, known_sighting_kind(scene.game, id), CREATURE_ROW_MINI);
    if (mini === 0) return 0;
    spot.mini = mini - 1;
    return sighting_spot(id);
  },
};
// The bed of a Loika he fed today stands on the tile her page holds, in her place.
ASKS[MAPMARK_BED] = {
  count: () => ID_MAX,
  there: (cell, id) => {
    if (known_bed(scene.game, cell, id) === 0) return 0;
    const tile = known_bed_tile(scene.game, id);
    spot.x = tile & 255;
    spot.y = tile >> 8;
    return 1;
  },
};
// The bed at the whole land is a pip in the place's mark row: the same question as the bed's, which stands on a tile at the other sizes.
ASKS[MAPMARK_BED_PIP] = ASKS[MAPMARK_BED];
// A haunt she keeps by day stands on its tile: one slot of her page a try (a Loika's id and a part of the day).
ASKS[MAPMARK_KEEPS] = {
  count: () => KEEPS_SLOTS,
  there: (cell, at) => {
    if (known_keeps(scene.game, cell, at) === 0) return 0;
    const tile = known_keeps_tile(scene.game, at);
    spot.x = tile & 255;
    spot.y = tile >> 8;
    return 1;
  },
};
// A kind seen in the place: its mini, if the page has the creature art and the kind has one. The mini stands in the place's row of kinds.
ASKS[MAPMARK_KINDS] = {
  count: () => SP_N,
  there: (cell, sp) => {
    if (scene.creature === null || ((known_kinds(scene.game, cell) >>> sp) & 1) === 0) return 0;
    const mini = creature_row_get(scene.creature.rows, sp, CREATURE_ROW_MINI);
    if (mini === 0) return 0;
    spot.mini = mini - 1;
    return 1;
  },
};
// The trodden line: every tile of a place he stepped in is asked, and the dot stands on those that fall on the size's lattice.
ASKS[MAPMARK_TRODDEN] = {
  count: (cell) => (known_place_trodden(scene.game, cell) === 1 ? MAPFILE_TILES_W * MAPFILE_TILES_H : 0),
  there: (cell, k) => {
    spot.x = k % MAPFILE_TILES_W;
    spot.y = (k / MAPFILE_TILES_W) | 0;
    const step = scene.size === MAP_SIZE_CLOSE ? MAPTROD_STEP_CLOSE : MAPTROD_STEP[scene.win.scale];
    const land_x = (cell % MAPFILE_CELLS_W) * MAPFILE_TILES_W + spot.x;
    const land_y = ((cell / MAPFILE_CELLS_W) | 0) * MAPFILE_TILES_H + spot.y;
    return (land_x + land_y) % step === 0 ? known_trodden(scene.game, cell, spot.x, spot.y) : 0;
  },
};

// Is the place's landmark one to draw: there is one, and it is found (found is 1) or not (0)? Its tile goes in `spot`.
function landmark_there(cell, found) {
  if (known_has_landmark(scene.map, cell) === 0 || known_landmark_found(scene.game, scene.map, cell) !== found) return 0;
  spot.x = scene.map.lm_x[cell];
  spot.y = scene.map.lm_y[cell];
  return 1;
}

// Is the row a landmark's, drawn as a plate: the scene asks for it (look around), where the large piece would lie under him?
function plate_row(row) {
  return scene.plate === 1 && (row.mark === MAPMARK_LANDMARK_Q || row.mark === MAPMARK_LANDMARK_FOUND);
}

// The view's x and y of the middle of the tile the row says, in the place whose corner is (left, top).
function mark_middle(row, left, top, out) {
  const scale = scene.win.scale;
  out.x = left + spot.x * scale + (scale >> 1);
  out.y = top + spot.y * scale + (scale >> 1);
  // a landmark's plate rests on the top of the tile above its tile, MAPPLATE_LIFT higher: clear of the tile, of him where he stands on it
  // and of the pointer over his head
  if (plate_row(row)) out.y = top + (spot.y - 1) * scale - MAPPLATE_LIFT - (scene.art.heights[row.small] >> 1);
}

const middle = { x: 0, y: 0 };

// A kind's mini with its middle on the middle of the tile: its own colours (0 is clear) through the set's fade table, which dims what
// the map has not seen today the way the soft edge of the land is dimmed (a dark piece does not read: runs/rewrite-map-layers-1).
function mini_blit(x, y) {
  const pixels = scene.creature.minis[spot.mini];
  for (let j = Math.max(0, -y); j < Math.min(CREATURE_MINI_SIZE, VIEW_H - y); j++) {
    for (let i = Math.max(0, -x); i < Math.min(CREATURE_MINI_SIZE, VIEW_W - x); i++) {
      const colour = pixels[j * CREATURE_MINI_SIZE + i];
      if (colour !== 0) scene.view[(y + j) * VIEW_W + x + i] = scene.fade[colour];
    }
  }
}

// The flag's picture in the place `cell` (corner (left, top)), wholly inside the place as middle_blit draws it, into the scene's flag_*
// fields; flag_wide is 0 for a place with no flag. place_left and place_right are the place's own edges.
function flag_place(cell, left, top) {
  const art = scene.art;
  const scale = scene.win.scale;
  scene.place_left = left;
  scene.place_right = left + MAPFILE_TILES_W * scale;
  const flagged = cell === scene.game.start_cell && scene.map.ok === 1;
  scene.flag_wide = flagged && scene.size !== MAP_SIZE_CLOSE ? art.widths[MAPPIECE_FLAG_20] : 0;   // the close size draws no flag
  if (scene.flag_wide === 0) return;
  scene.flag_high = art.heights[MAPPIECE_FLAG_20];
  const x = left + scene.map.flag_x[cell] * scale + (scale >> 1) - (scene.flag_wide >> 1);
  const y = top + scene.map.flag_y[cell] * scale + (scale >> 1) - (scene.flag_high >> 1);
  scene.flag_left = Math.min(Math.max(x, left), scene.place_right - scene.flag_wide);
  scene.flag_top = Math.min(Math.max(y, top), top + MAPFILE_TILES_H * scale - scene.flag_high);
}

// Where marks that stepped aside from the flag came to rest (x, y, wide, high each): a later mark stays clear. Only the flag's place has a
// flag, so only one place has any.
const landed = [];

// The boxes (x, y, wide, high each) of the flag's place's tile marks clear of the flag, noted before the rows are drawn so a mark that
// steps aside also keeps clear of marks drawn after it.
const kept = [];

// Does the box (x, y, wide, high) lie over the flag?
function on_flag(x, y, wide, high) {
  return scene.flag_wide !== 0 && x < scene.flag_left + scene.flag_wide && x + wide > scene.flag_left
    && y < scene.flag_top + scene.flag_high && y + high > scene.flag_top;
}

// Does the box lie over the flag or over a mark that stepped aside in the place `cell`?
function over_any(list, x, y, wide, high) {
  for (let at = 0; at < list.length; at += 4) {
    const across = x < list[at] + list[at + 2] && x + wide > list[at];
    if (across && y < list[at + 1] + list[at + 3] && y + high > list[at + 1]) return true;
  }
  return false;
}

// With `tile_marks` 1 a tile mark's box counts too (a mark stepping aside); the row and kinds slots keep clear of the flag and of marks
// that stepped aside only, as on main they ignore the tile marks.
function taken(cell, x, y, wide, high, tile_marks) {
  if (on_flag(x, y, wide, high)) return true;
  if (cell !== scene.game.start_cell) return false;
  return over_any(landed, x, y, wide, high) || (tile_marks === 1 && over_any(kept, x, y, wide, high));
}

// The flag is drawn last, so a mark that would lie under it steps aside: the left edge for a wide by high mark at (x, y), moved to the
// free side of the flag, flush with it (the other side when this one is outside the place or is taken); unchanged when the mark does not
// touch the flag or neither side holds it. Where it lands is noted for the marks after it.
function aside_x(cell, x, y, wide, high) {
  if (!on_flag(x, y, wide, high)) return x;
  const before = scene.flag_left - wide;
  const after = scene.flag_left + scene.flag_wide;
  const nearer_left = x + wide / 2 < scene.flag_left + scene.flag_wide / 2;
  const sides = nearer_left ? [before, after] : [after, before];
  let to = x;
  for (const side of sides) {
    if (side >= scene.place_left && side + wide <= scene.place_right && !taken(cell, side, y, wide, high, 1)) { to = side; break; }
  }
  if (to !== x) landed.push(to, y, wide, high);
  return to;
}

// A mark with no tile stands in the place's mark row: its pieces side by side from the place's bottom left corner, MAPROW_INSET in, each
// after those of the rows drawn before it; a slot under the flag or a mark that stepped aside is skipped. Where no slot of the place is
// free (the whole land: the flag fills the place) it stands in its own slot. Draws the piece and uses its slot.
function row_blit(piece, cell, left, top) {
  const art = scene.art;
  const wide = art.widths[piece];
  const high = art.heights[piece];
  const y = top + MAPFILE_TILES_H * scene.win.scale - MAPROW_INSET - high;
  const slot_x = (slot) => left + MAPROW_INSET + slot * wide;
  let slot = row_used[cell];
  while (slot_x(slot) + wide <= scene.place_right && taken(cell, slot_x(slot), y, wide, high)) slot += 1;
  if (slot_x(slot) + wide > scene.place_right) slot = row_used[cell];
  if (spot.faded === 1) mark_blit_faded(piece, slot_x(slot), y);
  else mark_blit(scene.view, art, piece, slot_x(slot), y);
  row_used[cell] = slot + 1;
}

// The mini asked about stands in the next free slot of the place's rows of kinds, from its top left corner: as many to a row as the place
// is wide, none under the flag or a mark that stepped aside (its own slot where none is free), and none past the place's bottom edge.
function kinds_blit(cell, left, top) {
  const size = CREATURE_MINI_SIZE;
  const across = Math.max(1, ((MAPFILE_TILES_W * scene.win.scale) / size) | 0);
  const bottom = top + MAPFILE_TILES_H * scene.win.scale;
  const slot_y = (slot) => top + ((slot / across) | 0) * size;
  const slot_x = (slot) => left + (slot % across) * size;
  const first = kinds_used[cell];
  let slot = first;
  while (slot_y(slot) + size <= bottom && taken(cell, slot_x(slot), slot_y(slot), size, size)) slot += 1;
  if (slot_y(slot) + size > bottom) slot = first;
  if (slot_y(slot) + size <= bottom) mini_blit(slot_x(slot), slot_y(slot));
  kinds_used[cell] = slot + 1;
}

// What stands for a Loika: one seen today, one seen earlier, a kind seen.
const LOIKA_ROWS = [MAPMARK_LOIKA_SEEN, MAPMARK_LOIKA_EARLIER, MAPMARK_KINDS];

// Does the scene leave this row out of the place at `cell`: a Loika's mark where the caller hides the Loikas?
function loikas_hidden(row, cell) {
  return scene.hide !== null && scene.hide[cell] === 1 && LOIKA_ROWS.includes(row.mark);
}

// Notes the box of the mark being asked about, if it stands clear of the flag (a mark over the flag steps aside and is noted where it
// lands). His own marks and the flag itself are left out.
function note_box(row, piece, left, top) {
  if (row.mark === MAPMARK_FLAG || (row.mark >= MAPMARK_OWN && row.mark < MAPMARK_OWN + MARK_SHAPES)) return;
  mark_middle(row, left, top, middle);
  const kind = piece === MAPPIECE_KIND_MINI;
  const wide = kind ? CREATURE_MINI_SIZE : scene.art.widths[piece];
  const high = kind ? CREATURE_MINI_SIZE : scene.art.heights[piece];
  const x = middle.x - (wide >> 1);
  const y = middle.y - (high >> 1);
  if (!on_flag(x, y, wide, high)) kept.push(x, y, wide, high);
}

// The mark of a row standing on a tile or a side, its piece's middle on `middle`: a kind's mini, the trodden dot in the scene's colour
// when it has one, else the piece as it is.
function middle_blit(row, piece, cell, left, top) {
  if (piece === MAPPIECE_KIND_MINI) {
    const half = CREATURE_MINI_SIZE >> 1;
    mini_blit(aside_x(cell, middle.x - half, middle.y - half, CREATURE_MINI_SIZE, CREATURE_MINI_SIZE), middle.y - half);
    return;
  }
  if (row.mark >= MAPMARK_OWN && row.mark < MAPMARK_OWN + MARK_SHAPES) { own_blit(piece, middle.x, middle.y); return; }
  let x = middle.x - (scene.art.widths[piece] >> 1);
  let y = middle.y - (scene.art.heights[piece] >> 1);
  if (row.mark === MAPMARK_FLAG) {                  // the start flag stays wholly inside its own place, whatever tile it stands on
    x = Math.min(Math.max(x, left), left + MAPFILE_TILES_W * scene.win.scale - scene.art.widths[piece]);
    y = Math.min(Math.max(y, top), top + MAPFILE_TILES_H * scene.win.scale - scene.art.heights[piece]);
  }
  if (row.mark !== MAPMARK_FLAG && row.mark !== MAPMARK_TRODDEN) {
    x = aside_x(cell, x, y, scene.art.widths[piece], scene.art.heights[piece]);
  }
  if (row.mark === MAPMARK_TRODDEN && scene.trod_colour >= 0) mark_blit_trod(piece, x, y);
  else mark_blit(scene.view, scene.art, piece, x, y);
}

// The piece a row draws in the place at `cell` at this size, MAPPIECE_NONE where it draws none.
function row_piece(row, cell) {
  const piece = scene.size === MAP_SIZE_CLOSE && !plate_row(row) ? row.big : row.small;
  return loikas_hidden(row, cell) ? MAPPIECE_NONE : piece;
}

// The marks of one row in the place at `cell`, whose corner is (left, top) in the view.
function row_draw(row, cell, left, top) {
  const piece = row_piece(row, cell);
  if (piece === MAPPIECE_NONE) return;
  const ask = ASKS[row.mark];
  flag_place(cell, left, top);
  const instances = ask.count(cell);
  for (let k = 0; k < instances; k++) {
    spot.faded = 0;
    if (ask.there(cell, k) === 0) continue;
    if (row.stand === MAPSTAND_ROW) { row_blit(piece, cell, left, top); continue; }
    if (row.stand === MAPSTAND_KINDS) { kinds_blit(cell, left, top); continue; }
    mark_middle(row, left, top, middle);
    middle_blit(row, piece, cell, left, top);
  }
}

// Notes the boxes of one row's tile marks in the flag's place `cell`, whose corner is (left, top), as row_draw would stand them.
function note_row(row, cell, left, top) {
  const piece = row_piece(row, cell);
  if (piece === MAPPIECE_NONE || row.stand === MAPSTAND_ROW || row.stand === MAPSTAND_KINDS) return;
  const ask = ASKS[row.mark];
  const instances = ask.count(cell);
  for (let k = 0; k < instances; k++) {
    spot.faded = 0;
    if (ask.there(cell, k) !== 0) note_box(row, piece, left, top);
  }
}

// Is the row drawn for `show` ({ size, layers }): it names the size, and its group is on (a row of group 0 is never switched)?
function row_shown(row, show) {
  const own = row.mark >= MAPMARK_OWN && row.mark < MAPMARK_OWN + MARK_SHAPES;
  if (show.own_only === 1 && !own) return 0;
  if (show.own_on_top === 1 && show.own_only !== 1 && own) return 0;
  const at_size = ((row.sizes >> show.size) & 1) === 1;
  return at_size && (row.group === 0 || (row.group & show.layers) !== 0) ? 1 : 0;
}

// What the draw reads, taken from the page's files and the game. The creature art is the earlier sightings' minis: a page that has not
// loaded it, or the set's fade table, draws none of them.
function scene_take(view, loaded, game, win, show) {
  scene.view = view;
  scene.art = loaded.mapart;
  scene.game = game;
  scene.signs = known_signs(game);
  scene.map = loaded.map;
  scene.win = win;
  scene.size = show.size;
  scene.hide = show.hide_loikas ?? null;
  scene.trod_colour = show.trod_colour ?? -1;
  scene.own_scale = show.own_scale ?? 1;
  scene.plate = show.plate ?? 0;
  const minis_loaded = loaded.art && loaded.art.creature_minis && loaded.set;
  scene.creature = minis_loaded ? { rows: loaded.art.creature_rows, minis: loaded.art.creature_minis } : null;
  scene.fade = minis_loaded ? loaded.set.fade : null;
}

// Notes the tile marks of the flag's place, when the window holds it and it has a flag, before anything is drawn.
function note_start_place(win, show) {
  const cell = scene.game.start_cell;
  const col = (cell % MAPFILE_CELLS_W) - win.col;
  const line = ((cell / MAPFILE_CELLS_W) | 0) - win.row;
  if (col < 0 || line < 0 || col >= win.cols || line >= win.rows) return;
  const left = win.x + col * MAPFILE_TILES_W * win.scale;
  const top = win.y + line * MAPFILE_TILES_H * win.scale;
  flag_place(cell, left, top);
  if (scene.flag_wide === 0) return;
  for (const row of MAPMARK_ROWS) {
    if (row_shown(row, show) !== 0) note_row(row, cell, left, top);
  }
}

// Draws the marks of every place of the window into view. win: { x, y, scale, col, row, cols, rows }, the places `cols` across and `rows`
// down from place (col, row) of the land, the first one's corner at (x, y) of the view and `scale` pixels a tile; a place off the land
// has none.
// show: { size, layers, own_only, own_on_top, hide_loikas, trod_colour }. size: MAP_SIZE_REACH, MAP_SIZE_WHOLE or MAP_SIZE_CLOSE
// (data/map.mjs); a row is drawn only at the sizes it names, in the table's order. layers: the bits of the layer groups on (data/map.mjs
// MAP_SHOW); a row of group 0 is always drawn, any other only when its group's bit is on. own_only: 1 draws his own marks and no other row
// (the start map shows nothing else he has learned). The map room's three options (docs/map.md, 'The Station's map room'): own_on_top: 1
// leaves his own marks out of the pass, for the caller's own_only pass after the rest; hide_loikas: a table by realm cell, 1 where the
// Loikas' marks are left out (the way runs through); trod_colour: the palette number the trodden dot's one colour is drawn in, absent for
// the game's own; own_scale: the size his own marks' pixels are drawn at (2: the pane's), absent for 1; plate: 1 draws a landmark's mark as
// its small piece on the tile above its tile (look around, where the large piece would lie under him), absent for 0.
// loaded: the page's files (the map file, the map art); game: the game in play.
export function mapmarks_draw(view, loaded, game, win, show) {
  scene_take(view, loaded, game, win, show);
  row_used.fill(0);
  kinds_used.fill(0);
  landed.length = 0;
  kept.length = 0;
  note_start_place(win, show);
  for (const row of MAPMARK_ROWS) {
    if (row_shown(row, show) === 0) continue;
    for (let j = 0; j < win.rows; j++) {
      for (let i = 0; i < win.cols; i++) {
        const col = win.col + i;
        const line = win.row + j;
        if (col < 0 || line < 0 || col >= MAPFILE_CELLS_W || line >= MAPFILE_CELLS_H) continue;
        row_draw(row, line * MAPFILE_CELLS_W + col, win.x + i * MAPFILE_TILES_W * win.scale, win.y + j * MAPFILE_TILES_H * win.scale);
      }
    }
  }
}
