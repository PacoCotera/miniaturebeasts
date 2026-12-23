// What the world view draws of a place's stones, dew cups, strike marks and tufts, as the reference draws them (index.html :4299-4325 and
// :5705-5742): every picture is a signed file baked to palette numbers (store/piecesart.mjs). A field stone stands on its ground shadow; it
// is plain, charged (two frames, 300 ms each) or warm (two frames, blinking until he has been near this turn, else the first; the still
// under reduced motion), and one of two bodies by the page's hash of the place's key and its number. A strike mark is a ground decal (drawn
// before the sprites), a stone, a cup and a tuft stand among them by their tile's row. world.mjs says which tiles are in sight; each piece
// takes the light table of its own tile (piece_lit). The cave's pieces are not drawn: the reference draws the cave's crystals and cups from
// other files. Fixed arrays, whole numbers.
import { TILE, APRON, VIEW_W, VIEW_H, FEAT_MAX, PAWN_SORT, PAWN_DX, PAWN_DY, PAWN_SIZE } from '../data/walk.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK } from '../data/pieces.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import {
  PIECE_STONE_SORT, PIECE_SHADOW_DY, CREATURE_PEPLOS_SHADOW_X, PIECE_CHARGED_MS,
  WICKLE_CLUMP_W, WICKLE_CLUMP_H, WICKLE_CLUMP_X, WICKLE_CLUMP_FOOT, WICKLE_CLUMP_GREEN, WICKLE_CLUMP_GROUND,
  PIECE_BLINK_PER_5S, PIECE_MARK_MS, PIECE_MARK_FLIP_TAG, PIECE_MARK_SHIFT_TAG, PIECE_MARK_SHIFT_MOD,
  PIECE_TUFT_DX, PIECE_TUFT_DY, PIECE_MARK_SHARD_DY, PIECE_BOX_DX, PIECE_BOX_DY, PIECE_BOX_SIDE,
} from '../data/look.mjs';
import { game_here } from '../state/game.mjs';
import { stone_charge, stone_warm, cup_full, mark_faded, mark_read } from '../state/pieces.mjs';
import { pic_of, port_blit } from './blit.mjs';
import { wl_sprite_table } from './weather.mjs';
import { creature_lut } from './ember.mjs';
import { WICKLE_HIDE_DROP, WICKLE_SLEEP_CLUMP } from './foot-walk.mjs';
import { veil_pixel } from './veil.mjs';
import { ground_tint } from './world-ground.mjs';
import { dice_start, dice_int, dice_str, dice_end } from '../data/dice-hash.mjs';

const BODY_NONE = -1;

// What the view keeps between frames: each stone's body (0 or 1) by the place's cell and the stone's number, made when
// the place or the stone changes.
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
  return k === FEAT_MARK && mark_faded(sc.lv, game_here(sc.game).piece, feature_i, sc.game.trip.turn) === 0 ? 1 : 0;
}

// Does the pawn stand in front of the piece (his feet sort below the piece's)? Then the piece must not be drawn over him.
export function pawn_in_front(sc, feature_i) {
  return sc.fx.pl.y - APRON * TILE + PAWN_SORT > sc.lv.feat_y[feature_i] * TILE + PIECE_STONE_SORT ? 1 : 0;
}

// Does the piece have something to take (a full cup, a stone holding a storm charge): drawn over the crowns, as the pods are.
export function piece_takeable(sc, feature_i) {
  const k = sc.lv.feat_kind[feature_i];
  if (k === FEAT_CUP) return cup_full(sc.lv, game_here(sc.game).piece, feature_i) ? 1 : 0;
  return k === FEAT_STONE && stone_charge(sc.lv, game_here(sc.game).piece, feature_i) > 0 ? 1 : 0;
}

// The stone's picture this frame.
function stone_pic(art, sc, feature_i) {
  const pieces = game_here(sc.game).piece;
  const turn = sc.game.trip.turn;
  const charged = stone_charge(sc.lv, pieces, feature_i) > 0;
  const small = !charged && stone_body(sc.pz, sc.lv, sc.game.cell, feature_i) === 1 ? art.small_b : art.small;
  if (charged) return small.charged[sc.motion ? Math.floor(sc.now / PIECE_CHARGED_MS) % 2 : 0];
  if (stone_warm(sc.lv, pieces, { slot: feature_i, id: sc.lv.feat_id[feature_i], cave: 0 }, turn) === 0) return small.plain;
  if (!sc.motion) return small.still;
  return small.warm[pieces.wseen[feature_i] !== turn ? Math.floor((sc.now * PIECE_BLINK_PER_5S) / 5000) % 2 : 0];
}

// The table the piece at `feature_i` is drawn through: the layer's own unless the storm or the fog takes its tile (null by clear day).
export function piece_lit(sc, port, feature_i) {
  return wl_sprite_table(sc.wl, sc.lv.feat_x[feature_i] + APRON, sc.lv.feat_y[feature_i] + APRON, port.x, sc.light.art);
}

// A picture with its corner at `at` ({ x, y }) of the world picture, through the light table (null: none).
function pic_draw(port, at, pic, lut) {
  port_blit(port, at.x + pic.dx, at.y + pic.dy, pic, lut);
}

// The ground shadow under a field stone at `at` ({ x, y }), before the stone: one colour laid over the ground at two strengths, as the
// page's canvas lays it (the ground's number becomes the blend's nearest, art.shadow.blend); in any light that is not the clear day
// (`lut` is not null) the shadow is the night green.
function shadow_draw(port, art, at, lut) {
  const shadow = art.shadow;
  shadow_lay(port, shadow, at.x + shadow.dx, at.y + shadow.dy + PIECE_SHADOW_DY, lut);
}

// The Peplos's ground shadow, on the ground in front of her (top row on her foot row, 31), on her flutter frames (pose.shadow): it
// does not rise with her, and no other kind or pose has one. It is an ordinary picture with holes (her outline brown in a checker, the
// ground showing through), drawn as her frames are, through her light table.
export function peplos_shadow_draw(port, art, sc, pose) {
  if (pose.shadow === 0) return;
  const shadow = art.creature_peplos_shadow;
  const at = pic_of(shadow.pixels, shadow.width, shadow.height, false);
  const left = CREATURE_PEPLOS_SHADOW_X[pose.at];   // under her feet, facing right; the frame is mirrored facing left
  const x = pose.face < 0 ? PAWN_SIZE - left - shadow.width : left;
  port_blit(port, pose.x + PAWN_DX + x, pose.y + PAWN_DY + shadow.dy, at, creature_lut(art, sc.light, -1));
}

// A pixel of the clump in the view as the ground would be lit there (veil.mjs veil_pixel): by day, at dusk, at night, then the
// rain's and the veil's. `at` is the place pixel { x, y, look }, look the ground's tint (world-ground.mjs ground_tint).
function clump_pixel(port, sc, at, colour) {
  const view_x = at.x - port.x, view_y = at.y - port.y;
  if (colour === 0 || view_x < 0 || view_x >= VIEW_W || view_y < 0 || view_y >= VIEW_H) return;
  const ground = colour === WICKLE_CLUMP_GREEN ? WICKLE_CLUMP_GROUND : colour;   // its green is the ground's grass: lit as the ground is, dot by dot
  port.pixels[view_y * VIEW_W + view_x] = veil_pixel(sc.veil, at.look, at.x, at.y, ground);
}

// How many rows of the grass clump are drawn over this creature: none unless she is a Wickle drawn in tall grass, still (sunk) or asleep.
function clump_rows(sc, lean) {
  const art = sc.pieces_art;
  if (art === null || art === undefined || !art.grass_clump || lean.sink === 0 || lean.grass === 0) return 0;
  if (lean.asleep === 1) return WICKLE_SLEEP_CLUMP;
  return lean.y === WICKLE_HIDE_DROP ? WICKLE_CLUMP_H : 0;
}

// The grass clump over a Wickle who keeps still in tall grass (drawn WICKLE_HIDE_DROP px lower: `lean.sink` is hers alone), after her:
// its left column on column 3 of her 32 px picture, its foot on row 31 of it (where her picture stands undropped), mirrored with her;
// lit as the ground under her is. Asleep she is drawn WICKLE_SLEEP_DROP lower and only the lowest WICKLE_SLEEP_CLUMP rows of the clump are
// drawn, over her feet as far as her back. `lean.top` is where her lowered picture's top row is drawn. Nothing when the art has no clump.
export function wickle_clump_draw(port, sc, pose, lean) {
  const rows = clump_rows(sc, lean), flip = pose.face < 0;
  if (rows === 0) return;
  const clump = sc.pieces_art.grass_clump;
  const left = pose.x + PAWN_DX + pose.dx + lean.x + (flip ? PAWN_SIZE - WICKLE_CLUMP_X - WICKLE_CLUMP_W : WICKLE_CLUMP_X);
  const first = WICKLE_CLUMP_W * (WICKLE_CLUMP_H - rows);
  const at = { x: 0, y: lean.top - lean.y + WICKLE_CLUMP_FOOT + 1 - rows, look: ground_tint(sc, port) };
  for (let j = 0; j < rows; j++, at.y++) {
    for (let i = 0; i < WICKLE_CLUMP_W; i++) {   // i: the column drawn; mirrored, it reads the picture's other end
      at.x = left + i;
      clump_pixel(port, sc, at, clump.pixels[first + j * WICKLE_CLUMP_W + (flip ? WICKLE_CLUMP_W - 1 - i : i)]);
    }
  }
}

// A ground shadow picture (with its `blend` tables) laid with its top left at (x, y) of the world: each pixel's strength (1 or 2) picks the
// blend table, of the day or, when `lut` is not null, of the night; `lut` as in shadow_draw.
function shadow_lay(port, shadow, x, y, lut) {
  const set = lut === null ? 0 : 2;
  const left = x - port.x, top = y - port.y;
  for (let j = 0; j < shadow.height; j++) {
    for (let i = 0; i < shadow.width; i++) {
      const colour = shadow.pixels[j * shadow.width + i];
      if (colour === 0 || left + i < 0 || left + i >= VIEW_W || top + j < 0 || top + j >= VIEW_H) continue;
      const k = (top + j) * VIEW_W + left + i;
      port.pixels[k] = shadow.blend[set + colour - 1][port.pixels[k]];
    }
  }
}

// The stone or cup at `feature_i` on its tile, through its tile's light (piece_lit).
export function piece_draw(port, art, sc, feature_i) {
  const at = { x: (sc.lv.feat_x[feature_i] + APRON) * TILE + PIECE_BOX_DX, y: (sc.lv.feat_y[feature_i] + APRON) * TILE + PIECE_BOX_DY };
  const lut = piece_lit(sc, port, feature_i);
  if (sc.lv.feat_kind[feature_i] === FEAT_CUP) {
    pic_draw(port, at, cup_full(sc.lv, game_here(sc.game).piece, feature_i) ? art.cup_full : art.cup_empty, lut);
    return;
  }
  shadow_draw(port, art, at, lut);
  pic_draw(port, at, stone_pic(art, sc, feature_i), lut);
}

export const hash_xy =(x, y, tag) => dice_end(dice_int(dice_int(dice_int(dice_start(), x), y), tag));

// Does the strike mark on tile (tx, ty) lie as its mirror? Its place says, in the walk and in the peek alike.
export function mark_mirrored(tx, ty) {
  return hash_xy(tx, ty, PIECE_MARK_FLIP_TAG) % 2 === 1;
}

// The strike mark at `feature_i` (a ground decal) in the middle of its tile; it lies one way or its mirror by its place, an unread one
// shows its two frames, shifted by its place; glass lies in an unread mark.
export function mark_draw(port, art, sc, feature_i) {
  const lut = piece_lit(sc, port, feature_i);
  const pieces = game_here(sc.game).piece;
  const tx = sc.lv.feat_x[feature_i];
  const ty = sc.lv.feat_y[feature_i];
  const x = (tx + APRON) * TILE + PIECE_BOX_DX;
  const y = (ty + APRON) * TILE + PIECE_BOX_DY;
  const read = mark_read(pieces, feature_i);
  const shift = hash_xy(tx, ty, PIECE_MARK_SHIFT_TAG) % PIECE_MARK_SHIFT_MOD;
  const pic = read ? art.mark_read : art.mark_unread[sc.motion && Math.floor((sc.now + shift) / PIECE_MARK_MS) % 2 === 1 ? 1 : 0];
  port_blit(
    port, x + ((TILE - pic.width) >> 1), y + ((TILE - pic.height) >> 1), pic_of(pic.pixels, pic.width, pic.height, mark_mirrored(tx, ty)),
      lut
  );
  if (sc.lv.feat_glass[feature_i] === 0 || read) return;
  const sh = art.shard;
  port_blit(port, x + ((TILE - sh.width) >> 1), y + ((TILE - sh.height) >> 1) + PIECE_MARK_SHARD_DY, sh, lut);
}

// Print `k` of the status record (rules/prints.mjs prints_marks) in the middle of its tile, as faded as its age, through its tile's light.
export function paw_draw(port, art, sc, k) {
  const tx = sc.st.paw_x[k];
  const ty = sc.st.paw_y[k];
  const pic = art.paws[sc.st.paw_age[k]];
  const lut = wl_sprite_table(sc.wl, tx + APRON, ty + APRON, port.x, sc.light.art);
  const x = (tx + APRON) * TILE + PIECE_BOX_DX + ((PIECE_BOX_SIDE - pic.width) >> 1);
  const y = (ty + APRON) * TILE + PIECE_BOX_DY + ((PIECE_BOX_SIDE - pic.height) >> 1);
  port_blit(port, x, y, pic, lut);
}

// Tuft `i` of the place's list, with no light table over it (the page's: under one it read as a lilac gem).
export function tuft_draw(port, art, sc, i) {
  const pieces = game_here(sc.game).piece;
  const x = (pieces.tuft_x[i] + APRON) * TILE + PIECE_BOX_DX + PIECE_TUFT_DX + art.tuft.dx;
  const y = (pieces.tuft_y[i] + APRON) * TILE + PIECE_BOX_DY + PIECE_TUFT_DY + art.tuft.dy;
  port_blit(port, x, y, art.tuft, null);
}
