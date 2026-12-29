// How a wild one's state moves her in the reference's drawCreature (index.html f901589 :5852-5858, the pose by `POSE` of
// src/render/creature-poses.mjs and the Tuikis' calm poses at :5750-5752): standing in her idle or nest pose she bobs a pixel to her own
// beat, shaking (the shake, a full belly, the glow, a habit's shake) she jiggles a pixel left and right, and in the others (alert, huddle,
// flee, eat, a Tuikis settled) she stands still. Her picture is her idle in all of these but those the art desk painted (see wild_acts).
import {
  RT_MIDDAY, ST_IDLE, ST_FLEE, ST_FULL, ST_GLOW, ST_APPROACH, ST_HAB, ST_SHELTER, ST_SEEK, ST_CURL, ST_WATCH, ST_HUDDLE, ST_EAT, ST_ALERT,
  CREATURE_SHAKE_FRAMES, TILE_KEY, STRIKE_STARTLE,
  CREATURE_EAT_FRAMES, CREATURE_EAT_HEAD_DOWN, CREATURE_DRINK_LOW, CREATURE_DRINK_UP, CREATURE_FLEE_FRAMES, CREATURE_WALK_FRAMES, CREATURE_IDLE_FRAMES,
} from '../data/creatures.mjs';
import { TILE, APRON } from '../data/walk.mjs';
import {
  WILD_EMBER_MS, WILD_PLANTED_MS, WILD_FLINCH_MS, WILD_SNIFF_MS, WILD_SNIFF_HOLD_MS, WILD_ALERT_MS, WILD_EAT_MS, WILD_SHAKE_MS,
  WILD_FLEE_MS, WILD_TWEEN_MS, WILD_SETTLED_MS, WILD_FLUTTER_FLEE_MS, WILD_WALK_MS,
} from '../data/effects.mjs';
import { telling_of, nap_eats } from './untuva-nap.mjs';
import { is_firm, walks_to_bush } from './azkon-habit.mjs';
import { eat_lean, EAT_BITE, EAT_CLIP_MS, near_code, LEAN_AZKON, LEAN_TULIKO } from './eat-fruit.mjs';
import { game_here } from '../state/game.mjs';
import { podw_buried_beside } from '../state/hold.mjs';
import { tall_grass_at } from '../state/sites.mjs';
import { dig_frame, dig_stay, DIG_EAT } from './dig.mjs';
import { wickle_pose } from './wickle-pose.mjs';
import { tdig_eat, tdig_eat_pose } from './tuikis-dig.mjs';
import { air_pose, hop_pose } from './scene-pose.mjs';
import { HAB_NONE, HAB_CALM, HAB_SHAKE, HAB_DEW, HAB_BOUNCE, BEATS, ROW_SUN, habit_row } from '../data/habit.mjs';
import { SUN_SLAT } from '../data/sun.mjs';
import {
  SP_LOIKA, SP_UNTUVA, SP_TUIKIS, SP_AZKON, SP_RUPAR, SP_PEPLOS, SP_WICKLE, SP_TULIKO, SP_FLAGS, SPF_SUNS, cup_drinkable,
} from '../data/species.mjs';
import { slide_ms, FOOT_WALKS, WICKLE_GRASS_DROP } from './foot-walk.mjs';

export const MOTION_STILL = 0;
export const MOTION_BOB = 1;
export const MOTION_SHAKE = 2;

// The calm poses of a Tuikis ('settle' from 3 quiet actions, 'curl' from 6, or its own curl state) only follow an idle state.
const SETTLE_CALM = 3;

// A habit's pose by its beat since the tell ended (the reference's habitTick): the tell is the alert pose, the shake's first three
// beats the shake, the calm habit's first two the alert; else the idle.
function habit_motion(pl, i) {
  const beat = pl.cr_hab_n[i] - pl.cr_hab_tell[i];
  // a Tuikis keeps still through her glow, a Peplos does not bob while she lands or drinks
  if (beat < 0 || pl.cr_sp[i] === SP_PEPLOS || pl.cr_sp[i] === SP_TUIKIS || pl.cr_sp[i] === SP_WICKLE) return MOTION_STILL;
  if (pl.cr_hab[i] === HAB_SHAKE && beat <= 2) return MOTION_SHAKE;
  if (pl.cr_hab[i] === HAB_CALM && beat < 2) return MOTION_STILL;
  return MOTION_BOB;
}

// The states that bob (bit n is state n: idle, watch, shelter, hidden, seek, curl and, by its beat, a habit) and the states that jiggle
// (the full belly, the shake, the glow), the reference's POSE of the state; the rest stand still. A bit mask, not a table, so no RAM.
const BOB_STATES = 18021;
const SHAKE_STATES = 43008;

// A Tuikis that settles (calm for 3 actions on an idle state) or curls stands still in the reference's settle and curl poses.
function tuikis_settled(pl, i) {
  const st = pl.cr_st[i];
  const idle_state = st === ST_IDLE || st === ST_SEEK || st === ST_SHELTER;
  return st === ST_CURL || (idle_state && pl.cr_calm[i] >= SETTLE_CALM) ? 1 : 0;
}

export function wild_motion(pl, i) {
  if (pl.cr_st[i] === ST_HAB) return habit_motion(pl, i);
  if (pl.cr_sp[i] === SP_TUIKIS && tuikis_settled(pl, i) === 1) return MOTION_STILL;
  if (((SHAKE_STATES >> pl.cr_st[i]) & 1) === 1) return MOTION_SHAKE;
  return ((BOB_STATES >> pl.cr_st[i]) & 1) === 1 ? MOTION_BOB : MOTION_STILL;
}

// The states she slides in with her step frame (the reference's CR_MOVING): a tween in another state moves her in her picture only.
// An Untuva or an Azkon takes her first steps toward her bush while her habit plays (ST_HAB): she is drawn walking too (wild_walks).
export function wild_steps(st) {
  return st === ST_IDLE || st === ST_SEEK || st === ST_APPROACH || st === ST_FLEE || st === ST_WATCH ? 1 : 0;
}

// A plain Loika's signed frames for what she does: eating, alert, shaking (one pose of render/fx.mjs `wild` each; -1 when she is not).
// Eating: her four frames once through, in order, one each WILD_EAT_MS from when she began to eat (`eat_since`, ms), the last held, while
// she eats the fruit on the ground (ST_EAT) or from his hand (night.eat); head down without motion, and at a buried pod (rules/round.mjs).
// Alert: the first frame for WILD_ALERT_MS from when she became alert (`since`, ms), then the second as long as she stays so.
// Shaking: four frames in a loop, one each WILD_SHAKE_MS, carrying the sway (no pixel jiggle). Without motion: the second alert frame.
// The beat of her dew habit that is playing now (0 to 3), or -1 while she lands or has no such habit (rules/habit.mjs).
const dew_beat = (pl, i) => (pl.cr_sp[i] === SP_PEPLOS && pl.cr_hab[i] === HAB_DEW ? pl.cr_hab_n[i] - pl.cr_hab_tell[i] : -1);
export const eating_of = (pl, game, i) => pl.cr_st[i] === ST_EAT || dew_beat(pl, i) >= 0 || nap_eats(pl, i)
  || game.night.eat[pl.cr_id[i]] > 0;
const alert_of = (pose, since, now) => Number(pose.motion === 0 || now - since >= WILD_ALERT_MS);

// While she eats the head stays down once it is: the last frame (the head up) is only for the end of her kept clip, after the meal.
const eat_frame = (pose, since, now, eating) =>
  pose.motion === 0 ? CREATURE_EAT_HEAD_DOWN
    : Math.min(eating ? CREATURE_EAT_HEAD_DOWN : CREATURE_EAT_FRAMES - 1, Math.floor(Math.max(0, now - since) / WILD_EAT_MS));

// A Tuikis, a Peplos or a Wickle at a dew cup (standing in ST_EAT: she eats no fruit), or a Peplos in the beats of her dew habit, drinks in
// her own frames instead of the eat frames.
const DRINKERS = [SP_TUIKIS, SP_PEPLOS, SP_WICKLE];
const at_cup = (pl, i) => DRINKERS.includes(pl.cr_sp[i]) && pl.cr_st[i] === ST_EAT;
export const drinking_of = (pl, i) => at_cup(pl, i) || dew_beat(pl, i) >= 0;
// Does she drink at the cup `dx` east and `dy` south of her, as the game lets her (data/species.mjs cup_drinkable)?
export const drinks_at = (pl, i, dx, dy) => drinking_of(pl, i) && cup_drinkable(pl.cr_sp[i], dx, dy) === 1;
// Is she on her last action of the drink (the head comes up)? The Tuikis's drink lasts two actions, the Peplos's habit four beats.
export const drink_up = (pl, i) => {
  if (at_cup(pl, i)) return pl.cr_t[i] <= 1 ? 1 : 0;
  return dew_beat(pl, i) >= BEATS - 1 ? 1 : 0;
};

// Her drink, once through: her idle for the first beat, then the first drink frame while she leans in (the ease), the low frame held, the
// last frame once her last action comes, the lean eased out over it. Sets pose.drink (a frame, -1 for her idle) and pose.lean (0 to 1,
// how far toward the cup she is drawn). `since`: when she began, or (pose.up is 1, eat_note) when her last action began. Still: low frame.
const ease = (fraction) => { const clamped = Math.min(1, Math.max(0, fraction)); return clamped * clamped * (3 - 2 * clamped); };
function drink_frame(pose, since, now) {
  pose.drink = CREATURE_DRINK_LOW;
  pose.lean = 1;
  if (pose.motion === 0) return;
  if (pose.up === 1) {
    pose.drink = CREATURE_DRINK_UP;
    pose.lean = 1 - ease((now - since) / WILD_EAT_MS);
    return;
  }
  const beat = Math.floor(Math.max(0, now - since) / WILD_EAT_MS);
  pose.drink = beat === 0 ? -1 : Math.min(CREATURE_DRINK_LOW, beat - 1);
  pose.lean = ease((now - since) / WILD_EAT_MS - 1);
}

// What a wild one's shake, alert, eat or drink pose turns on (its frame, and above it the steps of a drinker's lean, 0 to 12, that a
// redraw is made for); -1 when she does none.
// A dash is far above a drinker's lean steps (0 to 12), so that the key of the redraws changes when it ends: else her last flee frame,
// the same number as her idle frame then, would stay on the screen until the next act.
const FLEE_STEP = 64;
export const act_beat = (pose) => {
  const frame = Math.max(pose.shake, pose.alert, pose.eat, pose.drink, pose.flee, pose.settled, pose.bounce, pose.gaze, pose.air);
  const held = Math.max(frame, pose.hop);
  if (pose.sniff >= 0) return 8 * FLEE_STEP + pose.sniff;
  if (pose.slat >= 0) return 9 * FLEE_STEP + pose.slat;
  if (pose.flinch >= 0) return 5 * FLEE_STEP;
  if (pose.planted >= 0) return 6 * FLEE_STEP + pose.planted;
  if (pose.dig >= 0) return 7 * FLEE_STEP + pose.dig;
  if (pose.tdig >= 0) return 10 * FLEE_STEP + pose.tdig;   // a Tuikis's dig shows one of five (render/tuikis-dig.mjs)
  if (pose.flee >= 0) return frame + 4 * FLEE_STEP;
  return held < 0 ? -1 : held + (pose.lean > 0 ? 4 * Math.round(pose.lean * 12) : 0);
};

// A creature that begins to eat starts her eat clock: her wild_at, unless she is still sliding (then the slide's start stands).
// A Tuikis whose drink is on its last action (`up`) goes to her up frame once her lean has finished (DRINK_HOLD_MS): her bit in the upper
// half of wild_eating is set and her clock begins again, with no slide left in it, for the lean's way out.
const UP_BITS = 16;
const DRINK_HOLD_MS = 2 * WILD_EAT_MS;
export function eat_note(fx, slot, eating, now, up) {
  const bit = 1 << slot;
  if (!eating) fx.wild_eating &= ~(bit | (bit << UP_BITS));
  else if ((fx.wild_eating & bit) === 0) {
    fx.wild_eating |= bit;
    if (fx.wild_from_x[slot] === fx.wild_to_x[slot] && fx.wild_from_y[slot] === fx.wild_to_y[slot]) {
      fx.wild_at[slot] = now;
      glow_end(fx, slot);
    }
  }
  if (!eating || up === 0 || (fx.wild_eating & (bit << UP_BITS)) !== 0 || now - fx.wild_at[slot] < DRINK_HOLD_MS) return;
  fx.wild_eating |= bit << UP_BITS;
  fx.wild_from_x[slot] = fx.wild_to_x[slot];
  fx.wild_from_y[slot] = fx.wild_to_y[slot];
  fx.wild_at[slot] = now;
  glow_end(fx, slot);
}

// The kinds that lean to their fruit while they eat (eat-fruit.mjs): the Azkon and the Tuliko; null for the others.
export const lean_of = (sp) => (sp === SP_AZKON ? LEAN_AZKON : sp === SP_TULIKO ? LEAN_TULIKO : null);

// Where the fruit lay that an Azkon eats, one of the eight tiles round her (eat-fruit.mjs near_code, 0 none), a nibble a slot in the two
// plain numbers of fx.wild_fruit (slots 0 to 7, 8 to 15): no RAM is added. The rules take the fruit from the ground the moment she starts
// to eat, so it is kept from the last draw before: any fruit beside her, her own (cr_fid) first. It stays while she eats and, her meal
// over in the rules before the page drew it, until her clip has played (EAT_CLIP_MS) or she steps.
export const fruit_put = (fx, slot, code) => {
  const word = slot >> 3, shift = (slot & 7) * 4;
  fx.wild_fruit[word] = (fx.wild_fruit[word] & ~(15 << shift)) | (code << shift);
};
export const ghost_of = (fx, slot) => (fx.wild_fruit[slot >> 3] >>> ((slot & 7) * 4)) & 15;
function fruit_beside(pl, i) {
  for (let k = 0; k < pl.fruit.count; k++) {
    const across = pl.fruit.x[k] - pl.cr_x[i], down = pl.fruit.y[k] - pl.cr_y[i];
    if (Math.abs(across) > 1 || Math.abs(down) > 1 || across === 0 && down === 0) continue;
    if (pl.fruit.id[k] === pl.cr_fid[i]) return near_code(across, down);
  }
  return 0;   // none beside her is hers: she stands in her idle and leans to nothing
}

// Is an Azkon's clip still to play though the rules have ended her meal: she is standing where she ate, her clip has not run its time.
export function clip_kept(fx, slot, now) {
  const stands = fx.wild_from_x[slot] === fx.wild_to_x[slot] && fx.wild_from_y[slot] === fx.wild_to_y[slot];   // a step ends her clip
  return stands && (fx.wild_eating & (1 << slot)) !== 0 && ghost_of(fx, slot) !== 0 && now - fx.wild_at[slot] < EAT_CLIP_MS;
}

// A creature turning alert starts her alert clock: her wild_at, unless she is still sliding (then the slide's start stands) or an
// Azkon's eat clip is kept (her clip reads the same wild_at: it must not start again).
// The tile of the place's warned strike (y * TILE_KEY + x, the strike mark of the rules), -1 when none waits.
function warned_tile(game) {
  const strike = game.strike;
  return strike.ps_on[game.cell] === 0 ? -1 : strike.ps_y[game.cell] * TILE_KEY + strike.ps_x[game.cell];
}

// Does a warned strike wait within STRIKE_STARTLE tiles of creature i, an Untuva that is awake (a napper does not flinch)?
export function flinch_near(game, i) {
  const pl = game_here(game);
  const tile = warned_tile(game);
  if (tile < 0 || pl.cr_sp[i] !== SP_UNTUVA || pl.cr_st[i] === ST_FULL || pl.cr_st[i] === ST_CURL) return 0;
  const dx = Math.abs(pl.cr_x[i] - (tile % TILE_KEY));
  return Math.max(dx, Math.abs(pl.cr_y[i] - ((tile / TILE_KEY) | 0))) <= STRIKE_STARTLE ? 1 : 0;
}

// A warned strike that is new starts the flinch clock (fx.flinch_at); the Untuvas near it flinch for WILD_FLINCH_MS from then. Called
// once a sync, before the creatures.
export function flinch_note(fx, game, now) {
  const tile = warned_tile(game);
  if (tile === fx.flinch_tile) return;
  fx.flinch_tile = tile;
  fx.flinch_at = now;
}

// The slot's glow clock, kept like the alert's: she stands still, so her wild_at is when she began to glow (bit s of fx.glow_bits) and
// then when she stopped (bit s + 16: she sinks). The sink plays once, WILD_EMBER_MS, and the bit is dropped when it is over, or when
// another clock takes her wild_at first (glow_end: a step, an alert, a meal); one that stops glowing as she steps off does not sink.
// The bits start clear with each place (wild_sync). One met glowing rises like the rest.
export function glow_end(fx, slot) {
  fx.glow_bits &= ~(0x10000 << slot);
}

export function glow_note(fx, slot, glowing, now) {
  const bit = 1 << slot;
  const on = (fx.glow_bits & bit) !== 0;
  const stands = fx.wild_from_x[slot] === fx.wild_to_x[slot] && fx.wild_from_y[slot] === fx.wild_to_y[slot];
  if (glowing === on) {
    if (!glowing && (!stands || now - fx.wild_at[slot] >= WILD_EMBER_MS)) glow_end(fx, slot);   // a step ends the sink too
    return;
  }
  if (glowing) { fx.glow_bits = (fx.glow_bits | bit) & ~(bit << 16); if (stands) fx.wild_at[slot] = now; return; }
  fx.glow_bits &= ~bit;
  if (stands) { fx.glow_bits |= bit << 16; fx.wild_at[slot] = now; }
}

// What her ember shows of her glow: EMBER_GLOWING while she glows, EMBER_SANK after she stopped, else EMBER_QUIET; fx.wild_at is the time.
export const EMBER_QUIET = 0;
export const EMBER_GLOWING = 1;
export const EMBER_SANK = 2;
export function glow_of(fx, slot) {
  if ((fx.glow_bits & (1 << slot)) !== 0) return EMBER_GLOWING;
  return (fx.glow_bits & (0x10000 << slot)) !== 0 ? EMBER_SANK : EMBER_QUIET;
}

// The state the watch clock reads: an Azkon planted in rain (ST_HUDDLE) or standing firm (ST_HAB) keeps her watch's pose.
export const watch_state = (pl, i) => (pl.cr_sp[i] === SP_AZKON && (pl.cr_st[i] === ST_HUDDLE || is_firm(pl, i)) ? ST_WATCH : pl.cr_st[i]);

// A creature in ST_WATCH (startled, an Azkon stands her ground) starts her watch clock (fx.watch_at); when it ends, fx.watch_off.
export function alert_note(fx, slot, st, now) {
  const bit = 1 << slot;
  const alert = st === ST_ALERT;
  if ((st === ST_WATCH ? 1 : 0) !== ((fx.wild_watching >> slot) & 1)) {
    fx.wild_watching ^= bit;
    if (st === ST_WATCH) { fx.watch_at[slot] = now; fx.watch_off[slot] = -1; } else fx.watch_off[slot] = now;
  }
  if (!alert) fx.wild_alerted &= ~bit;
  else if ((fx.wild_alerted & bit) === 0) {
    fx.wild_alerted |= bit;
    const stands = fx.wild_from_x[slot] === fx.wild_to_x[slot] && fx.wild_from_y[slot] === fx.wild_to_y[slot];
    if (stands && !clip_kept(fx, slot, now)) { fx.wild_at[slot] = now; glow_end(fx, slot); }
  }
}

// A creature's slide is over once WILD_TWEEN_MS have passed: its ends meet, so her eat clock begins at her meal, not at her last step.
function slide_over(fx, slot, now) {
  if (now - fx.wild_at[slot] < slide_ms(fx, slot)) return;
  fx.wild_from_x[slot] = fx.wild_to_x[slot];
  fx.wild_from_y[slot] = fx.wild_to_y[slot];
}

// eat_note and the fruit's tile for creature i of slot `slot` (wild_sync).
export function eat_marks(fx, slot, game, i, now) {
  const pl = game_here(game);
  sniff_note(fx, slot, telling_of(pl, i) === 1, now);
  slide_over(fx, slot, now);
  if (lean_of(pl.cr_sp[i]) === null) {
    eat_note(fx, slot, eating_of(pl, game, i), now, drink_up(pl, i));
    fruit_put(fx, slot, 0);
    return;
  }
  const eating = eating_of(pl, game, i) || clip_kept(fx, slot, now);
  eat_note(fx, slot, eating, now, 0);   // an Azkon has no drink's up frame
  if (!eating) fruit_put(fx, slot, fruit_beside(pl, i));
}

// The species whose eat, alert or shake poses show (the Untuva, the Tuikis, the Azkon and the Rupar only eat and sleep).
const WILD_ACT_SPECIES = [SP_LOIKA, SP_UNTUVA, SP_TUIKIS, SP_AZKON, SP_RUPAR, SP_PEPLOS, SP_WICKLE, SP_TULIKO];

// Her eat frame, and for an Azkon with a fruit beside her the lean toward it; her fruit shows from her first eat frame through the bite.
function eat_pose(pose, sp, now, eating, at_pod) {
  if (pose.dig >= 0) {   // a Rupar digs: her eat frame of the dig, the soil over it (render/dig.mjs), where she dug
    pose.eat = DIG_EAT[pose.dig];
    pose.dx = 0;
    dig_stay(pose);
    return;
  }
  if (tdig_eat_pose(pose) === 1) return;   // a Tuikis scrapes, where she dug (render/tuikis-dig.mjs)
  pose.eat = at_pod === 1 ? CREATURE_EAT_HEAD_DOWN : eat_frame(pose, pose.eat_at, now, eating);
  if (!eating) pose.dx = 0;   // her kept clip, after her meal (full): no jiggle
  if (lean_of(sp) === null || pose.side === 0) return;
  eat_lean(pose, pose.eat_at, now);
  if (pose.eat > EAT_BITE) pose.ghost = 0;
}

// She eats in the rules, or (an Azkon, pose.kept) her clip goes on after the rules have ended her meal.
const eats_now = (pl, game, i, pose) => eating_of(pl, game, i) || pose.kept === 1 || pose.dig >= 0 || tdig_eat(pose.tdig) >= 0;

// Her dash: four flee frames in a loop, one each WILD_FLEE_MS, shown only while she slides in ST_FLEE (the leaner trunk is for a dash:
// never held, never slowed). When she stops, or without motion, she shows her walk or idle as before.
const flee_frame = (now) => Math.floor(now / WILD_FLEE_MS) % CREATURE_FLEE_FRAMES;

// The kinds that have flee frames: the Loika and the Tuikis.
const flee_kind = (sp) => sp === SP_LOIKA || sp === SP_TUIKIS;

// The Loika's dash and the Tuikis's scuttle: only while she slides, never held; when it is over (pose.rest) her speed lines go too.
function flee_pose(pose, sp, now) {
  if (!flee_kind(sp) || pose.motion === 0) return;
  if (pose.step >= 0) pose.flee = flee_frame(now);
  else pose.rest = 1;
}

// The Loika's own poses when she does not eat or flee: the alert, the shake.
function loika_acts(pose, pl, i, since, now) {
  if (pl.cr_st[i] === ST_ALERT && since >= 0) pose.alert = alert_of(pose, since, now);
  else if (pose.motion !== 0 && wild_motion(pl, i) === MOTION_SHAKE) {
    pose.shake = Math.floor(now / WILD_SHAKE_MS) % CREATURE_SHAKE_FRAMES;
    pose.dx = 0;
  }
}

export const wild_walks = (pl, i) => (wild_steps(pl.cr_st[i]) === 1 || (walks_to_bush(pl, i) && pl.cr_st[i] === ST_HAB) ? 1 : 0);

// Does a Tuikis glow now: she has settled (ST_GLOW), or her glow habit plays through its tell and its first three beats (the light rises
// from the tell and holds at the third beat; the fourth lets it sink: glow_note).
export const GLOW_LIT_BEATS = 3;
const glow_plays = (pl, i) => pl.cr_sp[i] === SP_TUIKIS && pl.cr_hab[i] !== HAB_NONE && pl.cr_hab_n[i] - pl.cr_hab_tell[i] < GLOW_LIT_BEATS;
export const glowing_of = (pl, i) => (pl.cr_st[i] === ST_GLOW || glow_plays(pl, i) ? 1 : 0);

// Her tell's clock (fx.sniff_at): started when it begins, and kept after it ends until WILD_SNIFF_HOLD_MS have passed, so that a fast press
// does not cut the swap short. Called once a sync for each creature of the place.
export function sniff_note(fx, slot, telling, now) {
  const bit = 1 << slot;
  if (telling && (fx.wild_sniffing & bit) === 0) { fx.wild_sniffing |= bit; fx.sniff_at[slot] = now; }
  else if (!telling) fx.wild_sniffing &= ~bit;
}

// When the sniff of the creature in slot `slot` began (ms), or -1 when she is not sniffing now.
export function sniff_since(fx, slot, now) {
  if (slot < 0) return -1;
  return (fx.wild_sniffing & (1 << slot)) !== 0 || now - fx.sniff_at[slot] < WILD_SNIFF_HOLD_MS ? fx.sniff_at[slot] : -1;
}

// An Untuva whose sniff clock (pose.sniff_at) runs stands still, her bob stopped, and swaps her idle-0 and her sniff frame every
// WILD_SNIFF_MS from when it began (the sniff first). With less motion she holds the sniff frame. Returns 1 when she does.
function sniffs(pose, sp, now) {
  if (sp !== SP_UNTUVA || pose.sniff_at < 0 || pose.step >= 0) return 0;
  pose.sniff = pose.motion === 0 || Math.floor((now - pose.sniff_at) / WILD_SNIFF_MS) % 2 === 0 ? 1 : 0;
  pose.flinch = pose.sniff === 1 ? 1 : -1;   // her sniff frame is the second of her own (render/creaturepose.mjs)
  pose.idle = 0;
  pose.dx = 0;
  pose.dy = 0;
  return 1;
}

// An Untuva whose flinch clock (pose.flinch_at) runs shows her flinch frame for WILD_FLINCH_MS, still. Returns 1 when she does.
function flinches(pose, sp, now) {
  if (sp !== SP_UNTUVA || pose.motion === 0 || pose.flinch_at < 0 || now - pose.flinch_at >= WILD_FLINCH_MS) return 0;
  pose.flinch = 0;
  pose.dx = 0;
  return 1;
}

// An Azkon planted: her setting frame for WILD_PLANTED_MS from when her watch began (pose.watch_at), then her held frame while it lasts;
// the setting frame again for WILD_PLANTED_MS after it ends (pose.watch_off), on the way back to her idle. With less motion: the held
// frame only, while she watches. She is still, and a slide or her sleep shows none.
function planted_pose(pose, pl, i, now) {
  if (pose.step >= 0) return;
  if (pose.watch_at >= 0) pose.planted = pose.motion !== 0 && now - pose.watch_at < WILD_PLANTED_MS ? 0 : 1;
  else if (pose.motion !== 0 && pose.watch_off >= 0 && now - pose.watch_off < WILD_PLANTED_MS && pl.cr_st[i] === ST_IDLE) pose.planted = 0;
  if (pose.planted >= 0) pose.dx = 0;
}

// Is she on the tile she is bound for at midday, her sunning spot?
function at_sun_spot(pl, i) {
  const target = pl.cr_go_tile[i];
  const there = target >= 0 && pl.cr_go_part[i] === RT_MIDDAY && pl.cr_x[i] === target % TILE_KEY;
  return there && pl.cr_y[i] === ((target / TILE_KEY) | 0);
}

// A Rupar lies flat in the sun at midday (SPF_SUNS): at her sunning spot, still, she lies in her first slat picture; while her habit
// plays her tell and her first and last beats show it and her second and third show the second, her slats held. Returns 1 when she lies.
function slat_pose(pose, game, i) {
  const pl = game_here(game);
  if ((SP_FLAGS[pl.cr_sp[i]] & SPF_SUNS) === 0 || pose.step >= 0 || pl.cr_hide[i] !== 0) return 0;
  const playing = habit_row(pl.cr_sp[i], pl.cr_hab[i]) === ROW_SUN;
  if (!playing && (!at_sun_spot(pl, i) || pl.cr_st[i] !== ST_IDLE)) return 0;
  const beat = playing ? pl.cr_hab_n[i] - pl.cr_hab_tell[i] : -1;
  pose.slat = SUN_SLAT[Math.max(0, Math.min(beat, SUN_SLAT.length - 1))];
  pose.idle = 0;
  pose.dx = 0;
  pose.dy = 0;
  return 1;
}

// An Untuva's own pose: her flinch, else her sniff. Returns 1 when she is in one.
function untuva_pose(pose, sp, now) {
  return flinches(pose, sp, now) === 1 || sniffs(pose, sp, now) === 1 ? 1 : 0;
}

// Is the Wickle i drawn in tall grass (the tile of pose.x, pose.y: its ground, or a tall grass prop of the level `lv`). 0 for other kinds.
export function wickle_in_grass(lv, pl, i, pose) {
  if (pl.cr_sp[i] !== SP_WICKLE || !lv.cw) return 0;
  return tall_grass_at(lv, Math.round(pose.x / TILE) - APRON, Math.round(pose.y / TILE) - APRON);
}

// How many px lower the Wickle i is drawn where she is drawn (the tile of pose.x, pose.y): in tall grass (the ground, or a tall grass prop
// of the place's `lv`) WICKLE_GRASS_DROP while she moves (pose.step: she rocks on her picture's walk); 0 while she keeps still there,
// swaying too (the grass clump stands in front of her, render/pieces.mjs) or sleeps curled (pose.asleep).
// 0 for any other kind, and out of the grass.
export function wickle_drop(lv, pl, i, pose) {
  return wickle_in_grass(lv, pl, i, pose) * (pose.asleep !== 1 && pose.step >= 0 ? WICKLE_GRASS_DROP : 0);
}

// How long one of her walk frames lasts: the Peplos's flutter, played faster, is her flee, and her flutter off at the last beat of her dew.
const flutters = (pl, i) => pl.cr_sp[i] === SP_PEPLOS && (pl.cr_st[i] === ST_FLEE || dew_beat(pl, i) >= BEATS - 1);
const walk_ms = (pl, i) => (flutters(pl, i) ? WILD_FLUTTER_FLEE_MS : WILD_WALK_MS);

// The kinds that walk by their pictures, in the order of the rows of FOOT_WALKS (foot-walk.mjs): fx.wild_foot is 1 + the place, 0 for none.
const FOOT_KINDS = [SP_WICKLE, SP_TULIKO];
export const foot_row = (sp) => FOOT_KINDS.indexOf(sp) + 1;

// Which frame of her row she shows while she walks (her idle frames come first), by the clock; the Wickle's and the Tuliko's is the
// picture of her walk she is in (`pic`, foot-walk.mjs: a place in the pics of her row).
export function walk_frame(game, i, now, pic) {
  const pl = game_here(game), row = foot_row(pl.cr_sp[i]);
  return row > 0 ? FOOT_WALKS[row - 1].pics[pic] : CREATURE_IDLE_FRAMES + Math.floor(now / walk_ms(pl, i)) % CREATURE_WALK_FRAMES;
}

// A Peplos settled (calm for 3 actions on an idle state, as the Tuikis's rule) holds her two settled frames, one each
// WILD_SETTLED_MS, still.
// With less motion she holds the first.
function peplos_acts(pose, pl, i, now) {
  if (pl.cr_hab[i] === HAB_BOUNCE) return bounce_acts(pose, pl, i);
  pose.shadow = pose.step >= 0 ? 1 : 0;   // her shadow, while she slides on her flutter frames (render/pieces.mjs)
  if (pl.cr_st[i] === ST_CURL || pose.step >= 0 || tuikis_settled(pl, i) === 0) return;
  pose.settled = pose.motion === 0 ? 0 : Math.floor(now / WILD_SETTLED_MS) % 2;
  pose.dx = 0;
}

// Her bounce's frame (her bob frames 0 to 3, art.creature_peplos_bob): landed, wings raised, for the tell and her last beat; her hop,
// her higher hop and her hover over the grass on the first three beats. Her shadow stays on the ground while a hop lifts her.
const BOUNCE_FRAMES = [1, 2, 3, 0];
const BOUNCE_HIGHER = 1;        // the beat of her higher hop ("another, higher")
const BOUNCE_HIGHER_LIFT = 2;
function bounce_acts(pose, pl, i) {
  const beat = pl.cr_hab_n[i] - pl.cr_hab_tell[i];
  pose.bounce = beat < 0 ? 0 : BOUNCE_FRAMES[Math.min(beat, BEATS - 1)];
  pose.shadow = pose.bounce > 0 ? 1 : 0;
  pose.dx = 0;
  pose.dy = beat === BOUNCE_HIGHER ? -BOUNCE_HIGHER_LIFT : 0;   // her higher hop is drawn two pixels up, her shadow not
}

// The pose of a kind whose habit is its own (an Untuva's, a Rupar's in the sun, a Wickle's gaze, a Tuliko's airing or hop): 1 when drawn.
function own_pose(pose, game, i, now) {
  const own = untuva_pose(pose, game_here(game).cr_sp[i], now) === 1 || slat_pose(pose, game, i) === 1;
  return own || wickle_pose(pose, game, i) === 1 || air_pose(pose, game, i, now) === 1 || hop_pose(pose, game, i) === 1 ? 1 : 0;
}

// She drinks in her own frames, but not while she flutters off at the last beat of her dew.
const drinks_now = (pose, pl, i) => drinking_of(pl, i) && !(pose.step >= 0 && dew_beat(pl, i) >= BEATS - 1);

// Sets pose.eat, pose.alert and pose.shake (and takes the jiggle away from a shake) of creature i, whose pose.game, pose.frame and
// pose.motion and pose.eat_at (when she began to eat) are set; `since` is when she became alert (-1 when she is not).
export function wild_acts(pose, game, i, since, now) {
  const pl = game_here(game);
  pose.eat = -1;
  pose.drink = -1;
  pose.settled = -1;
  pose.bounce = -1;
  pose.shadow = 0;
  pose.lean = 0;
  pose.alert = -1;
  pose.shake = -1;
  pose.flee = -1;
  pose.rest = 0;
  pose.flinch = -1;
  pose.sniff = -1;
  pose.slat = pose.gaze = pose.air = pose.hop = -1;
  pose.planted = -1;
  pose.dig = dig_frame(game, i, pose.motion, now);
  const sp = pl.cr_sp[i];
  if (pose.game !== 1 || !WILD_ACT_SPECIES.includes(sp)) return;
  if (own_pose(pose, game, i, now) === 1) return;
  if (drinks_now(pose, pl, i)) drink_frame(pose, pose.eat_at, now);
  else if (sp === SP_PEPLOS) peplos_acts(pose, pl, i, now);   // she drinks and settles; she eats nothing, and flees by flutter (below)
  else if (eats_now(pl, game, i, pose)) eat_pose(pose, sp, now, eating_of(pl, game, i), podw_buried_beside(pl.pod, pl.cr_x[i], pl.cr_y[i]));
  else if (pl.cr_st[i] === ST_FLEE) flee_pose(pose, sp, now);
  else if (sp === SP_AZKON) planted_pose(pose, pl, i, now);
  else if (sp === SP_LOIKA) loika_acts(pose, pl, i, since, now);   // the others have eat and sleep frames; the rest keep their idle
}
