// The world view: one 450 x 532 picture of palette numbers, written from the baked place. Our own blitter, no LVGL call: LVGL shows the
// picture (ui/). Order, as the reference draws a baked place by day: the ground (with its decals) cut at the camera, the veil over it,
// the props, the bare bushes and the pawn sorted by their feet, then the crowns over everything, dithered away in a disc round the pawn,
// then a bush with fruit on top of them, and the marks round the faced bush. What stands on a veiled tile is not drawn. Index 0 in a
// sprite is "nothing". Whole numbers only.
import {
  VIEW_W, VIEW_H, TILE, APRON, FEAT_MAX,
  PAWN_DX, PAWN_DY, PAWN_SORT, PAWN_SIZE, DIR_RIGHT,
  BUSH_W, BUSH_H, BUSH_SORT, FRUIT_W, FRUIT_H, FRUIT_DX, FRUIT_DY, FRUIT_GROUND_DX, FRUIT_GROUND_DY, FRUIT_GROUND_SORT, FEAT_BUSH,
} from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { cut_set } from './cut-set.mjs';
import { pawn_step_frame, pawn_frame } from './pawnslide.mjs';
import {
  CREATURE_SORT, CREATURE_SIZE, FAM_REEDS,
  CREATURE_IDLE_FRAMES, creature_row_get, CREATURE_ROW_FIRST, CREATURE_ROW_FRAMES, CREATURE_ROW_HOP, CR_MAX,
} from '../data/creatures.mjs';
import { SPRITE_NO_CROWN, SPRITE_FLAG_STAND } from '../data/tileset.mjs';
import { wild_pose, fx_bump_dx } from './fx.mjs';
import { wild_marks_draw } from './wild-marks.mjs';
import { holes_draw } from './holes.mjs';
import { soil_of, way_pull } from './dig.mjs';
import { ember_pick, ember_blit, ember_partner, creature_lut, light_is_night } from './ember.mjs';
import { ground_draw } from './ground.mjs';
import { world_ground_draw, neighbour_tint, clump_ink, reed_on_edge, lamp_ink } from './world-ground.mjs';
import { wayups_draw } from './wayup.mjs';
import { pic_of, port_blit, canvas_new, spr_of, blit_rle, cut_new } from './blit.mjs';
import { order_sort } from './order.mjs';
import { veil_apply, veil_hidden, tile_seen, find_seen, put_seen, creature_seen } from './veil.mjs';
import { light_lamp, light_hero, lamp_for } from './light.mjs';
import { FEAT_SLAB, SLAB_SORT, FRUIT_PLACE_MAX } from '../data/hold.mjs';
import { slab_draw, slab_shadow_draw, pod_draw } from './slabs.mjs';
import { slab_x_now, slab_y_now } from '../state/hold.mjs';
import { slab_left_at, slab_slide_at } from './slabslide.mjs';
import { wl_sprite_table, rain_draw, puffs_draw, strike_over } from './weather.mjs';
import { piece_shown, piece_takeable, pawn_in_front, piece_draw, mark_draw, paw_draw, tuft_draw, peplos_shadow_draw } from './pieces.mjs';
import { piece_seen, wickle_clump_draw, fringe_draw, FRINGE_PAWN, FRINGE_PARTNER } from './pieces.mjs';
import { take_draw } from './takemarks.mjs';
import { cassette_extra, cassette_draw } from './cassette-piece.mjs';
import { CASSETTE_MAX } from '../data/cassette.mjs';
import { reeds_place, reed_sort_over, reed_touches, head_sort, picture_on } from './reeds-clear.mjs';
import { ring_draw } from './ring.mjs';
import { brackets_draw } from './brackets.mjs';
import { walk_frame_of } from './wild-motion.mjs';
import { wild_beats } from './wild-beat.mjs';
import { partner_drawn, partner_drop, pair_hidden, partner_in_pack, partner_pose, partner_frame, partner_lift } from './partner.mjs';
import { partner_tile, partner_flip, TILE_X, TILE_Y, TILE_STEPS, TILE_WALKS, POSE_IDLE } from './partner.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK, PIECE_TUFT_MAX } from '../data/pieces.mjs';
import { PIECE_STONE_SORT, PIECE_TUFT_SORT } from '../data/look.mjs';
import { tdig_grit_of, gaps_add, gap_draw } from './tuikis-dig.mjs';
import { pools_find, pool_draw, pool_rim } from './pool.mjs';
import { GAP_MAX } from '../data/dig-spot.mjs';
import { pose_or, curl_art, drink_lean, ghost_draw, sunk_height, sunk_by } from './creaturepose.mjs';

// A sprite of the tile set, its anchor on `at`, through `ink` = { lut, cut, light } (blit.mjs canvas_new; each may be null).
function set_sprite_blit(port, set, kind, at, ink) {
  const spr = spr_of(set, kind);
  const canvas = canvas_new(port.pixels, VIEW_W, ink.lut, ink.cut, ink.light);
  if (ink.lamp) canvas.lamp = lamp_for(ink.lamp, port, at, spr);
  blit_rle(canvas, at.x - spr.ax - port.x, at.y - spr.ay - port.y, spr);
}

// The picture of bush `slot`: full or bare, plain or the mirrored copy the page chose for its id.
function bush_picture(art, lv, game, slot) {
  const mirrored = art.bush_mirror[lv.feat_id[slot]];
  if (game_here(game).bare[slot]) return mirrored ? art.bush_bare_m : art.bush_bare;
  return mirrored ? art.bush_full_m : art.bush_full;
}

function bush_draw(port, art, sc, slot, lut) {
  // the page's: its foot (the file's bottom centre, 16 - w / 2 of 32) on the tile's middle, so an odd width stands a pixel right
  // of (TILE - w) / 2
  const x = (sc.lv.feat_x[slot] + APRON) * TILE + (TILE >> 1) - (BUSH_W >> 1);
  const y = (sc.lv.feat_y[slot] + APRON) * TILE + (TILE - BUSH_H);
  port_blit(port, x, y, pic_of(bush_picture(art, sc.lv, sc.game, slot), BUSH_W, BUSH_H, false), lut);
}

function bush_seen(sc, slot) {
  return find_seen(sc, sc.lv.feat_x[slot] + APRON, sc.lv.feat_y[slot] + APRON);
}

// The table a thing on tile (tx, ty) is drawn through: the layer's own unless the storm or the fog takes the tile.
function lit(sc, port, tx, ty, base) {
  return wl_sprite_table(sc.wl, tx, ty, port.x, base);
}

// The pawn, and the fruit over its head while one is carried. The pawn has his own table (light_hero); the fruit keeps the light's.
function pawn_draw(port, art, sc) {
  const game = sc.game;
  const bx = sc.fx.pl.x + way_pull(game, sc.fx.pl.x, sc.fx.pl.y) + PAWN_DX + fx_bump_dx(sc.fx, sc.now);
  const by = sc.fx.pl.y + PAWN_DY;
  const pawn = art.pawn[pawn_frame(game.facing, sc.walk, pawn_step_frame(sc.fx.pl, sc.now, sc.motion))];
  port_blit(port, bx, by, pic_of(pawn, PAWN_SIZE, PAWN_SIZE, game.facing === DIR_RIGHT), light_hero(sc.light, art.palette));
  if (game.carry) port_blit(port, bx + FRUIT_DX, by + FRUIT_DY, pic_of(art.fruit, FRUIT_W, FRUIT_H, false), sc.light.pawn);
  if (pair_hidden(game, sc.lv) === 1) fringe_draw(port, sc, bx, by, FRINGE_PAWN);   // she hides him
}

// A wild creature is drawn like the pawn when the lamp reaches it (by day always), centred on its tile, turned left if it faces left.
const CREATURE_SLOT = -2;   // the extra list's code for creature i is CREATURE_SLOT - i (-1 is the pawn)
const grit_at = { x: 0, y: 0 };   // where the grit of a dig is drawn

// The grit under a Tuikis's dig at `at` (render/tuikis-dig.mjs), through the land's light where she stands.
function grit_draw(port, art, sc, pose, at) {
  const grit = tdig_grit_of(art, pose);
  const tile = { x: Math.floor(pose.x / TILE), y: Math.floor(pose.y / TILE) };
  if (grit !== null) port_blit(port, at.x, at.y, grit, lit(sc, port, tile.x, tile.y, sc.light.ground));
}

// A wild one as the reference draws it (render/fx.mjs wild_pose): step frame, bob, jiggle, the curled sleeper; marks: wild-marks.mjs.
// A plain Loika is drawn from her game frames instead (idle four, walk six, sleep four, eat, alert, shake).
function creature_draw(port, art, sc, i) {
  const pl = game_here(sc.game), pose = wild_pose(sc.fx, sc.game, i, sc.now, sc.motion);
  const rows = art.creature_rows, kind = pl.cr_sp[i], lean = drink_lean(sc.lv, pl, i, pose);   // a drinker is drawn toward her cup
  ghost_draw(port, art, sc, i, pose);   // the fruit an Azkon eats stays drawn until her bite
  const saddled = ((sc.fx.saddled >> i) & 1) === 1;
  const has_step = creature_row_get(rows, kind, CREATURE_ROW_FRAMES) >= 2;   // the Loika's ten frames hold her walk
  const stepping = pose.step === 1 && has_step ? 1 : 0;
  const lift = (1 - pose.game) * stepping * creature_row_get(rows, kind, CREATURE_ROW_HOP);   // her game frames lift their own feet
  const by = pose.y + PAWN_DY + (pose.step >= 0 && has_step ? 0 : pose.dy) - lift + lean.y;
  const at = creature_row_get(rows, kind, CREATURE_ROW_FIRST) + (pose.game === 1 ? pose.at : stepping);
  const idle = saddled ? art.creature_saddled[stepping] : art.creature_frames[at];
  const frame = pose.pic >= 0 ? art.creature_beats[pose.pic] : idle;
  const shown = pose.asleep === 1 ? curl_art(art, kind, saddled)[pose.curl] : pose_or(art, pose, frame, kind);
  const picture = pic_of(shown, CREATURE_SIZE, sunk_height(shown, CREATURE_SIZE, lean), pose.face < 0);
  peplos_shadow_draw(port, art, sc, pose);
  grit_at.x = pose.x + PAWN_DX + pose.dx + lean.x;
  grit_at.y = by;
  grit_draw(port, art, sc, pose, grit_at);
  const ember = ember_pick(art, sc, i, picture);   // a glowing Tuikis's tail ember, over her
  port_blit(port, pose.x + PAWN_DX + pose.dx + lean.x, by, picture, creature_lut(art, sc.light, kind));
  ember_blit(port, pose.x + PAWN_DX + pose.dx + lean.x, by, ember);
  if (pose.dig > 0) port_blit(port, pose.x + PAWN_DX + pose.dx + lean.x, by, soil_of(art, pose), creature_lut(art, sc.light, kind));
  lean.top = by; wickle_clump_draw(port, sc, pose, lean);   // over a Wickle who keeps still in tall grass
  sc.rest = pose.rest; sc.sunk = lean.sink * lean.y;   // her dash is over: no speed lines; the pips hang from her tile's foot, not sunk
  wild_marks_draw(port, sc, i, pose.x + PAWN_DX + lean.x, pose.y + PAWN_DY + lean.y);
}

// Her partner on her tile, never tweened: waiting, she curls at night and by day watches, turned to him; at heel she steps.
function partner_draw(port, art, sc) {
  const kind = sc.game.dock.mibi_sp[sc.game.partner], frames = creature_row_get(art.creature_rows, kind, CREATURE_ROW_FRAMES);
  if (partner_in_pack(frames) === 0) return;
  const pose = partner_pose(sc.game, light_is_night(sc.light), sc.lee, sc.now);
  const tile = partner_tile(sc), walks = tile[TILE_STEPS] === 1 && pose === POSE_IDLE && frames >= 2;
  const beat = walks ? walk_frame_of(kind, sc.now, -1) : wild_beats(sc.game.partner, sc.now) % CREATURE_IDLE_FRAMES;   // as a wild one's
  const beats = pose === POSE_IDLE && sc.motion !== 0 && tile[TILE_WALKS] === 0;   // not on her walk to the bank: that keeps its frames
  const pick = beats ? beat : Number(walks) * CREATURE_IDLE_FRAMES;   // less motion: her first frame
  const idle = art.creature_frames[creature_row_get(art.creature_rows, kind, CREATURE_ROW_FIRST) + pick];
  const frame = partner_frame(pose, art, idle, sc), at = { x: (tile[TILE_X] + APRON) * TILE, y: (tile[TILE_Y] + APRON) * TILE };
  const shown = at.x + way_pull(sc.game, at.x, at.y) + PAWN_DX, drop = partner_drop(sc.game, sc.lv);
  const top = at.y + PAWN_DY + drop - partner_lift(pose, sc), flip = partner_flip(sc.game, tile, pose);
  const picture = pic_of(frame, CREATURE_SIZE, drop === 0 ? CREATURE_SIZE : sunk_by(frame, CREATURE_SIZE, drop), flip);
  port_blit(port, shown, top, picture, creature_lut(art, sc.light, kind));
  ember_blit(port, shown, top, ember_partner(art, sc.light, kind, picture));
  if (drop !== 0) fringe_draw(port, sc, shown, at.y + PAWN_DY, FRINGE_PARTNER);   // and her too
}

// The extra items drawn among the props: the pawn, the wild Loikas in sight, the bare bushes in sight, the slabs. A slot is a bush's or a
// slab's number in the place's list, or -1 for the pawn, or CREATURE_SLOT - i for creature i. At most the pawn, every creature and one item
// for each of the place's slots.
const FRUIT_SLOT = -2 - CR_MAX;   // the extra list's code for fruit i on the ground is FRUIT_SLOT - i, below every creature's
const TUFT_SLOT = FRUIT_SLOT - FRUIT_PLACE_MAX;   // tuft i is TUFT_SLOT - i, below every fruit's
const CASSETTE_SLOT = TUFT_SLOT - PIECE_TUFT_MAX;   // cassette k is CASSETTE_SLOT - k, below every tuft's
const PARTNER_SLOT = CASSETTE_SLOT - CASSETTE_MAX;   // her partner, below every cassette's
const GAP_SLOT = PARTNER_SLOT - 1;   // the rocks of gap k: the back one GAP_SLOT - 2k, the front one GAP_SLOT - 2k - 1, below her partner's
const EXTRA_MAX = 2 + CR_MAX + FEAT_MAX + FRUIT_PLACE_MAX + PIECE_TUFT_MAX + CASSETTE_MAX + 2 * GAP_MAX;
const extra = { count: 0, next: 0, sort: new Int16Array(EXTRA_MAX), slot: new Int16Array(EXTRA_MAX), order: new Int16Array(EXTRA_MAX) };

function extra_add(sort, slot) {
  extra.sort[extra.count] = sort;
  extra.slot[extra.count] = slot;
  extra.count += 1;
}

// The gap rock of the list's offset `code`, through the land's light at her spot (render/tuikis-dig.mjs).
function gap_rock_draw(port, art, sc, code) {
  const k = code >> 1;
  const look = {
    lut: lit(sc, port, sc.lv.dgap_x[k] + APRON, sc.lv.dgap_y[k] + APRON, sc.light.ground),
    rim: pool_rim((sc.lv.dgap_x[k] + APRON) * TILE + (TILE >> 1), (sc.lv.dgap_y[k] + APRON + 1) * TILE),   // in her pool, once more
  };
  gap_draw(port, art, sc.lv, code, look);
}

// What stands below the cassettes in the extra list: her partner, or a gap rock (codes from GAP_SLOT down).
function below_draw(port, art, sc, slot) {
  if (slot <= GAP_SLOT) gap_rock_draw(port, art, sc, GAP_SLOT - slot);
  else partner_draw(port, art, sc);
}

// The bare bushes in sight, then the slabs where they lie now, after the bushes as the page pushes them.
function extra_feats(sc) {
  const lv = sc.lv;
  for (let feature_i = 0; feature_i < lv.feat_n; feature_i++) {
    if (lv.feat_kind[feature_i] === FEAT_BUSH && game_here(sc.game).bare[feature_i] && bush_seen(sc, feature_i))
      extra_add(lv.feat_y[feature_i] * TILE + BUSH_SORT, feature_i);
  }
  for (let feature_i = 0; feature_i < lv.feat_n; feature_i++) {
    if (lv.feat_kind[feature_i] !== FEAT_SLAB) continue;
    const x = slab_x_now(game_here(sc.game).slab, feature_i, lv.feat_x[feature_i]);
    const y = slab_y_now(game_here(sc.game).slab, feature_i, lv.feat_y[feature_i]);
    if (!find_seen(sc, x + APRON, y + APRON)) continue;
    const at = { x: 0, y: y * TILE + APRON * TILE };   // by its drawn foot while it glides
    slab_slide_at(sc.fx.glide, feature_i, sc.now, at);
    extra_add(at.y - APRON * TILE + SLAB_SORT, feature_i);
  }
}

// Is the piece at `feature_i` one to draw now, of the kind asked (a strike mark with `marks` 1, else a stone or a cup): shown by the
// place and standing on a tile in sight.
function piece_in_sight(sc, feature_i, marks) {
  const k = sc.lv.feat_kind[feature_i];
  if (marks === 1 ? k !== FEAT_MARK : k !== FEAT_STONE && k !== FEAT_CUP) return 0;
  return piece_shown(sc, feature_i) === 1 && piece_seen(sc, feature_i) === 1 ? 1 : 0;
}

// Stones and cups with nothing to take, or with the pawn in front, stand among the props (the rest over the crowns); then the tufts and
// the cassettes, each over the reeds that touch its tile.
function extra_pieces(sc, world, set) {
  if (sc.pieces_art === null || sc.pieces_art === undefined) return;
  for (let feature_i = 0; feature_i < sc.lv.feat_n; feature_i++) {
    if (piece_in_sight(sc, feature_i, 0) === 1 && (piece_takeable(sc, feature_i) === 0 || pawn_in_front(sc, feature_i) === 1))
      extra_add(sc.lv.feat_y[feature_i] * TILE + PIECE_STONE_SORT, feature_i);
  }
  const pieces = game_here(sc.game).piece;
  for (let i = 0; i < pieces.tuft_n; i++) {
    const x = pieces.tuft_x[i], y = pieces.tuft_y[i], sort = reed_sort_over(world, set, x, y, y * TILE + PIECE_TUFT_SORT);
    if (find_seen(sc, x + APRON, y + APRON)) extra_add(sort, TUFT_SLOT - i);
  }
  const first = extra.count, cassettes = sc.game.cassette;
  cassette_extra(sc, CASSETTE_SLOT, extra_add, find_seen);
  for (let i = first; i < extra.count; i++) {
    const k = CASSETTE_SLOT - extra.slot[i];
    extra.sort[i] = reed_sort_over(world, set, cassettes.x[k], cassettes.y[k], extra.sort[i]);
  }
}

// The strike marks and her prints, ground decals: after the ground and its light, before every sprite.
function marks_draw(port, art, sc, world, set) {
  holes_draw(port, art, sc, find_seen);   // and the ways she dug
  if (sc.pieces_art === null || sc.pieces_art === undefined) return;
  for (let feature_i = 0; feature_i < sc.lv.feat_n; feature_i++) {
    if (piece_in_sight(sc, feature_i, 1) === 1) mark_draw(port, sc.pieces_art, sc, feature_i);
  }
  paws_draw(port, sc, world, set, 0);
}

// Is the print on tile (x, y) under the drawn picture of the pawn, of a wild one or of her partner?
function paw_under(sc, x, y) {
  const here = game_here(sc.game), pawn = sc.fx.pl;
  if (picture_on(pawn.x + PAWN_DX, pawn.y + PAWN_DY, x, y) === 1) return 1;
  for (let i = 0; i < here.cr_n; i++) if (here.cr_hide[i] === 0 && here.cr_x[i] === x && here.cr_y[i] === y) return 1;
  return partner_drawn(sc.game) === 1 && here.pt_x === x && here.pt_y === y ? 1 : 0;
}

// Her prints, those where a reed's picture touches the tile (over 1) or the others (over 0): the first are drawn after the props, over the
// reeds (world_draw), the others before every sprite (marks_draw). A print under him, a wild one or her partner is always of the others.
function paws_draw(port, sc, world, set, over) {
  if (sc.pieces_art === null || sc.pieces_art === undefined) return;
  for (let k = 0; k < sc.st.paw_n; k++) {
    const x = sc.st.paw_x[k], y = sc.st.paw_y[k];
    const lifted = reed_touches(world, set, x, y) === 1 && paw_under(sc, x, y) === 0 ? 1 : 0;
    if (find_seen(sc, x + APRON, y + APRON) === 1 && lifted === over) paw_draw(port, sc.pieces_art, sc, k);
  }
}

// Called when the place in play is opened, after world_fill (render/reeds-clear.mjs).
export function reeds_open(world, set, lv, game) {
  reeds_place(world, set, lv, game, FAM_REEDS);
}

// The cups that are full and the stones that hold a storm charge, over the crowns with the bushes that have fruit.
function over_pieces(port, sc) {
  if (sc.pieces_art === null || sc.pieces_art === undefined) return;
  for (let feature_i = 0; feature_i < sc.lv.feat_n; feature_i++) {
    if (piece_in_sight(sc, feature_i, 0) === 1 && piece_takeable(sc, feature_i) === 1 && pawn_in_front(sc, feature_i) === 0)
      piece_draw(port, sc.pieces_art, sc, feature_i);
  }
}

// The fruit lying on the ground, after the slabs: a fruit he put down is drawn under the veil too (lamp permitting), one that fell only on
// a tile that is lifted. Its code is FRUIT_SLOT - its place in the list.
function extra_fruit(sc, world, set) {
  const fruit = game_here(sc.game).fruit;
  for (let i = 0; i < fruit.count; i++) {
    const sees = fruit.put[i] === 1 ? put_seen(sc, fruit.x[i] + APRON, fruit.y[i] + APRON)
      : find_seen(sc, fruit.x[i] + APRON, fruit.y[i] + APRON);
    if (sees) extra_add(reed_sort_over(world, set, fruit.x[i], fruit.y[i], fruit.y[i] * TILE + FRUIT_GROUND_SORT), FRUIT_SLOT - i);
  }
}

// The list of extras of this frame, in the order of their feet. The pawn, a wild one or her partner whose head a reed drawn after her
// would cover is drawn after that reed (reeds-clear.mjs head_sort); fruit lying where a reed touches is drawn over it.
function extra_fill(sc, world, set) {
  const here = game_here(sc.game);
  extra.count = 0;
  extra.next = 0;
  const pawn = sc.fx.pl, tile = partner_tile(sc);   // sorted by his drawn feet while he slides
  extra_add(head_sort(world, set, pawn.x + PAWN_DX, pawn.y + PAWN_DY, pawn.y - APRON * TILE + PAWN_SORT), -1);
  // The wild Loikas, between the pawn and the bushes: on equal feet the page draws the bush, then her, then the pawn. Shown under
  // the veil too; at night only within the lamp. One in a hole (its hide counting down) is left out, as the page does.
  for (let i = 0; i < here.cr_n; i++) {
    if (here.cr_hide[i] !== 0 || !creature_seen(sc, here.cr_x[i], here.cr_y[i])) continue;
    const left = (here.cr_x[i] + APRON) * TILE + PAWN_DX, top = (here.cr_y[i] + APRON) * TILE + PAWN_DY;
    extra_add(head_sort(world, set, left, top, here.cr_y[i] * TILE + CREATURE_SORT), CREATURE_SLOT - i);
  }
  if (partner_drawn(sc.game) === 1 && creature_seen(sc, tile[TILE_X], tile[TILE_Y]) === 1) {   // beside the wild ones, by her feet
    const left = (tile[TILE_X] + APRON) * TILE + PAWN_DX, top = (tile[TILE_Y] + APRON) * TILE + PAWN_DY;
    extra_add(head_sort(world, set, left, top, tile[TILE_Y] * TILE + CREATURE_SORT), PARTNER_SLOT);
  }
  gaps_add(sc, find_seen, extra_add, GAP_SLOT, CREATURE_SORT);
  extra_feats(sc);
  extra_pieces(sc, world, set);
  extra_fruit(sc, world, set);
  for (let i = 0; i < extra.count; i++) extra.order[i] = i;
  order_sort(extra.order, extra.count, extra.sort, 1);   // equal feet: the bush before the pawn, as the page pushes them
}

function extra_draw(port, art, sc, slot) {
  const lv = sc.lv;
  if (slot === -1) pawn_draw(port, art, sc);
  else if (slot <= PARTNER_SLOT) below_draw(port, art, sc, slot);
  else if (slot <= CASSETTE_SLOT) cassette_draw(port, sc.pieces_art, sc, CASSETTE_SLOT - slot);
  else if (slot <= TUFT_SLOT) tuft_draw(port, sc.pieces_art, sc, TUFT_SLOT - slot);
  else if (slot <= FRUIT_SLOT) fruit_draw(port, art, sc, FRUIT_SLOT - slot);
  else if (slot <= CREATURE_SLOT) creature_draw(port, art, sc, CREATURE_SLOT - slot);
  else if (lv.feat_kind[slot] === FEAT_SLAB) slab_here_draw(port, sc, slot);
  else if (lv.feat_kind[slot] === FEAT_STONE || lv.feat_kind[slot] === FEAT_CUP) piece_draw(port, sc.pieces_art, sc, slot);
  else bush_draw(port, art, sc, slot, lit(sc, port, lv.feat_x[slot] + APRON, lv.feat_y[slot] + APRON, sc.light.art));
}

// Fruit i of the ground, with the fruit picture the game already has, through the find's light (the pods'): 10 px right and
// 14 px below its tile's corner.
function fruit_draw(port, art, sc, i) {
  const fruit = game_here(sc.game).fruit;
  const x = (fruit.x[i] + APRON) * TILE + FRUIT_GROUND_DX;
  const y = (fruit.y[i] + APRON) * TILE + FRUIT_GROUND_DY;
  port_blit(port, x, y, pic_of(art.fruit, FRUIT_W, FRUIT_H, false), lit(sc, port, fruit.x[i] + APRON, fruit.y[i] + APRON, sc.light.art));
}

// Pod i of the place's list through the light of its tile, when it lies on the tile a gliding slab has just left (`left` 1: drawn with
// the slab, under it) or not (`left` 0: over the crowns).
function pod_here_draw(port, sc, i, left) {
  const pod = game_here(sc.game).pod;
  if (slab_left_at(sc.fx.glide, pod.x[i], pod.y[i], sc.now) !== left) return;
  pod_draw(port, sc.hold_art, sc.game, i, lit(sc, port, pod.x[i] + APRON, pod.y[i] + APRON, sc.light.art));
}

// Slab `slot` of the place's list, where it lies now, or where it is drawn while it glides there, with its shadow. The pods on the tile it
// has left are drawn under it.
function slab_here_draw(port, sc, slot) {
  const x = slab_x_now(game_here(sc.game).slab, slot, sc.lv.feat_x[slot]);
  const y = slab_y_now(game_here(sc.game).slab, slot, sc.lv.feat_y[slot]);
  const at = { x: (x + APRON) * TILE, y: (y + APRON) * TILE }, pods = game_here(sc.game).pod;
  if (slab_slide_at(sc.fx.glide, slot, sc.now, at) === 1) {
    for (let i = 0; i < pods.count; i++) if (pods.hid[i] === 0) pod_here_draw(port, sc, i, 1);
  }
  const lut = lit(sc, port, x + APRON, y + APRON, sc.light.prop);
  slab_shadow_draw(port, sc.pieces_art, at.x, at.y, lut);
  slab_draw(port, sc.hold_art, at.x, at.y, lut);
}

// Draws the extras whose feet are at or above limit that are not yet drawn.
function extra_flush(port, art, sc, limit) {
  while (extra.next < extra.count && extra.sort[extra.order[extra.next]] <= limit) {
    extra_draw(port, art, sc, extra.slot[extra.order[extra.next]]);
    extra.next += 1;
  }
}

// Whether a prop on tile (tx, ty) is drawn: a tree's trunk or a reed (`lamped`) wherever the veil leaves its tile, any other only in sight.
function prop_shown(sc, lamped, tx, ty) {
  return (lamped ? veil_hidden(sc.veil, tx, ty) : !tile_seen(sc, tx, ty)) ? 0 : 1;
}

// Prop k of the list, when its tile is in sight. A tree's trunk and its crown are one object, one light.
function prop_draw(port, world, set, sc, k) {
  const tx = Math.floor(world.prop_x[k] / TILE), ty = Math.floor(world.prop_y[k] / TILE);
  const kind = world.prop_kind[k], tree = set.sprite_crown[kind] !== SPRITE_NO_CROWN;
  const reed = world.reed_fam >= 0 && set.sprite_fam[kind] === world.reed_fam;
  const lamped = tree || reed;   // drawn where any of its pixels lie in the lamp's round, and dark past it as the ground is
  if (!prop_shown(sc, lamped, tx, ty)) return;
  const at = { x: world.prop_x[k], y: world.prop_y[k] };
  const base = tree ? sc.light.trunk : sc.light.prop;
  const ink = clump_ink(sc, port, kind, lit(sc, port, tx, ty, base), reed ? reed_on_edge(sc, set, kind, at) : null);
  const rim = (set.sprite_flag[kind] & SPRITE_FLAG_STAND) !== 0 ? pool_rim(at.x, at.y) : null;
  if (rim !== null) ink.light = (x, y, colour) => rim[ink.lut === null ? colour : ink.lut[colour]];   // a low stone in her pool, once more
  if (lamped) lamp_ink(sc, ink, reed);
  set_sprite_blit(port, set, kind, at, ink);
}

// The props, the bare bushes and the pawn in the order of their feet. Extra items (the pawn, each bare bush in sight) draw before a prop
// whose foot is at or below theirs.
function sprites_draw(port, world, set, art, sc) {
  extra_fill(sc, world, set);
  for (let rank = 0; rank < world.prop_n; rank++) {
    const k = world.prop_order[rank];
    extra_flush(port, art, sc, world.prop_sort[k]);
    prop_draw(port, world, set, sc, k);
  }
  extra_flush(port, art, sc, 1 << 30);
}

const cut = cut_new(CR_MAX + 2);   // the pawn's dither disc; one more over each one under a crown, and over the pawn at night

// The crowns over everything, dithered away in the disc round the pawn.
function crowns_draw(port, world, set, sc) {
  for (let i = 0; i < world.crown_n; i++) {
    const tx = Math.floor(world.crown_x[i] / TILE);
    const ty = Math.floor(world.crown_y[i] / TILE);
    // the crowns, seen in the dark too: the reference tests the veil alone
    if (veil_hidden(sc.veil, tx, ty)) continue;
    const lut = lit(sc, port, tx, ty, sc.light.crown);
    const at = { x: world.crown_x[i], y: world.crown_y[i] };
    set_sprite_blit(port, set, world.crown_kind[i], at, { lut, cut, lamp: sc.light });
  }
}

// The bolts and glints on the pieces whose tile is in sight (the record is rules/takemarks.mjs's).
function takes_draw(port, art, sc) {
  const take = sc.st.take;
  for (let i = 0; i < take.count; i++) {
    if (find_seen(sc, take.x[i] + APRON, take.y[i] + APRON) === 1) take_draw(port, art, sc, i);
  }
}

// What lies over the crowns: the bushes with fruit, the pods, then the marks round the faced bush and the tile the check button acts on.
function over_draw(port, art, sc) {
  const lv = sc.lv;
  const game = sc.game;
  for (let feature_i = 0; feature_i < lv.feat_n; feature_i++) {
    if (lv.feat_kind[feature_i] === FEAT_BUSH && !game_here(game).bare[feature_i] && bush_seen(sc, feature_i))
      bush_draw(port, art, sc, feature_i, sc.light.art);
  }
  over_pieces(port, sc);
  // the pods lie over the crowns, after the bushes with fruit, as the page draws them
  for (let i = 0; i < game_here(game).pod.count; i++) {
    if (game_here(game).pod.hid[i] === 0 && find_seen(sc, game_here(game).pod.x[i] + APRON, game_here(game).pod.y[i] + APRON))
      pod_here_draw(port, sc, i, 0);
  }
  takes_draw(port, art, sc);
  if (sc.st.front >= 0) brackets_draw(port, lv.feat_x[sc.st.front], lv.feat_y[sc.st.front]);
  // a slab, a pod or a slab's leftovers the check button acts on
  if (sc.st.mark_x >= 0) brackets_draw(port, sc.st.mark_x, sc.st.mark_y);
}

// A place next door in the edge peek, its picture lying at (next.tx, next.ty) tiles from the explorer's place's picture and
// `next.lv` its level, seen by the port's camera of its own picture: the ground, the place's veil mask read there, the lamp, and
// its props and crowns on the tiles that are lifted, all lit as his own place is at that spot (the storm, the night, the fog's reach).
// No bush, creature or mark is drawn (the reference's window draws the ground and the props of a neighbour alone).
export function neighbour_draw(port, world, set, sc, next) {
  const light = sc.light;
  const { tx, ty } = next;
  const own = { x: port.x + tx * TILE, y: port.y + ty * TILE };   // the camera in his picture's pixels
  ground_draw(port, world.place, next.lv, set);
  wayups_draw(port, next.lv, sc, null);
  const look = neighbour_tint(sc, port, tx, ty);
  veil_apply(port, world, sc.veil, look, { at_x: tx, at_y: ty, wl: look.wl });
  light_lamp(port, light, (sc.game.x + APRON - tx) * TILE + (TILE >> 1), (sc.game.y + APRON - ty) * TILE + (TILE >> 1), sc.game);
  for (let rank = 0; rank < world.prop_n; rank++) {
    const k = world.prop_order[rank];
    const tree = set.sprite_crown[world.prop_kind[k]] !== SPRITE_NO_CROWN;
    const px = Math.floor(world.prop_x[k] / TILE) + tx, py = Math.floor(world.prop_y[k] / TILE) + ty;
    if (!prop_shown(sc, tree, px, py)) continue;
    const lut = lit(sc, own, px, py, tree ? light.trunk : light.prop);
    const at = { x: world.prop_x[k], y: world.prop_y[k] };
    set_sprite_blit(port, set, world.prop_kind[k], at, { lut, cut: null, lamp: tree ? light : null });
  }
  for (let i = 0; i < world.crown_n; i++) {
    const px = Math.floor(world.crown_x[i] / TILE) + tx, py = Math.floor(world.crown_y[i] / TILE) + ty;
    if (veil_hidden(sc.veil, px, py)) continue;
    const at = { x: world.crown_x[i], y: world.crown_y[i] };
    set_sprite_blit(port, set, world.crown_kind[i], at, { lut: lit(sc, own, px, py, light.crown), cut: null, lamp: light });
  }
}

// Draws the whole view. sc = { g, lv, st, veil }: the game record and the level (read only), the status record (the
// faced bush) and the veil's mask.
export function world_draw(port, world, set, art, sc) {
  const light = sc.light;
  world_ground_draw(port, world, set, sc);   // (first: it makes sc.wl, which cut_set reads)
  cut_set(cut, port, sc);
  light_lamp(port, light, cut.cx, cut.cy, sc.game);
  ring_draw(port, sc, cut.cx, cut.cy);
  marks_draw(port, art, sc, world, set);
  pools_find(sc, creature_seen);
  pool_draw(port);
  sprites_draw(port, world, set, art, sc);
  paws_draw(port, sc, world, set, 1);
  crowns_draw(port, world, set, sc);
  over_draw(port, art, sc);
  strike_over(port, sc);
  weather_over(port, sc);
}

// Over everything, in screen space: the rain, then the fog's puffs, as the page draws them last.
function weather_over(port, sc) {
  if (sc.wart === undefined || sc.wart === null) return;
  if (sc.wl.rain !== 0) rain_draw(port.pixels, sc.wart, sc.now, sc.motion);
  if (sc.wl.puffs !== 0) puffs_draw(port.pixels, sc.wart, sc.wl, { x: cut.cx - port.x, y: cut.cy - port.y }, sc);
}
