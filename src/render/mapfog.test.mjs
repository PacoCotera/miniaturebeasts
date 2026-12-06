// Tests of the fog bank on the map (render/mapfog.mjs): the core's half and the rim's quarter of a place's pixels take the fog colour, a
// place past the bank's reach stays, no bank (or one not reached) draws nothing, and the window's offset moves the places.
// Run: node --test src/render/mapfog.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mapfog_draw } from './mapfog.mjs';
import { game_new } from '../state/game.mjs';
import { weather_bank_set } from '../state/weather.mjs';
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import { MAPFOG_COLOUR } from '../data/map.mjs';

const WIN = { scale: 1, x: 0, y: 0, col: 0, row: 0, cols: 7, rows: 7 };
const PW = MAPFILE_TILES_W;
const PH = MAPFILE_TILES_H;

// A game whose bank stands at (3.5, 3.5) from action 0, drawn over a view of colour 1.
function drawn(win, bank_at) {
  const game = game_new();
  if (bank_at >= 0) weather_bank_set(game.weather, { x: 3.5, y: 3.5, dx: 0, dy: 0, at: bank_at });
  const view = new Uint8Array(VIEW_W * VIEW_H).fill(1);
  mapfog_draw(view, game, win);
  return view;
}

// How many pixels of the place (col, row) of the window take the fog colour.
function fogged(view, win, col, row) {
  let n = 0;
  for (let y = win.y + row * PH; y < win.y + (row + 1) * PH; y++) {
    for (let x = win.x + col * PW; x < win.x + (col + 1) * PW; x++) if (view[y * VIEW_W + x] === MAPFOG_COLOUR) n += 1;
  }
  return n;
}

test('the core takes half of a place, the rim a quarter, a place past the reach none', () => {
  const view = drawn(WIN, 0);
  assert.equal(fogged(view, WIN, 3, 3), (PW * PH) / 2);
  assert.equal(fogged(view, WIN, 3, 5), (PW * PH) / 4);   // 2 places from the centre: past the core's 1.8, inside the reach of 3
  assert.equal(fogged(view, WIN, 3, 6), 0);               // 3 places off
});

test('no bank, or one whose action is not reached, draws nothing', () => {
  assert.equal(fogged(drawn(WIN, -1), WIN, 3, 3), 0);
  assert.equal(fogged(drawn(WIN, 5), WIN, 3, 3), 0);
});

test('the window moves the places: the core stands where the window puts its cell', () => {
  const win = { ...WIN, col: 1, row: 1, x: 10, y: 20 };
  const view = drawn(win, 0);
  assert.equal(fogged(view, win, 2, 2), (PW * PH) / 2);
});
