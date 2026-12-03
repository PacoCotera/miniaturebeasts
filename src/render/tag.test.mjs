// Unit tests of where the wild one's name tag stands (render/tag.mjs), each on a fixed scene: the tag under her feet, and each thing it keeps clear of.
// Run: node --test src/render/tag.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { tag_new, tag_in_new, tag_spot } from './tag.mjs';
import { fx_new } from './fx.mjs';
import { veil_new, veil_make } from './veil.mjs';
import { game_new, game_set_pos } from '../state/game.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { level_make } from '../store/level.mjs';
import { TILE, APRON, EDGE_M, BAR_H, PAWN_DY } from '../data/walk.mjs';
import { LOIKA_SIZE } from '../data/creatures.mjs';
import { TAG_H, TAG_PTR, TAG_MARGIN } from '../data/look.mjs';

const PLACE_W = 20;
const PLACE_H = 20;
const NAME_W = 40;
const PIC_TOP = 2;                                              // the first row of her picture that is not clear
const HER = { x: 3, y: 3 };                                     // her tile: the tag's own creature
const PAWN = { x: 9, y: 9 };                                    // his tile, far from hers

// A place of PLACE_W x PLACE_H tiles with her on HER, he on PAWN, the camera at the picture's corner, nothing hidden by the veil or the night.
function scene(feats) {
  const tiles = new Uint8Array(PLACE_W * PLACE_H);
  const grid = { w: PLACE_W, h: PLACE_H, tiles, rimSteps: new Uint8Array(PLACE_W * PLACE_H), reach: new Uint8Array(PLACE_W * PLACE_H).fill(1), steep: new Uint8Array(PLACE_W * PLACE_H), press: new Uint8Array(PLACE_W * PLACE_H), feats: feats || [] };
  const g = game_new();
  game_set_pos(g, PAWN.x, PAWN.y);
  game_cr_add(g, 7, HER.x, HER.y, 0, 0, 0);
  const fx = fx_new();
  fx.pl.x = (PAWN.x + APRON) * TILE;
  fx.pl.y = (PAWN.y + APRON) * TILE;
  const veil = veil_new();
  const side = PLACE_W + 2 * EDGE_M;
  veil_make(veil, new Uint8Array(side * side), side, side);
  const sc = { g, lv: level_make(grid, Uint8Array.from([0, 1])), fx, veil, wl: { d2: 0, fog_on: 0, px: 0, py: 0 }, light: { lamp: 0 }, now: 0, motion: 0 };
  const pic = new Uint8Array(LOIKA_SIZE * LOIKA_SIZE);
  pic[PIC_TOP * LOIKA_SIZE + 5] = 1;
  const inp = tag_in_new();
  inp.sc = sc;
  inp.art = { loika: [pic], loika_top: PIC_TOP };
  inp.cam = { x: 0, y: 0 };
  inp.self = 0;
  inp.name_w = NAME_W;
  return inp;
}

const ask = (inp) => {
  const out = tag_new();
  return { found: tag_spot(out, inp), out };
};

// Her tile's corner on the screen, and the first place under her feet: the row below her feet and the ring round them, centred on her.
const HER_X = (HER.x + APRON) * TILE;
const HER_Y = BAR_H + (HER.y + APRON) * TILE;
const FIRST_Y = HER_Y + Math.max(TILE - 1, PAWN_DY + 33) + TAG_MARGIN + 1 + TAG_PTR;
const FIRST_X = HER_X + (TILE >> 1) - ((NAME_W + 10) >> 1);

test('in the open the tag stands under her feet, centred on her, its pointer on her middle', () => {
  const { found, out } = ask(scene());
  assert.equal(found, 1);
  assert.deepEqual([out.x, out.y, out.w, out.h], [FIRST_X, FIRST_Y, NAME_W + 10, TAG_H]);
  assert.deepEqual([out.px, out.py, out.pw, out.ph], [HER_X + (TILE >> 1) - 1, FIRST_Y - TAG_PTR, 2, TAG_PTR]);
});

test('the message box: where the first place below her meets it the tag takes the next clear one', () => {
  const inp = scene();
  // a box over the left three columns of the first place only: the place a slide aside clears it
  inp.msg.x = FIRST_X - 40;
  inp.msg.y = FIRST_Y - 30;
  inp.msg.w = 43;
  inp.msg.h = 100;
  const { found, out } = ask(inp);
  assert.equal(found, 1);
  assert.deepEqual([out.x, out.y], [FIRST_X + 4, FIRST_Y], 'the second place tried: 4 px aside, no lower');
});

test('the message box: when no place below is clear the tag goes above her', () => {
  const inp = scene();
  inp.msg.x = 0;
  inp.msg.y = FIRST_Y - TAG_PTR - 6;
  inp.msg.w = 450;
  inp.msg.h = 120;
  const { found, out } = ask(inp);
  assert.equal(found, 1);
  const pointer_y = HER_Y + PAWN_DY + PIC_TOP - TAG_MARGIN - TAG_PTR;
  assert.deepEqual([out.x, out.py, out.y], [FIRST_X, pointer_y, pointer_y - TAG_H], 'above the top of her picture, margin and pointer included');
});

test('a box with no height (none) keeps nothing clear', () => {
  const inp = scene();
  inp.msg.x = FIRST_X - 10;
  inp.msg.y = FIRST_Y + 3;
  inp.msg.w = 200;
  inp.msg.h = 0;
  assert.deepEqual(ask(inp).out.y, FIRST_Y);
});
