// How a wild one's state moves her in the reference's drawCreature (index.html f901589 :5852-5858, the pose by `POSE` of
// src/render/creature-poses.mjs and the Tuikis' calm poses at :5750-5752): standing in her idle or nest pose she bobs a pixel to her own
// beat, shaking (the shake, a full belly, the glow, a habit's shake) she jiggles a pixel left and right, and in the others (alert, huddle,
// flee, eat, a Tuikis settled) she stands still. Her picture is her idle in all of these: the art desk painted no other pose of the kinds.
import {
  ST_IDLE, ST_FLEE, ST_APPROACH, ST_HAB, ST_SHELTER, ST_SEEK, ST_CURL, ST_WATCH, ST_EAT, ST_ALERT, CREATURE_SHAKE_FRAMES,
  CREATURE_EAT_FRAMES, CREATURE_EAT_HEAD_DOWN, CREATURE_DRINK_LOW, CREATURE_DRINK_UP,
} from '../data/creatures.mjs';
import { WILD_ALERT_MS, WILD_EAT_MS, WILD_SHAKE_MS } from '../data/effects.mjs';
import { eat_lean, EAT_BITE } from './eat-fruit.mjs';
import { game_here } from '../state/game.mjs';
import { HAB_CALM, HAB_SHAKE } from '../data/habit.mjs';
import { SP_LOIKA, SP_UNTUVA, SP_TUIKIS, SP_AZKON, SP_RUPAR } from '../data/species.mjs';

export const MOTION_STILL = 0;
export const MOTION_BOB = 1;
export const MOTION_SHAKE = 2;

// The calm poses of a Tuikis ('settle' from 3 quiet actions, 'curl' from 6, or its own curl state) only follow an idle state.
const SETTLE_CALM = 3;

// A habit's pose by its beat since the tell ended (the reference's habitTick): the tell is the alert pose, the shake's first three
// beats the shake, the calm habit's first two the alert; else the idle.
function habit_motion(pl, i) {
  const beat = pl.cr_hab_n[i] - pl.cr_hab_tell[i];
  if (beat < 0) return MOTION_STILL;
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
export function wild_steps(st) {
  return st === ST_IDLE || st === ST_SEEK || st === ST_APPROACH || st === ST_FLEE || st === ST_WATCH ? 1 : 0;
}

// A plain Loika's signed frames for what she does: eating, alert, shaking (one pose of render/fx.mjs `wild` each; -1 when she is not).
// Eating: her four frames once through, in order, one each WILD_EAT_MS from when she began to eat (`eat_since`, ms), the last held, while
// she eats the fruit on the ground (ST_EAT) or from his hand (night.eat); without motion she holds the head-down frame.
// Alert: the first frame for WILD_ALERT_MS from when she became alert (`since`, ms), then the second as long as she stays so.
// Shaking: four frames in a loop, one each WILD_SHAKE_MS; they carry the sway,
// so no pixel jiggle is added. Without motion she holds the second alert frame and does not shake.

export const eating_of = (pl, game, i) => pl.cr_st[i] === ST_EAT || game.night.eat[pl.cr_id[i]] > 0;
const alert_of = (pose, since, now) => Number(pose.motion === 0 || now - since >= WILD_ALERT_MS);

const eat_frame = (pose, since, now) =>
  pose.motion === 0 ? CREATURE_EAT_HEAD_DOWN : Math.min(CREATURE_EAT_FRAMES - 1, Math.floor(Math.max(0, now - since) / WILD_EAT_MS));

// A Tuikis at a dew cup (standing in ST_EAT: she eats no fruit) drinks in her own frames instead of the eat frames.
export const drinking_of = (pl, i) => pl.cr_sp[i] === SP_TUIKIS && pl.cr_st[i] === ST_EAT;
// Is she on her last action of the drink (the head comes up)? The Tuikis's drink lasts two actions.
export const drink_up = (pl, i) => (drinking_of(pl, i) && pl.cr_t[i] <= 1 ? 1 : 0);

// Her drink, once through: her idle for the first beat, then the first drink frame while she leans in (the ease), the low frame held, the
// last frame once her last action comes, the lean eased out over it. Sets pose.drink (a frame, -1 for her idle) and pose.lean (0 to 1,
// how far toward the cup she is drawn). `since` is when she began, or, once pose.up is 1 (eat_note), when her last action began.
// Without motion she holds the low frame.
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
export const act_beat = (pose) => {
  const frame = Math.max(pose.shake, pose.alert, pose.eat, pose.drink);
  return frame < 0 ? -1 : frame + (pose.lean > 0 ? 4 * Math.round(pose.lean * 12) : 0);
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
    if (fx.wild_from_x[slot] === fx.wild_to_x[slot] && fx.wild_from_y[slot] === fx.wild_to_y[slot]) fx.wild_at[slot] = now;
  }
  if (!eating || up === 0 || (fx.wild_eating & (bit << UP_BITS)) !== 0 || now - fx.wild_at[slot] < DRINK_HOLD_MS) return;
  fx.wild_eating |= bit << UP_BITS;
  fx.wild_from_x[slot] = fx.wild_to_x[slot];
  fx.wild_from_y[slot] = fx.wild_to_y[slot];
  fx.wild_at[slot] = now;
}

// Her fruit's row, kept while she goes for it and eats it: 0 none, else 1 + (the fruit's row less hers, -1 to 1), when the fruit is
// beside her east or west. The two bits sit in the upper halves of fx.wild_eating and fx.wild_alerted (a fruit eater has no up frame and
// is not alert), so no RAM is added. Called after eat_note and alert_note, for creature i of slot `slot`.
const GHOST_BITS = 16;
function ghost_code(pl, i) {
  let code = 0;
  for (let k = 0; k < pl.fruit.count; k++) {
    const across = Math.abs(pl.fruit.x[k] - pl.cr_x[i]), down = pl.fruit.y[k] - pl.cr_y[i];
    if (pl.fruit.id[k] === pl.cr_fid[i] && across === 1 && Math.abs(down) <= 1) code = 2 + down;
  }
  return code;
}
export function ghost_note(fx, slot, pl, i) {
  const bit = 1 << (slot + GHOST_BITS), mine = pl.cr_sp[i] === SP_AZKON;
  if (mine && pl.cr_st[i] === ST_EAT) return;
  const code = mine && pl.cr_st[i] === ST_SEEK ? ghost_code(pl, i) : 0;
  fx.wild_alerted = code & 2 ? fx.wild_alerted | bit : fx.wild_alerted & ~bit;
  if (mine) fx.wild_eating = code & 1 ? fx.wild_eating | bit : fx.wild_eating & ~bit;
}

// The fruit's row of the eater of slot `slot` less hers (-1 to 1) plus 2: 0 when none is kept.
export const ghost_of = (fx, slot) => ((fx.wild_eating >>> (slot + GHOST_BITS)) & 1) + 2 * ((fx.wild_alerted >>> (slot + GHOST_BITS)) & 1);

// eat_note and ghost_note for creature i of slot `slot` (wild_sync).
export function eat_marks(fx, slot, game, i, now) {
  const pl = game_here(game);
  eat_note(fx, slot, eating_of(pl, game, i), now, drink_up(pl, i));
  ghost_note(fx, slot, pl, i);
}

// The species whose eat, alert or shake poses show (the Untuva, the Tuikis, the Azkon and the Rupar only eat and sleep).
const WILD_ACT_SPECIES = [SP_LOIKA, SP_UNTUVA, SP_TUIKIS, SP_AZKON, SP_RUPAR];

// Her eat frame, and for an Azkon with a fruit beside her the lean toward it; her fruit shows from her first eat frame through the bite.
function eat_pose(pose, sp, now) {
  pose.eat = eat_frame(pose, pose.eat_at, now);
  if (sp !== SP_AZKON || pose.ghost === 0) return;
  eat_lean(pose, pose.eat_at, now);
  if (pose.eat > EAT_BITE) pose.ghost = 0;
}

// Sets pose.eat, pose.alert and pose.shake (and takes the jiggle away from a shake) of creature i, whose pose.game, pose.frame and
// pose.motion and pose.eat_at (when she began to eat) are set; `since` is when she became alert (-1 when she is not).
export function wild_acts(pose, game, i, since, now) {
  const pl = game_here(game);
  pose.eat = -1;
  pose.drink = -1;
  pose.lean = 0;
  pose.alert = -1;
  pose.shake = -1;
  const sp = pl.cr_sp[i];
  if (pose.game !== 1 || !WILD_ACT_SPECIES.includes(sp)) return;
  if (drinking_of(pl, i)) drink_frame(pose, pose.eat_at, now);
  else if (eating_of(pl, game, i)) eat_pose(pose, sp, now);
  else if (sp !== SP_LOIKA) return;   // the Untuva, the Tuikis, the Azkon and the Rupar have eat and sleep frames; their other poses keep their idle
  else if (pl.cr_st[i] === ST_ALERT && since >= 0) pose.alert = alert_of(pose, since, now);
  else if (pose.motion !== 0 && wild_motion(pl, i) === MOTION_SHAKE) {
    pose.shake = Math.floor(now / WILD_SHAKE_MS) % CREATURE_SHAKE_FRAMES;
    pose.dx = 0;
  }
}
