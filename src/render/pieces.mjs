// What the world view draws of a place's stones, dew cups, strike marks and tufts, as the reference draws them (index.html :4299-4325 and :5705-5742): every picture is a signed file baked to palette numbers (store/piecesart.mjs).
// A field stone stands on its ground shadow; it is plain, charged (two frames, 300 ms each) or warm (two frames, blinking until he has been near this turn, else the first; the still under reduced motion), and one of two
// bodies by the page's hash of the place's key and its number. A strike mark is a ground decal (drawn before the sprites), a stone, a cup and a tuft stand among them by their tile's row. world.mjs says which tiles
// are in sight and gives each piece the light table of its tile; here a table is only used. The cave's pieces are not drawn: the reference draws the cave's crystals and cups from other files. Fixed arrays, whole numbers.
import { TILE, APRON, VIEW_W, VIEW_H, FEAT_MAX } from '../data/walk.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK } from '../data/pieces.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import {
  PIECE_SHADOW_DY, PIECE_CHARGED_MS, PIECE_BLINK_PER_5S, PIECE_MARK_MS, PIECE_MARK_FLIP_TAG, PIECE_MARK_SHIFT_TAG, PIECE_MARK_SHIFT_MOD, PIECE_TUFT_DX, PIECE_TUFT_DY, PIECE_MARK_SHARD_DY, PIECE_BOX_DX, PIECE_BOX_DY,
} from '../data/look.mjs';
import { game_here } from '../state/game.mjs';
import { stone_charge, stone_warm, cup_full, mark_faded, mark_read } from '../state/read-pieces.mjs';
import { blit_raw } from './blit.mjs';
import { pagehash_start, pagehash_int, pagehash_str, pagehash_end } from './pagehash.mjs';

const BODY_NONE = -1;

// What the view keeps between frames: each stone's body (0 or 1) by the place's cell and the stone's number, made when the place or the stone changes.
export function pieces_new() {
  return { cell: -2, id: new Int16Array(FEAT_MAX).fill(-1), body: new Int8Array(FEAT_MAX).fill(BODY_NONE) };
}

// Stone `s`'s body, the page's hash(key, id, 'stone-body') & 1 with the key the place's cell as a word and the id the kind letter and the number. Made once for a stone and kept.
function stone_body(rec, lv, cell, s) {
  if (rec.cell !== cell) {
    rec.cell = cell;
    rec.id.fill(-1);
  }
  if (rec.id[s] !== lv.feat_id[s]) {
    rec.id[s] = lv.feat_id[s];
    rec.body[s] = pagehash_end(pagehash_str(pagehash_str(pagehash_str(pagehash_start(), String(cell)), 'k' + lv.feat_id[s]), 'stone-body')) & 1;
  }
  return rec.body[s];
}

const cave = (lv) => lv.ground === GROUND_CAVE;

// Is piece `s` one the place draws at all: a stone or a cup on the surface, or a strike mark that has not faded (in a cave none is drawn).
export function piece_shown(sc, s) {
  const k = sc.lv.feat_kind[s];
  if (cave(sc.lv)) return 0;
  if (k === FEAT_STONE || k === FEAT_CUP) return 1;
  return k === FEAT_MARK && mark_faded(sc.lv, game_here(sc.g).piece, s, sc.g.trip.turn) === 0 ? 1 : 0;
}

// Does the piece have something to take (a full cup, a stone holding a storm charge): drawn over the crowns, as the pods are.
export function piece_takeable(sc, s) {
  const k = sc.lv.feat_kind[s];
  if (k === FEAT_CUP) return cup_full(sc.lv, game_here(sc.g).piece, s) ? 1 : 0;
  return k === FEAT_STONE && stone_charge(sc.lv, game_here(sc.g).piece, s) > 0 ? 1 : 0;
}

// The stone's picture this frame.
function stone_pic(art, sc, s) {
  const p = game_here(sc.g).piece;
  const turn = sc.g.trip.turn;
  const charged = stone_charge(sc.lv, p, s) > 0;
  const small = !charged && stone_body(sc.pz, sc.lv, sc.g.cell, s) === 1 ? art.small_b : art.small;
  if (charged) return small.charged[sc.motion ? Math.floor(sc.now / PIECE_CHARGED_MS) % 2 : 0];
  if (stone_warm(sc.lv, p, s, sc.lv.feat_id[s], turn, 0) === 0) return small.plain;
  if (!sc.motion) return small.still;
  return small.warm[p.wseen[s] !== turn ? Math.floor((sc.now * PIECE_BLINK_PER_5S) / 5000) % 2 : 0];
}

// A picture with its corner at (x, y) of the world picture, through the light table (null: none).
function pic_draw(view, cam, x, y, pic, lut) {
  blit_raw(view, VIEW_W, VIEW_H, cam.x, cam.y, x + pic.dx, y + pic.dy, pic.pixels, 0, pic.w, pic.h, false, null, lut);
}

// The ground shadow under a field stone, before the stone: one colour laid over the ground at two strengths, as the page's canvas lays it (the ground's number becomes the blend's nearest, art.shadow.blend); in any
// light that is not the clear day (`lut` is not null) the shadow is the night green.
function shadow_draw(view, art, cam, x, y, lut) {
  const s = art.shadow;
  const set = lut === null ? 0 : 2;
  const left = x + s.dx - cam.x;
  const top = y + s.dy + PIECE_SHADOW_DY - cam.y;
  for (let j = 0; j < s.h; j++) {
    for (let i = 0; i < s.w; i++) {
      const c = s.pixels[j * s.w + i];
      if (c === 0 || left + i < 0 || left + i >= VIEW_W || top + j < 0 || top + j >= VIEW_H) continue;
      const k = (top + j) * VIEW_W + left + i;
      view[k] = s.blend[set + c - 1][view[k]];
    }
  }
}

// Stone or cup `s` on its tile, through `lut` (null by clear day).
export function piece_draw(view, art, sc, cam, s, lut) {
  const x = (sc.lv.feat_x[s] + APRON) * TILE + PIECE_BOX_DX;
  const y = (sc.lv.feat_y[s] + APRON) * TILE + PIECE_BOX_DY;
  if (sc.lv.feat_kind[s] === FEAT_CUP) {
    pic_draw(view, cam, x, y, cup_full(sc.lv, game_here(sc.g).piece, s) ? art.cup_full : art.cup_empty, lut);
    return;
  }
  shadow_draw(view, art, cam, x, y, lut);
  pic_draw(view, cam, x, y, stone_pic(art, sc, s), lut);
}

const hash_xy = (x, y, tag) => pagehash_end(pagehash_int(pagehash_int(pagehash_int(pagehash_start(), x), y), tag));

// Does the strike mark on tile (tx, ty) lie as its mirror? Its place says, in the walk and in the peek alike.
export function mark_mirrored(tx, ty) {
  return hash_xy(tx, ty, PIECE_MARK_FLIP_TAG) % 2 === 1;
}

// Strike mark `s` (a ground decal) in the middle of its tile; it lies one way or its mirror by its place, an unread one shows its two frames, shifted by its place; glass lies in an unread mark.
export function mark_draw(view, art, sc, cam, s, lut) {
  const p = game_here(sc.g).piece;
  const tx = sc.lv.feat_x[s];
  const ty = sc.lv.feat_y[s];
  const x = (tx + APRON) * TILE + PIECE_BOX_DX;
  const y = (ty + APRON) * TILE + PIECE_BOX_DY;
  const read = mark_read(p, s);
  const shift = hash_xy(tx, ty, PIECE_MARK_SHIFT_TAG) % PIECE_MARK_SHIFT_MOD;
  const pic = read ? art.mark_read : art.mark_unread[sc.motion && Math.floor((sc.now + shift) / PIECE_MARK_MS) % 2 === 1 ? 1 : 0];
  blit_raw(view, VIEW_W, VIEW_H, cam.x, cam.y, x + ((TILE - pic.w) >> 1), y + ((TILE - pic.h) >> 1), pic.pixels, 0, pic.w, pic.h, mark_mirrored(tx, ty), null, lut);
  if (sc.lv.feat_glass[s] === 0 || read) return;
  const sh = art.shard;
  blit_raw(view, VIEW_W, VIEW_H, cam.x, cam.y, x + ((TILE - sh.w) >> 1), y + ((TILE - sh.h) >> 1) + PIECE_MARK_SHARD_DY, sh.pixels, 0, sh.w, sh.h, false, null, lut);
}

// Tuft `i` of the place's list, with no light table over it (the page's: under one it read as a lilac gem).
export function tuft_draw(view, art, sc, cam, i) {
  const p = game_here(sc.g).piece;
  blit_raw(view, VIEW_W, VIEW_H, cam.x, cam.y, (p.tuft_x[i] + APRON) * TILE + PIECE_BOX_DX + PIECE_TUFT_DX + art.tuft.dx, (p.tuft_y[i] + APRON) * TILE + PIECE_BOX_DY + PIECE_TUFT_DY + art.tuft.dy, art.tuft.pixels, 0, art.tuft.w, art.tuft.h, false, null, null);
}
