// The wild creatures of the place act after every action that spends light. One that keeps a routine (data/species.mjs SPF_ROUTINE: the
// Loika) keeps its haunts and moves by the part of day (the reference's index.html individualOf, hauntStep, pathStepToward, stepToward and
// creatureTick's routine branch): it walks its kind's SP_PACE tiles toward the haunt of the part of day it is now. Any other kind, and a
// routine kind with no haunt to go to, takes the idle step of creatureTick's last branch: a random step by its row's SP_WANDER_BELOW.
// Writes only through state/ (game_cr_*); the places they may stand are the level's (blocking table, set pieces) and the pawn's tile. Her
// sleep habit is rules/habit.mjs, called once a Loika from creatures_tick. Her ease and hearing is rules/ease.mjs, called for each Loika
// before her habit. The notice, the alert, the flight and the approach are rules/notice.mjs and rules/flight.mjs; the small idle step is
// rules/stir.mjs. Who stands where when a place is made is rules/spawn.mjs. A creature that eats comes for fruit on the ground
// (rules/seek.mjs), a full one sheds (rules/moment.mjs), a quiet one settles and glows (rules/settle.mjs) and the rain sends one to cover
// (rules/shelter.mjs); a bolted Loika walks to her next haunt (rules/bolt.mjs). Not here, later steps': the dive, the other moments, her
// calm and shake habits, and the night's turn (her bed, the pod).
import {
  SLOT_N, TILE_KEY, GO_BOLT, STIR_KEPT, ST_IDLE, ST_CURL, ST_ALERT, ST_WATCH, ST_HUDDLE, ST_EAT, NO_VISITOR,
  RT_MORNING, RT_MIDDAY, RT_AFTERNOON, RT_NIGHT,
} from '../data/creatures.mjs';
import { PART_FROM, NOTE_PRI_PLAIN, PART_MORNING } from '../data/day.mjs';
import {
  EASE_EV_NONE, EASE_EV_GONE, OFFER_NONE, EASE_PRI, EASE_PRI_GONE,
} from '../data/ease.mjs';
import { MSG_EASE_SAY, MSG_ROUND_EAT, MSG_ROUND_BURIED } from '../data/codes.mjs';
import { HAB_NONE, HAB_BANK, HAB_LUMBER, glow_ready } from '../data/habit.mjs';
import {
  SP_FLAGS, SPF_ROUTINE, SPF_ROUND, SPF_PLACES, SP_PACE, SP_WANDER_BELOW, SP_LOIKA, SP_RUPAR, SP_TUIKIS, SP_PEPLOS, SP_AZKON,
  SP_UNTUVA, SP_WICKLE, SP_TULIKO,
} from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { sight_reaches, sight_on_screen } from './sight.mjs';
import { dice_draw_isiii, dice_draw_iiis } from './dice.mjs';
import { doings_new, haunts_slot, haunts_stand } from './haunts.mjs';
import { stand_haunt_free } from './stand.mjs';
import { cr_step_random, cr_manhattan, cr_face_own } from './cr-step.mjs';
import { path_step_toward, field_for } from './flight.mjs';
import { habit_tick, habit_asleep, sun_spot_taken, habit_start } from './habit.mjs';
import { ease_env_fill, ease_step, ease_gone_step, ease_part, ease_say_code } from './ease.mjs';
import {
  notice_world_new, notice_world, notice_tick, notice_heard, notice_dew, notice_sun, notice_wickle, notice_air,
} from './notice.mjs';
import { hide_tick } from './dive.mjs';
import { stir_step } from './stir.mjs';
import { beat_try, beat_ask_new } from './beat.mjs';
import { calm_world } from './calm.mjs';
import { seek_start } from './seek.mjs';
import { bank_due } from './dig.mjs';
import {
  round_open, round_bush, round_set_out, round_beside, round_stand, round_mark, round_places_open, round_places_stand,
  round_place_of, round_azkon_stop,
} from './round.mjs';
import { round_pod, round_pod_beside, round_pod_stand, round_pod_taker } from './pod-stop.mjs';
import { ROUND_PACE_EVERY, ROUND_EAT_T, ROUND_STOPS } from '../data/round.mjs';
import { trundle_tick, trundle_play, plant_start, lumber_start, TRUNDLE_NOT } from './trundle.mjs';
import { glow_tick } from './glow.mjs';
import { dig_spots_make } from './sites-rupar.mjs';
import { moment_finish, moment_places_eat, moment_napping, moment_nap_curled, moment_naps_tick } from './moment.mjs';
import { shelter_huddle } from './shelter.mjs';
import { settle_tick, settle_stays } from './settle.mjs';
import { bolt_next_site } from './bolt.mjs';
import { night_woke_take, night_eat_tick, night_fed_of, night_is_named, night_sleep_of } from '../state/night.mjs';
import { game_cr_face, game_cr_go, game_cr_state, game_cr_goes } from '../state/creature-turn.mjs';
import { day_part } from '../state/night.mjs';
import { night_close_settled_now, creatures_rt_part } from './night.mjs';

// Scratch, fixed as C statics would be: her doings while she is sent, and the record haunts_stand hands to stand_haunt_free.
const DOINGS = doings_new();
const FREE_CTX = { game: null, lv: null, self: -1 };
// An action that was no step of his: a take
const NO_STEP = { moved: 0, gait: 0, px: 0, py: 0, turned: 0, strike: -1, reach: 0, waiting: 0, offered: OFFER_NONE };
const WORLD = notice_world_new();   // what the action was, as the creatures meet it: made once a tick

// Whether she rests where she stands at night: idle, no habit playing, not hidden or gone (a wild Loika or Untuva then shows curled).
export function creature_rests_at_night(game, i) {
  const pl = game_here(game);
  const idle = pl.cr_st[i] === ST_IDLE && pl.cr_hab[i] === HAB_NONE && pl.cr_hide[i] === 0 && pl.cr_gone[i] === 0;
  if (places_walking(game, i) === 1) return 0;   // on her way to her place she walks, and lies down there
  return idle && creatures_rt_part(game.spent, 0) === RT_NIGHT ? 1 : 0;
}

// Whether a wild Loika, Untuva, Azkon, Tuikis, Rupar, Peplos, Wickle or Tuliko is drawn curled: a Tuikis curled in the rain (ST_CURL), a
// sleeper at her bed (ease 0) or at night one idle where she stands (the reference's curledNow, f901589 :2103). Main asks before a draw.
const CURLERS = [SP_LOIKA, SP_UNTUVA, SP_AZKON, SP_TUIKIS, SP_RUPAR, SP_PEPLOS, SP_WICKLE, SP_TULIKO];
export function wild_curled(game, i) {
  const pl = game_here(game);
  if (!CURLERS.includes(pl.cr_sp[i]) || pl.cr_ease[i] !== 0) return 0;
  if (pl.cr_st[i] === ST_CURL || moment_napping(game, i) === 1 || moment_nap_curled(game, i) === 1) return 1;
  if (habit_asleep(game, i, creatures_rt_part(game.spent, 1), 0) === 1) return 1;
  return creature_rests_at_night(game, i);
}

function doings_of(game, i, doings) {
  const pl = game_here(game);
  doings.wary = pl.cr_wary[i];
  doings.drive = pl.cr_drive[i];
  doings.late = pl.cr_late[i];
  doings.fed = night_fed_of(game.night, pl.cr_id[i]);
}

// The tile she stands at for the haunt at `site` (her own tile counts as free), or -1.
function haunt_spot(game, lv, cw, i, site) {
  FREE_CTX.game = game;
  FREE_CTX.lv = lv;
  FREE_CTX.self = i;
  return haunts_stand(cw.sites, site, stand_haunt_free, FREE_CTX);
}

// The tile her routine has her at in the routine part rt: the stand tile of the haunt she keeps then, or -1.
function routine_spot(game, lv, cw, i, rt) {
  doings_of(game, i, DOINGS);
  const slot = haunts_slot(DOINGS, rt);
  return haunt_spot(game, lv, cw, i, game_here(game).cr_hs[i * SLOT_N + slot]);
}

// The tile her bolt takes her to: the stand of her next haunt, in the part of day it is now (the reference's `gone.t`), or -1.
function bolt_spot(game, lv, i, turned) {
  const part = turned === 1 ? RT_NIGHT : creatures_rt_part(game.spent, 0);
  return haunt_spot(game, lv, lv.cw, i, bolt_next_site(game, lv.cw.sites, i, part));
}

// ---------- one action ---------- Does something other than her routine have her action? Her pod opened in this press (her routine starts
// with the next action), she stands eating, or her sleep habit plays (the tell, then four beats: she holds still, rules/habit.mjs).
function creature_action_taken(game, lv, i, rt, turned) {
  const id = game_here(game).cr_id[i];
  if (night_woke_take(game.night, id)) return 1;
  if (game.night.eat[id] > 0) {
    night_eat_tick(game.night, id);
    return 1;
  }
  return habit_tick(game, lv, i, rt, turned);
}

// She hears his action first (the reference's easeLoika, before her habit); a hiding one hears nothing. A step that sends her running
// (a bolt) also sets her walk to her next haunt.
function creature_hears(game, level, i, rt, step) {
  const place = game_here(game);
  if (place.cr_hide[i] !== 0) return;
  const heard = ease_step(game, i, step, habit_asleep(game, i, rt, step.turned), night_fed_of(game.night, place.cr_id[i]));
  notice_heard(game, level, i, heard);
  if (heard === EASE_EV_GONE) game_cr_go(game, i, GO_BOLT, bolt_spot(game, level, i, step.turned));
  ease_say(game, place, i, heard, step.moved);
}

// What her ease did, said in sight (the reference's easeLoika's fxMsg): a heard step that was only his staying has its own line.
function ease_say(game, place, i, event, moved) {
  if (event === EASE_EV_NONE || sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 0) return;
  game_note_say(game, MSG_EASE_SAY, place.cr_id[i], ease_say_code(game, event, moved), event === EASE_EV_GONE ? EASE_PRI_GONE : EASE_PRI);
}

// The idle step (the reference's creatureTick's `rnd(seed, id, actions, 'w') < sp.wander`): a creature that is idle and not hiding takes
// a random step (cr_step_random) by its kind's chance.
function creature_wander(game, level, i) {
  const place = game_here(game);
  if (place.cr_st[i] !== ST_IDLE || place.cr_hide[i] !== 0 || wild_curled(game, i) === 1) return;   // one drawn curled stays where she lies
  if (dice_draw_iiis(level.cw.seed, place.cr_id[i], game.acts, 'w') >= SP_WANDER_BELOW[place.cr_sp[i]]) return;
  cr_step_random(game, level, i);
}

// Her target tile for this action (-1 for none): the stand of her next haunt while her bolt's target stands (GO_BOLT: made at the bolt),
// else the haunt her routine keeps at the part of day it now is (made once for the part).
function routine_target(game, level, i, rt) {
  const place = game_here(game);
  if (place.cr_go_part[i] !== GO_BOLT && place.cr_go_part[i] !== rt) game_cr_go(game, i, rt, routine_spot(game, level, level.cw, i, rt));
  return place.cr_go_tile[i];
}

// The action of a creature that keeps a routine and has nothing else to do: she goes toward the haunt of the part of day it now is, or
// while she is bolted toward her next haunt, and keeps her tile in the action her bolt ends by the count of far actions.
function creature_routine(game, level, i, rt, step) {
  const place = game_here(game);
  const offering = step.offered === place.cr_id[i] ? 1 : 0;   // he keeps still offering her fruit: she stays where she is
  if (ease_gone_step(game, i, step.turned, offering) === 1) return;
  const target = routine_target(game, level, i, rt);
  if (target < 0) return;
  const tx = target % TILE_KEY;
  const ty = (target / TILE_KEY) | 0;
  if (offering === 0 && (place.cr_x[i] !== tx || place.cr_y[i] !== ty)) {
    path_step_toward(game, level, i, target, SP_PACE[place.cr_sp[i]]);
    if (tx !== place.cr_x[i]) game_cr_face(game, i, Math.sign(tx - place.cr_x[i]));
  }
}

// Is a stop of creature i's round due now: it is a part of her round, her stop is still to make, the light of her set-out has come
// and it is not raining (rules/round.mjs).
function round_due(game, level, i, rt) {
  const place = game_here(game);
  const stop = rt - RT_MORNING;
  if (stop < 0 || stop > RT_AFTERNOON - RT_MORNING || WORLD.raining === 1 || round_open(game, i, stop) === 0) return 0;
  return game.spent < PART_FROM[PART_MORNING + stop] + round_set_out(level, place.cr_id[i], game.trip.turn, stop) ? 0 : 1;
}

// The level's slot of the bush creature i is bound for now, or -1 when she keeps no round at present.
function round_target(game, level, i, rt) {
  return round_due(game, level, i, rt) === 1 ? round_bush(level, game_here(game).cr_id[i], rt - RT_MORNING) : -1;
}

// The pod she is bound for at her midday stop, or -1: the place holds a buried pod (rules/pod-stop.mjs), and it takes the place
// of her bush for that stop, as a bush is for the others.
function round_pod_target(game, level, i, rt) {
  return rt === RT_MIDDAY && round_due(game, level, i, rt) === 1 && round_pod_taker(game, level, i) === 1 ? round_pod(game) : -1;
}

// She turns to bush `slot` (no turn when she stands in its column).
function round_face(game, level, i, slot) {
  const place = game_here(game);
  if (level.feat_x[slot] !== place.cr_x[i]) game_cr_face(game, i, Math.sign(level.feat_x[slot] - place.cr_x[i]));
}

// She stands beside bush `slot` and eats: her stop `stop` is made, and a line says so when she is in his sight.
function round_eat(game, level, i, stop, slot) {
  const place = game_here(game);
  const id = place.cr_id[i];
  round_mark(game, i, stop);
  game_cr_state(game, i, ST_EAT, ROUND_EAT_T);
  round_face(game, level, i, slot);
  if (sight_on_screen(game, place.cr_x[i], place.cr_y[i]) === 1 && sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 1) {
    const named = night_is_named(game.night, id) === 1 ? game.night.name_no[id] : 0;
    game_note_say(game, MSG_ROUND_EAT, place.cr_sp[i], named << 1, NOTE_PRI_PLAIN);
  }
}

// She stands beside the pod and lowers her face to the moss: her midday stop is made (the meal frame, held to the end of the part, rules/
// seek.mjs), and a line says so when she is in his sight.
function pod_eat(game, i, pod) {
  const place = game_here(game);
  round_mark(game, i, 1);
  game_cr_state(game, i, ST_EAT, ROUND_EAT_T);
  if (place.pod.x[pod] !== place.cr_x[i]) game_cr_face(game, i, Math.sign(place.pod.x[pod] - place.cr_x[i]));
  if (sight_on_screen(game, place.cr_x[i], place.cr_y[i]) === 1 && sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 1) {
    game.stops_made += 1;
    game_note_say(game, MSG_ROUND_BURIED, 0, 0, NOTE_PRI_PLAIN);
  }
}

// The action of an Untuva whose round has a stop now: beside the bush she stands and eats; else she walks to the tile beside it, one
// tile every ROUND_PACE_EVERY actions, waiting where she is when every tile beside it is taken. Returns 1 when her action is taken, and 0
// when she keeps no round at present.
function creature_round(game, level, i, rt) {
  const pod = round_pod_target(game, level, i, rt);
  if (pod >= 0) {
    if (round_pod_beside(game, level, i, pod) === 1) pod_eat(game, i, pod);
    else round_walk_to(game, level, i, game.acts % ROUND_PACE_EVERY === 0 ? round_pod_stand(game, level, i, pod) : -1);
    return 1;
  }
  const bush = round_target(game, level, i, rt);
  if (bush < 0) return 0;
  if (round_beside(game, level, i, bush) === 1) round_eat(game, level, i, rt - RT_MORNING, bush);
  else round_walk(game, level, i, bush);
  return 1;
}

// The action of an Untuva whose habit has it (rules/trundle.mjs): her tell stands her still, her first beat turns her to her bush and the
// others walk her toward it as her round does. Returns 1 when her habit has the action.
function creature_trundle(game, level, i, rt) {
  const place = game_here(game);
  const at_rest = place.cr_st[i] === ST_IDLE || place.cr_st[i] === ST_EAT ? 1 : 0;
  if (at_rest === 1 && round_pod_target(game, level, i, rt) >= 0) return 0;   // the pod is her stop now
  const bush = round_target(game, level, i, rt);
  const due = place.cr_st[i] === ST_IDLE && bush >= 0 && round_beside(game, level, i, bush) === 0 ? 1 : 0;
  const beat = trundle_tick(game, level, i, rt - RT_MORNING, due);
  habit_walks(game, level, i, bush, beat);
  return beat === TRUNDLE_NOT ? 0 : 1;
}

// One beat of a habit that takes her to bush `slot` (-1 for none now): the first beat turns her to it, the next walk
// her on as her round does.
function habit_walks(game, level, i, slot, beat) {
  if (slot < 0) return;
  if (beat > 0) round_walk(game, level, i, slot, game_here(game).cr_sp[i] === SP_AZKON ? 0 : 1);   // each beat of hers walks a tile
  else if (beat === 0) round_face(game, level, i, slot);
}

// The action of an Azkon whose habit has it (rules/trundle.mjs): standing firm begins as she is planted and keeps her where she
// stands; lumbering to the next fruit turns her to her bush in its first beat and walks her on in the others, as the trundle does (never in
// rain: she takes no step in it). Returns 1 when her habit has the action.
function creature_azkon(game, level, i, rt) {
  const place = game_here(game);
  const planted = place.cr_st[i] === ST_WATCH || place.cr_st[i] === ST_HUDDLE;
  if (place.cr_hab[i] === HAB_NONE) return planted ? plant_start(game, level, i) : 0;
  const stop = place.cr_hab[i] === HAB_LUMBER && WORLD.raining === 0 ? round_azkon_stop(game, i) : -1;
  const bush = stop >= 0 && stop < ROUND_STOPS ? round_bush(level, place.cr_id[i], stop) : -1;
  const beat = trundle_play(game, level, i);
  habit_walks(game, level, i, bush, beat);
  return beat === TRUNDLE_NOT ? 0 : 1;
}

const HABIT_ACTION = {
  [SP_PEPLOS]: notice_dew, [SP_RUPAR]: notice_sun, [SP_WICKLE]: notice_wickle, [SP_TULIKO]: notice_air, [SP_AZKON]: creature_azkon,
};
// The action of a kind whose habit is its own (an Untuva's trundle, a named Tuikis's glow, the others' in HABIT_ACTION), if she has it.
function creature_habit(game, level, i, rt) {
  const place = game_here(game);
  if (place.cr_sp[i] in HABIT_ACTION) return HABIT_ACTION[place.cr_sp[i]](game, level, i, rt, WORLD);
  const id = place.cr_id[i];
  const ready = glow_ready(place.cr_st[i] === ST_IDLE, rt, night_sleep_of(game.night, id), night_is_named(game.night, id) === 1);
  if (place.cr_sp[i] === SP_TUIKIS) return glow_tick(game, level, i, rt, ready);
  return (SP_FLAGS[place.cr_sp[i]] & (SPF_ROUND | SPF_PLACES)) === SPF_ROUND ? creature_trundle(game, level, i, rt) : 0;
}

// One action of her walk to the tile beside bush `slot`: a tile every ROUND_PACE_EVERY actions (every one when `paced` is 0), waiting
// where she is when none is free.
function round_walk(game, level, i, slot, paced = 1) {
  round_walk_to(game, level, i, paced === 0 || game.acts % ROUND_PACE_EVERY === 0 ? round_stand(game, level, i, slot) : -1);
}

// One action of her walk to the tile `stand` (y * the place's width + x; -1 for none now).
function round_walk_to(game, level, i, stand) {
  const place = game_here(game);
  if (stand < 0) return;
  const x = stand % level.grid.width;
  path_step_toward(game, level, i, ((stand / level.grid.width) | 0) * TILE_KEY + x, 1);
  if (x !== place.cr_x[i]) game_cr_face(game, i, Math.sign(x - place.cr_x[i]));
}

// Is a creature that keeps places or a routine on her way to the tile she is bound for (not there yet).
function places_walking(game, i) {
  const place = game_here(game);
  const target = place.cr_go_tile[i];
  if (((SP_FLAGS[place.cr_sp[i]] & SPF_ROUTINE) === 0 && !round_places_open(game, i)) || place.cr_go_part[i] < 0 || target < 0) return 0;
  return place.cr_x[i] !== target % TILE_KEY || place.cr_y[i] !== ((target / TILE_KEY) | 0) ? 1 : 0;
}

// Has creature i set out for her new part of day: a Rupar goes to the place of a new part a little into it (round_set_out, her own moment
// by the night), the Tuikis at once.
function places_ready(game, level, i) {
  const place = game_here(game);
  const part = day_part(game.spent);
  if (place.cr_sp[i] !== SP_RUPAR || place.cr_go_part[i] < 0) return 1;
  return game.spent >= PART_FROM[part] + round_set_out(level, place.cr_id[i], game.trip.turn, part) ? 1 : 0;
}

// One step of a creature that keeps places toward the tile (y * TILE_KEY + x) she is bound for: 1 when she was not there yet.
function places_walk(game, level, i, target) {
  const place = game_here(game);
  if (place.cr_x[i] === target % TILE_KEY && place.cr_y[i] === ((target / TILE_KEY) | 0)) return 0;
  if (place.cr_sp[i] === SP_AZKON && game.acts % ROUND_PACE_EVERY !== 0) return 1;   // she walks a tile every second action
  path_step_toward(game, level, i, target, SP_PACE[place.cr_sp[i]]);
  if (target % TILE_KEY !== place.cr_x[i]) game_cr_face(game, i, Math.sign((target % TILE_KEY) - place.cr_x[i]));
  return 1;
}

const LUMBER_MIN_WALK = 4;   // her lumbering starts only when the tile beside her bush is this many tiles away by her path

// Is the tile beside bush `slot` far enough by her path for her lumbering: each of its beats is then a real walk of a tile or more.
function lumber_far(game, level, i, slot) {
  const stand = round_stand(game, level, i, slot);
  if (stand < 0) return 0;
  const width = level.grid.width;
  const field = field_for(level.cw, level, stand % width, (stand / width) | 0);
  const place = game_here(game);
  return field[place.cr_y[i] * width + place.cr_x[i]] >= LUMBER_MIN_WALK ? 1 : 0;
}

// An Azkon's morning round: she goes round the bushes near her own, at each she stands and eats (the fruit stays on the bush), a tile
// every second action; the first time each morning she sets out for a bush she lumbers (rules/trundle.mjs). Returns 1 when her action
// is taken: on her way, eating, or standing at her last bush with the three made.
function places_round(game, level, i, rt) {
  const stop = rt === RT_MORNING ? round_azkon_stop(game, i) : -1;
  const bush = stop >= 0 && stop < ROUND_STOPS ? round_bush(level, game_here(game).cr_id[i], stop) : -1;
  if (stop === ROUND_STOPS) return 1;
  if (bush < 0) return 0;
  if (round_beside(game, level, i, bush) === 1) round_eat(game, level, i, stop, bush);
  else if (game_here(game).cr_st[i] !== ST_IDLE || lumber_far(game, level, i, bush) === 0) round_walk(game, level, i, bush);
  else if (lumber_start(game, level, i) === 0) round_walk(game, level, i, bush);
  else round_face(game, level, i, bush);   // her tell: she lifts her head toward it
  return 1;
}

// The action of a Tuikis or Rupar that keeps places: she walks SP_PACE tiles toward the stand of her place of the part of day (made once
// for the part, as a routine's; a Rupar's a little into it), and keeps still there; a Rupar beside her morning bush eats once (the
// Untuva's stop). Returns 1 when her action is taken, 0 when she keeps no places.
function creature_places(game, level, i, rt) {
  const place = game_here(game);
  if (round_places_open(game, i) === 0) return 0;
  if (places_round(game, level, i, rt) === 1) return 1;
  if ((place.cr_go_part[i] !== rt && places_ready(game, level, i) === 1) || (rt === RT_MIDDAY && sun_spot_taken(game, i) === 1)) {
    game_cr_go(game, i, rt, round_places_stand(game, level, place.cr_id[i], i, round_place_of(place.cr_sp[i], rt)));
  }
  const target = place.cr_go_tile[i];
  if (target < 0) return 0;
  if (bank_due(game, level, i, Number(rt === RT_AFTERNOON), WORLD.raining) === 1) habit_start(game, level, i, HAB_BANK);   // her action
  else if (places_walk(game, level, i, target) === 0) { cr_face_own(game, level, i); moment_places_eat(game, level, i, rt); }
  return 1;
}

// The action of a creature nothing else has taken (the last branch of the reference's creatureTick): an idle one settles or goes for fruit
// and, when it does neither and is not settling, goes about its own: a routine kind by its haunts, any other by the idle step.
function creature_idle(game, level, i, rt, step) {
  if (game_here(game).cr_st[i] === ST_IDLE && (settle_tick(game, level, i, WORLD) === 1 || seek_start(game, level, i, WORLD) === 1)) return;
  if (settle_stays(game, i) === 1) return;
  if (creature_places(game, level, i, rt) === 1) return;
  if ((SP_FLAGS[game_here(game).cr_sp[i]] & (SPF_ROUND | SPF_PLACES)) === SPF_ROUND && creature_round(game, level, i, rt) === 1) return;
  if ((SP_FLAGS[game_here(game).cr_sp[i]] & SPF_ROUTINE) !== 0) creature_routine(game, level, i, rt, step);
  else creature_wander(game, level, i);
}

// One action of one creature (the reference's creatureTick, in its order): a creature that keeps a routine hears his action and its habit
// may take hers; then the strike, his Call and his step meet it (rules/notice.mjs), and the state it is in may take the action; else it
// goes about its own (creature_idle). A hiding creature counts its hide down first and does none of it (rules/dive.mjs).
function creature_act(game, level, i, rt, step) {
  if (hide_tick(game, level, i, WORLD.raining) === 1) return;
  if ((SP_FLAGS[game_here(game).cr_sp[i]] & SPF_ROUTINE) !== 0) {
    creature_hears(game, level, i, rt, step);
    if (creature_action_taken(game, level, i, rt, step.turned)) return;
  } else if (creature_habit(game, level, i, rt) === 1) {
    return;
  }
  if (moment_finish(game, level, i) === 1 || notice_tick(game, level, i, WORLD, rt) === 1) return;
  if (shelter_huddle(game, level, i, WORLD) === 1) return;
  creature_idle(game, level, i, rt, step);
}

// The tile a Loika's small step keeps within one tile of (the reference's stirStep :3408): the stand of her bolt's haunt while she is
// bolted, else the haunt her routine keeps at this part of day, made afresh (-1 for none).
function stir_anchor(game, level, i, rt) {
  const place = game_here(game);
  return place.cr_gone[i] !== 0 ? place.cr_go_tile[i] : routine_spot(game, level, level.cw, i, rt);
}

// The small step a creature that did not move may take: a kind that keeps no routine keeps the tile it stood on, and a Loika keeps the
// tile her routine or her bolt gives her.
function creature_stir(game, level, i, rt) {
  if (wild_curled(game, i) === 1) return;   // one drawn curled takes no small step
  if ((SP_FLAGS[game_here(game).cr_sp[i]] & SPF_ROUTINE) === 0) {
    // she is on her way to a bush, a pod or her place
    if (round_target(game, level, i, rt) >= 0 || round_pod_target(game, level, i, rt) >= 0 || places_walking(game, i)) return;
    stir_step(game, level, i, WORLD, STIR_KEPT);
    return;
  }
  const anchor = stir_anchor(game, level, i, rt);
  if (anchor >= 0) stir_step(game, level, i, WORLD, anchor);
}

// The creature's turn, then its small step if it did not move, then a Loika's idle beat (the reference's creatureTick, stirStep, idleBeat).
function creature_turn(game, level, i, rt, step) {
  const place = game_here(game);
  const from = place.cr_y[i] * TILE_KEY + place.cr_x[i];
  creature_act(game, level, i, rt, step);
  if (place.cr_y[i] * TILE_KEY + place.cr_x[i] === from) creature_stir(game, level, i, rt);
  if (place.cr_sp[i] === SP_LOIKA) beat_try(game, level, i, beat_ask(game, level, i, rt, from));
}

// What a Loika's idle beat is told of her (rules/beat.mjs beat_ask_new): whether the clock asks (from is -1), whether she moved from the
// tile `from` this turn, whether she stands within a tile of the haunt her routine keeps in the part rt, her state and her sleep.
const ASK = beat_ask_new();

function beat_ask(game, level, i, rt, from) {
  const place = game_here(game);
  const x = place.cr_x[i];
  const y = place.cr_y[i];
  const haunt = routine_spot(game, level, level.cw, i, rt);
  ASK.timed = from < 0 ? 1 : 0;
  ASK.moved = from >= 0 && from !== y * TILE_KEY + x ? 1 : 0;
  ASK.at_haunt = haunt >= 0 && cr_manhattan(haunt % TILE_KEY, (haunt / TILE_KEY) | 0, x, y) <= 1 ? 1 : 0;
  ASK.idle = place.cr_st[i] === ST_IDLE && place.cr_visit_id[i] === NO_VISITOR ? 1 : 0;
  ASK.curled = habit_asleep(game, i, creatures_rt_part(game.spent, 1), 0) === 1 && game_here(game).cr_ease[i] === 0 ? 1 : 0;
  return ASK;
}

// The page's clock turns the Loikas' idle beats, twice a second (the reference's wildLifeTick): a calm named Loika he only watches tries
// one every few seconds, picture only. The caller keeps the cadence and has put the clock in game.beat.now.
export function creatures_beats(game, level) {
  const pl = game_here(game);
  const rt = creatures_rt_part(game.spent, 1);
  for (let i = 0; i < pl.cr_n; i++) {
    if (pl.cr_sp[i] === SP_LOIKA) beat_try(game, level, i, beat_ask(game, level, i, rt, -1));
  }
}

// Every action that spends light moves the world a turn: each creature takes its step. Called after the clock has moved. `turned` is 1 when
// this action's light ended the day: the creatures take their turn in the night that ends, and keep the dawn for the next action (the
// reference runs the night's passing after the creatures' turn).
export function creatures_tick(game, lv, turned, step = NO_STEP) {
  const pl = game_here(game);
  const rt = turned ? RT_NIGHT : creatures_rt_part(game.spent, 1);
  step.turned = turned;
  dig_spots_make(game, lv);   // the rocks of a named Tuikis's gap stand before her dig begins (rules/stand.mjs)
  ease_env_fill(game, lv, ease_part(game, turned));
  notice_world(game, lv, step, WORLD);
  calm_world(game, lv);
  for (let i = 0; i < pl.cr_n; i++) {
    const before = pl.cr_n;
    creature_turn(game, lv, i, rt, step);
    if (pl.cr_n < before) i -= 1;   // she curled up into her pod (a nap): the next stands in her place
  }
  night_close_settled_now(game, lv);
  moment_naps_tick(game, lv);
}
