// How a wild one's state moves her in the reference's drawCreature (index.html f901589 :5852-5858, the pose by `POSE` of
// src/render/creature-poses.mjs and the Tuikis' calm poses at :5750-5752): standing in her idle or nest pose she bobs a pixel to her own
// beat, shaking (the shake, a full belly, the glow, a habit's shake) she jiggles a pixel left and right, and in the others (alert, huddle,
// flee, eat, a Tuikis settled) she stands still. Her picture is her idle in all of these: the art desk painted no other pose of the kinds.
import { ST_IDLE, ST_FLEE, ST_APPROACH, ST_HAB, ST_SHELTER, ST_SEEK, ST_CURL, ST_WATCH } from '../data/creatures.mjs';
import { HAB_CALM, HAB_SHAKE } from '../data/habit.mjs';
import { SP_TUIKIS } from '../data/species.mjs';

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

// The motion of each state (the reference's POSE of the state): the idle, nest and watch poses bob, the shake, the full belly and the
// glow jiggle, the rest stand still. A habit's (ST_HAB) is by its beat, so its row is not read.
const STATE_MOTION = Uint8Array.from([
  MOTION_BOB, MOTION_STILL, MOTION_BOB, MOTION_STILL, MOTION_STILL, MOTION_BOB, MOTION_BOB, MOTION_STILL,
  MOTION_STILL, MOTION_BOB, MOTION_BOB, MOTION_SHAKE, MOTION_STILL, MOTION_SHAKE, MOTION_BOB, MOTION_SHAKE,
]);

// A Tuikis that settles (calm for 3 actions on an idle state) or curls stands still in the reference's settle and curl poses.
function tuikis_settled(pl, i) {
  const st = pl.cr_st[i];
  const idle_state = st === ST_IDLE || st === ST_SEEK || st === ST_SHELTER;
  return st === ST_CURL || (idle_state && pl.cr_calm[i] >= SETTLE_CALM) ? 1 : 0;
}

export function wild_motion(pl, i) {
  if (pl.cr_st[i] === ST_HAB) return habit_motion(pl, i);
  if (pl.cr_sp[i] === SP_TUIKIS && tuikis_settled(pl, i) === 1) return MOTION_STILL;
  return STATE_MOTION[pl.cr_st[i]];
}

// The states she slides in with her step frame (the reference's CR_MOVING): a tween in another state moves her in her picture only.
export function wild_steps(st) {
  return st === ST_IDLE || st === ST_SEEK || st === ST_APPROACH || st === ST_FLEE || st === ST_WATCH ? 1 : 0;
}
