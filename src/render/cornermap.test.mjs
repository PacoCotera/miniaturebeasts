// Tests of the top bar's corner map (render/cornermap.mjs) on a small land: his place at one pixel a tile by the map's three answers, him on
// his pixel, the redraw only when something shown changed, the flash of the tiles a Call lifted and the steady case, and a seed without a
// map file. Run: node --test src/render/cornermap.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cornermap_new, cornermap_draw } from './cornermap.mjs';
import { land_make, FLAG, ABSENT, SURVEY_BASE, veil, fade, dark, told, picture } from './map-fixture.test.mjs';
import { mapfile_new, mapfile_place } from '../store/mapfile.mjs';
import { game_new, game_set_cell, game_set_phase } from '../state/game.mjs';
import { PHASE_PLACE, PHASE_MAP } from '../data/expedition.mjs';
import { BAYER4 } from '../data/walk.mjs';

const INK = 250, NIGHT = 251, ORANGE = 252, CREAM = 253, STONE = 249;
const W = 24, H = 28;
const loaded = {
  realm: { col_ink: INK, col_night: NIGHT, col_orange: ORANGE, col_cream: CREAM, col_stone: STONE },
  set: { veil, fade, dark }, map: land_make(), map_place: mapfile_place,
};
const in_survey = (c) => c >= told(SURVEY_BASE) && c <= told(SURVEY_BASE + 15);
const dark_at = (x, y) => (BAYER4[(y & 3) * 4 + (x & 3)] < 3 ? NIGHT : INK);

// A game in the place of `cell`, at (x, y), with the tiles `lift` ([x, y] each) lifted there.
function game_in(cell, x, y, lift) {
  const g = game_new();
  game_set_cell(g, cell, cell);
  game_set_phase(g, PHASE_PLACE);
  g.x = x;
  g.y = y;
  for (const [tx, ty] of lift) g.place[cell].seen[ty] |= 1 << tx;
  return g;
}

const block = (x0, y0, x1, y1) => {
  const out = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push([x, y]);
  return out;
};
const draw = (c, g, flash = 0, files = loaded) => { const px = new Uint8Array(W * H); cornermap_draw(c, px, g, files, flash); return px; };

test('his place at one pixel a tile: a lifted tile is the picture\'s pixel, a tile not lifted its survey block, he is one bright pixel', () => {
  const g = game_in(FLAG, 4, 5, block(10, 10, 16, 20));
  const px = draw(cornermap_new(), g);
  const pic = picture(2, FLAG);
  assert.equal(px[15 * W + 12], pic[15 * W + 12], 'a lifted tile');
  assert.equal(px[10 * W + 10], pic[10 * W + 10], 'the corner of the patch');
  assert.ok(in_survey(px[2 * W + 20]), 'a tile not lifted in a told place: a survey block through the veil table');
  assert.ok(in_survey(px[26 * W + 3]));
  assert.equal(px[5 * W + 4], ORANGE, 'he is on his tile');
  assert.equal(px.filter((c) => c === ORANGE).length, 1, 'and is one pixel');
});

test('on the map screens he is not a pixel: no place is stood in', () => {
  const g = game_in(FLAG, 4, 5, block(10, 10, 16, 20));
  game_set_phase(g, PHASE_MAP);
  assert.equal(draw(cornermap_new(), g).filter((c) => c === ORANGE).length, 0);
});

test('a place the land has none of is the dark', () => {
  const px = draw(cornermap_new(), game_in(ABSENT, 3, 3, []));
  for (const [x, y] of [[0, 0], [10, 14], [23, 27]]) if (x !== 3 || y !== 3) assert.equal(px[y * W + x], dark_at(x, y));
});

test('it is drawn again only when a tile is lifted, he changes place or he moves, never when nothing changed', () => {
  const c = cornermap_new();
  const px = new Uint8Array(W * H);
  const g = game_in(FLAG, 4, 5, block(10, 10, 12, 12));
  assert.equal(cornermap_draw(c, px, g, loaded, 0), 1, 'the first draw');
  assert.equal(cornermap_draw(c, px, g, loaded, 0), 0, 'nothing changed');
  assert.equal(cornermap_draw(c, px, g, loaded, 0), 0, 'a frame later');
  g.place[FLAG].seen[20] |= 1 << 3;
  assert.equal(cornermap_draw(c, px, g, loaded, 0), 1, 'a tile was lifted');
  assert.equal(cornermap_draw(c, px, g, loaded, 0), 0);
  game_set_cell(g, FLAG + 1, FLAG + 1);
  assert.equal(cornermap_draw(c, px, g, loaded, 0), 1, 'he changed place');
  g.x = 5;
  assert.equal(cornermap_draw(c, px, g, loaded, 0), 1, 'he moved: his pixel moves');
  assert.equal(px[5 * W + 5], ORANGE);
});

test('the tiles a Call lifts flash bright while the flash lasts, then show their picture; the others never flash', () => {
  const c = cornermap_new();
  const px = new Uint8Array(W * H);
  const g = game_in(FLAG, 4, 5, block(2, 20, 5, 22));
  cornermap_draw(c, px, g, loaded, 0);
  for (const [x, y] of block(10, 10, 12, 11)) g.place[FLAG].seen[y] |= 1 << x;   // the Call lifts six tiles
  assert.equal(cornermap_draw(c, px, g, loaded, 1), 1);
  assert.equal(px[10 * W + 11], CREAM, 'a tile the Call lifted');
  assert.equal(px[21 * W + 3], picture(2, FLAG)[21 * W + 3], 'a tile lifted before it keeps its picture');
  assert.equal(cornermap_draw(c, px, g, loaded, 1), 0, 'the flash goes on with no draw');
  assert.equal(cornermap_draw(c, px, g, loaded, 0), 1, 'the flash ended');
  assert.equal(px[10 * W + 11], picture(2, FLAG)[10 * W + 11]);
});

test('with less motion there is no flash: the tiles show their picture at once', () => {
  const c = cornermap_new();
  const px = new Uint8Array(W * H);
  const g = game_in(FLAG, 4, 5, block(2, 20, 5, 22));
  cornermap_draw(c, px, g, loaded, 0);
  g.place[FLAG].seen[10] |= 1 << 11;
  cornermap_draw(c, px, g, loaded, 0);
  assert.equal(px[10 * W + 11], picture(2, FLAG)[10 * W + 11]);
});

test('a Call that lifts nothing new flashes nothing, and a flash does not take the tiles an earlier step lifted', () => {
  const c = cornermap_new();
  const px = new Uint8Array(W * H);
  const g = game_in(FLAG, 4, 5, block(2, 20, 5, 22));
  cornermap_draw(c, px, g, loaded, 0);
  g.place[FLAG].seen[10] |= 1 << 11;   // a step lifts a tile
  cornermap_draw(c, px, g, loaded, 0);
  cornermap_draw(c, px, g, loaded, 1);   // then a Call reaches nothing more
  assert.equal(px[10 * W + 11], picture(2, FLAG)[10 * W + 11]);
  assert.equal(px[21 * W + 3], picture(2, FLAG)[21 * W + 3]);
});

test('a seed without a map file shows the lifted tiles in one plain colour over the dark', () => {
  const none = { ...loaded, map: mapfile_new() };
  const px = draw(cornermap_new(), game_in(FLAG, 4, 5, block(10, 10, 12, 12)), 0, none);
  assert.equal(px[11 * W + 11], STONE);
  assert.equal(px[20 * W + 20], dark_at(20, 20));
  assert.equal(px[5 * W + 4], ORANGE);
});
