// The place's picture drawn through the frame's port, from the real tile set and light tables:
// node --test src/render/world.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world_draw, reeds_open, neighbour_draw } from './world.mjs';
import { find_seen, creature_seen, veil_make, veil_pixel, veil_cover_load } from './veil.mjs';
import { cover_table } from './veil-cover.mjs';
import { ground_tint, neighbour_tint } from './world-ground.mjs';
import { head_sort, reed_sort_over, picture_on } from './reeds-clear.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { world_new, world_fill } from './world-fill.mjs';
import { light_new, light_set, light_cross_draw, cross_find } from './light.mjs';
import { veil_new } from './veil.mjs';
import { pieces_new } from './pieces.mjs';
import { fx_new } from './fx.mjs';
import { port_of } from './blit.mjs';
import { tiles_load } from '../store/tiles.mjs';
import { light_load } from '../store/light.mjs';
import { walkart_load } from '../store/walkart.mjs';
import { weather_band_set, weather_bank_set } from '../state/weather.mjs';
import { creatureart_load } from '../store/creatureart.mjs';
import { game_cr_add, game_cr_clear } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { SP_TUIKIS } from '../data/species.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { PACK_OK } from '../store/pack.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { game_new, game_here } from '../state/game.mjs';
import { day_part } from '../state/night.mjs';
import { status_new } from '../rules/status.mjs';
import {
  LEVEL_CLEAR, LEVEL_NIGHT, LEVEL_DUSK, DAY_LIGHT, PART_FROM, PART_AFTERNOON, PART_DUSK, PART_NIGHT, PART_DAWN, PART_MIDDAY,
} from '../data/day.mjs';
import { TILE, APRON, PROP_SORT_BIAS, T_WATER, EDGE_M, BAYER4, VIEW_W, VIEW_H } from '../data/walk.mjs';
import { CREATURE_SORT } from '../data/creatures.mjs';

const pack = (name) => Uint8Array.from(readFileSync(new URL('../../baked/pack/' + name + '.pack', import.meta.url)));

function scene_make(level) {
  const tiles = tiles_load(pack('tiles'));
  assert.equal(tiles.err, PACK_OK);
  const lights = light_load(pack('light'));
  assert.equal(lights.err, PACK_OK);
  const place = place_hand(24, 28);
  const world = world_new();
  world_fill(world, place, tiles.set);
  const light = light_new(lights.tables);
  light_set(light, level);
  const sc = {
    game: game_new(), lv: level_make(place, tiles.set.blocked), st: status_new(), fx: fx_new(), now: 0, motion: 1, walk: 0,
    veil: veil_new(), pz: pieces_new(), hold_art: null, pieces_art: null, wart: null, light, den_of: () => -1,
  };
  return { world, set: tiles.set, sc, place };
}

function draw(level, cam) {
  const { world, set, sc } = scene_make(level);
  const pixels = new Uint8Array(VIEW_W * VIEW_H);
  world_draw(port_of(pixels, cam), world, set, walkart_load(pack('walk')).art, sc);
  return pixels;
}

test('world_fill sizes the picture from the place and its apron', () => {
  const { world, place } = scene_make(LEVEL_CLEAR);
  assert.equal(world.pic_w, (place.width + 2 * place.apron) * TILE);
  assert.equal(world.pic_h, (place.height + 2 * place.apron) * TILE);
  assert.equal(world.place, place);
});

test('a clear day draws ground over the whole view', () => {
  const pixels = draw(LEVEL_CLEAR, { x: 0, y: 0 });
  assert.ok(pixels.some((p) => p !== 0));
});

test('the view moves with the camera: the same place drawn from two cameras differs', () => {
  const here = draw(LEVEL_CLEAR, { x: 0, y: 0 });
  const there = draw(LEVEL_CLEAR, { x: 3, y: 5 });
  assert.notDeepEqual(here, there);
});

test('night is drawn darker than day, by the light tables', () => {
  const day = draw(LEVEL_CLEAR, { x: 0, y: 0 });
  const night = draw(LEVEL_NIGHT, { x: 0, y: 0 });
  assert.notDeepEqual(day, night);
});

test('a find is seen where the level and the veil let him see it', () => {
  const { sc } = scene_make(LEVEL_CLEAR);
  assert.equal(typeof find_seen(sc, 5, 5), 'number');
});

test('a stump sorts before whoever stands on its tile; a boulder that blocks its tile keeps its order', () => {
  const { world, set, place } = scene_make(LEVEL_CLEAR);
  const stump = 9, boulder = 10;   // sprites of the tile set: 'stump' (hard, walked on), 'boulder-a' (blocks its tile)
  const feet = (APRON + 3) * TILE + 40;
  place.prop_n = 2;
  place.prop_kind = Uint8Array.of(stump, boulder);
  place.prop_x = Int16Array.of((APRON + 2) * TILE + 24, (APRON + 5) * TILE + 24);
  place.prop_y = Int16Array.of(feet, feet);
  place.prop_sort = Int16Array.of(feet + 3 + PROP_SORT_BIAS, feet + 3 + PROP_SORT_BIAS);
  world_fill(world, place, set);
  const top = 3 * TILE;
  assert.ok(world.prop_sort[0] < top + CREATURE_SORT, 'the stump is drawn before her');
  assert.ok(world.prop_sort[1] >= top + CREATURE_SORT, 'a boulder keeps its order');
});

// The reeds: sprite numbers of the tile set (by name), one standing at (tx, ty)'s foot.
const tileset = JSON.parse(readFileSync(new URL('../../assets/tiles/tileset.json', import.meta.url), 'utf8'));
const sprite_named = (name) => tileset.sprites.findIndex((s) => s.name === name);

const shore_row = Array.from({ length: 24 }, (_, x) => [x, 7]);   // a bank: the row below the cup's, water above and below it

function reed_scene(land, name = 'reed-shore-1') {   // land: the grid tiles [x, y] that are not water
  const { world, set, sc, place } = scene_make(LEVEL_CLEAR);
  const cup_x = 5, cup_y = 6;
  place_hand_piece(place, 0, FEAT_CUP, 0, cup_x, cup_y);
  place.tiles.fill(T_WATER);
  for (const [x, y] of land) place.tiles[y * place.width + x] = 0;
  const feet = (APRON + cup_y + 1) * TILE + 20;   // a reed standing just below the cup's row, its picture reaching up over the cup
  place.prop_n = 1;
  place.prop_kind = Uint8Array.of(sprite_named(name));
  place.prop_x = Int16Array.of((APRON + cup_x) * TILE + 24);
  place.prop_y = Int16Array.of(feet);
  place.prop_sort = Int16Array.of(feet + 3 + PROP_SORT_BIAS);
  world_fill(world, place, set);
  sc.lv = level_make(place, set.blocked);
  return { world, set, sc, cup_x };
}

test('a reed that would cover a cup is moved along its row by the fewest pixels, onto the same ground, and then covers nothing', () => {
  const { world, set, sc } = reed_scene(shore_row);
  const was = world.prop_x[0];
  reeds_open(world, set, sc.lv, sc.game);
  assert.equal(world.prop_n, 1);
  assert.ok(world.prop_x[0] !== was && Math.abs(world.prop_x[0] - was) <= TILE, 'moved at most one tile');
  const moved = world.prop_x[0];
  reeds_open(world, set, sc.lv, sc.game);
  assert.equal(world.prop_x[0], moved, 'nothing left to clear');
});

test('a reed that cannot be moved onto the same ground without covering a cup is not drawn', () => {
  const { world, set, sc } = reed_scene([[5, 7]]);
  reeds_open(world, set, sc.lv, sc.game);
  assert.equal(world.prop_n, 0);
});

test('an animal or the pawn whose head a reed would cover is drawn after the reed', () => {
  const { world, set, sc } = reed_scene(shore_row);
  const feet = world.prop_y[0];
  reeds_open(world, set, sc.lv, sc.game);
  const at = { x: world.prop_x[0] - 16, y: feet - 40 };   // his picture's corner: the reed's picture reaches up over his head
  const sort = world.prop_sort[0] - 20;
  assert.equal(head_sort(world, set, at.x, at.y, sort), world.prop_sort[0] + 1, 'drawn after the reed');
  assert.equal(head_sort(world, set, at.x, feet + 200, sort), sort, 'far below the reed: unchanged');
  assert.equal(head_sort(world, set, at.x, at.y, world.prop_sort[0] + 5), world.prop_sort[0] + 5, 'a reed behind her: unchanged');
});

test('a thing that comes to lie where a reed touches is drawn after the reed; a print under his picture is not lifted', () => {
  const { world, set, sc, cup_x } = reed_scene(shore_row);
  reeds_open(world, set, sc.lv, sc.game);
  const tx = Math.floor(world.prop_x[0] / TILE) - APRON, ty = 6;   // the tile above the reed's feet: its picture reaches up over it
  const tuft = ty * TILE + 10;
  assert.equal(reed_sort_over(world, set, tx, ty, tuft), world.prop_sort[0] + 1, 'a tuft shed there is drawn after the reed');
  assert.equal(reed_sort_over(world, set, cup_x + 12, ty, tuft), tuft, 'far from every reed: unchanged');
  const left = (tx + APRON) * TILE + 8, top = (ty + APRON) * TILE + 16;   // his picture, standing on that tile
  assert.equal(picture_on(left, top, tx, ty), 1, 'the print on his tile is under him');
  assert.equal(picture_on(left, top, tx + 1, ty), 0, 'the next tile is not');
  assert.equal(picture_on(left + 24, top, tx + 1, ty), 1, 'half a step on, his picture lies over both');
});

// The reeds in the dark and at the veil's edge: the scene of reed_scene drawn through a veil mask of the place and EDGE_M tiles round it.
veil_cover_load(cover_table());
// lone: 1 the only tile in sight is the reed's foot, 0 the whole place; game_at: [x, y] of the pawn
function reed_view(level, lone, game_at, storm = 0, name = undefined) {
  const { world, set, sc } = reed_scene(shore_row, name);
  reeds_open(world, set, sc.lv, sc.game);
  light_set(sc.light, level, level === LEVEL_NIGHT ? PART_NIGHT : PART_MIDDAY);
  sc.game.x = game_at[0];
  sc.game.y = game_at[1];
  if (storm) weather_band_set(sc.game.weather, (sc.game.cell % MAP_W) - 1, 1, 0);   // the band lies over the place: the storm's tables
  const width = 24 + 2 * EDGE_M, height = 28 + 2 * EDGE_M, far = new Uint8Array(width * height).fill(lone);
  const foot_x = Math.floor(world.prop_x[0] / TILE) - APRON + EDGE_M, foot_y = Math.floor(world.prop_y[0] / TILE) - APRON + EDGE_M;
  if (lone === 1) far[foot_y * width + foot_x] = 0;
  veil_make(sc.veil, far, width, height);
  const cam = { x: (APRON + 5) * TILE - 150, y: (APRON + 7) * TILE - 400 };
  const view = (reeds) => {
    const pixels = new Uint8Array(VIEW_W * VIEW_H);
    if (!reeds) world.prop_n = 0;
    world_draw(port_of(pixels, cam), world, set, walkart_load(pack('walk')).art, sc);
    return pixels;
  };
  return { world, sc, cam, with_reed: view(true), without: view(false) };
}

test('at night a reed past the lamp is still drawn, as a faint shape', () => {
  const { with_reed, without } = reed_view(LEVEL_NIGHT, 0, [20, 24]);
  let differ = 0;
  for (let i = 0; i < with_reed.length; i++) if (with_reed[i] !== without[i]) differ++;
  assert.ok(differ > 0, 'the reed 15 tiles from the lamp leaves pixels');
});

test('by day a reed whose foot is in sight takes the shade of the ground out of sight under it, its colour over ground in sight', () => {
  const near = reed_view(LEVEL_CLEAR, 0, [5, 7]);
  const edge = reed_view(LEVEL_CLEAR, 1, [5, 7]);
  const look = ground_tint(edge.sc, { x: edge.cam.x, y: edge.cam.y });
  let shaded = 0, kept = 0;
  for (let at = 0; at < near.with_reed.length; at++) {
    if (near.with_reed[at] === near.without[at]) continue;   // not a reed pixel
    const colour = near.with_reed[at];
    const px = edge.cam.x + (at % VIEW_W), py = edge.cam.y + Math.floor(at / VIEW_W);
    let want = veil_pixel(edge.sc.veil, look, px, py, colour);
    if (colour === 103 && want !== 103) want = veil_pixel(edge.sc.veil, look, px, py, 106);   // out of sight: 106's answer
    assert.equal(edge.with_reed[at], want, 'pixel ' + px + ', ' + py);
    if (edge.with_reed[at] === colour) kept++; else shaded++;
  }
  assert.ok(shaded > 0 && kept > 0, 'shaded ' + shaded + ' kept ' + kept);
});

test('in rain a reed takes the storm table, as a bush does: each of its pixels is the storm table of its colour', () => {
  const clear = reed_view(LEVEL_CLEAR, 0, [5, 7]);
  const rain = reed_view(LEVEL_CLEAR, 0, [5, 7], 1);
  const table = rain.sc.wl.storm;
  assert.equal(rain.sc.wl.overcast, 1);
  let taken = 0;
  for (let at = 0; at < clear.with_reed.length; at++) {
    if (clear.with_reed[at] === clear.without[at]) continue;   // not a reed pixel
    const colour = clear.with_reed[at] === 103 ? 106 : clear.with_reed[at];   // a reed's green reads 106's answer
    assert.equal(rain.with_reed[at], table[colour], 'pixel ' + at);
    if (table[colour] !== clear.with_reed[at]) taken++;
  }
  assert.ok(taken > 0, 'the storm table changes the reed: ' + taken);
});

test('in rain the tables keep the bush two tones: 103 and 105 do not take one answer; only a reed reads 103 as 106', () => {
  const { sc } = reed_view(LEVEL_CLEAR, 0, [5, 7], 1);
  assert.notEqual(sc.wl.storm[103], sc.wl.storm[105], 'the storm table');
  assert.notEqual(sc.wl.veil_storm[103], sc.wl.veil_storm[105], 'the storm table under the veil');
  assert.notEqual(sc.light.tables.dark[103], sc.light.tables.dark[105], 'the dark table');
});

test('at night a reed in the lamp draws its ring as its own colours: no pixel takes the table answers of 134 or 144', () => {
  const { sc, with_reed, without } = reed_view(LEVEL_NIGHT, 0, [5, 7], 0, 'reed-water-1');
  const ring = [sc.light.prop[134], sc.light.prop[144]];
  let drawn = 0;
  for (let at = 0; at < with_reed.length; at++) {
    if (with_reed[at] === without[at]) continue;
    drawn++;
    assert.ok(!ring.includes(with_reed[at]), 'pixel ' + at + ' is ' + with_reed[at]);
  }
  assert.ok(drawn > 0, 'the reed is drawn: ' + drawn);
});

// The day's change (render/light.mjs): outside a window the frame is the part's own, at the window's first light it is the outgoing
// part's, inside every pixel is the outgoing or the incoming picture by the matrix at the view's own pixel.
test('the day changes over: whole at the ends, a matrix of the two inside', () => {
  const { world, set, sc } = scene_make(LEVEL_CLEAR);
  const art = walkart_load(pack('walk')).art;
  const level_of = (part) => (part === PART_NIGHT ? LEVEL_NIGHT : part === PART_DUSK ? LEVEL_DUSK : LEVEL_CLEAR);
  const pure = (part, cam, hero = -1) => {
    light_set(sc.light, level_of(part), part);
    sc.light.hero_by = hero;
    const pixels = new Uint8Array(VIEW_W * VIEW_H);
    world_draw(port_of(pixels, cam), world, set, art, sc);
    return pixels;
  };
  const crossed = (spent, part, cam) => {
    light_set(sc.light, level_of(part), part);
    const pixels = new Uint8Array(VIEW_W * VIEW_H);
    light_cross_draw(sc.light, { spent, part }, pixels, (to) => world_draw(port_of(to, cam), world, set, art, sc));
    return pixels;
  };
  const cam = { x: 0, y: 0 };
  // dusk starts at 1500; the window is 60 light (40 of the 150), wholly before it: 1440 to 1499, 3.75 light a level
  assert.equal(cross_find(1439), -1);
  assert.ok(cross_find(1440) >= 0);
  assert.equal(cross_find(1500), -1, 'the dusk\'s start is clear of a crossing');
  assert.equal(cross_find(1650), -1, 'the night\'s start is clear of a crossing');
  assert.equal(cross_find(0), -1, 'the dawn\'s start is clear of a crossing');
  assert.equal(cross_find(1499) % 16, 15);
  assert.deepEqual(crossed(1439, PART_AFTERNOON, cam), pure(PART_AFTERNOON, cam), 'before the window: the afternoon\'s own frame');
  assert.deepEqual(crossed(1440, PART_AFTERNOON, cam), pure(PART_AFTERNOON, cam), 'level 0: the afternoon\'s own frame');
  assert.deepEqual(crossed(1500, PART_DUSK, cam), pure(PART_DUSK, cam), 'the dusk\'s start: the dusk\'s own frame');
  const whole_before = pure(PART_AFTERNOON, cam);
  let differ = 0;
  for (let spent = 1441; spent < 1500; spent += 1) {
    const level = cross_find(spent) % 16;
    const hero = level < 5 ? 0 : level < 11 ? 2 : 1;   // he is drawn whole in both pictures, in three steps: clear, half-way, dusk's
    const before = pure(PART_AFTERNOON, cam, hero);
    const after = pure(PART_DUSK, cam, hero);
    const mid = crossed(spent, PART_AFTERNOON, cam);
    for (let at = 0; at < mid.length; at++) {
      const want = BAYER4[((Math.floor(at / VIEW_W) & 3) << 2) + ((at % VIEW_W) & 3)] < level ? after[at] : before[at];
      if (mid[at] !== want) differ += 1;
    }
  }
  assert.equal(differ, 0, 'each pixel is the outgoing or the incoming one by the matrix');
  // inside the window he is whole: the half-way table at its middle, the dusk's near its end (nothing else here differs between the tables)
  const mid = crossed(1470, PART_AFTERNOON, { x: 0, y: 0 });
  assert.notDeepEqual(mid, whole_before);
  assert.deepEqual(mid, pure(PART_DUSK, cam, 2));
  assert.deepEqual(crossed(1494, PART_AFTERNOON, cam), pure(PART_DUSK, cam, 1));
  assert.ok(cross_find(1790) >= 0, 'the night to dawn crosses the day\'s turn');
  assert.deepEqual(crossed(0, PART_DAWN, cam), pure(PART_DAWN, cam));
});

// What stands near him does not drop out of the night's picture drawn while the clock is still at dusk or already at dawn (the sight's
// reach is 0 then), and the animals change with their ground: they follow the picture drawn, not the clock.
test('a bush two tiles off stays through the change; an animal past the lamp fades with its ground', () => {
  const { world, set, sc, place } = scene_make(LEVEL_CLEAR);
  const art = walkart_load(pack('walk')).art;
  const feet = (APRON + 1) * TILE + 20;
  const standing = (on) => {
    place.prop_n = on;
    place.prop_kind = Uint8Array.of(sprite_named('bush-big'));
    place.prop_x = Int16Array.of((APRON + 2) * TILE + 24);
    place.prop_y = Int16Array.of(feet);
    place.prop_sort = Int16Array.of(feet + 3 + PROP_SORT_BIAS);
    world_fill(world, place, set);
  };
  const cam = { x: 0, y: 0 };
  veil_make(sc.veil, new Uint8Array((24 + 2 * EDGE_M) * (28 + 2 * EDGE_M)), 24 + 2 * EDGE_M, 28 + 2 * EDGE_M);   // nothing under the veil
  const night = () => {
    light_set(sc.light, LEVEL_NIGHT, PART_NIGHT);
    const pixels = new Uint8Array(VIEW_W * VIEW_H);
    world_draw(port_of(pixels, cam), world, set, art, sc);
    return pixels;
  };
  standing(0);
  const bare = night();
  standing(1);
  const bush = night();
  let drawn = 0;
  for (let at = 0; at < bush.length; at++) if (bush[at] !== bare[at]) drawn++;
  assert.ok(drawn > 100, 'the bush is in the night picture drawn at dusk, 2 tiles from him: ' + drawn);
  // the animal: a picture drawn without the lamp has no reach; the night's picture limits it; a fog bank limits both
  const seen = (lamp, d2, fog) => {
    const fake = { game: { x: 0, y: 0 }, light: { lamp }, wl: { d2, fog_on: fog } };
    return creature_seen(fake, 5, 0);
  };
  assert.equal(seen(0, 9, 0), 1, 'the day picture while the clock is at night: no reach');
  assert.equal(seen(1, 0, 0), 1, 'the night picture while the clock is at dusk: no limit yet');
  assert.equal(seen(1, 9, 0), 0, 'the night picture at night: past the lamp');
  assert.equal(seen(0, 9, 1), 0, 'in a fog bank the sight limits every picture');
  assert.equal(seen(0, 0, 0), 1, 'by day');
  // through the dusk-to-night change: the animal 5 tiles off is in the dusk's picture throughout and never in the night's (weather.mjs
  // gives the night picture the night reach whatever the clock), so its pixels go by the matrix's levels, a share a press
  for (const [spent, clock_d2] of [[1608, 9], [1620, 9], [1632, 9]]) {
    const pictures = [];
    sc.wl = { d2: clock_d2, fog_on: 0 };
    light_cross_draw(sc.light, { spent, part: PART_DUSK }, new Uint8Array(VIEW_W * VIEW_H), (to) => {
      pictures.push(creature_seen(sc, 5, 0));
      to.fill(0);
    });
    assert.deepEqual(pictures, [1, clock_d2 === 0 ? 1 : 0], 'the dusk picture keeps it; the night picture at ' + spent);
  }
});

// The night's start and the day's turn, drawn whole through the cross-fade with a wild one 4 tiles off (past the night's lamp, inside the
// bank's sight): its pixels change by the matrix a press at a time, never in one jump, in the clear and in a fog bank. The pictures
// drawn by the clock's part must not ask the clock for their reach (weather.mjs wl_set).
test('an animal 4 tiles off fades through the night\'s start and the day\'s turn, clear and in a fog bank: no pop', () => {
  const { world, set, sc, place } = scene_make(LEVEL_CLEAR);
  const walk = walkart_load(pack('walk')).art;
  const made = creatureart_load(pack('creature'), walk.palette).art;
  const art = Object.assign({}, walk, { loika_top: made.loika_top });
  for (const key of Object.keys(made)) art['creature_' + key] = made[key];
  const level_of = (part) => (part === PART_NIGHT ? LEVEL_NIGHT : part === PART_DUSK ? LEVEL_DUSK : LEVEL_CLEAR);
  veil_make(sc.veil, new Uint8Array((24 + 2 * EDGE_M) * (28 + 2 * EDGE_M)), 24 + 2 * EDGE_M, 28 + 2 * EDGE_M);   // nothing under the veil
  const g = sc.game;
  g.x = 2; g.y = 2; g.cell = 0;
  game_cr_clear(g);
  const i = game_cr_add(g, cr_spec({ id: 1, x: 6, y: 2, sp: SP_TUIKIS }));
  const cam = { x: 0, y: 0 };
  const pixels_at = (spent, bank, animal) => {
    weather_bank_set(g.weather, { x: 0.5, y: 0.5, dx: 0, dy: 0, at: bank === 1 ? 0 : 1e9 });
    g.spent = spent % DAY_LIGHT;
    game_here(g).cr_hide[i] = animal === 1 ? 0 : 1;
    const part = day_part(g.spent);
    light_set(sc.light, level_of(part), part);
    const out = new Uint8Array(VIEW_W * VIEW_H);
    light_cross_draw(sc.light, { spent: g.spent, part }, out, (to) => world_draw(port_of(to, cam), world, set, art, sc));
    return out;
  };
  const animal = (spent, bank) => {
    const bare = pixels_at(spent, bank, 0), shown = pixels_at(spent, bank, 1);
    let n = 0;
    for (let at = 0; at < bare.length; at++) if (bare[at] !== shown[at]) n++;
    return n;
  };
  for (const bank of [0, 1]) {
    for (const turn of [PART_FROM[PART_NIGHT], DAY_LIGHT]) {
      const counts = [];
      for (let k = -57; k <= 3; k += 3) counts.push(animal(turn + k + DAY_LIGHT, bank));
      const top = Math.max(...counts);
      assert.ok(top > 100, 'the animal is drawn somewhere (bank ' + bank + '): ' + counts);
      for (let k = 1; k < counts.length; k++) {
        const why = 'no jump at press ' + k + ' (bank ' + bank + ', turn ' + turn + '): ' + counts;
        assert.ok(Math.abs(counts[k] - counts[k - 1]) <= top / 2, why);
      }
    }
  }
});

// The place next door in the edge peek is lit as his own place would be at that spot: in the storm every ground pixel of it takes the storm's
// table, as the ground of his own place does (the band lies over the place).
test('the place next door takes the storm\'s table as his own place does', () => {
  const draw_next = (storm) => {
    const { world, set, sc, place } = scene_make(LEVEL_CLEAR);
    place.layer_n = 1;   // a ground of one tile everywhere
    place.layer = new Uint16Array((place.width + 2 * place.apron + 1) * (place.height + 2 * place.apron + 1)).fill(3);
    if (storm) weather_band_set(sc.game.weather, (sc.game.cell % MAP_W) - 1, 1, 0);
    const wide = 24 + 2 * EDGE_M, high = 28 + 2 * EDGE_M;
    veil_make(sc.veil, new Uint8Array(wide * high), wide, high);   // all in sight
    const pixels = new Uint8Array(VIEW_W * VIEW_H);
    neighbour_draw(port_of(pixels, { x: 300, y: 400 }), world, set, sc, { tx: 3, ty: 0, lv: sc.lv });
    return { pixels, wl: sc.wl };
  };
  const clear = draw_next(0), storm = draw_next(1);
  assert.equal(storm.wl.overcast, 1);
  const { sc } = scene_make(LEVEL_CLEAR);   // the band's edge over his own place: its wavy edge next door reads his own rows
  weather_band_set(sc.game.weather, (sc.game.cell % MAP_W) - 5, 1, 0);   // its east edge two columns west of the place
  const below = neighbour_tint(sc, port_of(new Uint8Array(VIEW_W * VIEW_H), { x: 300, y: 400 }), 0, 2).wl;
  assert.ok(below !== null, 'the band\'s edge is on screen');
  assert.equal(below.band_y, 2 * TILE);
  let changed = 0;
  for (let i = 0; i < clear.pixels.length; i++) {
    assert.equal(storm.pixels[i], storm.wl.storm[clear.pixels[i]], 'pixel ' + i);
    if (storm.pixels[i] !== clear.pixels[i]) changed++;
  }
  assert.ok(changed > 0, 'the storm changes the place next door: ' + changed);
});
