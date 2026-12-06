// Where the field lays its take marks (the reference's draw, :5797-5812): the bolt over each charged stone on a tile he has seen, the
// glint on each unread strike mark a press could read now, and, once the place is explored, the glint on each stone with something to take
// and each full cup that is in sight and can be reached. A cave's pieces carry none. Reads the game; the record is the caller's, filled
// again for each picture's status (render/takemarks.mjs draws from it).
import { FEAT_MAX } from '../data/walk.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK } from '../data/pieces.mjs';
import { TAKE_BOLT, TAKE_GLINT, TAKE_GLINT_MARK } from '../data/look.mjs';
import { game_here } from '../state/game.mjs';
import { stone_charge, stone_warm, cup_full } from '../state/pieces.mjs';
import { seen_is_seen } from './seen.mjs';
import { finds_reachable_near } from './finds.mjs';
import { marks_check_a } from './marks.mjs';

// One entry for each piece of the level's list that carries a mark: its place in the list, and the marks it carries (TAKE_ bits).
export function takemarks_new() {
  return { count: 0, slot: new Uint8Array(FEAT_MAX), bits: new Uint8Array(FEAT_MAX) };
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

// out: the record of takemarks_new, filled again for the place in play.
export function takemarks_fill(out, game, lv) {
  out.count = 0;
  if (lv.ground === GROUND_CAVE) return;
  const explored = game_here(game).walked;
  for (let feature = 0; feature < lv.feat_n; feature++) {
    const kind = lv.feat_kind[feature];
    if (kind !== FEAT_STONE && kind !== FEAT_CUP && kind !== FEAT_MARK) continue;
    const bits = seen_is_seen(game, lv, lv.feat_x[feature], lv.feat_y[feature]) === 1 ? piece_bits(game, lv, feature, explored) : 0;
    if (bits === 0) continue;
    out.slot[out.count] = feature;
    out.bits[out.count] = bits;
    out.count += 1;
  }
}
