// Boot, the frame loop and one press: input, then one rule, then its events to the view. Step 1b: walk one baked place.
import { baked_place_load, baked_walk_load, baked_tiles_load, BAKED_OK } from './store/baked.mjs';
import { walkart_load, WALKART_OK } from './store/walkart.mjs';
import { game_new, game_set_pos, game_set_facing } from './state/game.mjs';
import { walk_press } from './rules/walk.mjs';
import { keys_action, action_dir, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT } from './input/keys.mjs';
import { camera_new, camera_follow } from './render/camera.mjs';
import { world_make, world_draw } from './render/world.mjs';
import { screen_build, screen_view_changed } from './ui/screen.mjs';
import {
  platform_load, platform_view, platform_fetch, platform_fetch_json, platform_screen, platform_keys, platform_frames, platform_expose,
} from './platform/browser.mjs';
import { APRON, SCREEN_W, SCREEN_H, VIEW_W, VIEW_H, WALK_START_X, WALK_START_Y, WALK_START_FACING } from './data/walk.mjs';

const BAKED = '../baked/';
const PLACE_ID = 'g7-45-41';   // seed 1, cell 29: the first start the reference offers on seed 1 (step 1a's baked place)

const game = game_new();
const cam = camera_new();
const loaded = { place: null, set: null, blocked: null, art: null, world: null };
let view = null;

// The palette of the place, written where LVGL reads it: blue, green, red, opaque.
function palette_set(rgb) {
  for (let i = 0; i < 256; i++) {
    view.palette[i * 4] = rgb[i * 3 + 2];
    view.palette[i * 4 + 1] = rgb[i * 3 + 1];
    view.palette[i * 4 + 2] = rgb[i * 3];
    view.palette[i * 4 + 3] = 255;
  }
}

function view_redraw() {
  camera_follow(cam, loaded.world.pic_w, loaded.world.pic_h, game.x + APRON, game.y + APRON);
  world_draw(view.pixels, loaded.world, loaded.set, loaded.art, cam, game.x, game.y, game.facing);
  screen_view_changed();
}

// One press: the key is an action, the rule answers, what it made goes to the view.
function on_key(key) {
  const dir = action_dir(keys_action(key));
  if (dir < 0 || loaded.world === null) return;
  walk_press(game, loaded.place.grid, loaded.blocked, dir);
  view_redraw();
}

function check(err, what) {
  if (err !== BAKED_OK) throw new Error(what + ' is not whole (code ' + err + ')');
}

async function load_files() {
  const place = baked_place_load(await platform_fetch_json(BAKED + 'places/' + PLACE_ID + '.json'));
  check(place.err, 'the baked place');
  const walk = baked_walk_load(await platform_fetch_json(BAKED + 'walk.json'));
  check(walk.err, 'the walk table');
  const tiles = baked_tiles_load(await platform_fetch_json(BAKED + 'tiles/ninja-test.json'),
    await platform_fetch(BAKED + 'tiles/ninja-test.atlas48.bin'), await platform_fetch(BAKED + 'tiles/ninja-test.sprites48.bin'));
  check(tiles.err, 'the tile set');
  const art = walkart_load(await platform_fetch_json(BAKED + 'walk-art.json'));
  if (art.err !== WALKART_OK) throw new Error('the walk art is not whole (code ' + art.err + ')');
  loaded.place = place.place;
  loaded.blocked = walk.blocked;
  loaded.set = tiles.set;
  loaded.art = art.art;
}

async function boot() {
  const module = await platform_load();
  view = platform_view(module, VIEW_W, VIEW_H);
  await load_files();
  loaded.world = world_make(loaded.place, loaded.set);
  palette_set(loaded.art.palette);
  game_set_pos(game, WALK_START_X, WALK_START_Y);
  game_set_facing(game, WALK_START_FACING);
  screen_build(view.image);
  view_redraw();
  const frame = platform_screen(module, document.getElementById('screen'), SCREEN_W, SCREEN_H);
  platform_keys(document.getElementById('pad'), on_key, { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT });
  platform_frames(frame);
  platform_expose(() => ({ x: game.x, y: game.y, facing: game.facing, why: game.last_why, presses: game.presses, moves: game.moves }));
  document.body.dataset.ready = '1';
}

boot();
