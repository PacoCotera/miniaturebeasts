// A named Loika's idle beat (the reference's beatCalm, beatPhase, idleBeat and beatDueSet, index.html f901589 :3425-3519): at ease where
// she stands, at her haunt and in his sight, she now and then grooms, sniffs, grazes or looks up. Tried twice a second by the page's clock
// (rules/creatures.mjs creatures_beats) and after each of his actions that turns the place (creatures_tick). Picture and line only: no
// light, no counter, no rule of the world and no draw of the world's dice; her own tile, routine, habit and state are never written. What
// she is making is run-time (state/beat.mjs); the one saved thing is the action count of her next try (cr_bt).
import { SP_LOIKA } from '../data/species.mjs';
import { TILE } from '../data/walk.mjs';
import { ID_MAX } from '../data/night.mjs';
import { night_is_routine } from '../state/night.mjs';
import { HAB_NONE } from '../data/habit.mjs';
import {
  BEAT_LOOK, BEAT_AT_PLANT, BEAT_PH_NONE, BEAT_PH_GO, BEAT_PH_HOLD, BEAT_PH_BACK, BEAT_HOLD_MS, BEAT_HOLD_ACTS, BEAT_HOLD_CAP_MS,
  BEAT_STEP_MS, BEAT_LOOK_NEAR,
} from '../data/beat.mjs';
import { game_here } from '../state/game.mjs';
import { beat_track, beat_find, beat_clear } from '../state/beat.mjs';
import { game_cr_bt } from '../state/creature-turn.mjs';
import { cheb } from './cheb.mjs';
import { sight_reaches, sight_on_screen } from './sight.mjs';
import { beat_target } from './beat-target.mjs';
import {
  beat_hash_kind, beat_hash_rest, beat_hash_first, beat_hash_next, beat_hash_due,
} from './beat-hash.mjs';

// What the caller tells beat_try of the Loika (rules/creatures.mjs knows her tiles and her routine, which this file cannot import): 1 when
// the page's clock asks, 1 when this action's turn moved her, 1 when she stands at (within a tile of) the haunt her routine keeps her
// at, 1 when she is idle with no visitor drawn to her, and 1 while she lies curled asleep.
export function beat_ask_new() {
  return { timed: 0, moved: 0, at_haunt: 0, idle: 0, curled: 0 };
}

// A Loika, not hidden, idle, not drawn to a haunt, not bolted and in no habit (the first half of the reference's beatCalm).
function beat_idle(place, i, ask) {
  const idle = place.cr_sp[i] === SP_LOIKA && place.cr_hide[i] <= 0 && ask.idle === 1;
  return idle && place.cr_gone[i] === 0 && place.cr_hab[i] === HAB_NONE ? 1 : 0;
}

// May she make a beat now (the reference's beatCalm): a Loika, hidden, not idle, drawn to a haunt, bolted, in a habit, by a warm stone, in
// a crowd, her ease up, curled, out of his sight or off the screen: none of those.
function beat_calm(game, lv, i, ask) {
  const place = game_here(game);
  if (beat_idle(place, i, ask) === 0) return 0;
  if (place.cr_warm[i] >= 1 || place.cr_crowd[i] > 0 || place.cr_ease[i] >= 1) return 0;
  const x = place.cr_x[i];
  const y = place.cr_y[i];
  return ask.curled === 0 && sight_reaches(game, x, y) === 1 && sight_on_screen(game, x, y) === 1 ? 1 : 0;
}

// Has the hold run BEAT_HOLD_MS and has he made BEAT_HOLD_ACTS actions since (or has it run BEAT_HOLD_CAP_MS, whatever he did).
function hold_over(game, track, age) {
  const go = game.beat.go[track];
  if (age < go + BEAT_HOLD_MS) return 0;
  return game.acts - game.beat.act[track] >= BEAT_HOLD_ACTS || age >= go + BEAT_HOLD_CAP_MS ? 1 : 0;
}

// The way back: none once she is back at her tile, else how far she has still to go.
function phase_back(beat, track, go) {
  const elapsed = beat.now - beat.end_at[track];
  if (go === 0 || elapsed >= go) return BEAT_PH_NONE;
  beat.ph[track] = BEAT_PH_BACK;
  beat.along[track] = go - elapsed;
  return BEAT_PH_BACK;
}

// Where her beat is now by the clock (the reference's beatPhase): BEAT_PH_NONE (over, or she has moved), or go (f: how far along the way to
// her plant, 0 at her tile, 1 at the plant), hold or back (f from 1 down to 0). The hold ends once it has run BEAT_HOLD_MS and
// BEAT_HOLD_ACTS of his actions have passed (or BEAT_HOLD_CAP_MS, whatever he did): that moment is kept, and she is drawn back the way
// she went.
// f is the fraction beat.along / beat.of of the track, whole milliseconds both. The one writer of a beat's end.
export function beat_phase(game, track, x, y) {
  const beat = game.beat;
  beat.ph[track] = BEAT_PH_NONE;
  if (beat.on[track] === 0 || beat.x[track] !== x || beat.y[track] !== y) return BEAT_PH_NONE;
  const age = beat.now - beat.at[track];
  const go = beat.go[track];
  if (beat.end_at[track] < 0 && hold_over(game, track, age) === 1) beat.end_at[track] = beat.now;
  beat.of[track] = go;
  if (beat.end_at[track] >= 0) return phase_back(beat, track, go);
  beat.ph[track] = age < go ? BEAT_PH_GO : BEAT_PH_HOLD;
  beat.along[track] = age < go ? age : go;
  return beat.ph[track];
}

// How a creature i is drawn for her beat (the reference's beatShift, and the age beatTok reads): `on` 1 while she is in one; dx and dy the
// pixels she is drawn from her own tile (she goes to her plant and back); step her step picture (0 or 1, -1 for her idle's); face the way
// she faces (-1, 1, or 0 for her own); kind the beat's kind; hold the ms the hold has run (-1 outside it).
export function beat_pose_new() {
  return { on: 0, dx: 0, dy: 0, step: -1, face: 0, kind: 0, hold: -1, plant: 0 };
}

const STEP_MS = 170;   // the step pictures alternate at the reference's tween pace

function pose_walk(game, track, x, y, out) {
  const beat = game.beat;
  const toward = beat.stand_x[track] - x;
  const ph = beat.ph[track];
  out.dx = beat.of[track] === 0 ? 0 : Math.round((toward * TILE * beat.along[track]) / beat.of[track]);
  out.dy = beat.of[track] === 0 ? 0 : Math.round(((beat.stand_y[track] - y) * TILE * beat.along[track]) / beat.of[track]);
  out.step = ph === BEAT_PH_HOLD ? -1 : Math.floor(beat.now / STEP_MS) % 2;
  out.face = walk_face(ph, toward, Math.sign(beat.plant_x[track] - beat.stand_x[track]));
}

// The way she faces on her walk: the way she goes (toward) on the way there, the way she came on the way back, else toward her plant.
function walk_face(ph, toward, at_plant) {
  if (ph === BEAT_PH_GO) return Math.sign(toward);
  return ph === BEAT_PH_BACK ? -Math.sign(toward) : at_plant;
}

// What a beat adds to the pose besides the kind and the hold: a walk to a plant, or a look's turn to him.
function pose_kind(game, track, x, y, out) {
  const beat = game.beat;
  if (beat.kind[track] !== BEAT_LOOK) pose_walk(game, track, x, y, out);
  else if (beat.ph[track] === BEAT_PH_HOLD) out.face = beat.face[track];
}

export function beat_pose(game, i, out) {
  const place = game_here(game);
  const beat = game.beat;
  out.on = 0;
  const track = beat_find(beat, place.cr_id[i]);
  if (track < 0 || beat_phase(game, track, place.cr_x[i], place.cr_y[i]) === BEAT_PH_NONE) return;
  out.on = 1;
  out.kind = beat.kind[track];
  out.plant = beat.plant[track];
  out.hold = beat.ph[track] === BEAT_PH_HOLD ? beat.now - beat.at[track] - beat.go[track] : -1;
  out.dx = 0;
  out.dy = 0;
  out.step = -1;
  out.face = 0;
  pose_kind(game, track, place.cr_x[i], place.cr_y[i], out);
}

// Her next try by the clock: 4 to 7 s on, a pure hash of the seed, her id and how many she has tried (the reference's beatDueSet).
function beat_due_set(beat, track, seed, act) {
  beat.count[track] += 1;
  beat.due[track] = beat.now + beat_hash_due(seed, beat.id[track], act, beat.count[track]);
}

// The beat is over or lost: she rests at least BEAT_REST of his actions before the next.
function beat_end(game, lv, i, track) {
  const beat = game.beat;
  const act = game.acts;
  beat.on[track] = 0;
  game_cr_bt(game, i, act + beat_hash_rest(lv.cw.seed, beat.id[track], act));
  beat_due_set(beat, track, lv.cw.seed, act);
}

// Is her next try due: by the clock, the track's own; by his actions, the place's cr_bt. A Loika with no try kept yet gets one set now and
// does not try (the clock's first, too).
function beat_due(game, lv, i, ask) {
  const beat = game.beat;
  const place = game_here(game);
  const track = beat_find(beat, place.cr_id[i]);
  const seed = lv.cw.seed;
  if (ask.timed === 1) {
    if (beat.due[track] < 0) { beat_due_set(beat, track, seed, game.acts); return 0; }
    return beat.now >= beat.due[track] ? 1 : 0;
  }
  if (place.cr_bt[i] === 0) { game_cr_bt(game, i, game.acts + beat_hash_first(seed, beat.id[track])); return 0; }
  return game.acts >= place.cr_bt[i] ? 1 : 0;
}

const TARGET = { plant: 0, plant_x: 0, plant_y: 0, stand_x: 0, stand_y: 0, walk: 0 };

// What she does: groom, sniff or graze when a plant is within reach (and look when he is near), else a look when he is near, else
// none (-1) when there is neither a plant nor him.
function beat_pick(game, lv, i, track, has_plant) {
  const place = game_here(game);
  const near = cheb(place.cr_x[i], place.cr_y[i], game.x, game.y) <= BEAT_LOOK_NEAR ? 1 : 0;
  const plants = has_plant === 1 ? BEAT_AT_PLANT : 0;
  if (plants + near === 0) return -1;
  const pick = beat_hash_kind(lv.cw.seed, game.beat.id[track], game.acts, game.beat.count[track], plants + near);
  return pick < plants ? pick : BEAT_LOOK;
}

// The beat starts where she stands: at the plant she goes to (the tiles she walks to it set how long), or a look toward him.
function beat_start(game, i, kind, ask) {
  const beat = game.beat;
  const place = game_here(game);
  const track = beat_find(beat, place.cr_id[i]);
  const at_plant = kind !== BEAT_LOOK;
  beat.on[track] = 1;
  beat.kind[track] = kind;
  beat.at[track] = beat.now;
  beat.x[track] = place.cr_x[i];
  beat.y[track] = place.cr_y[i];
  beat.act[track] = game.acts;
  beat.end_at[track] = -1;
  beat.go[track] = at_plant ? BEAT_STEP_MS * TARGET.walk : 0;
  beat.plant[track] = at_plant ? TARGET.plant : 0;
  beat.plant_x[track] = at_plant ? TARGET.plant_x : 0;
  beat.plant_y[track] = at_plant ? TARGET.plant_y : 0;
  beat.stand_x[track] = at_plant ? TARGET.stand_x : 0;
  beat.stand_y[track] = at_plant ? TARGET.stand_y : 0;
  beat.face[track] = !at_plant && game.x !== place.cr_x[i] ? Math.sign(game.x - place.cr_x[i]) : 0;
  if (ask.timed === 0) {   // a beat the clock started is picture only: no action ends to settle a line
    beat.say_id = place.cr_id[i];
    beat.say_kind = kind;
    beat.say_plant = beat.plant[track];
  }
}

// Another place: the tracks are the old place's.
function beat_place(game) {
  if (game.beat.cell === game.cell) return;
  beat_clear(game.beat);
  game.beat.cell = game.cell;
}

// She makes none: an action that moved her, a Loika not named, or one not at her haunt.
function beat_held(game, id, ask) {
  if (ask.timed === 0 && ask.moved === 1) return 1;
  return night_is_routine(game.night, id) === 0 || ask.at_haunt === 0 ? 1 : 0;
}

// Creature i's idle beat, tried once (the reference's idleBeat). ask: see beat_ask_new
// (an action that moved her starts no beat and loses one in hand).
export function beat_try(game, lv, i, ask) {
  const place = game_here(game);
  const id = place.cr_id[i];
  if (id >= ID_MAX) return;
  beat_place(game);
  const track = beat_track(game.beat, id);
  if (track < 0) return;
  const x = place.cr_x[i];
  const y = place.cr_y[i];
  const calm = beat_calm(game, lv, i, ask);
  if (game.beat.on[track] === 1) {   // a beat in hand: she keeps it while she is at ease where she is
    if (calm === 1 && beat_phase(game, track, x, y) !== BEAT_PH_NONE) return;
    beat_end(game, lv, i, track);
  }
  if (calm === 0 || beat_held(game, id, ask) === 1) return;
  if (beat_due(game, lv, i, ask) === 0) return;
  beat_due_set(game.beat, track, lv.cw.seed, game.acts);
  game_cr_bt(game, i, game.acts + beat_hash_next(lv.cw.seed, id, game.acts));
  const kind = beat_pick(game, lv, i, track, beat_target(game, lv, i, TARGET));
  if (kind >= 0) beat_start(game, i, kind, ask);
}
