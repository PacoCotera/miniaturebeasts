// Unit tests of where the wild one's name tag stands (render/tag.mjs), each on a fixed scene: the tag under her feet, and each thing it keeps clear of.
// Run: node --test src/render/tag.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { tag_new, tag_in_new, tag_spot } from './tag.mjs';
import { fx_new, wild_sync } from './fx.mjs';
import { veil_new, veil_make } from './veil.mjs';
import { game_new, game_set_pos, game_set_cell, game_here } from '../state/game.mjs';
import { strike_ps_set, strike_ps_clear, strike_stray_set, strike_stray_clear } from '../state/strike.mjs';
import { fruit_add, fruit_remove } from '../state/fruit.mjs';
import { SCOPE_PLACE, SCOPE_MAP } from '../data/strike.mjs';
import { game_cr_add, game_cr_token } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { podw_put } from '../state/hold.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { TILE, APRON, EDGE_M, BAR_H, PAWN_DX, PAWN_DY } from '../data/walk.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { CREATURE_SIZE, ST_ALERT, ST_FULL } from '../data/creatures.mjs';
import { SP_UNTUVA, SP_TUIKIS } from '../data/species.mjs';
import {
  TAG_H, TAG_PTR, TAG_MARGIN, TAG_SLIDE, TAG_TRY_N, TAG_TRY_DY, TAG_TRY_DX, TAG_VIEW_X0, TAG_VIEW_Y0, TAG_VIEW_X1, TAG_VIEW_Y1,
} from '../data/look.mjs';
import { creatureart_load } from '../store/creatureart.mjs';
import { readFileSync } from 'node:fs';

const CELL = 5;                                                 // the realm cell the place stands in
const PLACE_W = 20;
const PLACE_H = 20;
const NAME_W = 40;
const PIC_TOP = 2;                                              // the first row of her picture that is not clear
const HER = { x: 3, y: 3 };                                     // her tile: the tag's own creature
const PAWN = { x: 9, y: 9 };                                    // his tile, far from hers

// A place of PLACE_W x PLACE_H tiles with her on HER, he on PAWN, the camera at the picture's corner, nothing hidden by the veil or the night.
function scene(feats) {
  const p = place_hand(PLACE_W, PLACE_H);
  for (const f of feats || []) place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
  const g = game_new();
  game_set_cell(g, CELL, 0);
  game_set_pos(g, PAWN.x, PAWN.y);
  game_cr_add(g, cr_spec({ id: 7, x: HER.x, y: HER.y }));
  const fx = fx_new();
  fx.pl.x = (PAWN.x + APRON) * TILE;
  fx.pl.y = (PAWN.y + APRON) * TILE;
  const veil = veil_new();
  const side = PLACE_W + 2 * EDGE_M;
  veil_make(veil, new Uint8Array(side * side), side, side);
  const sc = { game: g, lv: level_make(p, Uint8Array.from([0, 1])), fx, veil, wl: { d2: 0, fog_on: 0, px: 0, py: 0 }, light: { lamp: 0 }, now: 0, motion: 0 };
  const inp = tag_in_new();
  inp.sc = sc;
  inp.art = { loika_top: PIC_TOP };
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

test('while the night is most of a change, the tag of one past the night\'s sight is off, as her picture is; inside it, it stays', () => {
  const inp = scene();
  inp.sc.wl.night_d2 = 12;                       // she stands 6 tiles from him by the larger difference: 72 past it
  inp.night_cross = 0;
  assert.equal(ask(inp).found, 1, 'the night is not most of the frame');
  inp.night_cross = 1;
  assert.equal(ask(inp).found, 0, 'the night is most of the frame and she is past its sight');
  game_set_pos(inp.sc.game, HER.x + 1, HER.y);   // he stands next to her: inside the night's sight
  assert.equal(ask(inp).found, 1);
});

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

// The tile under her feet whose rectangle covers every place below her (the tile column of her tile, the row after hers): what a tile there keeps clear sends the tag above her.
const BELOW = { x: HER.x, y: HER.y + 1 };
const ABOVE_Y = HER_Y + PAWN_DY + PIC_TOP - TAG_MARGIN - TAG_PTR - TAG_H;

// Puts the veil over picture tile (tx, ty), apron counted.
function veil_over(inp, tx, ty) {
  const side = PLACE_W + 2 * EDGE_M;
  const far = new Uint8Array(side * side);
  far[(ty + EDGE_M - APRON) * side + tx + EDGE_M - APRON] = 1;
  veil_make(inp.sc.veil, far, side, side);
}

test('a warned strike keeps its tile clear, with no margin', () => {
  const inp = scene();
  const s = inp.sc.game.strike;
  strike_ps_set(s, { cell: inp.sc.game.cell, x: BELOW.x, y: BELOW.y, at: 5, peak: 0 });
  assert.equal(ask(inp).out.y, ABOVE_Y, 'every place below meets the tile: the tag goes above');
  strike_ps_clear(s, inp.sc.game.cell);
  strike_ps_set(s, { cell: inp.sc.game.cell, x: BELOW.x - 2, y: BELOW.y, at: 5, peak: 0 });
  assert.equal(ask(inp).out.y, FIRST_Y, 'two tiles left of the first place the tile is clear of it, and no margin is added');
});

test('a stray strike aimed at a tile of the place keeps it clear; one aimed at the map does not', () => {
  const inp = scene();
  const s = inp.sc.game.strike;
  strike_stray_set(s, { at: 5, scope: SCOPE_PLACE, cell: inp.sc.game.cell, x: BELOW.x, y: BELOW.y });
  assert.equal(ask(inp).out.y, ABOVE_Y);
  strike_stray_clear(s);
  strike_stray_set(s, { at: 5, scope: SCOPE_MAP, cell: inp.sc.game.cell, x: BELOW.x, y: BELOW.y });
  assert.equal(ask(inp).out.y, FIRST_Y);
});

test('fruit he put down keeps its tile clear under the veil; fruit that fell does not', () => {
  const inp = scene();
  const f = game_here(inp.sc.game).fruit;
  fruit_add(f, BELOW.x, BELOW.y, 1);
  veil_over(inp, BELOW.x + APRON, BELOW.y + APRON);
  assert.equal(ask(inp).out.y, ABOVE_Y, 'put down: drawn under the veil, so kept clear');
  fruit_remove(f, 0);
  fruit_add(f, BELOW.x, BELOW.y, 0);
  assert.equal(ask(inp).out.y, FIRST_Y, 'fallen, under the veil: not drawn, not kept clear');
  veil_over(inp, 0, 0);   // the veil over a far corner instead: her fruit's tile is in the clear
  assert.equal(ask(inp).out.y, ABOVE_Y, 'fallen and seen: kept clear');
});

// Who is in the way (the reference blocks a creature that is not hiding and is within sight, a pod or a stone the explorer sees: the veil hides those).
test('another wild one within sight is kept clear of, the veil over her tile or not', () => {
  const inp = scene();
  game_cr_add(inp.sc.game, cr_spec({ id: 8, x: BELOW.x, y: BELOW.y }));
  assert.equal(ask(inp).out.y, ABOVE_Y);
  veil_over(inp, BELOW.x + APRON, BELOW.y + APRON);
  assert.equal(ask(inp).out.y, ABOVE_Y, 'a wild one shows under the veil too, so she is in the way');
});

test('another wild one beyond the sight (the lamp at night), or one that is hiding, is not in the way', () => {
  const far = scene();
  game_cr_add(far.sc.game, cr_spec({ id: 8, x: BELOW.x, y: BELOW.y }));
  far.sc.light.lamp = 1;
  far.sc.wl.d2 = 12;
  assert.equal(ask(far).out.y, FIRST_Y);
  const hid = scene();
  game_cr_token(hid.sc.game, 0, cr_spec({ id: 8, x: BELOW.x, y: BELOW.y, hide: 1 }));
  assert.equal(ask(hid).out.y, FIRST_Y);
});

test('a pod or a stone under the veil is not in the way; in the clear it is', () => {
  const stone = scene([{ kind: FEAT_STONE, id: 0, x: BELOW.x, y: BELOW.y }]);
  assert.equal(ask(stone).out.y, ABOVE_Y);
  veil_over(stone, BELOW.x + APRON, BELOW.y + APRON);
  assert.equal(ask(stone).out.y, FIRST_Y);
  const pod = scene();
  podw_put(game_here(pod.sc.game).pod, BELOW.x, BELOW.y, 0, 0);
  assert.equal(ask(pod).out.y, ABOVE_Y);
  veil_over(pod, BELOW.x + APRON, BELOW.y + APRON);
  assert.equal(ask(pod).out.y, FIRST_Y);
});

test('the 30 places to try are the reference\'s list: rows 0 to 5 slides down by 0, +1, -1, +2, -2 aside, sorted by down + |aside|, the first of equals first', () => {
  const tries = [];
  for (let dy = 0; dy <= 5 * TAG_SLIDE; dy += TAG_SLIDE) for (const d of [0, TAG_SLIDE, -TAG_SLIDE, 2 * TAG_SLIDE, -2 * TAG_SLIDE]) tries.push([dy, d]);   // the reference's own lines
  tries.sort((a, b) => a[0] + Math.abs(a[1]) - b[0] - Math.abs(b[1]));
  assert.equal(TAG_TRY_N, tries.length);
  assert.deepEqual(Array.from(TAG_TRY_DY), tries.map((t) => t[0]));
  assert.deepEqual(Array.from(TAG_TRY_DX), tries.map((t) => t[1]));
});

test('her baked top is the first drawn row of the higher of her two idle frames (the bob only moves her down)', () => {
  const pack = Uint8Array.from(readFileSync(new URL('../../baked/pack/creature.pack', import.meta.url)));
  const { art } = creatureart_load(pack, new Uint8Array(768));
  const scan = (pic) => {
    for (let y = 0; y < CREATURE_SIZE; y++) for (let x = 0; x < CREATURE_SIZE; x++) if (pic[y * CREATURE_SIZE + x] !== 0) return y;
    return CREATURE_SIZE;
  };
  const rest = scan(art.frames[0]);
  assert.equal(art.loika_top, rest, 'the bobbed frame stands one row lower, so its top is rest + 1 and the higher of the two is the rest frame\'s');
});

test('a box with no height (none) keeps nothing clear', () => {
  const inp = scene();
  inp.msg.x = FIRST_X - 10;
  inp.msg.y = FIRST_Y + 3;
  inp.msg.w = 200;
  inp.msg.h = 0;
  assert.deepEqual(ask(inp).out.y, FIRST_Y);
});

// Her crowd: a herd mate below her, stones left, right and above, so no place is clear of everything.
function crowd() {
  const inp = scene([
    { kind: FEAT_STONE, id: 0, x: HER.x - 2, y: HER.y }, { kind: FEAT_STONE, id: 1, x: HER.x + 2, y: HER.y },
    { kind: FEAT_STONE, id: 2, x: HER.x, y: HER.y - 1 }, { kind: FEAT_STONE, id: 3, x: HER.x - 1, y: HER.y - 1 },
    { kind: FEAT_STONE, id: 4, x: HER.x + 1, y: HER.y - 1 },
  ]);
  game_cr_add(inp.sc.game, cr_spec({ id: 8, x: BELOW.x, y: BELOW.y }));
  return inp;
}

test('the faced creature keeps her tag when every place is shut: it may cover a herd mate or stone, not the pawn or box', () => {
  const none = crowd();
  assert.equal(ask(none).found, 0, 'not faced, same crowd: no tag, as before');
  const inp = crowd();
  inp.faced = 1;
  inp.msg.x = 0;
  inp.msg.y = HER_Y + 70;
  inp.msg.w = 20;
  inp.msg.h = 10;
  const { found, out } = ask(inp);
  assert.equal(found, 1);
  const pawn_x = (PAWN.x + APRON) * TILE;
  const pawn_y = BAR_H + (PAWN.y + APRON) * TILE;
  const meets = (x, y, w, h, bx, by, bw, bh) => x < bx + bw && bx < x + w && y < by + bh && by < y + h;
  assert.equal(meets(out.x, out.y, out.w, out.h, pawn_x, pawn_y, TILE, TILE), false, 'not on the pawn');
  assert.equal(meets(out.x, out.y, out.w, out.h, 0, HER_Y + 70, 20, 10), false, 'not on the box');
});

test('a kept spot that may cover animals is not kept once he no longer faces her (clear_only)', () => {
  const inp = scene();
  inp.faced = 1;
  const { out } = ask(inp);
  out.kept_relaxed = 1;   // picked where the other wild ones may be covered
  tag_spot(out, inp);
  assert.equal(out.kept_relaxed, 1, 'faced: kept');
  inp.clear_only = 1;
  tag_spot(out, inp);
  assert.equal(out.kept_relaxed, 0, 'not faced: picked again, clear of the animals');
});

test('the faced one in a herd, a neighbour on each side, the pawn below, her "!" up: the label meets no animal, its stem over her middle', () => {
  const inp = scene();
  inp.faced = 1;
  game_set_pos(inp.sc.game, HER.x, HER.y + 1);
  inp.sc.fx.pl.x = (HER.x + APRON) * TILE;
  inp.sc.fx.pl.y = (HER.y + 1 + APRON) * TILE;
  game_cr_add(inp.sc.game, cr_spec({ id: 8, x: HER.x - 1, y: HER.y }));
  game_cr_add(inp.sc.game, cr_spec({ id: 9, x: HER.x + 1, y: HER.y }));
  game_here(inp.sc.game).cr_st[0] = ST_ALERT;
  const { found, out } = ask(inp);
  assert.equal(found, 1);
  const meets = (x, y, w, h, bx, by, bw, bh) => x < bx + bw && bx < x + w && y < by + bh && by < y + h;
  for (const dx of [-1, 1]) {
    const nx = HER_X + dx * TILE + PAWN_DX;
    assert.equal(meets(out.x, out.y, out.w, out.h, nx, HER_Y + PAWN_DY, 32, 32), false, 'not on a neighbour');
  }
  const [x, y, w] = her_rect(9);
  assert.equal(meets(out.x, out.y, out.w, out.h, x, y, w, 41), false, 'not on her');
  assert.equal(out.px, x + (w >> 1) - 1, 'the stem is over her middle');
  assert.ok(out.y + out.h <= out.py && out.py + out.ph <= y, 'above her "!", the stem pointing down at her');
});

test('the faced one with a neighbour on each side and one above to the right, no bubble: the label stands in the higher row, on nobody', () => {
  const inp = scene();
  inp.faced = 1;
  inp.name_w = 60;
  game_set_pos(inp.sc.game, HER.x, HER.y + 1);
  inp.sc.fx.pl.x = (HER.x + APRON) * TILE;
  inp.sc.fx.pl.y = (HER.y + 1 + APRON) * TILE;
  for (const [dx, dy] of [[-1, 0], [1, 0], [1, -1]]) game_cr_add(inp.sc.game, cr_spec({ id: 20 + dx + 3 * dy, x: HER.x + dx, y: HER.y + dy }));
  const { found, out } = ask(inp);
  assert.deepEqual([found, out.kept_relaxed], [1, 2]);
});

test('one who plays and he does not face: a label over stones where no animal is met, none where only a neighbour\'s body is left', () => {
  const inp = crowd();
  inp.faced = 1;
  inp.clear_only = 1;
  const { found, out } = ask(inp);
  assert.equal(found, 1);
  assert.equal(out.kept_relaxed, 2, 'over a stone, clear of the herd mate');
  for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [-1, -1], [1, -1], [0, -2], [-1, -2], [1, -2]]) {
    game_cr_add(inp.sc.game, cr_spec({ id: 20 + dx + 3 * dy + 9, x: HER.x + dx, y: HER.y + dy }));
  }
  assert.equal(ask(inp).found, 0, 'animals all round: hidden');
  inp.clear_only = 0;
  assert.equal(ask(inp).found, 1, 'the faced one there keeps hers');
});

// Does the faced label (panel and pointer) stay inside the view, off the pawn and off the box `msg`?
function faced_kept(inp, out) {
  const meets = (x, y, w, h, bx, by, bw, bh) => x < bx + bw && bx < x + w && y < by + bh && by < y + h;
  const pawn_x = inp.sc.fx.pl.x - inp.cam.x;
  const pawn_y = BAR_H + inp.sc.fx.pl.y - inp.cam.y;
  const { msg } = inp;
  for (const [x, y, w, h] of [[out.x, out.y, out.w, out.h], [out.px, out.py, out.pw, out.ph]]) {
    assert.ok(x >= TAG_VIEW_X0 && y >= TAG_VIEW_Y0 && x + w - 1 <= TAG_VIEW_X1 && y + h - 1 <= TAG_VIEW_Y1, 'inside the view');
    assert.equal(meets(x, y, w, h, pawn_x, pawn_y, TILE, TILE), false, 'not on the pawn');
    assert.equal(msg.h > 0 && meets(x, y, w, h, msg.x, msg.y, msg.w, msg.h), false, 'not under the box');
  }
}

function box_set(inp, y, h) {
  inp.msg.x = 0;
  inp.msg.y = y;
  inp.msg.w = 450;
  inp.msg.h = h;
}

// Her whole picture: the rectangle the faced label never covers.
function her_rect(alert) {
  return [HER_X + PAWN_DX, HER_Y + PAWN_DY - alert, 32, 32 + alert];
}

function not_on_her(inp, out) {
  const [x, y, w, h] = her_rect(0);
  assert.equal(out.x < x + w && x < out.x + out.w && out.y < y + h && y < out.y + out.h, false, 'not on her picture');
}

test('the faced one, a box over every place below and above her: the label stands beside her, level with her body', () => {
  const inp = scene();
  inp.faced = 1;
  // her column and the rows round it are under the box; the place on her right is clear
  inp.msg.x = HER_X - 10;
  inp.msg.y = HER_Y - 40;
  inp.msg.w = 52;
  inp.msg.h = 160;
  const { found, out } = ask(inp);
  assert.equal(found, 1);
  faced_kept(inp, out);
  not_on_her(inp, out);
  const [x, , w] = her_rect(0);
  assert.equal(out.x, x + w + 2, 'on her right (the pawn is on that side, the left is under the box): a gap of 2');
  assert.equal(out.ph, 0, 'a plain box, no pointer');
  assert.ok(out.y < HER_Y + PAWN_DY + 16 && HER_Y + PAWN_DY + 16 < out.y + out.h, 'level with her body');
});

test('the faced one, the pawn above her and the box under her: the label is beside her, not on her', () => {
  const inp = scene();
  inp.faced = 1;
  game_set_pos(inp.sc.game, HER.x, HER.y - 1);
  inp.sc.fx.pl.y = (HER.y - 1 + APRON) * TILE;
  inp.sc.fx.pl.x = (HER.x + APRON) * TILE;
  inp.msg.x = 0;
  inp.msg.y = HER_Y + 40;
  inp.msg.w = 450;
  inp.msg.h = 60;
  const { found, out } = ask(inp);
  assert.equal(found, 1);
  faced_kept(inp, out);
  not_on_her(inp, out);
  assert.equal(out.ph, 0, 'a plain box, no pointer');
});

test('the faced one showing her "!", beside her shut by the box: the label stands above her head, above the "!", its stem pointing down', () => {
  const inp = scene();
  inp.faced = 1;
  game_here(inp.sc.game).cr_st[0] = ST_ALERT;
  inp.msg.x = 0;
  inp.msg.y = HER_Y + 6;
  inp.msg.w = 450;
  inp.msg.h = 200;
  const { found, out } = ask(inp);
  assert.equal(found, 1);
  faced_kept(inp, out);
  const [x, y, w, h] = her_rect(9);
  assert.equal(out.x < x + w && x < out.x + out.w && out.y < y + h && y < out.y + out.h, false, 'not on her picture or her "!"');
  assert.ok(out.ph > 0 && out.px === x + (w >> 1) - 1 && out.py + out.ph <= y, 'its stem points down at her middle, above the "!"');
  assert.ok(out.y + out.h <= out.py, 'above the "!"');
});

test('the faced napping Untuva, beside her shut by the box: the label stands above the sleep "z", ALERT_H higher, its stem pointing down', () => {
  const inp = scene();
  inp.faced = 1;
  const pl = game_here(inp.sc.game);
  pl.cr_sp[0] = SP_UNTUVA;
  pl.cr_st[0] = ST_FULL;
  inp.msg.x = 0;
  inp.msg.y = HER_Y + 6;
  inp.msg.w = 450;
  inp.msg.h = 200;
  const { found, out } = ask(inp);
  assert.equal(found, 1);
  faced_kept(inp, out);
  const [x, y, w, h] = her_rect(9);
  assert.equal(out.x < x + w && x < out.x + out.w && out.y < y + h && y < out.y + out.h, false, 'not on her picture or her "z"');
  assert.ok(out.ph > 0 && out.px === x + (w >> 1) - 1 && out.py + out.ph <= y, 'its stem points down at her middle, above the "z"');
  assert.ok(out.y + out.h <= out.py, 'above the "z"');
  assert.equal(out.py + out.ph, y - 2, 'the stem ends a GAP above the "z", the label stands ALERT_H higher than for a kind that does not nap');
});

test('the faced one low in the view, a one line box under her: the label is beside her, she and the box whole, inside the view', () => {
  const inp = scene();
  inp.faced = 1;
  inp.cam.y = -250;
  const her_y = HER_Y + 250;
  box_set(inp, her_y + 70, 28);
  const { found, out } = ask(inp);
  assert.equal(found, 1);
  assert.ok(out.y + out.h - 1 <= TAG_VIEW_Y1, 'above the foot of the view');
  faced_kept(inp, out);
  const [x, y, w, h] = [HER_X + PAWN_DX, her_y + PAWN_DY, 32, 32];
  assert.equal(out.x < x + w && x < out.x + out.w && out.y < y + h && y < out.y + out.h, false, 'not on her picture');
});

test('the faced one, a box over the whole view: nowhere clear, the label is hidden, not drawn under the box', () => {
  const inp = scene();
  inp.faced = 1;
  box_set(inp, 0, 600);
  assert.equal(ask(inp).found, 0);
});

// A faced one with her "..." (a Tuikis settling) shut in by a box under and beside her, so the label must stand above.
function settling_scene() {
  const inp = scene();
  inp.faced = 1;
  const pl = game_here(inp.sc.game);
  pl.cr_sp[0] = SP_TUIKIS;
  pl.cr_calm[0] = 1;
  inp.msg.x = 0;
  inp.msg.y = HER_Y + 6;
  inp.msg.w = 450;
  inp.msg.h = 200;
  return inp;
}

test('the faced one with her "...": the label above clears the bubble whole', () => {
  const inp = settling_scene();
  const out = tag_new();
  assert.equal(tag_spot(out, inp), 1);
  const [, y] = her_rect(9);
  assert.ok(out.y + out.h <= y, 'above the bubble, ALERT_H over her picture');
});

test('the faced label is kept over frames while her pose changes, and picked again after one step of his', () => {
  const inp = settling_scene();
  const out = tag_new();
  tag_spot(out, inp);
  const first = [out.x, out.y, out.px, out.py];
  for (let frame = 0; frame < 12; frame++) {
    inp.now = frame * 130;
    inp.sc.fx.beat_dx[0] = frame % 2;
    inp.sc.fx.beat_dy[0] = frame % 3;
    game_here(inp.sc.game).cr_face[0] = frame % 2 === 0 ? 1 : -1;
    assert.equal(tag_spot(out, inp), 1);
    assert.deepEqual([out.x, out.y, out.px, out.py], first, 'frame ' + frame + ': the spot did not move');
  }
  inp.sc.fx.beat_dx[0] = 0;
  inp.sc.fx.beat_dy[0] = 0;
  inp.sc.fx.pl.x += TILE;   // he steps to the next tile: the spot is picked again
  assert.equal(tag_spot(out, inp), 1);
  assert.equal(out.kept_tx, Math.floor(inp.sc.fx.pl.x / TILE));
  const second = [out.x, out.y];
  for (let frame = 0; frame < 5; frame++) { tag_spot(out, inp); assert.deepEqual([out.x, out.y], second); }
});

test('a kept label is picked again when something comes into it', () => {
  const inp = scene();
  inp.faced = 1;
  const out = tag_new();
  tag_spot(out, inp);
  const first_y = out.y;
  inp.msg.x = out.x - 2;
  inp.msg.y = out.y - 2;
  inp.msg.w = out.w + 4;
  inp.msg.h = out.h + 4;
  assert.equal(tag_spot(out, inp), 1);
  assert.notEqual(out.y === first_y && out.x === inp.msg.x + 2, true, 'it left the box');
});

test('she steps into the tile he faces: the kept label stands at her new tile, her middle, on every later frame', () => {
  const inp = scene();
  inp.faced = 1;
  const out = tag_new();
  inp.motion = 1;
  wild_sync(inp.sc.fx, inp.sc.game, 0, 1);
  inp.now = 1000;
  tag_spot(out, inp);
  game_here(inp.sc.game).cr_x[0] = HER.x + 1;   // she steps; her picture slides over the next frames
  wild_sync(inp.sc.fx, inp.sc.game, 1010, 1);
  const mid = (HER.x + 1 + APRON) * TILE + (TILE >> 1) - 1;
  for (const now of [1010, 1060, 1120, 1300, 1400]) {
    inp.now = now;
    assert.equal(tag_spot(out, inp), 1);
    assert.equal(out.px, mid, 'now ' + now + ': the pointer is on her middle at her new tile');
  }
});
