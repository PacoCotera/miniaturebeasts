// A quiet creature settles and glows (the reference's creatureTick idle branch, index.html f901589 :3747-3762 and :3770-3771, canSettle
// :3650-3653, warmStoneNear :3663). A kind whose SP_SETTLE says where it may settle (the Tuikis in a cave, the Wickle anywhere, the Peplos
// in fog, or at the dew at dawn) counts a quiet action each time he stands SETTLE_NEAR tiles off and does not walk, and the count
// starts over when he comes closer or walks; from SETTLE_STAYS_AT counts it stays put, and from SETTLE_GLOW_AT it glows, which
// rules/moment.mjs ends with its moment. A Tepor (SP_MOMENT warm) within a tile of a warm stone glows after WARM_GLOW_AT quiet actions
// in a row; his walking within WARM_WALK_NEAR tiles breaks them. A kind whose moment is calm or warm settles once a place an expedition
// (moment_taken); one that has itself settled does not glow again, a later one of the kind still does.
// The Tuikis also settles outside a cave within SETTLE_HOLE_REACH tiles of a free hole (rules/dive.mjs hole_nearest), and within a tile
// of her burrow, which her round gives her anywhere (rules/round.mjs).
// A Tuikis or a Peplos he has not met (not named) counts nothing: a settle that bonds no one would use up her one settle (settle_unmet).
// Not here, later: the partner's calm (one tile closer), the words of a settle.
// Writes only through state/ (game_cr_state, game_cr_calm, game_cr_warm).
import {
  ST_GLOW, NO_HOLE, SETTLE_NEAR, SETTLE_HOLE_REACH, SETTLE_STAYS_AT, SETTLE_GLOW_AT, WARM_STONE_REACH, WARM_WALK_NEAR,
  WARM_GLOW_AT, MOMENT_ACT_SETTLE, RT_DAWN,
} from '../data/creatures.mjs';
import { FEAT_STONE, FEAT_CUP } from '../data/pieces.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import {
  SP_SETTLE, SP_MOMENT, SETTLE_NONE, SETTLE_BURROW, SETTLE_ANY, SETTLE_FOG, MOMENT_WARM, sp_settle_bonds, cup_drinkable,
} from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { gaze_to_come, creatures_rt_part } from './night.mjs';
import { stone_warm, cup_full } from '../state/pieces.mjs';
import { game_cr_state, game_cr_calm, game_cr_warm } from '../state/creature-turn.mjs';
import { cheb } from './cheb.mjs';
import { moment_taken, moment_met } from './moment.mjs';
import { moment_acts_of } from '../state/moment.mjs';
import { hole_nearest } from './dive.mjs';
import { round_burrow_near, round_grass_is_tall, sway_to_come } from './round.mjs';

// The stone asked about: its place in the place's list, its number and 1 in a cave (state/pieces.mjs stone_warm).
const SETTLE_BURROW_NEAR = 1;   // a Tuikis settles within this many tiles of her own burrow
const STONE = { slot: 0, id: 0, cave: 0 };

// May a kind whose settle is `code` settle where it stands, which is a burrow (`burrow` 1: a cave, or by a free hole) or in a fog bank
// (`fog` 1; for the Peplos also at the dew at dawn, settle_fog): the Tuikis only where it can burrow, the Wickle anywhere, the Peplos
// only in fog or at the dew.
export function settle_can(code, burrow, fog) {
  if (code === SETTLE_BURROW) return burrow;
  if (code === SETTLE_ANY) return 1;
  return code === SETTLE_FOG ? fog : 0;
}

// Is a warm stone within WARM_STONE_REACH tiles of creature i.
function warm_stone_near(game, level, i) {
  const place = game_here(game);
  STONE.cave = level.ground === GROUND_CAVE ? 1 : 0;
  for (let slot = 0; slot < level.feat_n; slot++) {
    if (level.feat_kind[slot] !== FEAT_STONE) continue;
    if (cheb(level.feat_x[slot], level.feat_y[slot], place.cr_x[i], place.cr_y[i]) > WARM_STONE_REACH) continue;
    STONE.slot = slot;
    STONE.id = level.feat_id[slot];
    if (stone_warm(level, place.piece, STONE, game.trip.turn) === 1) return 1;
  }
  return 0;
}

// Can the creature burrow where it stands: in a cave, or outside one within SETTLE_HOLE_REACH tiles of a free hole, or within a tile of
// her own burrow (a Tuikis that keeps a round: rules/round.mjs). The hole and the burrow are looked for only for a kind
// whose settle is the burrow's: the Tuikis.
function can_burrow(game, level, i, code) {
  if (level.ground === GROUND_CAVE) return 1;
  if (code !== SETTLE_BURROW) return 0;
  return hole_nearest(game, level, i, SETTLE_HOLE_REACH) !== NO_HOLE || round_burrow_near(game, level, i, SETTLE_BURROW_NEAR) === 1 ? 1 : 0;
}

// May creature i drink from the cup at `slot` where she stands (data/species.mjs cup_drinkable): seek.mjs's test, and cup_beside's.
export function cup_ok(level, place, i, slot) {
  return cup_drinkable(place.cr_sp[i], level.feat_x[slot] - place.cr_x[i], level.feat_y[slot] - place.cr_y[i]);
}

// Is creature i beside a full cup she may drink from, within a tile (as seek.mjs's cup_act has her drink)?
function cup_beside(game, level, i) {
  const place = game_here(game);
  for (let slot = 0; slot < level.feat_n; slot++) {
    if (level.feat_kind[slot] !== FEAT_CUP || !cup_full(level, place.piece, slot)) continue;
    const near = cheb(place.cr_x[i], place.cr_y[i], level.feat_x[slot], level.feat_y[slot]) <= 1;
    if (near && cup_ok(level, place, i, slot) === 1) return 1;
  }
  return 0;
}

// Is the air one a Peplos settles in: a fog bank, or at dawn (the day's first part) beside the dew cup she drinks from. A deliberate
// difference from the reference game (docs/differences.md). Asked only for a kind whose settle is the fog's.
function settle_fog(game, level, i, code, world) {
  if (code !== SETTLE_FOG) return 0;
  return world.fog === 1 || (creatures_rt_part(game.spent, 0) === RT_DAWN && cup_beside(game, level, i) === 1) ? 1 : 0;
}

// Her count starts over instead of counting: she has not been met (a Tuikis or a Peplos, whose settle bonds, does not settle for him
// until she is named: a settle that bonds no one would use up her one settle of the expedition, pay the Data and give no pod), or it is
// before midday in the tall grass (a count kept then would hold her still where she is), or she stands where she cannot settle (a count
// kept from her burrow would hold her still where the rain sent her).
function settle_barred(game, level, i, code, world) {
  const place = game_here(game);
  if (sp_settle_bonds(place.cr_sp[i]) === 1 && moment_met(game, i) === 0) return 1;
  if (sway_to_come(game, i, round_grass_is_tall(level, place.cr_id[i])) === 1) return 1;
  return settle_can(code, can_burrow(game, level, i, code), settle_fog(game, level, i, code, world)) === 0 ? 1 : 0;
}

// Has creature i settled already this expedition (she does not glow again).
function settled_already(game, place, i) {
  return moment_taken(place, i) === 1 && (moment_acts_of(game.moment, place.cr_id[i]) & MOMENT_ACT_SETTLE) !== 0;
}

// One quiet action of a creature that settles: counted when he stands far enough off and is not walking, else the count starts over.
// Returns 1 when the creature has settled long enough to glow.
function settle_count(game, level, i, world) {
  const place = game_here(game);
  const code = SP_SETTLE[place.cr_sp[i]];
  if (code === SETTLE_NONE || gaze_to_come(game, i) === 1) return 0;
  if (settle_barred(game, level, i, code, world) === 1) {
    game_cr_calm(game, i, 0);
    return 0;
  }
  const far = cheb(place.cr_x[i], place.cr_y[i], game.x, game.y) >= SETTLE_NEAR;
  game_cr_calm(game, i, world.walking === 0 && far ? place.cr_calm[i] + 1 : 0);
  return place.cr_calm[i] >= SETTLE_GLOW_AT && !settled_already(game, place, i) ? 1 : 0;
}

// One quiet action of a Tepor by a warm stone: counted when he is not walking within WARM_WALK_NEAR tiles of it, else the count starts
// over. Returns 1 when it has stood by the stone long enough to glow.
function warm_count(game, level, i, world) {
  const place = game_here(game);
  if (SP_MOMENT[place.cr_sp[i]] !== MOMENT_WARM || moment_taken(place, i) === 1) return 0;
  const walked_by = world.walking === 1 && cheb(place.cr_x[i], place.cr_y[i], game.x, game.y) <= WARM_WALK_NEAR;
  const quiet = warm_stone_near(game, level, i) === 1 && !walked_by;
  game_cr_warm(game, i, quiet ? place.cr_warm[i] + 1 : 0);
  return place.cr_warm[i] >= WARM_GLOW_AT ? 1 : 0;
}

// An idle creature's quiet action: it counts toward its settle, and when that or the warm stone's is long enough it glows. Returns 1
// when it took the action (it glows).
export function settle_tick(game, level, i, world) {
  if (settle_count(game, level, i, world) === 0 && warm_count(game, level, i, world) === 0) return 0;
  game_cr_state(game, i, ST_GLOW, game_here(game).cr_t[i]);
  return 1;
}

// A settling creature (the Tuikis, the Wickle and the Peplos from SETTLE_STAYS_AT counts, the Tepor by its stone) stays where it is.
export function settle_stays(game, i) {
  const place = game_here(game);
  if (gaze_to_come(game, i) === 1) return 0;
  if (SP_SETTLE[place.cr_sp[i]] !== SETTLE_NONE && place.cr_calm[i] >= SETTLE_STAYS_AT) return 1;
  return SP_MOMENT[place.cr_sp[i]] === MOMENT_WARM && place.cr_warm[i] >= 1 ? 1 : 0;
}

// Her settle count is running (the reference's `calm >= 1`: she is counting toward a settle she has not had, and the count is not barred,
// for a barred or disturbed count starts over at 0, settle_count): nothing moves her off the tile the count is on.
export function settle_counting(game, i) {
  const place = game_here(game);
  return SP_SETTLE[place.cr_sp[i]] !== SETTLE_NONE && place.cr_calm[i] >= 1 && !settled_already(game, place, i) ? 1 : 0;
}

// The creature has begun to settle (the reference's `calm >= 1`, or a Tepor's `warm >= 1`): its small
// idle step (rules/stir.mjs) leaves it be.
export function settle_begun(game, i) {
  const place = game_here(game);
  return (SP_SETTLE[place.cr_sp[i]] !== SETTLE_NONE && place.cr_calm[i] >= 1) || place.cr_warm[i] >= 1 ? 1 : 0;
}
