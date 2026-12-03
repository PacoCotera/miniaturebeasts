// What the world view draws of a place's stones, dew cups, strike marks and tufts, as the reference draws them (index.html :4299-4325 and
// :5705-5742): every picture is a signed file baked to palette numbers (store/piecesart.mjs). A field stone stands on its ground shadow; it
// is plain, charged (two frames, 300 ms each) or warm (two frames, blinking until he has been near this turn, else the first; the still
// under reduced motion), and one of two bodies by the page's hash of the place's key and its number. A strike mark is a ground decal (drawn
// before the sprites), a stone, a cup and a tuft stand among them by their tile's row. world.mjs says which tiles are in sight and gives
// each piece the light table of its tile; here a table is only used. The cave's pieces are not drawn: the reference draws the cave's
// crystals and cups from other files. Fixed arrays, whole numbers.
import { TILE, APRON, VIEW_W, VIEW_H, FEAT_MAX } from '../data/walk.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK } from '../data/pieces.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import {
  PIECE_SHADOW_DY, PIECE_CHARGED_MS, PIECE_BLINK_PER_5S, PIECE_MARK_MS, PIECE_MARK_FLIP_TAG, PIECE_MARK_SHIFT_TAG, PIECE_MARK_SHIFT_MOD,
  PIECE_TUFT_DX, PIECE_TUFT_DY, PIECE_MARK_SHARD_DY, PIECE_BOX_DX, PIECE_BOX_DY,
} from '../data/look.mjs';
import { game_here } from '../state/game.mjs';
import { stone_charge, stone_warm, cup_full, mark_faded, mark_read } from '../state/pieces.mjs';
import { pic_of, blit_raw } from './blit.mjs';
import { dice_start, dice_int, dice_str, dice_end } from '../data/dice-hash.mjs';

const BODY_NONE = -1;

// What the view keeps between frames: each stone's body (0 or 1) by the place's cell and the stone's number, made when the place or
// the stone changes.
export function pieces_new() {
  return { cell: -2, id: new Int16Array(FEAT_MAX).fill(-1), body: new Int8Array(FEAT_MAX).fill(BODY_NONE) };
}

// The body of the stone at `feature_i`, the page's hash(key, id, 'stone-body') & 1 with the key the place's cell as a word and the id the
// kind letter and the number. Made once for a stone and kept.
function stone_body(rec, lv, cell, feature_i) {
  if (rec.cell !== cell) {
    rec.cell = cell;
    rec.id.fill(-1);
  }
  if (rec.id[feature_i] !== lv.feat_id[feature_i]) {
    rec.id[feature_i] = lv.feat_id[feature_i];
    rec.body[feature_i] = dice_end(dice_str(dice_str(dice_str(dice_start(), String(cell)), 'k' + lv.feat_id[feature_i]), 'stone-body')) & 1;
  }
  return rec.body[feature_i];
}

const cave = (lv) => lv.ground === GROUND_CAVE;

// Is the piece at `feature_i` one the place draws at all: a stone or a cup on the surface, or a strike mark that has not faded
// (in a cave none is drawn).
export function piece_shown(sc, feature_i) {
  const k = sc.lv.feat_kind[feature_i];
  if (cave(sc.lv)) return 0;
  if (k === FEAT_STONE || k === FEAT_CUP) return 1;
  return k === FEAT_MARK && mark_faded(sc.lv, game_here(sc.g).piece, feature_i, sc.g.trip.turn) === 0 ? 1 : 0;
}

// Does the piece have something to take (a full cup, a stone holding a storm charge): drawn over the crowns, as the pods are.
export function piece_takeable(sc, feature_i) {
  const k = sc.lv.feat_kind[feature_i];
  if (k === FEAT_CUP) return cup_full(sc.lv, game_here(sc.g).piece, feature_i) ? 1 : 0;
  return k === FEAT_STONE && stone_charge(sc.lv, game_here(sc.g).piece, feature_i) > 0 ? 1 : 0;
}

// The stone's picture this frame.
function stone_pic(art, sc, feature_i) {
  const pieces = game_here(sc.g).piece;
  const turn = sc.g.trip.turn;
  const charged = stone_charge(sc.lv, pieces, feature_i) > 0;
  const small = !charged && stone_body(sc.pz, sc.lv, sc.g.cell, feature_i) === 1 ? art.small_b : art.small;
  if (charged) return small.charged[sc.motion ? Math.floor(sc.now / PIECE_CHARGED_MS) % 2 : 0];
  if (stone_warm(sc.lv, pieces, feature_i, sc.lv.feat_id[feature_i], turn, 0) === 0) return small.plain;
  if (!sc.motion) return small.still;
  return small.warm[pieces.wseen[feature_i] !== turn ? Math.floor((sc.now * PIECE_BLINK_PER_5S) / 5000) % 2 : 0];
}

// A picture with its corner at (x, y) of the world picture, through the light table (null: none).
function pic_draw(view, cam, x, y, pic, lut) {
  blit_raw(view, x + pic.dx - cam.x, y + pic.dy - cam.y, pic, lut);
}

// The ground shadow under a field stone, before the stone: one colour laid over the ground at two strengths, as the page's canvas lays it
// (the ground's number becomes the blend's nearest, art.shadow.blend); in any light that is not the clear day (`lut` is not null) the
// shadow is the night green.
function shadow_draw(view, art, cam, x, y, lut) {
  const shadow = art.shadow;
  const set = lut === null ? 0 : 2;
  const left = x + shadow.dx - cam.x;
  const top = y + shadow.dy + PIECE_SHADOW_DY - cam.y;
  for (let j = 0; j < shadow.h; j++) {
    for (let i = 0; i < shadow.w; i++) {
      const colour = shadow.pixels[j * shadow.w + i];
      if (colour === 0 || left + i < 0 || left + i >= VIEW_W || top + j < 0 || top + j >= VIEW_H) continue;
      const k = (top + j) * VIEW_W + left + i;
      view[k] = shadow.blend[set + colour - 1][view[k]];
    }
  }
}

// The stone or cup at `feature_i` on its tile, through `lut` (null by clear day).
export function piece_draw(view, art, sc, cam, feature_i, lut) {
  const x = (sc.lv.feat_x[feature_i] + APRON) * TILE + PIECE_BOX_DX;
  const y = (sc.lv.feat_y[feature_i] + APRON) * TILE + PIECE_BOX_DY;
  if (sc.lv.feat_kind[feature_i] === FEAT_CUP) {
    pic_draw(view, cam, x, y, cup_full(sc.lv, game_here(sc.g).piece, feature_i) ? art.cup_full : art.cup_empty, lut);
    return;
  }
  shadow_draw(view, art, cam, x, y, lut);
  pic_draw(view, cam, x, y, stone_pic(art, sc, feature_i), lut);
}

const hash_xy = (x, y, tag) => dice_end(dice_int(dice_int(dice_int(dice_start(), x), y), tag));

// Does the strike mark on tile (tx, ty) lie as its mirror? Its place says, in the walk and in the peek alike.
export function mark_mirrored(tx, ty) {
  return hash_xy(tx, ty, PIECE_MARK_FLIP_TAG) % 2 === 1;
}

// The strike mark at `feature_i` (a ground decal) in the middle of its tile; it lies one way or its mirror by its place, an unread one
// shows its two frames, shifted by its place; glass lies in an unread mark.
export function mark_draw(view, art, sc, cam, feature_i, lut) {
  const pieces = game_here(sc.g).piece;
  const tx = sc.lv.feat_x[feature_i];
  const ty = sc.lv.feat_y[feature_i];
  const x = (tx + APRON) * TILE + PIECE_BOX_DX;
  const y = (ty + APRON) * TILE + PIECE_BOX_DY;
  const read = mark_read(pieces, feature_i);
  const shift = hash_xy(tx, ty, PIECE_MARK_SHIFT_TAG) % PIECE_MARK_SHIFT_MOD;
  const pic = read ? art.mark_read : art.mark_unread[sc.motion && Math.floor((sc.now + shift) / PIECE_MARK_MS) % 2 === 1 ? 1 : 0];
  blit_raw(
    view, x + ((TILE - pic.w) >> 1) - cam.x, y + ((TILE - pic.h) >> 1) - cam.y, pic_of(pic.pixels, pic.w, pic.h, mark_mirrored(tx, ty)), lut
  );
  if (sc.lv.feat_glass[feature_i] === 0 || read) return;
  const sh = art.shard;
  blit_raw(view, x + ((TILE - sh.w) >> 1) - cam.x, y + ((TILE - sh.h) >> 1) + PIECE_MARK_SHARD_DY - cam.y, sh, lut);
}

// Tuft `i` of the place's list, with no light table over it (the page's: under one it read as a lilac gem).
export function tuft_draw(view, art, sc, cam, i) {
  const pieces = game_here(sc.g).piece;
  const x = (pieces.tuft_x[i] + APRON) * TILE + PIECE_BOX_DX + PIECE_TUFT_DX + art.tuft.dx;
  const y = (pieces.tuft_y[i] + APRON) * TILE + PIECE_BOX_DY + PIECE_TUFT_DY + art.tuft.dy;
  blit_raw(view, x - cam.x, y - cam.y, art.tuft, null);
}
