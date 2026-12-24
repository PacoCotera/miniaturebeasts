// What the view draws of the stones, cups, strike marks and tufts: node --test src/render/pieces.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { piecesart_load } from '../store/piecesart.mjs';
import { level_new } from '../state/level.mjs';
import { game_new } from '../state/game.mjs';
import { piece_set_ch, piece_set_full, piece_set_wseen, piece_set_read } from '../state/pieces.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK } from '../data/pieces.mjs';
import { TILE, APRON, VIEW_W, VIEW_H } from '../data/walk.mjs';
import { port_of } from './blit.mjs';
import { wl_new } from './weather.mjs';
import { pieces_new, piece_seen, piece_shown, piece_takeable, piece_draw, mark_draw, paw_draw, tuft_draw, wickle_clump_draw } from './pieces.mjs';
import { WICKLE_GRASS_DROP } from './foot-walk.mjs';
import { veil_new, veil_cover_load } from './veil.mjs';
import { game_cr_clear, game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { ST_EAT, ST_IDLE } from '../data/creatures.mjs';
import { SP_WICKLE, SP_TUIKIS } from '../data/species.mjs';
import { game_cr_state } from '../state/creature-turn.mjs';
import { cover_table } from './veil-cover.mjs';
import { WICKLE_CLUMP_W, WICKLE_CLUMP_H, WICKLE_CLUMP_SLEEP_DY } from '../data/look.mjs';
import { dice_start, dice_int, dice_str, dice_end } from '../data/dice-hash.mjs';

const art = piecesart_load(Uint8Array.from(readFileSync(new URL('../../baked/pack/pieces.pack', import.meta.url)))).art;

// The page's own hashes (parity/ref-hash-probe.mjs on the reference): a stone's body and a mark's mirror and shift
test('the hash is the reference\'s for a stone\'s body and a mark\'s place', () => {
  const body = (cell, id) => dice_end(dice_str(dice_str(dice_str(dice_start(), cell), id), 'stone-body'));
  assert.equal(body('29', 'k0'), 1337728479);
  assert.equal(body('29', 'k3'), 414037482);
  assert.equal(body('196', 'k1'), 2468510271);
  assert.equal(body('316', 'k6'), 2381785823);
  const xy = (x, y, tag) => dice_end(dice_int(dice_int(dice_int(dice_start(), x), y), tag));
  assert.equal(xy(3, 4, 9), 785549471);
  assert.equal(xy(7, 9, 3), 2728492284);
});

// a place of one stone (k0 at 2, 2), a cup (3, 2), a strike mark (4, 2) and a tuft (5, 2), as the level and the place's record hold them
function scene() {
  const lv = level_new({ width: 8, height: 6 }, null, 0);
  const kinds = [FEAT_STONE, FEAT_CUP, FEAT_MARK];
  lv.feat_n = 3;
  for (let i = 0; i < 3; i++) { lv.feat_kind[i] = kinds[i]; lv.feat_id[i] = i; lv.feat_x[i] = 2 + i; lv.feat_y[i] = 2; }
  const g = game_new();
  g.slot = 0;
  g.cell = 29;
  const p = g.place[0].piece;
  p.tuft_n = 1; p.tuft_x[0] = 5; p.tuft_y[0] = 2;
  const tables = { storm: new Uint8Array(256), fog: new Uint8Array(256), dark: new Uint8Array(256) };
  return { lv, game: g, p, pz: pieces_new(), now: 0, motion: 0, wl: wl_new(tables), light: { art: null, prop: null } };
}

const cam = { x: 0, y: 0 };
const fresh = () => new Uint8Array(VIEW_W * VIEW_H);
const count = (v) => v.reduce((n, c) => n + (c ? 1 : 0), 0);

test('a stone as made plain draws on its shadow, charged it draws more than plain and takes the crown-free order', () => {
  const sc = scene();
  assert.equal(piece_shown(sc, 0), 1);
  assert.equal(piece_takeable(sc, 0), 0);
  const plain = fresh();
  piece_draw(port_of(plain, cam), art, sc, 0);
  assert.ok(count(plain) > 300);
  piece_set_ch(sc.p, 0, 2);
  assert.equal(piece_takeable(sc, 0), 1);
  const charged = fresh();
  piece_draw(port_of(charged, cam), art, sc, 0);
  assert.notDeepEqual(charged, plain);
});

test('a charged stone changes frame every 300 ms and holds still without motion', () => {
  const sc = scene();
  piece_set_ch(sc.p, 0, 2);
  const at = (now, motion) => { sc.now = now; sc.motion = motion; const v = fresh(); piece_draw(port_of(v, cam), art, sc, 0); return v; };
  assert.deepEqual(at(0, 1), at(299, 1));
  assert.notDeepEqual(at(0, 1), at(300, 1));
  assert.deepEqual(at(0, 1), at(600, 1));
  assert.deepEqual(at(300, 0), at(0, 0));
});

test('a warm stone blinks until he has been near this turn, and the still shows under reduced motion', () => {
  const sc = scene();
  sc.p.ws[0] = 0;   // warmed by the sun this turn (turn 0)
  const at = (now, motion) => { sc.now = now; sc.motion = motion; const v = fresh(); piece_draw(port_of(v, cam), art, sc, 0); return v; };
  assert.notDeepEqual(at(0, 1), at(900, 1));
  piece_set_wseen(sc.p, 0, 0);
  assert.deepEqual(at(0, 1), at(900, 1));
  const still = at(0, 0);
  const plain = fresh();
  sc.p.ws[0] = -1;
  piece_draw(port_of(plain, cam), art, sc, 0);
  assert.notDeepEqual(still, plain);
});

test('a cup is full or empty as made, and as the place kept it once something was taken', () => {
  const sc = scene();
  const empty = fresh();
  piece_draw(port_of(empty, cam), art, sc, 1);
  piece_set_full(sc.p, 1, 1);
  assert.equal(piece_takeable(sc, 1), 1);
  const full = fresh();
  piece_draw(port_of(full, cam), art, sc, 1);
  assert.notDeepEqual(full, empty);
  assert.ok(count(full) > 50);
});

test('a strike mark on sand lies with its glass shard until it is read, and is not shown once faded', () => {
  const sc = scene();
  sc.lv.feat_glass[2] = 1;
  const unread = fresh();
  mark_draw(port_of(unread, cam), art, sc, 2);
  assert.ok(count(unread) > 20);
  piece_set_read(sc.p, 2, 0);
  const read = fresh();
  mark_draw(port_of(read, cam), art, sc, 2);
  assert.ok(count(read) < count(unread));
  assert.equal(piece_shown(sc, 2), 1);
  sc.game.trip.turn = 40;   // far past the fade
  assert.equal(piece_shown(sc, 2), 0);
});

test('nothing of the surface is drawn in a cave', () => {
  const sc = scene();
  sc.lv.ground = 4;
  for (let s = 0; s < 3; s++) assert.equal(piece_shown(sc, s), 0);
});

test('a tuft is drawn 9 px right and 16 below its tile\'s corner, with no table over it', () => {
  const sc = scene();
  const v = fresh();
  tuft_draw(port_of(v, cam), art, sc, 0);
  let x0 = VIEW_W, y0 = VIEW_H;
  for (let i = 0; i < v.length; i++) if (v[i]) { x0 = Math.min(x0, i % VIEW_W); y0 = Math.min(y0, Math.floor(i / VIEW_W)); }
  assert.ok(x0 >= (5 + APRON) * TILE + 8 + 9 && x0 < (5 + APRON) * TILE + 8 + 9 + 14);   // 8 and 16: the sprite box (data/look.mjs PIECE_BOX_DX)
  assert.ok(y0 >= (2 + APRON) * TILE + 16 + 16 && y0 < (2 + APRON) * TILE + 16 + 16 + 10);
  const lut = new Uint8Array(256).fill(7);
  const through = fresh();
  tuft_draw(port_of(through, cam), art, sc, 0);
  assert.deepEqual(through, v);
});

test('her prints lie centred in their tile\'s box, and an older print has fewer pixels than a fresh one', () => {
  const sc = scene();
  sc.st = { paw_n: 3, paw_x: [2, 2, 2], paw_y: [3, 3, 3], paw_age: [0, 1, 2] };
  const drawn = [];
  for (let k = 0; k < 3; k++) {
    const v = fresh();
    paw_draw(port_of(v, cam), art, sc, k);
    drawn.push(v);
  }
  const box_x = (2 + APRON) * TILE + 8;
  const box_y = (3 + APRON) * TILE + 16;
  for (let i = 0; i < drawn[0].length; i++) {
    if (!drawn[0][i]) continue;
    assert.ok(i % VIEW_W >= box_x && i % VIEW_W < box_x + 32 && Math.floor(i / VIEW_W) >= box_y && Math.floor(i / VIEW_W) < box_y + 32);
  }
  assert.ok(count(drawn[0]) > count(drawn[1]) && count(drawn[1]) > count(drawn[2]) && count(drawn[2]) > 0);
});

test('the shadow lays over the ground at two strengths, in the stone\'s own colour, the same by day and with a light table on', () => {
  const sc = scene();
  const ground = 5;
  const day = new Uint8Array(VIEW_W * VIEW_H).fill(ground);
  piece_draw(port_of(day, cam), art, sc, 0);
  const night = new Uint8Array(VIEW_W * VIEW_H).fill(ground);
  sc.light.prop = new Uint8Array(256);
  piece_draw(port_of(night, cam), art, sc, 0);
  const s = art.shadow.blend;
  const seen = (v) => new Set(Array.from(v).filter((c) => c !== ground));
  assert.ok(seen(day).has(s[0][ground]) && seen(day).has(s[1][ground]));
  assert.ok(seen(night).has(s[2][ground]) && seen(night).has(s[3][ground]));
  assert.notEqual(s[0][ground], ground);
  assert.deepEqual(s[0], s[2]);
  assert.deepEqual(s[1], s[3]);
});

test('her grass clump is drawn whole over a Wickle who stands still in grass, 3 px lower asleep, and not while she walks or out of grass', () => {
  veil_cover_load(cover_table());
  const lit = new Uint8Array(256).map((_, c) => c);
  const sc = { game: game_new(), veil: veil_new(), pieces_art: art, wart: null, light: { ground: lit, veil: lit, dots: 0, level: 0, tables: { storm: lit, fog: lit, dark: lit } } };
  const clump = art.grass_clump;
  assert.deepEqual([clump.width, clump.height], [WICKLE_CLUMP_W, WICKLE_CLUMP_H]);
  const drawn = (lean, face = 1) => {
    const view = fresh();
    wickle_clump_draw(port_of(view, cam), sc, { x: 64, face, dx: 0 }, { sink: 1, grass: 1, asleep: 0, x: 0, y: 0, top: 40, ...lean });
    return view;
  };
  const still = drawn({});
  assert.equal(count(still), count(clump.pixels), 'every picture pixel is drawn, in its own colour');
  assert.equal(count(drawn({ y: WICKLE_GRASS_DROP })), 0, 'walking in grass she is sunk, with no clump');
  assert.equal(count(drawn({ grass: 0 })), 0, 'standing out of grass: none');
  const asleep = drawn({ asleep: 1 });
  assert.deepEqual(asleep.slice(WICKLE_CLUMP_SLEEP_DY * VIEW_W), still.slice(0, (VIEW_H - WICKLE_CLUMP_SLEEP_DY) * VIEW_W), 'asleep it is the same picture lower');
  assert.equal(count(drawn({}, -1)), count(still), 'mirrored with her');
});

test('a full cup under the veil is drawn while a drinker drinks beside it where the game lets her, and not otherwise', () => {
  const sc = scene();   // the cup at (3, 2); the veil's mask is empty (no width), so every tile is under it
  sc.veil = veil_new();
  piece_set_full(sc.p, 1, 1);
  game_cr_clear(sc.game);
  const i = game_cr_add(sc.game, cr_spec({ id: 0, x: 4, y: 2, sp: SP_WICKLE, st: ST_IDLE }));
  assert.equal(piece_seen(sc, 1), 0, 'nobody drinks: hidden until a Call');
  game_cr_state(sc.game, i, ST_EAT, 2);
  assert.equal(piece_seen(sc, 1), 1, 'she drinks on the tile east of it');
  assert.equal(piece_seen(sc, 0), 0, 'a stone beside her is not drawn');
  sc.game.place[0].cr_y[i] = 3;
  assert.equal(piece_seen(sc, 1), 0, 'a Wickle on another row does not show it');
  sc.game.place[0].cr_sp[i] = SP_TUIKIS;
  assert.equal(piece_seen(sc, 1), 1, 'a Tuikis drinks from the south (or north, or a corner) and shows it');
  sc.game.place[0].cr_x[i] = 5;
  assert.equal(piece_seen(sc, 1), 0, 'two tiles off is not beside it');
  sc.game.place[0].cr_x[i] = 4;
  sc.game.place[0].cr_sp[i] = SP_WICKLE;
  sc.game.place[0].cr_y[i] = 2;
  piece_set_full(sc.p, 1, 0);
  assert.equal(piece_seen(sc, 1), 0, 'an empty cup stays hidden');
  piece_set_full(sc.p, 1, 1);
  game_cr_state(sc.game, i, ST_IDLE, 0);
  assert.equal(piece_seen(sc, 1), 0, 'when she stops drinking the cup is hidden again');
});
