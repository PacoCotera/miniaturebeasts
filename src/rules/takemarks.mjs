// Where the field lays its take marks (the reference's draw, :5797-5812): the bolt over each charged stone on a tile he has seen, the
// glint on each unread strike mark a press could read now, and, once the place is explored, the glint on each stone with something to take
// and each full cup that is in sight and can be reached. A cave's pieces carry none. Reads the game; the record is the caller's, filled
// again for each picture's status (render/takemarks.mjs draws from it).
import { FEAT_MAX } from '../data/walk.mjs';
import { GROUND_CAVE, FEAT_SLAB, WORLD_POD_MAX } from '../data/hold.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK, PIECE_TUFT_MAX } from '../data/pieces.mjs';
import { TAKE_BOLT, TAKE_GLINT, TAKE_GLINT_MARK } from '../data/look.mjs';
import { game_here } from '../state/game.mjs';
import { stone_charge, stone_warm, cup_full } from '../state/pieces.mjs';
import { seen_is_seen } from './seen.mjs';
import { finds_reachable_near } from './finds.mjs';
import { marks_check_a } from './marks.mjs';
import { left_sees } from './left.mjs';

// One entry for each thing that carries a mark: the tile it stands on, and the marks it carries (TAKE_ bits). The pieces of the level's
// list come first, then the pods and the tufts lying in the place.
export function takemarks_new() {
  const room = FEAT_MAX + WORLD_POD_MAX + PIECE_TUFT_MAX;
  return { count: 0, x: new Uint8Array(room), y: new Uint8Array(room), bits: new Uint8Array(room) };
}

// Adds the thing at tile (x, y) with its marks.
function take_add(out, x, y, bits) {
  out.x[out.count] = x;
  out.y[out.count] = y;
  out.bits[out.count] = bits;
  out.count += 1;
}

// Something on the stone at `feature` to take: a storm charge, or warmth this turn.
function stone_takeable(game, lv, feature) {
  const piece = game_here(game).piece;
  if (stone_charge(lv, piece, feature) > 0) return 1;
  return stone_warm(lv, piece, { slot: feature, id: lv.feat_id[feature], cave: 0 }, game.trip.turn) === 1 ? 1 : 0;
}

// The marks of a stone: its bolt when it holds a storm charge, its glint when it has something to take.
function stone_bits(game, lv, feature, explored) {
  const bolt = stone_charge(lv, game_here(game).piece, feature) > 0 ? TAKE_BOLT : 0;
  return bolt | (explored === 1 && stone_takeable(game, lv, feature) === 1 ? TAKE_GLINT : 0);
}

// The marks of the piece at `feature`: a strike mark's glint while a press could read it, a stone's, a cup's glint when the place is
// explored and ground to reach it lies beside it.
function piece_bits(game, lv, feature, explored) {
  const kind = lv.feat_kind[feature];
  if (kind === FEAT_MARK) return marks_check_a(game, lv, feature) > 0 ? TAKE_GLINT_MARK : 0;
  const reach = finds_reachable_near(lv, lv.feat_x[feature], lv.feat_y[feature]) === 1;
  if (kind === FEAT_STONE) return stone_bits(game, lv, feature, explored) & (reach ? TAKE_BOLT | TAKE_GLINT : TAKE_BOLT);
  return explored === 1 && reach && cup_full(lv, game_here(game).piece, feature) ? TAKE_GLINT : 0;
}

// The glint on what a slab left on its tile, once the place is explored (the reference's `slab` find).
function slab_glint(out, game, lv, feature) {
  if (game_here(game).slab.left[feature] > 0 && left_sees(game, lv, lv.feat_x[feature], lv.feat_y[feature])) {
    take_add(out, lv.feat_x[feature], lv.feat_y[feature], TAKE_GLINT);
  }
}

// The glints on the pods and the tufts lying in sight, once the place is explored (the reference's `pod` and `tuft` finds).
function lying_glints(out, game, lv) {
  const here = game_here(game);
  const pod = here.pod;
  const piece = here.piece;
  for (let i = 0; i < pod.count; i++) {
    if (pod.hid[i] === 0 && left_sees(game, lv, pod.x[i], pod.y[i])) take_add(out, pod.x[i], pod.y[i], TAKE_GLINT);
  }
  for (let i = 0; i < piece.tuft_n; i++) {
    if (left_sees(game, lv, piece.tuft_x[i], piece.tuft_y[i])) take_add(out, piece.tuft_x[i], piece.tuft_y[i], TAKE_GLINT);
  }
}

// The marks of a stone, a cup or a strike mark at `feature` when its tile is in sight.
function piece_marks(out, game, lv, feature, explored) {
  if (seen_is_seen(game, lv, lv.feat_x[feature], lv.feat_y[feature]) === 0) return;
  const bits = piece_bits(game, lv, feature, explored);
  if (bits !== 0) take_add(out, lv.feat_x[feature], lv.feat_y[feature], bits);
}

// out: the record of takemarks_new, filled again for the place in play.
export function takemarks_fill(out, game, lv) {
  out.count = 0;
  if (lv.ground === GROUND_CAVE) return;
  const explored = game_here(game).walked;
  for (let feature = 0; feature < lv.feat_n; feature++) {
    const kind = lv.feat_kind[feature];
    if (kind === FEAT_SLAB) {
      if (explored === 1) slab_glint(out, game, lv, feature);
    } else if (kind === FEAT_STONE || kind === FEAT_CUP || kind === FEAT_MARK) piece_marks(out, game, lv, feature, explored);
  }
  if (explored === 1) lying_glints(out, game, lv);
}
