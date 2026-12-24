// How a wild creature meets him: it notices his step by its kind's range (data/species.mjs SP_NOTICE_WALK and SP_NOTICE_CREEP), shows "!"
// for an action before it flees so he can stop, watches after, and comes toward him when it is curious (the reference's creatureTick,
// index.html f901589 :3671-3696 and :3713-3734, noticeRange and creepRange in walk-data.mjs). A strike near it and his Call startle it at
// once. A kind that keeps a routine does not notice by its range: it hears by the carry table (rules/ease.mjs), and its events set the same
// states (notice_heard, called from rules/creatures.mjs). Writes only through state/ (game_cr_*); the flight is rules/flight.mjs.
// A creature drawn to a Loika's haunt for her calm window walks to her instead (rules/calm.mjs). Not here, later: the loud act's ring, the
// partner's calm of the Loika at his heel is state/partner-lights.mjs. The weather's shelter is
// rules/shelter.mjs, called after the strike and the Call.
import {
  NO_FLIGHT, NO_VISITOR, ST_HAB, ST_IDLE, ST_ALERT, ST_WATCH, ST_FLEE, ST_DIVE, ST_APPROACH, ST_EAT, ST_SEEK, ST_SHELTER, ST_HUDDLE,
  ST_FULL, RT_DUSK,
  BOLD_CURIOUS, BOLD_NOTICE, ST_QUIET,
  NOTICE_FOG, ALERT_T, WATCH_T, APPROACH_T, APPROACH_FRUIT_T, APPROACH_STOP, STRIKE_STARTLE, SETTLE_STAYS_AT, TILE_KEY,
} from '../data/creatures.mjs';
import { EASE_UP, EASE_WATCH, GAIT_WALK, EASE_EV_HEARD, EASE_EV_GONE, EASE_EV_SETTLED, EASE_EV_STIRRED } from '../data/ease.mjs';
import {
  SP_FLAGS, SPF_ROUTINE, SPF_EATS, SP_NOTICE_CREEP, SP_NOTICE_WALK, SP_SETTLE, SETTLE_NONE, SP_PEPLOS, sp_naps, SPF_SUNS,
} from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { sway_to_come, sway_mark, round_grass_is_tall } from './round.mjs';
import { tall_grass_at } from '../state/sites.mjs';
import { game_cr_state, game_cr_goes, game_cr_flight, game_cr_calm } from '../state/creature-turn.mjs';
import { cheb } from './cheb.mjs';
import { partner_calms } from '../state/partner-lights.mjs';
import { ease_in_fog, ease_cover_at, ease_hidden } from './ease.mjs';
import { cr_step_toward } from './cr-step.mjs';
import { calm_visit } from './calm.mjs';
import { HAB_NONE, HAB_SWAY, ROW_SWAY, habit_row } from '../data/habit.mjs';
import {
  habit_lose, dew_act, sun_tick, sun_due, SUN_NOT, gaze_tick, habit_start, habit_play, habit_free,
  habit_at_spot,
} from './habit.mjs';
import { air_tick, hop_tick } from './air.mjs';
import { flight_start, flight_act, face_him, unhurried } from './flight.mjs';
import { dive_act } from './dive.mjs';
import { seek_act, seek_eat_act } from './seek.mjs';
import { moment_nap_act, moment_nap_struck, moment_nap_woken, moment_napping } from './moment.mjs';
import { shelter_raining, shelter_weather, shelter_act } from './shelter.mjs';

// What the action was, as the creatures meet it (made once a tick by notice_world): whether he stepped and walked (not crept) or waited,
// the fog, the fruit in his hand, the tile a strike landed on (-1 none) and how far his Call reached (0 when he did not call).
export function notice_world_new() {
  return { turned: 0, walking: 0, moved: 0, waiting: 0, fog: 0, raining: 0, carry: 0, strike: -1, reach: 0 };
}

export function notice_world(game, level, step, world) {
  world.turned = step.turned;
  world.moved = step.moved;
  world.waiting = step.waiting;
  world.walking = step.moved === 1 && step.gait === GAIT_WALK ? 1 : 0;
  world.fog = ease_in_fog();
  world.raining = shelter_raining(game, level);
  world.carry = game.carry;
  world.strike = step.strike;
  world.reach = step.reach;
}

function keeps_routine(place, i) {
  return (SP_FLAGS[place.cr_sp[i]] & SPF_ROUTINE) !== 0;
}

// How far off his walking step is noticed: the kind's range, a tile less for a bold one, two less in fog; under the partner's calm one
// less again, but her calm never takes it under one tile. With no partner it is as it was.
function walk_range(sp, bold, fog, calmed) {
  const range = SP_NOTICE_WALK[sp] - (bold > BOLD_NOTICE ? 1 : 0) - (fog === 1 ? NOTICE_FOG : 0);
  return calmed === 1 && range > 1 ? range - 1 : range;
}

// How far off his creeping step is noticed: the kind's range less one, never under one tile.
function creep_range(sp) {
  return Math.max(1, SP_NOTICE_CREEP[sp] - 1);
}

// Is creature i out of reach of his step whatever its range: it keeps a routine (it hears by the carry), he did not step, it eats, or he
// is hidden in the grass with a Wickle at his heel (rules/ease.mjs ease_hidden).
function unaware(game, place, i, world) {
  return keeps_routine(place, i) || world.moved === 0 || place.cr_st[i] === ST_EAT || ease_hidden(game.x, game.y) === 1 ? 1 : 0;
}

// Does creature i take his step for a threat: a creature that keeps a routine never does (it hears by the carry), and one that eats
// does not look up. A walking step is noticed within the walking range; a creeping step only within the creeping range, never in fog
// and not by a curious creature. In long grass or reeds a Peplos notices him one tile nearer; none does while he is hidden there.
export function notice_threat(game, i, world) {
  const place = game_here(game);
  const sp = place.cr_sp[i];
  if (unaware(game, place, i, world) === 1) return 0;
  const dist = cheb(place.cr_x[i], place.cr_y[i], game.x, game.y) + (sp === SP_PEPLOS ? ease_cover_at(game.x, game.y) : 0);
  if (world.walking === 1) return dist <= walk_range(sp, place.cr_bold[i], world.fog, partner_calms(game, i)) ? 1 : 0;
  return world.fog === 0 && dist <= creep_range(sp) && place.cr_bold[i] <= BOLD_CURIOUS ? 1 : 0;
}

// A named Peplos's habit (dew_act): a step of his that reaches her loses it before it plays, and she looks up.
export function notice_dew(game, level, i, rt, world) {
  if (game_here(game).cr_hab[i] !== HAB_NONE && notice_threat(game, i, world) === 1) habit_lose(game, i);
  return dew_act(game, level, i, rt, world);
}

// The action of a Rupar's slats to the sun (habit.mjs sun_tick): at midday, lying at her sunning spot in clear air, idle, once a day.
// While it plays his step, his Call and a strike still reach her: a fright, or rain or fog coming, takes her out of it and it is lost.
// Returns 1 when her action is taken.
export function notice_sun(game, level, i, rt, world) {
  const place = game_here(game);
  const playing = place.cr_hab[i] !== HAB_NONE ? 1 : 0;
  if (playing === 1 && (notice_tick(game, level, i, world, rt) === 1 || place.cr_st[i] !== ST_HAB)) {
    habit_lose(game, i);
    return 1;
  }
  return sun_tick(game, level, i, sun_due(game, level, i, rt, world)) !== SUN_NOT || playing === 1 ? 1 : 0;
}

// Does her sway start now: she stands idle on long grass, it is to come, she is at her place and no other scene plays.
function sway_due(game, level, i, rt) {
  const place = game_here(game);
  if (place.cr_st[i] !== ST_IDLE || tall_grass_at(level, place.cr_x[i], place.cr_y[i]) === 0) return 0;
  if (sway_to_come(game, i, round_grass_is_tall(level, place.cr_id[i])) === 0) return 0;
  return Number(habit_at_spot(game, i, rt) === 1 && habit_free(game, i) === 1);
}

// One action of a Wickle's sway (data/habit.mjs HAB_SWAY): it starts when it is to come (round.mjs sway_to_come: the hour, the air, her
// page and day, the place) and she stands idle at her place on a tile of long grass with no other scene playing (her tell; sway_mark sets
// today's bit), and plays once started. It is lost to rain (habit_is_lost), a strike, his Call or a step of his that reaches her
// (notice_wickle below). Returns 1 when the sway has her action, 0 when she has none to play (or it has just ended).
function sway_tick(game, level, i, rt) {
  const place = game_here(game);
  if (place.cr_hab[i] !== HAB_NONE) return habit_play(game, level, i);
  if (sway_due(game, level, i, rt) === 0) return 0;
  sway_mark(game, i);
  habit_start(game, level, i, HAB_SWAY);
  return 1;
}

// While a habit of hers plays, what stirs her: she startles as the others do, and a startle that takes her out of it or a threat loses
// the habit. Returns 1 when the startle has her action.
function habit_startled(game, level, i, world) {
  const place = game_here(game);
  if (place.cr_hab[i] === HAB_NONE) return 0;
  startle(game, level, i, world);
  if (place.cr_st[i] !== ST_HAB) {
    habit_lose(game, i);
    return 1;
  }
  if (notice_threat(game, i, world) === 1) habit_lose(game, i);
  return 0;
}

// The action of a Wickle's habits: her gaze (habit.mjs gaze_tick: at dusk, at the edge of her grass) or her sway (sway.mjs: by day, in
// her grass), each once a day. While one plays a strike, his Call or a step of his that reaches her loses it (as the Peplos's dew is
// lost), and she then looks up as the others do. Returns 1 when her own action is taken, and 0 when she goes about the rest of hers.
export function notice_wickle(game, level, i, rt, world) {
  const place = game_here(game);
  if (habit_startled(game, level, i, world) === 1) return 1;
  if (place.cr_hab[i] === HAB_NONE) return Number(gaze_tick(game, level, i, rt, world) === 1 || sway_tick(game, level, i, rt) === 1);
  const swaying = habit_row(place.cr_sp[i], place.cr_hab[i]) === ROW_SWAY;   // the habit that plays
  return swaying ? sway_tick(game, level, i, rt) : gaze_tick(game, level, i, rt, world);
}

// The action of a Tuliko's habits: her airing (air.mjs air_tick: after rain) or her hop down a slope (hop.mjs hop_tick: by day at her
// edge). While one plays she is stirred as a Wickle is (habit_startled); when a threat loses it she looks up, and begins again when she
// is calm again, not on this action. Returns 1 when her own action is taken.
export function notice_air(game, level, i, rt, world) {
  const place = game_here(game), played = place.cr_hab[i] !== HAB_NONE;
  if (habit_startled(game, level, i, world) === 1) return 1;
  if (played && place.cr_hab[i] === HAB_NONE) return 0;
  const by_day = rt < RT_DUSK ? 1 : 0;
  return Number(air_tick(game, level, i, world, by_day) === 1 || hop_tick(game, level, i, rt, by_day) === 1);
}

// Did a strike land within STRIKE_STARTLE tiles of creature i?
function struck_near(place, i, world) {
  if (world.strike < 0) return 0;
  const dist = cheb(place.cr_x[i], place.cr_y[i], world.strike % TILE_KEY, (world.strike / TILE_KEY) | 0);
  return dist <= STRIKE_STARTLE ? 1 : 0;
}

// His Call reaches creature i: one that has settled for SETTLE_STAYS_AT quiet actions or more is startled out of it and shows "!" (it
// does not hide for it); a curious creature comes, an Untuva looks up, any other shows "!" and then hides or flees.
function called(game, i) {
  const place = game_here(game);
  if (SP_SETTLE[place.cr_sp[i]] !== SETTLE_NONE && place.cr_calm[i] >= SETTLE_STAYS_AT) {
    game_cr_calm(game, i, 0);
    game_cr_state(game, i, ST_ALERT, ALERT_T);
  } else if (place.cr_bold[i] > BOLD_CURIOUS) {
    game_cr_state(game, i, ST_APPROACH, APPROACH_T);
  } else if (unhurried(place, i) === 1) {
    looks_up(game, i);   // nothing startles an Untuva: she only looks up
  } else {
    game_cr_state(game, i, ST_ALERT, ALERT_T);
    game_cr_goes(game, i, 1);
  }
}

// A strike near it, or his Call within its reach, startles it (unless it is eating): a strike sends it running. A napping creature never
// runs and sleeps through his Call: the strike wakes her as his step does ("!", no pod, her line), and at the end of
// her "!" she stands and watches for a while.
function startle(game, level, i, world) {
  const place = game_here(game);
  if (place.cr_st[i] === ST_EAT) return;
  if (struck_near(place, i, world) === 1) {
    if (moment_napping(game, i) === 1) {
      moment_nap_struck(game, i);
      game_cr_goes(game, i, 1);
    } else flight_start(game, level, i);
  }
  else if (world.reach > 0 && moment_napping(game, i) === 0 && cheb(place.cr_x[i], place.cr_y[i], game.x, game.y) <= world.reach) {
    called(game, i);
  }
}

// An alert creature startled again: a curious one that eats comes for the fruit in his hand, any other hides or flees at once.
function startled_again(game, level, i, world) {
  const place = game_here(game);
  const eats = (SP_FLAGS[place.cr_sp[i]] & SPF_EATS) !== 0;
  if (place.cr_bold[i] > BOLD_CURIOUS && world.carry === 1 && eats) {
    game_cr_state(game, i, ST_APPROACH, APPROACH_FRUIT_T);
  } else {
    game_cr_goes(game, i, 0);
    flight_start(game, level, i);
  }
}

// His step makes a creature alert: "!" for ALERT_T actions. An Untuva that is awake shows none (nothing startles her): she only looks
// up and watches. (The Azkon, who never runs either, keeps her "!".)
function looks_up(game, i) {
  if (unhurried(game_here(game), i) === 1) game_cr_state(game, i, ST_WATCH, WATCH_T);
  else game_cr_state(game, i, ST_ALERT, ALERT_T);
}

// A threat makes an idle, watching or fruit-seeking creature alert; a curious one already coming stays so; an alert one is startled again.
function react(game, level, i, world) {
  const place = game_here(game);
  const state = place.cr_st[i];
  if (state === ST_ALERT) startled_again(game, level, i, world);
  else if (state === ST_FULL && sp_naps(place.cr_sp[i]) === 1) {
    moment_nap_woken(game, i);   // his step wakes a napper: "!", and no pod
  } else if (ST_QUIET[state] === 1 || (state === ST_HAB && (SP_FLAGS[place.cr_sp[i]] & SPF_SUNS) !== 0)) {
    looks_up(game, i);   // a sunning Rupar looks up too
  }
  else if (state === ST_APPROACH && place.cr_bold[i] <= BOLD_CURIOUS) looks_up(game, i);
}

// One count of its timer: 1 when it has run out.
function timer_out(game, i) {
  const left = game_here(game).cr_t[i] - 1;
  game_cr_state(game, i, game_here(game).cr_st[i], left);
  return left <= 0 ? 1 : 0;
}

// A watching creature faces him and, when no step of his is a threat, stops watching when its time is up (a creature that keeps a routine
// watches as long as its ease is watching: the ease ends it).
function act_watch(game, i, threat) {
  const place = game_here(game);
  face_him(game, i);
  if (keeps_routine(place, i) && place.cr_ease[i] === EASE_WATCH) return;
  if (threat === 0 && timer_out(game, i) === 1) game_cr_state(game, i, ST_IDLE, place.cr_t[i]);
}

// An alert creature faces him and, at the end of its "!", hides or flees if it was meant to, else it is idle (a creature that keeps a
// routine holds its alert while its ease is ears up: the ease ends it).
function act_alert(game, level, i) {
  const place = game_here(game);
  face_him(game, i);
  if (keeps_routine(place, i) && place.cr_ease[i] === EASE_UP && place.cr_go[i] === 0) return;
  if (timer_out(game, i) === 0) return;
  if (place.cr_go[i] === 1) {
    game_cr_goes(game, i, 0);
    flight_start(game, level, i);
  } else {
    game_cr_state(game, i, ST_IDLE, place.cr_t[i]);
  }
}

// An approaching creature comes toward him until it is within APPROACH_STOP tiles, for its time.
function act_approach(game, level, i) {
  const place = game_here(game);
  if (cheb(place.cr_x[i], place.cr_y[i], game.x, game.y) > APPROACH_STOP) cr_step_toward(game, level, i, game.y * TILE_KEY + game.x, 0);
  if (timer_out(game, i) === 1) game_cr_state(game, i, ST_IDLE, place.cr_t[i]);
}

// The states of a creature at a meal: it goes for fruit or eats it.
const at_meal = (state) => (state === ST_SEEK || state === ST_EAT ? 1 : 0);

function act_meal(game, level, i, state, world) {
  if (state === ST_SEEK) seek_act(game, level, i, world);
  else seek_eat_act(game, level, i);
}

// It acts on its state. Returns 1 when the state took the action, 0 for an idle creature (and for the states other rules have).
function act(game, level, i, threat, world) {
  const state = game_here(game).cr_st[i];
  if (state === ST_WATCH) act_watch(game, i, threat);
  else if (state === ST_ALERT) act_alert(game, level, i);
  else if (state === ST_APPROACH) act_approach(game, level, i);
  else if (state === ST_FLEE) flight_act(game, level, i);
  else if (state === ST_DIVE) dive_act(game, level, i, world.raining);
  else if (at_meal(state) === 1) act_meal(game, level, i, state, world);
  else if (state === ST_SHELTER) shelter_act(game, level, i);
  else if (state === ST_HUDDLE) return 1;
  else return 0;
  return 1;
}

// What a creature that keeps a routine does with what it heard (rules/ease.mjs returns it): a sleeper stirred shows "!" for one action; a
// first heard step shows "!" for two and then it hides or flees; a second one sends it running; settling back to ears up is "!" for one
// action, back to grazing is idle.
export function notice_heard(game, level, i, event) {
  if (event === EASE_EV_STIRRED) {
    game_cr_state(game, i, ST_ALERT, 1);
    game_cr_goes(game, i, 0);
    game_cr_flight(game, i, NO_FLIGHT);
  } else if (event === EASE_EV_HEARD) {
    game_cr_state(game, i, ST_ALERT, ALERT_T);
    game_cr_goes(game, i, 1);
    game_cr_flight(game, i, NO_FLIGHT);
  } else if (event === EASE_EV_GONE) {
    game_cr_goes(game, i, 0);
    flight_start(game, level, i);
  } else if (event === EASE_EV_SETTLED && game_here(game).cr_ease[i] === EASE_UP) {
    game_cr_state(game, i, ST_ALERT, 1);
    game_cr_goes(game, i, 0);
  } else if (event === EASE_EV_SETTLED) {
    game_cr_state(game, i, ST_IDLE, 0);
  }
}

// A creature drawn to a Loika's haunt for her calm window, idle, seeking or watching and with no threat in his step, walks to her.
// Returns 1 when its walk took the action.
function drawn_walk(game, level, i) {
  const place = game_here(game);
  const state = place.cr_st[i];
  if (place.cr_visit_id[i] === NO_VISITOR || ST_QUIET[state] === 0) return 0;
  return calm_visit(game, level, i);
}

// At a part-of-day turn a Loika who is alert or watching (and not bolted) is let go to her routine, whose target was made for the part
// before (the reference's creatureTick, index.html :3719, after his Call and his step have met her); her ease is kept and hears her again
// on the way. `rt`: the part of day it is.
function release(game, i, rt) {
  const place = game_here(game);
  const looking = place.cr_st[i] === ST_ALERT || place.cr_st[i] === ST_WATCH;
  if (keeps_routine(place, i) && looking && place.cr_gone[i] === 0 && place.cr_go_part[i] >= 0 && place.cr_go_part[i] !== rt) {
    game_cr_state(game, i, ST_IDLE, 0);
    game_cr_goes(game, i, 0);
  }
}

// A creature's turn with him: the sudden things first (a strike, his Call), then the weather, the walk to a haunt it is drawn to, the
// threat his step is, the release of a Loika at a part-of-day turn, then what it does in the state it is in. `rt`: the part of day. Returns
// 1 when its state took the action, 0 when it is idle and goes about its own: its routine or a wander.
export function notice_tick(game, level, i, world, rt) {
  startle(game, level, i, world);
  if (shelter_weather(game, level, i, world) === 1) return 1;
  const threat = notice_threat(game, i, world);
  if (threat === 0 && drawn_walk(game, level, i) === 1) return 1;
  if (threat === 1) react(game, level, i, world);
  release(game, i, rt);
  if (game_here(game).cr_st[i] === ST_FULL) return moment_nap_act(game, level, i);   // a napper's action goes on (rules/moment.mjs)
  return act(game, level, i, threat, world);
}
