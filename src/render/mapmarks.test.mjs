// Tests of the map's marks on the small land of render/map-fixture.test.mjs: each mark on its pixel at each size that shows it, a
// landmark's "?" turned to its found piece when its tile is lifted, a gate only on a learned side, a hidden pod not drawn, and a row's
// sizes obeyed.
// Each of the pieces is a solid square of its own colour, so a pixel says which piece stands there.
// Run: node --test src/render/mapmarks.test.mjs
import { MARK_TILES } from '../data/probe.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_make, FLAG, FLAG_TILE, LM_CELL, LM_TILE } from './map-fixture.test.mjs';
import { mapmarks_draw, MAPPLATE_LIFT } from './mapmarks.mjs';
import { game_new, game_trod_put, game_sweep_put } from '../state/game.mjs';
import { her_seen_put } from '../state/her.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { stones_new } from '../state/stones.mjs';
import { podw_put, podw_set_buried } from '../state/hold.mjs';
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { MAPFILE_CELLS_W } from '../data/mapfile.mjs';
import {
  MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAP_SIZE_CLOSE, MAPPIECES, MAPPIECE_FLAG_20, MAPPIECE_LANDMARK_Q_20, MAPPIECE_LANDMARK_Q_40,
  MAPPIECE_LANDMARK_FOUND_20, MAPPIECE_LANDMARK_FOUND_40, MAPPIECE_GATE_20, MAPPIECE_GATE_40, MAPPIECE_POD_20, MAPPIECE_SKULL_20,
  MAPMARK_ROWS, MAPMARK_SKULL, MAPMARK_TRODDEN, MAPMARK_BEAT, MAPMARK_BOLT, MAPMARK_WARM, MAPMARK_FLAG,
  MAPMARK_LANDMARK_Q, MAPMARK_LANDMARK_FOUND,
  MAPMARK_POD, MAPMARK_LOIKA_SEEN, MAPMARK_LOIKA_EARLIER, MAPMARK_KEEPS, MAPMARK_BED, MAPMARK_BED_PIP, MAPMARK_KINDS, MAPMARK_OWN,
  MARK_SHAPES, MAPSTAND_ROW, MAPROW_INSET, MAPPIECE_LOIKA_SEEN_20, MAPPIECE_LOIKA_SEEN_40,
  MAPPIECE_TRODDEN_20, MAPPIECE_TRODDEN_40, MAP_SHOW, LAYER_MIBIS, LAYER_FINDS, LAYER_TRAIL, MAPPIECE_BEAT_20, MAPPIECE_BOLT_20,
  MAPPIECE_BEAT_40, MAPPIECE_BOLT_40, SWEEP_ALL, SWEEP_BOLT,
} from '../data/map.mjs';
import { strike_skull_set } from '../state/strike.mjs';
import {
  TILE_COUNT, TILE_REF_COUNT, TILE_WAY, TILE_TARGET, TILE_REACH, TILE_CURSOR, TILE_STORM, TILE_FOGBANK, TILE_CHARGED, TILE_WARM,
  TILE_DEW, TILE_TUFT, TILE_FRUIT, TILE_POD, TILE_STRIKE, TILE_DOTS, TILE_SKULL, TILE_BEAT, TILE_BOLT, TILE_HOLLOW, TILE_FLAG,
  TILE_LANDMARKQ,
  TILE_LANDMARK, TILE_SEEN, TILE_KEEPS, TILE_BED, TILE_TRACKS, TILE_PIN,
} from '../data/probe-tiles.mjs';
import { SIGNS } from '../data/signs.mjs';
import { ONCE_TILE } from '../data/once.mjs';

// each piece's side, by code: the first fifteen, then 20 for those no test here draws, then the beat and the charge at 20 and 40
const REACH = 1 << MAP_SIZE_REACH, WHOLE = 1 << MAP_SIZE_WHOLE, CLOSE = 1 << MAP_SIZE_CLOSE;
// What else the map, the reach view and look around draw that is not a row of MAPMARK_ROWS (a piece or a line of the map, a thing of
// the place marked in look around), each with the Probe tile that names it and where it stands (the sizes of a row).
const MAP_MARKS_OTHER = [
  { name: 'the way to the target: dots, arrows', at: 'MAPPIECE_DOT_WAY_20, MAPPIECE_WAY_ARROW_20', tile: TILE_WAY, sizes: REACH | WHOLE },
  { name: 'the target place\'s four corner marks', at: 'MAPPIECE_CORNER_20', tile: TILE_TARGET, sizes: REACH | WHOLE },
  { name: 'the reach\'s dashed square', at: 'MAPREACH_DASH_ON', tile: TILE_REACH, sizes: REACH | WHOLE },
  { name: 'the cursor\'s orange frame', at: 'render/map.mjs cursor_draw', tile: TILE_CURSOR, sizes: REACH | WHOLE },
  { name: 'the storm: edges, bolts, arrows', at: 'MAPPIECE_ARROW_E_20, MAPSTORM_DASH_ON', tile: TILE_STORM, sizes: REACH | WHOLE },
  { name: 'a fog bank', at: 'render/mapweather.mjs', tile: TILE_FOGBANK, sizes: REACH | WHOLE },
  { name: 'a charged stone in look around', at: 'LOOK_MARK_CHARGE', tile: TILE_CHARGED, sizes: CLOSE },
  { name: 'a warm stone in look around', at: 'LOOK_MARK_WARM', tile: TILE_WARM, sizes: CLOSE },
  { name: 'a full dew cup in look around', at: 'LOOK_MARK_DEW', tile: TILE_DEW, sizes: CLOSE },
  { name: 'a tuft lying on the ground in look around', at: 'LOOK_MARK_TUFT', tile: TILE_TUFT, sizes: CLOSE },
  { name: 'a bush with fruit in look around', at: 'LOOK_MARK_FRUIT', tile: TILE_FRUIT, sizes: CLOSE },
  { name: 'a pod to take in look around', at: 'LOOK_MARK_POD', tile: TILE_POD, sizes: CLOSE },
  { name: 'a strike mark to read in look around', at: 'LOOK_MARK_STRIKE', tile: TILE_STRIKE, sizes: CLOSE },
];

const SIDE_SIZE = [20, 20, 40, 20, 40, 20, 40, 20, 20, 20, 20, 20, 40, 20, 40, ...new Array(31).fill(20), 20, 40, 20, 40];
const colour_of = (piece) => 100 + piece;                            // a piece's pixels are all this colour
const mapart = {
  widths: Int32Array.from(SIDE_SIZE), heights: Int32Array.from(SIDE_SIZE),
  pixels: Array.from({ length: MAPPIECES }, (_, piece) => new Uint16Array(SIDE_SIZE[piece] ** 2).fill(colour_of(piece))),
};
const loaded = { map: land_make(), mapart };

const SCALE = { [MAP_SIZE_REACH]: 3, [MAP_SIZE_WHOLE]: 1, [MAP_SIZE_CLOSE]: 8 };
const NO_FLAG = 0;                                                    // a start place off the window: no flag over the marks a test counts
const LEFT = 20, TOP = 20;                                            // the window's corner: the flag's place, the landmark's beside it

// A game that has seen nothing, with the manifest's sides (all open) in its world.
function game_make(start_cell = FLAG) {
  const game = game_new();
  game.start_cell = start_cell;
  game.world = { stones: stones_new() };
  return game;
}

// The view of the flag's place with the flag moved to tile (tx, ty), the fixture's tile put back after.
function draw_flag_at(tx, ty, size) {
  loaded.map.flag_x[FLAG] = tx;
  loaded.map.flag_y[FLAG] = ty;
  try { return draw(game_make(), size); } finally { loaded.map.flag_x[FLAG] = FLAG_TILE[0]; loaded.map.flag_y[FLAG] = FLAG_TILE[1]; }
}

function draw(game, size, layers = MAP_SHOW[0]) {
  const view = new Uint8Array(VIEW_W * VIEW_H);
  const win = { x: LEFT, y: TOP, scale: SCALE[size], col: FLAG % 16, row: (FLAG / 16) | 0, cols: 2, rows: 1 };
  mapmarks_draw(view, loaded, game, win, { size, layers });
  return view;
}

const place_width = (size) => 24 * SCALE[size];
const place_height = (size) => 28 * SCALE[size];
// The pixel at (x, y) of the view; the middle of a mark is where its piece's middle stands.
const at = (view, x, y) => view[y * VIEW_W + x];
// The middle of tile (tx, ty) of the first place (0) or the second (1) of the window.
const tile_middle = (size, place, tx, ty) => [
  LEFT + place * place_width(size) + tx * SCALE[size] + (SCALE[size] >> 1), TOP + ty * SCALE[size] + (SCALE[size] >> 1),
];
const lift = (game, cell, tx, ty) => { game.place[cell].seen[ty] |= 1 << tx; };
const count = (view, colour) => view.reduce((total, pixel) => total + (pixel === colour ? 1 : 0), 0);

test('the flag stands on its tile at the reach and the whole land, and is not drawn at the close size (it has no piece at 40 px)', () => {
  const game = game_make();
  for (const size of [MAP_SIZE_REACH, MAP_SIZE_WHOLE]) {
    const view = draw(game, size);
    const [x, y] = tile_middle(size, 0, FLAG_TILE[0], FLAG_TILE[1]);
    assert.equal(at(view, x, y), colour_of(MAPPIECE_FLAG_20), 'size ' + size);
    assert.equal(at(view, LEFT, TOP), colour_of(MAPPIECE_FLAG_20), 'the piece stands inside its place, from the corner the edge allows');
  }
  assert.equal(count(draw(game, MAP_SIZE_CLOSE), colour_of(MAPPIECE_FLAG_20)), 0);
});

test('a flag on a tile at a place edge stays wholly inside its place: the piece is moved in, not cut or left over the next place', () => {
  const colour = colour_of(MAPPIECE_FLAG_20);
  for (const size of [MAP_SIZE_REACH, MAP_SIZE_WHOLE]) {
    const view = draw_flag_at(0, 0, size);               // the top left tile: the piece's middle would put it half outside
    assert.equal(at(view, LEFT, TOP), colour, 'size ' + size);
    assert.equal(at(view, LEFT + 19, TOP + 19), colour);
    assert.equal(at(view, LEFT - 1, TOP), 0);
    assert.equal(at(view, LEFT, TOP - 1), 0);
    const far = draw_flag_at(23, 27, size);              // the bottom right tile
    const right = LEFT + place_width(size), bottom = TOP + place_height(size);
    assert.equal(at(far, right - 1, bottom - 1), colour, 'size ' + size);
    assert.equal(at(far, right - 20, bottom - 20), colour);
    assert.equal(at(far, right, bottom - 1), 0);
    assert.equal(at(far, right - 1, bottom), 0);
  }
});

test('a landmark not found is the "?" piece on its tile at all three sizes, 20 px on the map and 40 px at the close size', () => {
  const game = game_make(NO_FLAG);
  for (const [size, piece] of [
    [MAP_SIZE_REACH, MAPPIECE_LANDMARK_Q_20], [MAP_SIZE_WHOLE, MAPPIECE_LANDMARK_Q_20], [MAP_SIZE_CLOSE, MAPPIECE_LANDMARK_Q_40],
  ]) {
    const view = draw(game, size);
    const [x, y] = tile_middle(size, 1, LM_TILE[0], LM_TILE[1]);
    assert.equal(at(view, x, y), colour_of(piece), 'size ' + size);
    assert.equal(count(view, colour_of(piece)), SIDE_SIZE[piece] ** 2, 'one piece, whole');
  }
});

test('the "?" turns to the found piece when the landmark\'s tile is lifted, and not when another tile of its place is', () => {
  const game = game_make();
  lift(game, LM_CELL, LM_TILE[0] + 1, LM_TILE[1]);
  assert.equal(count(draw(game, MAP_SIZE_REACH), colour_of(MAPPIECE_LANDMARK_Q_20)), 400, 'a tile beside it is not it');
  lift(game, LM_CELL, LM_TILE[0], LM_TILE[1]);
  for (const [size, piece, gone] of [
    [MAP_SIZE_REACH, MAPPIECE_LANDMARK_FOUND_20, MAPPIECE_LANDMARK_Q_20],
    [MAP_SIZE_WHOLE, MAPPIECE_LANDMARK_FOUND_20, MAPPIECE_LANDMARK_Q_20],
    [MAP_SIZE_CLOSE, MAPPIECE_LANDMARK_FOUND_40, MAPPIECE_LANDMARK_Q_40],
  ]) {
    const view = draw(game, size);
    const [x, y] = tile_middle(size, 1, LM_TILE[0], LM_TILE[1]);
    assert.equal(at(view, x, y), colour_of(piece), 'size ' + size);
    assert.equal(count(view, colour_of(gone)), 0);
  }
});

test('a place he has walked in has its landmark found, whatever is lifted', () => {
  const game = game_make();
  game.place[LM_CELL].entered = 1;
  const [x, y] = tile_middle(MAP_SIZE_REACH, 1, LM_TILE[0], LM_TILE[1]);
  assert.equal(at(draw(game, MAP_SIZE_REACH), x, y), colour_of(MAPPIECE_LANDMARK_FOUND_20));
});

test('no gate mark is drawn, whatever the side code and however much of the side is lifted', () => {
  const game = game_make();
  game.world.stones.sides[FLAG * 4 + 3] = 8;                          // an earth bank on the east side
  lift(game, FLAG, 23, 3);
  for (const size of [MAP_SIZE_REACH, MAP_SIZE_CLOSE]) {
    assert.equal(count(draw(game, size), colour_of(size === MAP_SIZE_CLOSE ? MAPPIECE_GATE_40 : MAPPIECE_GATE_20)), 0);
  }
});

test('a pod stands on its tile at the reach when it is in sight and lifted; a hidden pod is not drawn; no other size draws it', () => {
  const game = game_make(NO_FLAG);
  const pods = game.place[FLAG].pod;
  podw_put(pods, 4, 5, 0, 0);
  podw_put(pods, 9, 9, 0, 0);
  podw_set_buried(pods, 1, 1, 0);                                     // the second lies hidden
  const pod = (size) => count(draw(game, size), colour_of(MAPPIECE_POD_20));
  assert.equal(pod(MAP_SIZE_REACH), 0, 'nothing lifted');
  lift(game, FLAG, 4, 5);
  lift(game, FLAG, 9, 9);
  const view = draw(game, MAP_SIZE_REACH);
  const [x, y] = tile_middle(MAP_SIZE_REACH, 0, 4, 5);
  assert.equal(at(view, x, y), colour_of(MAPPIECE_POD_20));
  assert.equal(pod(MAP_SIZE_REACH), 400, 'one piece: the hidden pod makes none');
  assert.equal(pod(MAP_SIZE_WHOLE), 0);
  assert.equal(pod(MAP_SIZE_CLOSE), 0);
});

test('the flag is drawn over every other mark, and a mark that would lie under it steps aside, flush with it', () => {
  const game = game_make();
  podw_put(game.place[FLAG].pod, FLAG_TILE[0], FLAG_TILE[1], 0, 0);   // a pod on the flag's own tile
  lift(game, FLAG, FLAG_TILE[0], FLAG_TILE[1]);
  const view = draw(game, MAP_SIZE_REACH);
  assert.equal(count(view, colour_of(MAPPIECE_FLAG_20)), 400, 'the flag whole');
  assert.equal(count(view, colour_of(MAPPIECE_POD_20)), 400, 'the pod whole, beside it');
  const [x, y] = tile_middle(MAP_SIZE_REACH, 0, FLAG_TILE[0], FLAG_TILE[1]);
  assert.equal(at(view, x, y), colour_of(MAPPIECE_FLAG_20), 'the flag lies over the middle of its tile');
});

test('a mark under the flag with a sighting close on each side goes to the nearest clear spot: flag, pod and both whole', () => {
  const game = game_make();
  game.days = 7;
  loaded.map.flag_x[FLAG] = 12;                                       // a flag mid place, with room for a neighbour on each side
  loaded.map.flag_y[FLAG] = 10;
  try {
    podw_put(game.place[FLAG].pod, 12, 10, 0, 0);
    lift(game, FLAG, 12, 10);
    her_seen_put(game.her, 40, FLAG, 7, 10 * 256 + 8);
    her_seen_put(game.her, 41, FLAG, 7, 10 * 256 + 16);
    const view = draw(game, MAP_SIZE_REACH);
    assert.equal(count(view, colour_of(MAPPIECE_FLAG_20)), 400, 'the flag whole');
    assert.equal(count(view, colour_of(MAPPIECE_POD_20)), 400, 'the pod whole, off the flag and clear of both sightings');
    assert.equal(count(view, colour_of(MAPPIECE_LOIKA_SEEN_20)), 800, 'both sightings whole');
  } finally { loaded.map.flag_x[FLAG] = FLAG_TILE[0]; loaded.map.flag_y[FLAG] = FLAG_TILE[1]; }
});

test('flag, three kinds seen and an earlier sighting in one place: no two marks on one spot, every mini whole beside the flag', () => {
  const game = game_make();
  game.days = 8;
  const minis = Array.from({ length: 5 }, (_, k) => new Uint8Array(144).fill(10 + k));   // one solid colour each
  const rows = new Array(80).fill(0);
  for (let sp = 0; sp < 4; sp++) rows[sp * 4 + 2] = sp + 1;                              // kinds 0 to 3 each have a mini
  const set = { fade: Uint8Array.from({ length: 256 }, (_, colour) => colour) };
  const art = { creature_rows: rows, creature_minis: minis };
  game.place[FLAG].kinds = (1 << 1) | (1 << 2) | (1 << 3);
  her_seen_put(game.her, 40, FLAG, 7, FLAG_TILE[1] * 256 + FLAG_TILE[0]);                 // an earlier sighting on the flag's own tile
  const view = new Uint8Array(VIEW_W * VIEW_H);
  const win = { x: LEFT, y: TOP, scale: SCALE[MAP_SIZE_REACH], col: FLAG % 16, row: (FLAG / 16) | 0, cols: 2, rows: 1 };
  mapmarks_draw(view, { ...loaded, art, set }, game, win, { size: MAP_SIZE_REACH, layers: MAP_SHOW[0] });
  assert.equal(count(view, colour_of(MAPPIECE_FLAG_20)), 400, 'the flag whole');
  for (let k = 0; k < 4; k++) assert.equal(count(view, 10 + k), 144, 'mini ' + k + ' whole: nothing drawn over it');
});

test('the close size draws no flag, so no mark steps aside: a sighting on the flag\'s own tile stands on it', () => {
  const game = game_make();
  game.days = 7;
  her_seen_put(game.her, 40, FLAG, 7, FLAG_TILE[1] * 256 + FLAG_TILE[0]);
  const [x, y] = tile_middle(MAP_SIZE_CLOSE, 0, FLAG_TILE[0], FLAG_TILE[1]);
  const view = draw(game, MAP_SIZE_CLOSE);
  assert.equal(at(view, x, y), colour_of(MAPPIECE_LOIKA_SEEN_40), 'on its own tile');
  assert.equal(count(view, colour_of(MAPPIECE_FLAG_20)), 0, 'no flag');
});

test('a mark that steps off the flag keeps clear of a mark standing on its own tile beside the flag, drawn before or after it', () => {
  const [fx, fy] = [12, 14];                                              // a flag in the middle of its place: both sides are free
  loaded.map.flag_x[FLAG] = fx;
  loaded.map.flag_y[FLAG] = fy;
  try {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -10; dx <= 10; dx++) {
        if (Math.abs(dx) < 7 && Math.abs(dy) < 7) continue;               // the sighting's own tile touches the flag
        const game = game_make();
        game.days = 7;
        podw_put(game.place[FLAG].pod, fx, fy, 0, 0);                     // steps off the flag
        lift(game, FLAG, fx, fy);
        her_seen_put(game.her, 40, FLAG, 7, (fy + dy) * 256 + fx + dx);
        const view = draw(game, MAP_SIZE_REACH);
        const where = dx + ',' + dy;
        assert.equal(count(view, colour_of(MAPPIECE_FLAG_20)), 400, 'the flag whole at ' + where);
        assert.equal(count(view, colour_of(MAPPIECE_LOIKA_SEEN_20)), 400, 'the sighting whole at ' + where);
        assert.equal(count(view, colour_of(MAPPIECE_POD_20)), 400, 'the pod whole beside the flag at ' + where);
      }
    }
  } finally { loaded.map.flag_x[FLAG] = FLAG_TILE[0]; loaded.map.flag_y[FLAG] = FLAG_TILE[1]; }
});

test('the skull stands in the place\'s mark row, MAPROW_INSET in from its bottom left, where the cell holds one; not at the close', () => {
  const game = game_make();
  const skull = colour_of(MAPPIECE_SKULL_20);
  assert.equal(count(draw(game, MAP_SIZE_REACH), skull), 0, 'no skull kept');
  strike_skull_set(game.strike, FLAG);
  for (const size of [MAP_SIZE_REACH, MAP_SIZE_WHOLE]) {
    const view = draw(game, size);
    const left = LEFT + MAPROW_INSET;
    const top = TOP + place_height(size) - MAPROW_INSET - 20;
    assert.equal(at(view, left + 19, top + 19), skull);
  }
  // at the whole land the flag's piece stands over the skull's corner (the table draws it later), so the edges are looked at on the reach
  const reach = draw(game, MAP_SIZE_REACH);
  const top = TOP + place_height(MAP_SIZE_REACH) - MAPROW_INSET - 20;
  assert.equal(count(reach, skull), 400, 'one piece');
  assert.equal(at(reach, LEFT + MAPROW_INSET, top), skull);
  assert.equal(at(reach, LEFT + MAPROW_INSET - 1, top), 0);
  assert.equal(at(reach, LEFT + MAPROW_INSET, top - 1), 0);
  assert.equal(count(draw(game, MAP_SIZE_CLOSE), skull), 0, 'its row names no 40 px piece');
});

test('the skull is the first row stood in the mark row, and each place\'s row starts at its own corner', () => {
  assert.equal(MAPMARK_ROWS[1].mark, MAPMARK_SKULL);
  assert.equal(MAPMARK_ROWS[1].stand, MAPSTAND_ROW);
  const game = game_make();
  strike_skull_set(game.strike, FLAG);
  strike_skull_set(game.strike, LM_CELL);
  const view = draw(game, MAP_SIZE_REACH);
  const top = TOP + place_height(MAP_SIZE_REACH) - MAPROW_INSET - 20;
  assert.equal(at(view, LEFT + MAPROW_INSET, top), colour_of(MAPPIECE_SKULL_20));
  assert.equal(at(view, LEFT + place_width(MAP_SIZE_REACH) + MAPROW_INSET, top), colour_of(MAPPIECE_SKULL_20));
  assert.equal(at(view, LEFT + place_width(MAP_SIZE_REACH) + MAPROW_INSET - 1, top), 0);
});

test('the trodden line is a dot on each trodden tile that falls on the size\'s lattice, at all three sizes, and on no other', () => {
  const game = game_make(NO_FLAG);
  const dot = (size) => colour_of(size === MAP_SIZE_CLOSE ? MAPPIECE_TRODDEN_40 : MAPPIECE_TRODDEN_20);
  game_trod_put(game, FLAG, 9, 23);   // land x + land y = 472 + 32: a multiple of 4, of 12 and of 3
  game_trod_put(game, FLAG, 10, 23);  // 505: on no lattice
  for (const size of [MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAP_SIZE_CLOSE]) {
    const view = draw(game, size, MAP_SHOW[3]);
    const [x, y] = tile_middle(size, 0, 9, 23);
    assert.equal(at(view, x, y), dot(size), 'size ' + size);
    const side = size === MAP_SIZE_CLOSE ? 40 : 20;
    assert.equal(count(view, dot(size)), side * side, 'one dot at size ' + size);
  }
});

test('the dots keep one lattice across a place\'s shared side: a tile of the next place whose land sum is a multiple is a dot', () => {
  const game = game_make(NO_FLAG);
  game_trod_put(game, LM_CELL, 5, 27);   // land x 9 * 24 + 5, land y 10 * 28 + 27: 221 + 307 = 528, a multiple of 12
  game_trod_put(game, LM_CELL, 6, 27);
  const view = draw(game, MAP_SIZE_WHOLE, MAP_SHOW[3]);
  const [x, y] = tile_middle(MAP_SIZE_WHOLE, 1, 5, 27);
  assert.equal(at(view, x, y), colour_of(MAPPIECE_TRODDEN_20));
  assert.equal(count(view, colour_of(MAPPIECE_TRODDEN_20)), 400);
});

test('a Loika seen today stands on her tile at the three sizes; an earlier day\'s has none of the piece', () => {
  const game = game_make(NO_FLAG);
  game.days = 7;
  her_seen_put(game.her, 40, FLAG, 7, 6 * 256 + 5);
  for (const [size, piece] of [
    [MAP_SIZE_REACH, MAPPIECE_LOIKA_SEEN_20], [MAP_SIZE_WHOLE, MAPPIECE_LOIKA_SEEN_20], [MAP_SIZE_CLOSE, MAPPIECE_LOIKA_SEEN_40],
  ]) {
    const [x, y] = tile_middle(size, 0, 5, 6);
    assert.equal(at(draw(game, size), x, y), colour_of(piece), 'size ' + size);
  }
  game.days = 8;
  assert.equal(count(draw(game, MAP_SIZE_REACH), colour_of(MAPPIECE_LOIKA_SEEN_20)), 0, 'seen on an earlier day');
  game.days = 7;
  her_seen_put(game.her, 40, LM_CELL, 7, 6 * 256 + 5);
  assert.equal(at(draw(game, MAP_SIZE_REACH), ...tile_middle(MAP_SIZE_REACH, 0, 5, 6)), 0, 'she was seen in the next place');
});

test('the tracks the sweep read are not drawn: the mark row holds the skull and nothing after it', () => {
  const game = game_make();
  game_sweep_put(game, FLAG, 1 << 3, 0, 0);
  strike_skull_set(game.strike, FLAG);
  const top = TOP + place_height(MAP_SIZE_REACH) - MAPROW_INSET - 20;
  const pieces = Array.from({ length: MAPPIECES }, (_, piece) => colour_of(piece));
  for (const size of [MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAP_SIZE_CLOSE]) {
    const view = draw(game, size);
    assert.ok(!pieces.includes(at(view, LEFT + MAPROW_INSET + 20, top)), 'no second piece after the skull');
  }
});

test('a slow beat and a charged stone stand in the mark row after the skull, at the reach and close size, not the whole land', () => {
  const game = game_make();
  const beat = colour_of(MAPPIECE_BEAT_20);
  const bolt = colour_of(MAPPIECE_BOLT_20);
  game_sweep_put(game, FLAG, 1 << 3, SWEEP_ALL, 0);
  strike_skull_set(game.strike, FLAG);
  const top = TOP + place_height(MAP_SIZE_REACH) - MAPROW_INSET - 20;
  const view = draw(game, MAP_SIZE_REACH);
  assert.equal(at(view, LEFT + MAPROW_INSET + 20, top), beat, 'the beat after the skull');
  assert.equal(at(view, LEFT + MAPROW_INSET + 40, top), bolt, 'the charge after the beat');
  assert.deepEqual([count(view, beat), count(view, bolt)], [400, 400]);
  assert.deepEqual([count(draw(game, MAP_SIZE_WHOLE), beat), count(draw(game, MAP_SIZE_WHOLE), bolt)], [0, 0]);
  const close = draw(game, MAP_SIZE_CLOSE);
  assert.deepEqual([count(close, colour_of(MAPPIECE_BEAT_40)), count(close, colour_of(MAPPIECE_BOLT_40))], [1600, 1600]);
});

test('a beat or a charge read a turn ago is drawn through the set\'s fade table, and a charge of two turns ago not at all', () => {
  const game = game_make();
  const fade = new Uint8Array(256).map((_, colour) => 255 - colour);
  const faded = { ...loaded, art: { creature_rows: [], creature_minis: [] }, set: { fade } };
  const draw_faded = () => {
    const view = new Uint8Array(VIEW_W * VIEW_H);
    const win = { x: LEFT, y: TOP, scale: SCALE[MAP_SIZE_REACH], col: FLAG % 16, row: (FLAG / 16) | 0, cols: 2, rows: 1 };
    mapmarks_draw(view, faded, game, win, { size: MAP_SIZE_REACH, layers: MAP_SHOW[0] });
    return view;
  };
  game_sweep_put(game, FLAG, 0, SWEEP_BOLT, 5);
  game.days = 5;
  assert.equal(count(draw_faded(), colour_of(MAPPIECE_BOLT_20)), 400, 'this turn: its own colours');
  game.days = 6;
  assert.equal(count(draw_faded(), colour_of(MAPPIECE_BOLT_20)), 0);
  assert.equal(count(draw_faded(), 255 - colour_of(MAPPIECE_BOLT_20)), 400, 'a turn ago: through the table');
  game.days = 7;
  assert.equal(count(draw_faded(), 255 - colour_of(MAPPIECE_BOLT_20)), 0, 'two turns ago');
});

test('the beat and the charge are finds: only the Finds state and All marks draw them', () => {
  const game = game_make();
  game_sweep_put(game, FLAG, 0, SWEEP_ALL, 0);
  const drawn = (layers) => {
    const view = draw(game, MAP_SIZE_REACH, layers);
    return [MAPPIECE_BEAT_20, MAPPIECE_BOLT_20].map((piece) => count(view, colour_of(piece)) / 400);
  };
  assert.deepEqual(MAP_SHOW.map(drawn), [[1, 1], [0, 0], [1, 1], [0, 0], [0, 0]]);
});

test('every row of the marks\' table has a group that is 0 or one bit of the layers', () => {
  const bits = [LAYER_MIBIS, LAYER_FINDS, LAYER_TRAIL];
  for (const row of MAPMARK_ROWS) assert.ok(row.group === 0 || bits.includes(row.group), 'mark ' + row.mark);
  assert.deepEqual(MAPMARK_ROWS.map((row) => row.group).filter((group) => group !== 0).sort(), [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4]);
});

test('a state draws no row of the groups it leaves off and every row of group 0, counted on a fixed record', () => {
  const game = game_make();
  game.days = 7;
  game_sweep_put(game, FLAG, 1 << 3, 0, 7);
  strike_skull_set(game.strike, FLAG);
  podw_put(game.place[FLAG].pod, 20, 5, 0, 0);
  lift(game, FLAG, 20, 5);
  her_seen_put(game.her, 40, FLAG, 7, 23 * 256 + 20);
  const marks = [MAPPIECE_FLAG_20, MAPPIECE_SKULL_20, MAPPIECE_POD_20, MAPPIECE_LOIKA_SEEN_20];
  const drawn = (layers) => marks.map((piece) => count(draw(game, MAP_SIZE_REACH, layers), colour_of(piece)) / 400);
  assert.deepEqual(drawn(MAP_SHOW[0]), [1, 1, 1, 1], 'All marks');
  assert.deepEqual(drawn(MAP_SHOW[1]), [1, 1, 0, 1], 'Mibis: her, not the pod');
  assert.deepEqual(drawn(MAP_SHOW[2]), [1, 1, 1, 0], 'Finds: the pod only');
  assert.deepEqual(drawn(MAP_SHOW[3]), [1, 1, 0, 0], 'Trail: the flag and the skull stay, no Mibis or finds');
  assert.deepEqual(drawn(MAP_SHOW[4]), [1, 1, 0, 0], 'Land only: the flag and the skull stay');
});

test('the trodden line is drawn in the Trail state only', () => {
  const game = game_make(NO_FLAG);
  game_trod_put(game, LM_CELL, 5, 27);
  const dots = (layers) => count(draw(game, MAP_SIZE_WHOLE, layers), colour_of(MAPPIECE_TRODDEN_20));
  assert.deepEqual(MAP_SHOW.map(dots), [0, 0, 0, 400, 0]);
});

// The Probe's tile that names each row of the map's marks, by mark code (the pin's four shapes share the Pin tile).
const ROW_TILE = {
  [MAPMARK_TRODDEN]: TILE_DOTS, [MAPMARK_SKULL]: TILE_SKULL, [MAPMARK_BEAT]: TILE_BEAT, [MAPMARK_BOLT]: TILE_BOLT,
  [MAPMARK_WARM]: TILE_HOLLOW,
  [MAPMARK_FLAG]: TILE_FLAG, [MAPMARK_LANDMARK_Q]: TILE_LANDMARKQ, [MAPMARK_LANDMARK_FOUND]: TILE_LANDMARK, [MAPMARK_POD]: TILE_POD,
  [MAPMARK_LOIKA_SEEN]: TILE_SEEN, [MAPMARK_LOIKA_EARLIER]: TILE_SEEN, [MAPMARK_KEEPS]: TILE_KEEPS, [MAPMARK_BED]: TILE_BED,
  [MAPMARK_BED_PIP]: TILE_BED, [MAPMARK_KINDS]: TILE_TRACKS,
};
for (let shape = 0; shape < MARK_SHAPES; shape++) ROW_TILE[MAPMARK_OWN + shape] = TILE_PIN;

test('every mark the map or look around draws has a tile in the Probe\'s legend, and a new one (not the dots) a first-time line', () => {
  for (const row of MAPMARK_ROWS) {
    const tile = ROW_TILE[row.mark];
    assert.ok(tile >= 0 && tile < TILE_COUNT, 'the mark ' + row.mark + ' names a tile of the Probe');
    assert.ok(ONCE_TILE.includes(tile), 'a once code opens the tile of the mark ' + row.mark);
    assert.ok(MARK_TILES.includes(tile), 'the legend lists the tile of the mark ' + row.mark);
    if (tile >= TILE_REF_COUNT && tile !== TILE_DOTS) {
      assert.ok(SIGNS.some((sign) => sign.tile === tile), 'a first-time line for ' + row.mark);
    }
  }
});

test('every other mark of the map, the reach view and look around names a Probe tile too', () => {
  for (const mark of MAP_MARKS_OTHER) {
    assert.ok(mark.tile >= 0 && mark.tile < TILE_COUNT, mark.name);
    assert.ok(ONCE_TILE.includes(mark.tile), 'a once code opens the tile of ' + mark.name);
    if ((mark.sizes & (REACH | WHOLE)) !== 0) assert.ok(MARK_TILES.includes(mark.tile), 'the legend lists ' + mark.name);
  }
});

test('in look around a landmark\'s mark is its small piece on the tile above its tile; on the map it is as it was', () => {
  const game = game_new();
  game.days = 1;
  const win = { x: 100, y: 100, scale: 12, col: LM_CELL % MAPFILE_CELLS_W, row: (LM_CELL / MAPFILE_CELLS_W) | 0, cols: 1, rows: 1 };
  const draw = (extra) => {
    const view = new Uint16Array(VIEW_W * VIEW_H);
    mapmarks_draw(view, { map: land_make(), mapart }, game, win, Object.assign({ size: MAP_SIZE_CLOSE, layers: MAP_SHOW[0] }, extra));
    return view;
  };
  const middle_x = 100 + LM_TILE[0] * 12 + 6;
  const top_y = 100 + LM_TILE[1] * 12;   // the top of the landmark's tile
  const plate = draw({ plate: 1 });
  const above = top_y - 12 - MAPPLATE_LIFT - 1;
  assert.equal(plate[above * VIEW_W + middle_x], colour_of(MAPPIECE_LANDMARK_Q_20), 'the small piece rests on the tile above');
  assert.notEqual(plate[top_y * VIEW_W + middle_x], colour_of(MAPPIECE_LANDMARK_Q_20), 'and does not lie on the landmark\'s tile');
  assert.notEqual(plate[(top_y + 18) * VIEW_W + middle_x], colour_of(MAPPIECE_LANDMARK_Q_40), 'the large piece is not drawn');
  const map = draw({});
  assert.equal(map[(top_y + 6) * VIEW_W + middle_x], colour_of(MAPPIECE_LANDMARK_Q_40), 'the map draws the large piece on the tile');
});
