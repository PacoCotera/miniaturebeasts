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
  WICKLE_CLUMP_W, WICKLE_CLUMP_H, WICKLE_CLUMP_X, WICKLE_CLUMP_FOOT, WICKLE_CLUMP_SLEEP_DY,
  PIECE_BLINK_PER_5S, PIECE_MARK_MS, PIECE_MARK_FLIP_TAG, PIECE_MARK_SHIFT_TAG, PIECE_MARK_SHIFT_MOD,
  PIECE_TUFT_DX, PIECE_TUFT_DY, PIECE_MARK_SHARD_DY, PIECE_BOX_DX, PIECE_BOX_DY, PIECE_BOX_SIDE,
} from '../data/look.mjs';
import { game_here } from '../state/game.mjs';
import { stone_charge, stone_warm, cup_full, mark_faded, mark_read } from '../state/pieces.mjs';
import { pic_of, port_blit } from './blit.mjs';
import { wl_sprite_table } from './weather.mjs';
import { creature_lut } from './ember.mjs';
import { WICKLE_GRASS_DROP } from './foot-walk.mjs';
import { veil_pixel, tile_seen, find_seen, creature_seen } from './veil.mjs';
import { ST_EAT } from '../data/creatures.mjs';
import { SP_FLAGS, SPF_EATS, SPF_DRINKS } from '../data/species.mjs';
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

// Is the wild creature i a drinker drinking (not eating) on the tile east or west of (x, y), drawn?
function drinker_beside(sc, here, i, x, y) {
  const flags = SP_FLAGS[here.cr_sp[i]];
  if (here.cr_st[i] !== ST_EAT || here.cr_hide[i] !== 0 || (flags & SPF_DRINKS) === 0 || (flags & SPF_EATS) !== 0) return 0;
  return here.cr_y[i] === y && Math.abs(here.cr_x[i] - x) === 1 && creature_seen(sc, here.cr_x[i], here.cr_y[i]) !== 0 ? 1 : 0;
}

// Is the piece on a tile in sight, or a full cup with a wild drinker drinking on the tile east or west of it (rules/seek.mjs
// cup_drinkable)? She is drawn by day under the veil, so her cup is drawn with her; only drawn: veil, seen tiles and finds stay.
export function piece_seen(sc, feature_i) {
  const x = sc.lv.feat_x[feature_i], y = sc.lv.feat_y[feature_i];
  if (find_seen(sc, x + APRON, y + APRON) === 1) return 1;
  if (sc.lv.feat_kind[feature_i] !== FEAT_CUP || piece_takeable(sc, feature_i) === 0) return 0;
  const here = game_here(sc.game);
  for (let i = 0; i < here.cr_n; i++) if (drinker_beside(sc, here, i, x, y) === 1) return 1;
  return 0;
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
  const small = stone_body(sc.pz, sc.lv, sc.game.cell, feature_i) === 1 ? art.small_b : art.small;
  if (charged) return small.charged[sc.motion ? Math.floor(sc.now / PIECE_CHARGED_MS) % 2 : 0];
  if (stone_warm(sc.lv, pieces, { slot: feature_i, id: sc.lv.feat_id[feature_i], cave: 0 }, turn) === 0) return small.plain;
  if (!sc.motion) return small.still;
  return small.warm[pieces.wseen[feature_i] !== turn ? Math.floor((sc.now * PIECE_BLINK_PER_5S) / 5000) % 2 : 0];
}

// The table the piece at `feature_i` is drawn through: `table` (the layer's own: the stones take the field stones' one, `light.prop`, the
// cups and marks the painted art's, `light.art`) unless the storm or the fog takes its tile.
export function piece_lit(sc, port, feature_i, table) {
  return wl_sprite_table(sc.wl, sc.lv.feat_x[feature_i] + APRON, sc.lv.feat_y[feature_i] + APRON, port.x, table);
}

// A picture with its corner at `at` ({ x, y }) of the world picture, through the light table (null: none).
function pic_draw(port, at, pic, lut) {
  port_blit(port, at.x + pic.dx, at.y + pic.dy, pic, lut);
}

// The ground shadow under a field stone at `at` ({ x, y }), before the stone: its own colour laid over the ground at two strengths (the
// ground's number becomes the blend's nearest, art.shadow.blend); the day's tables and the night's are the same.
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
  port.pixels[view_y * VIEW_W + view_x] = veil_pixel(sc.veil, at.look, at.x, at.y, colour);
}

// Is the grass clump drawn over this creature: only over a Wickle drawn in tall grass (`lean.sink` is hers alone, `lean.grass` her tile's
// grass) who keeps still or sleeps there; while she walks in it (drawn WICKLE_GRASS_DROP lower) there is none.
function clump_shown(sc, lean) {
  const art = sc.pieces_art;
  if (art === null || art === undefined || !art.grass_clump || lean.sink === 0 || lean.grass === 0) return false;
  return lean.asleep === 1 || lean.y !== WICKLE_GRASS_DROP;
}

const WICKLE_LEAN_LEFT = 4;   // her picture's place in her row while her sway leans left (data/sway.mjs SWAY_FRAME); the next leans right

// The grass clump over a Wickle who keeps still or sleeps in tall grass, after her: its left column on column WICKLE_CLUMP_X of her 32 px
// picture, its foot on row WICKLE_CLUMP_FOOT of it, WICKLE_CLUMP_SLEEP_DY lower when she sleeps, mirrored with her; every colour lit as
// the ground under her is, by its own number. `lean.top` is where her picture's top row is drawn. Nothing when the art has no clump.
// In the two leaning beats of her sway (her walk-left picture, then her walk-right: pose.idle past her idles) it goes 1 px her way.
export function wickle_clump_draw(port, sc, pose, lean) {
  if (!clump_shown(sc, lean)) return;
  const flip = pose.face < 0, clump = sc.pieces_art.grass_clump;
  const way = pose.idle < WICKLE_LEAN_LEFT ? 0 : pose.idle === WICKLE_LEAN_LEFT ? -1 : 1;
  const left = pose.x + PAWN_DX + pose.dx + lean.x + (flip ? PAWN_SIZE - WICKLE_CLUMP_X - WICKLE_CLUMP_W - way : WICKLE_CLUMP_X + way);
  const y = lean.top - lean.y + WICKLE_CLUMP_FOOT + 1 - WICKLE_CLUMP_H + lean.asleep * WICKLE_CLUMP_SLEEP_DY;
  const at = { x: 0, y, look: ground_tint(sc, port) };
  for (let j = 0; j < WICKLE_CLUMP_H; j++, at.y++) {
    for (let i = 0; i < WICKLE_CLUMP_W; i++) {   // i: the column drawn; mirrored, it reads the picture's other end
      at.x = left + i;
      clump_pixel(port, sc, at, clump.pixels[j * WICKLE_CLUMP_W + (flip ? WICKLE_CLUMP_W - 1 - i : i)]);
    }
  }
}

// A ground shadow picture (with its `blend` tables) laid with its top left at (x, y) of the world: each pixel's strength (1 or 2) picks the
// blend table (the pack holds the day's pair and the night's pair, `lut` null picks the day's).
export function shadow_lay(port, shadow, x, y, lut) {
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
  if (sc.lv.feat_kind[feature_i] === FEAT_CUP) {
    const cup = cup_full(sc.lv, game_here(sc.game).piece, feature_i) ? art.cup_full : art.cup_empty;
    pic_draw(port, at, cup, piece_lit(sc, port, feature_i, sc.light.art));
    return;
  }
  const lut = piece_lit(sc, port, feature_i, sc.light.prop);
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
  const lut = piece_lit(sc, port, feature_i, sc.light.art);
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

export const FRINGE_PAWN = 0;      // the fringe of the pawn, on his tile
export const FRINGE_PARTNER = 1;   // the fringe of her partner, on her tile

// The reed fringe over him or over her while she hides him (art's signed picture, assets/pieces/reed-fringe.png): `who` (FRINGE_PAWN or
// FRINGE_PARTNER) has his or her 32 px picture's top left at (left, top). Its centre is under the picture, its last row one pixel below
// the feet. It is drawn as a reed is, through the table of the tile they stand on (day, dusk, night, rain), where the lamp sees it.
export function fringe_draw(port, sc, left, top, who) {
  const fringe = sc.pieces_art ? sc.pieces_art.reed_fringe : null, place = game_here(sc.game);
  const tx = (who === FRINGE_PAWN ? sc.game.x : place.pt_x) + APRON, ty = (who === FRINGE_PAWN ? sc.game.y : place.pt_y) + APRON;
  if (!fringe || tile_seen(sc, tx, ty) === 0) return;
  const lut = wl_sprite_table(sc.wl, tx, ty, port.x, sc.light.prop);
  port_blit(port, left - ((fringe.width - PAWN_SIZE) >> 1), top + PAWN_SIZE + 1 - fringe.height, fringe, lut);
}
