// Unit tests of rules/habit.mjs: the tell's length, the card's want, when the sleep habit is due, what the tell lifts and says, the
// four beats, the day's record, a habit lost, and the habit holding her action in
// creatures_tick. Made-up open places (no baked land); the Loika's haunts are only her bed's slot, which is all the habit reads. Run:
// node --test src/rules/habit.test.mjs
import { WORD_TELL_KEEP } from '../data/habit-words.mjs';
const KEEP = ' · ' + WORD_TELL_KEEP;   // the tell line's once-only closing words (editorial's), said while something is still to learn
import test from 'node:test';
import assert from 'node:assert/strict';
import { habit_tell, habit_want, habit_due, habit_tick, habit_ease, habit_asleep } from './habit.mjs';
import { creatures_tick } from './creatures.mjs';
import {
  game_new, game_set_pos, game_set_cell, game_light_spend, game_here, game_notes_reset,
} from '../state/game.mjs';
import { night_met_add, night_sleep_set, night_shake_set } from '../state/night.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import {
  SLOT_BED, SLOT_WATER, SLOT_N, NO_SITE, TILE_KEY, RT_DUSK, RT_DUSK2, RT_NIGHT, RT_MORNING,
  ST_FLEE, ST_ALERT, ST_APPROACH, ST_WATCH, ST_HAB, ST_IDLE,
} from '../data/creatures.mjs';
import { GAIT_CREEP, EASE_UP, EASE_WATCH, EASE_GONE } from '../data/ease.mjs';
import { MSG_HAB_TELL, MSG_HAB_BEAT, MSG_HAB_LOST, EV_TELL } from '../data/codes.mjs';
import {
  HAB_NONE, HAB_SLEEP, HAB_CALM, HAB_SHAKE, HAB_N, BEATS, DAY_PLAYED, DAY_LOST, GOT_COAT, GOT_FACE, GOT_PLACE,
  WANT_COAT, WANT_FACE, WANT_PLACE,
  WANT_KNOWN, PRI_TOLD, PRI_TELL, PRI_LOST, PRI_BEAT,
} from '../data/habit.mjs';
const ALL_MISSING = GOT_COAT | GOT_FACE | GOT_PLACE;   // a Loika met for the first time: every square of the habit is still to learn
import { game_told_put } from '../state/creature-routine.mjs';
import { loika_name, LOIKA_NAME_COUNT } from '../data/loika-names.mjs';
import { type_wrap, type_w, MSG_ROOM } from '../ui/type.mjs';
import { habit_tell_line, habit_beat_line, habit_lost_line, habit_card } from '../ui/habit-lines.mjs';
import { MSG_TEXT, MSG_COMPOSE } from '../ui/line-table.mjs';
import { game_cr_add, game_cr_haunts } from '../state/creature.mjs';
import { game_cr_go, game_cr_wet } from '../state/creature-turn.mjs';
import { game_cr_hab_start, game_cr_bolt, game_cr_ease_set } from '../state/creature-routine.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { sites_new } from '../state/sites.mjs';
import { weather_band_set } from '../state/weather.mjs';

const blocked = Uint8Array.from([0, 1]);
function field(w, h) {
  const lv = level_make(place_hand(w, h), blocked);
  lv.veilable.fill(1);
  // one site, her bed at (5, 5): a bolt that has ended gives her routine's target back, and the walk's fields
  const sites = sites_new();
  sites.count = 1;
  sites.x[0] = 5;
  sites.y[0] = 5;
  lv.cw = {
    sites, seed: 7, field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(w * h), scratch: new Int16Array(w * h),
    loika_n: 0, loika_id: new Int16Array(12),
  };
  return lv;
}
const ID = 8;

// A named Loika (wary 50, drive 60: a tell of 4) at her bed (5, 5) with her routine's target there for the routine part rt, the
// explorer at (px, 5), the clock at `spent`.
function scene(spent, rt, px = 9, named = 1) {
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_set_pos(g, px, 5);
  game_light_spend(g, spent);
  const i = game_cr_add(g, cr_spec({ id: ID, x: 5, y: 5, wary: 50, drive: 60 }));
  for (let s = 0; s < SLOT_N; s++) game_cr_haunts(g, i, s, s === SLOT_BED ? 0 : NO_SITE);
  game_cr_go(g, i, rt, 5 * TILE_KEY + 5);
  if (named) night_met_add(g.night, ID, 1);
  return { g, lv: field(20, 16), i };
}
const notes = (g) => Array.from({ length: g.note_n }, (_, k) => [g.note_kind[k], g.note_a[k], g.note_pri[k]]);
function tick(s, turned = 0) {
  game_notes_reset(s.g);
  return habit_tick(s.g, s.lv, s.i, RT_DUSK, turned);
}
const lifted = (g) => Array.from(game_here(g).seen.subarray(0, 16)).map((row) => row.toString(2).split('1').length - 1);

test('her tell is 2 actions, one more when she is wary (a half or more), one more when she is steady (drive under 1)', () => {
  assert.equal(habit_tell(0, 140), 2);
  assert.equal(habit_tell(0, 100), 2);
  assert.equal(habit_tell(49, 140), 2);
  assert.equal(habit_tell(50, 140), 3);
  assert.equal(habit_tell(100, 140), 3);
  assert.equal(habit_tell(0, 99), 3);
  assert.equal(habit_tell(0, 60), 3);
  assert.equal(habit_tell(50, 60), 4);
  assert.equal(habit_tell(100, 60), 4);
});

test('the card asks her coat, then her face, then where she goes; all three given, it is learned', () => {
  const g = game_new();
  assert.equal(habit_want(g, ID, HAB_SLEEP), WANT_COAT);
  g.night.hab_rec[ID * HAB_N + HAB_SLEEP] = GOT_COAT;
  assert.equal(habit_want(g, ID, HAB_SLEEP), WANT_FACE);
  g.night.hab_rec[ID * HAB_N + HAB_SLEEP] = GOT_COAT | GOT_PLACE;
  assert.equal(habit_want(g, ID, HAB_SLEEP), WANT_FACE);
  g.night.hab_rec[ID * HAB_N + HAB_SLEEP] = GOT_COAT | GOT_FACE;
  assert.equal(habit_want(g, ID, HAB_SLEEP), WANT_PLACE);
  g.night.hab_rec[ID * HAB_N + HAB_SLEEP] = GOT_COAT | GOT_FACE | GOT_PLACE;
  assert.equal(habit_want(g, ID, HAB_SLEEP), WANT_KNOWN);
  assert.equal(habit_ease(g, 0), 0);
});

test('the sleep habit is due at dusk or night, at her bed, in the routine part her target was made for', () => {
  const dusk = scene(1500, RT_DUSK);
  assert.equal(habit_due(dusk.g, dusk.lv, dusk.i, RT_DUSK, 0), HAB_SLEEP);
  const night = scene(1680, RT_NIGHT);
  assert.equal(habit_due(night.g, night.lv, night.i, RT_NIGHT, 0), HAB_SLEEP);
  const day = scene(300, RT_MORNING);
  assert.equal(habit_due(day.g, day.lv, day.i, RT_MORNING, 0), HAB_NONE, 'not in the morning');
  const turned = scene(300, RT_NIGHT);
  assert.equal(habit_due(turned.g, turned.lv, turned.i, RT_NIGHT, 1), HAB_SLEEP, 'the press that turned the day is in the night that ends');
  const made_for_dusk = scene(1500, RT_DUSK);
  assert.equal(habit_due(made_for_dusk.g, made_for_dusk.lv, made_for_dusk.i, RT_DUSK2, 0), HAB_NONE, 'her target is for another part');
});

test('not due: a cave, her sleep in the day\'s record, 2 tiles from her spot, her haunt that part not her bed, no bed', () => {
  const cave = scene(1500, RT_DUSK);
  cave.lv.ground = GROUND_CAVE;
  assert.equal(habit_due(cave.g, cave.lv, cave.i, RT_DUSK, 0), HAB_NONE);
  const played = scene(1500, RT_DUSK);
  night_sleep_set(played.g.night, ID, DAY_LOST);
  assert.equal(habit_due(played.g, played.lv, played.i, RT_DUSK, 0), HAB_NONE);
  const far = scene(1500, RT_DUSK);
  game_cr_go(far.g, far.i, RT_DUSK, 5 * TILE_KEY + 8);
  assert.equal(habit_due(far.g, far.lv, far.i, RT_DUSK, 0), HAB_NONE);
  const two = scene(1500, RT_DUSK);
  game_cr_go(two.g, two.i, RT_DUSK, 5 * TILE_KEY + 7);
  assert.equal(habit_due(two.g, two.lv, two.i, RT_DUSK, 0), HAB_NONE, '2 tiles from her spot is too far');
  const near = scene(1500, RT_DUSK);
  game_cr_go(near.g, near.i, RT_DUSK, 6 * TILE_KEY + 6);
  assert.equal(habit_due(near.g, near.lv, near.i, RT_DUSK, 0), HAB_SLEEP, 'within 1 of the spot, on the diagonal too');
  const no_bed = scene(1500, RT_DUSK);
  game_cr_haunts(no_bed.g, no_bed.i, SLOT_BED, NO_SITE);
  assert.equal(habit_due(no_bed.g, no_bed.lv, no_bed.i, RT_DUSK, 0), HAB_NONE);
  const water = scene(1500, RT_DUSK);
  game_cr_haunts(water.g, water.i, SLOT_WATER, 1);
  game_here(water.g).cr_late[water.i] = 50;   // a late one keeps her water haunt in the dusk, her bed in its last 20 light
  assert.equal(habit_due(water.g, water.lv, water.i, RT_DUSK, 0), HAB_NONE);
  assert.equal(habit_due(water.g, water.lv, water.i, RT_DUSK2, 0), HAB_NONE, 'her target is for the dusk');
});

test('the tell starts it: she stands still on the count 0 with a tell of 4; her tile and the eight round it are lifted; the box says the tell and her card at priority 4', () => {
  const s = scene(1500, RT_DUSK);
  assert.equal(tick(s), 1);
  const p = game_here(s.g);
  assert.deepEqual([p.cr_hab[s.i], p.cr_hab_n[s.i], p.cr_hab_tell[s.i], p.cr_st[s.i]], [HAB_SLEEP, 0, 4, ST_HAB]);
  assert.deepEqual(notes(s.g), [[MSG_HAB_TELL, ALL_MISSING | ((ID + 1) << 3), PRI_TOLD]]);
  assert.deepEqual(Array.from(s.g.ev_kind.subarray(0, s.g.ev_count)), [EV_TELL], 'the tell sounds once, with her line');
  assert.deepEqual(lifted(s.g).slice(3, 8), [0, 3, 3, 3, 0], 'x 4 to 6 of rows 4 to 6: nothing between him and her');
  assert.equal(game_here(s.g).seen[5], 0x70);
  assert.equal(lifted(s.g).reduce((a, b) => a + b, 0), 9);
});

test('a Loika he has not met is not told by the veil: her tell is said at priority 2 when she is in sight, and nothing is lifted', () => {
  const s = scene(1500, RT_DUSK, 9, 0);
  assert.equal(tick(s), 1);
  assert.deepEqual(notes(s.g), [[MSG_HAB_TELL, ALL_MISSING | ((ID + 1) << 3), PRI_TELL]]);
  assert.equal(lifted(s.g).reduce((a, b) => a + b, 0), 0);
});

test('an old told mark does not make a later habit\'s line hers when that habit starts with no tell line', () => {
  const s = scene(1500, RT_DUSK, 19, 0);   // not named and far from him: no tell line is said
  game_told_put(s.g, ID, 1);   // the mark an earlier habit left
  assert.equal(tick(s), 1);
  assert.deepEqual(notes(s.g), []);
  assert.equal(s.g.ev_count, 0, 'no line, no tell sound');
  assert.equal(s.g.told.has(ID), false);
});

test('ten tiles off, past the view\'s window: named and within ten, her round is lifted and the tell is said at priority 4; eleven off: nothing lifted, nothing said', () => {
  const s = scene(1500, RT_DUSK, 15);
  assert.equal(tick(s), 1);
  assert.deepEqual(notes(s.g), [[MSG_HAB_TELL, ALL_MISSING | ((ID + 1) << 3), PRI_TOLD]]);
  assert.equal(lifted(s.g).reduce((a, b) => a + b, 0), 9);
  const far = scene(1500, RT_DUSK, 16);
  assert.equal(tick(far), 1, 'the habit starts all the same');
  assert.equal(lifted(far.g).reduce((a, b) => a + b, 0), 0);
  assert.deepEqual(notes(far.g), [], 'she is out of sight');
});

test('after the tell, four beats: the first turns her round, each is said in sight; after the fourth it has played, and the day\'s record says so', () => {
  const s = scene(1500, RT_DUSK);
  const face = game_here(s.g).cr_face[s.i];
  tick(s);
  for (let k = 1; k <= 3; k++) {
    assert.equal(tick(s), 1);
    assert.deepEqual(notes(s.g), [], 'the tell\'s actions say nothing: ' + k);
    assert.equal(game_here(s.g).cr_face[s.i], face);
  }
  for (let b = 0; b < BEATS; b++) {
    assert.equal(tick(s), 1);
    assert.deepEqual(notes(s.g), [[MSG_HAB_BEAT, b | ((ID + 1) << 3), PRI_BEAT]]);
    assert.equal(game_here(s.g).cr_face[s.i], -face, 'turned at the first beat, and only then');
  }
  assert.equal(game_here(s.g).cr_hab[s.i], HAB_SLEEP);
  assert.equal(tick(s), 0, 'the fourth beat is over: she is idle and her routine has the action');
  const p = game_here(s.g);
  assert.deepEqual([p.cr_hab[s.i], p.cr_hab_n[s.i], p.cr_hab_tell[s.i], p.cr_st[s.i], s.g.night.sleep[ID]], [HAB_NONE, 0, 0, ST_IDLE, DAY_PLAYED]);
  assert.equal(tick(s), 0, 'it plays once a day');
  assert.deepEqual(notes(s.g), []);
});

test('gone while it plays: the record says lost and nothing is said (she is not in sight); it does not start again that day', () => {
  const s = scene(1500, RT_DUSK);
  tick(s);
  tick(s);
  game_here(s.g).cr_gone[s.i] = 1;
  assert.equal(tick(s), 0);
  assert.equal(s.g.night.sleep[ID], DAY_LOST);
  assert.equal(game_here(s.g).cr_hab[s.i], HAB_NONE);
  assert.deepEqual(notes(s.g), []);
  game_here(s.g).cr_gone[s.i] = 0;
  assert.equal(tick(s), 0);
});

test('no habit starts while she is gone, her ease is 2 or more, or she is fleeing, alert, approaching or watching', () => {
  const gone = scene(1500, RT_DUSK);
  game_here(gone.g).cr_gone[gone.i] = 1;
  assert.equal(tick(gone), 0);
  const watching = scene(1500, RT_DUSK);
  game_cr_ease_set(watching.g, watching.i, EASE_WATCH, 0);
  assert.equal(tick(watching), 0);
  assert.equal(game_here(watching.g).cr_hab[watching.i], HAB_NONE);
  for (const st of [ST_FLEE, ST_ALERT, ST_APPROACH, ST_WATCH]) {
    const s = scene(1500, RT_DUSK);
    game_here(s.g).cr_st[s.i] = st;
    assert.equal(tick(s), 0, 'state ' + st);
    assert.equal(game_here(s.g).cr_hab[s.i], HAB_NONE);
  }
});

test('her ease at 2 while it plays: the record says lost and the line is said when she is in sight', () => {
  const s = scene(1500, RT_DUSK);
  tick(s);
  game_cr_ease_set(s.g, s.i, EASE_WATCH, 0);
  assert.equal(tick(s), 0);
  assert.equal(s.g.night.sleep[ID], DAY_LOST);
  assert.equal(game_here(s.g).cr_hab[s.i], HAB_NONE);
  assert.deepEqual(notes(s.g), [[MSG_HAB_LOST, 0, PRI_LOST]]);
});

test('a sleeper is at her bed with her sleep recorded today, no habit playing, not gone, and her ease 1 at most', () => {
  const asleep = (s) => habit_asleep(s.g, s.i, RT_DUSK, 0);
  const s = scene(1500, RT_DUSK);
  assert.equal(asleep(s), 0, 'her sleep is not recorded yet');
  night_sleep_set(s.g.night, ID, DAY_PLAYED);
  assert.equal(asleep(s), 1);
  game_cr_ease_set(s.g, s.i, EASE_UP, 0);
  assert.equal(asleep(s), 1, 'ears up still sleeps');
  game_cr_ease_set(s.g, s.i, EASE_WATCH, 0);
  assert.equal(asleep(s), 0, 'watching does not');
  const playing = scene(1500, RT_DUSK);
  night_sleep_set(playing.g.night, ID, DAY_PLAYED);
  game_cr_hab_start(playing.g, playing.i, HAB_SLEEP, 0, 4);
  assert.equal(asleep(playing), 0);
  const gone = scene(1500, RT_DUSK);
  night_sleep_set(gone.g.night, ID, DAY_PLAYED);
  game_here(gone.g).cr_gone[gone.i] = 1;
  assert.equal(asleep(gone), 0);
});

test('in one action she hears him before her habit starts, and her bolt ends after it', () => {
  const heard = scene(1500, RT_DUSK, 7);
  creatures_tick(heard.g, heard.lv, 0, { moved: 1, gait: GAIT_CREEP, px: 8, py: 5, turned: 0 });
  assert.equal(habit_ease(heard.g, heard.i), EASE_WATCH);
  assert.equal(game_here(heard.g).cr_hab[heard.i], HAB_NONE, 'the step she heard is her ease 2, and no habit starts on it');
  const bolted = scene(1500, RT_DUSK);
  game_cr_bolt(bolted.g, bolted.i, 3);   // a bolt of the afternoon, over at dusk
  game_cr_ease_set(bolted.g, bolted.i, EASE_GONE, 0);
  creatures_tick(bolted.g, bolted.lv, 0);
  assert.equal(game_here(bolted.g).cr_gone[bolted.i], 0);
  assert.equal(game_here(bolted.g).cr_hab[bolted.i], HAB_NONE, 'the habit starts with the next action');
  creatures_tick(bolted.g, bolted.lv, 0);
  assert.equal(game_here(bolted.g).cr_hab[bolted.i], HAB_SLEEP);
});

test('the habit holds her action in creatures_tick: she does not walk her routine while it plays', () => {
  const s = scene(1500, RT_DUSK);
  s.lv.cw = { seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(256), scratch: new Int16Array(256), loika_n: 0, loika_id: new Int16Array(12) };
  game_cr_hab_start(s.g, s.i, HAB_SLEEP, 0, 4);
  game_here(s.g).cr_x[s.i] = 6;
  game_notes_reset(s.g);
  creatures_tick(s.g, s.lv, 0);
  assert.equal(game_here(s.g).cr_x[s.i], 6, 'she stayed where she stood');
  assert.equal(game_here(s.g).cr_hab_n[s.i], 1);
  assert.equal(game_here(s.g).cr_go_part[s.i], RT_DUSK, 'her routine\'s target was not touched');
});

test('the tell line ends with "walk nearer to note it" instead of "keep still" when the one who told is out of the picture', () => {
  const st = (away) => ({ msg_a: GOT_COAT, msg_b: HAB_SLEEP, tell_away: away });
  assert.equal(habit_tell_line(st(0)), 'she walks a small circle · curling up to sleep' + KEEP);
  assert.equal(habit_tell_line(st(1)), 'she walks a small circle · curling up to sleep · walk nearer to note it');
});

test('the words: the tell with the card (coat, face, place, learned), the four beats and the lost line, letter for letter', () => {
  const st = (a) => ({ msg_a: a, msg_b: HAB_SLEEP });
  assert.equal(habit_tell_line(st(GOT_COAT)), 'she walks a small circle · curling up to sleep' + KEEP);
  assert.equal(habit_tell_line(st(GOT_FACE)), 'she walks a small circle · curling up to sleep' + KEEP);
  assert.equal(
    habit_tell_line(st(GOT_PLACE)),
    'she walks a small circle · curling up to sleep' + KEEP,
  );
  assert.equal(
    habit_tell_line(st(GOT_COAT | GOT_FACE)),
    'she walks a small circle · curling up to sleep' + KEEP,
    'what is still to learn never rides on the tell',
  );
  assert.equal(habit_tell_line(st(0)), 'she walks a small circle · curling up to sleep · learned');
  assert.equal(habit_card(0, HAB_SLEEP), 'curling up to sleep · learned');
  assert.deepEqual([0, 1, 2, 3].map((b) => habit_beat_line(st(b))), ['she goes round once', 'she folds her legs', 'her nose goes under her tail', 'her breathing slows']);
  assert.equal(habit_lost_line(), 'It heard you · the habit is lost');
  assert.equal(MSG_COMPOSE[MSG_HAB_TELL], habit_tell_line);
  assert.equal(MSG_COMPOSE[MSG_HAB_BEAT], habit_beat_line);
  assert.equal(MSG_COMPOSE[MSG_HAB_LOST], habit_lost_line);
  assert.equal(MSG_TEXT[MSG_HAB_LOST], '');
});

// ---------- the shake habit: after the rain, wet, wherever she stands ----------
// The scene of her at the Probe's column (8), in the morning, wet, with the band going east and its west edge at `x`: the band's core
// has the column's centre inside 1.5 until the edge reaches 8.5.
function wet_scene(x) {
  const s = scene(300, RT_MORNING);
  game_cr_wet(s.g, s.i, 1);
  if (x !== null) weather_band_set(s.g.weather, x, 1, 0);
  return s;
}

test('the shake is due when she is wet and the rain over her column ends within her tell, or the core has left: any hour, anywhere', () => {
  const ends = wet_scene(8.48);   // one light left of the rain (a crawl is 0.024)
  assert.equal(habit_due(ends.g, ends.lv, ends.i, RT_MORNING, 0), HAB_SHAKE);
  const long = wet_scene(7.4);   // 46 light left: past her tell of 4
  assert.equal(habit_due(long.g, long.lv, long.i, RT_MORNING, 0), HAB_NONE, 'the core is still over her column');
  const left = wet_scene(9);
  assert.equal(habit_due(left.g, left.lv, left.i, RT_MORNING, 0), HAB_SHAKE, 'the core has left the column');
  const none = wet_scene(null);
  assert.equal(habit_due(none.g, none.lv, none.i, RT_MORNING, 0), HAB_SHAKE, 'no band: the rain is over');
  const dry = wet_scene(9);
  game_cr_wet(dry.g, dry.i, 0);
  assert.equal(habit_due(dry.g, dry.lv, dry.i, RT_MORNING, 0), HAB_NONE, 'dry she does not shake');
  const played = wet_scene(9);
  night_shake_set(played.g.night, ID, DAY_PLAYED);
  assert.equal(habit_due(played.g, played.lv, played.i, RT_MORNING, 0), HAB_NONE, 'once a day');
  const cave = wet_scene(9);
  cave.lv.ground = GROUND_CAVE;
  assert.equal(habit_due(cave.g, cave.lv, cave.i, RT_MORNING, 0), HAB_NONE);
});

test('the shake comes before the sleep when she is wet at dusk at her bed, and a played shake leaves the sleep to her', () => {
  const s = scene(1500, RT_DUSK);
  game_cr_wet(s.g, s.i, 1);
  assert.equal(habit_due(s.g, s.lv, s.i, RT_DUSK, 0), HAB_SHAKE);
  night_shake_set(s.g.night, ID, DAY_PLAYED);
  assert.equal(habit_due(s.g, s.lv, s.i, RT_DUSK, 0), HAB_SLEEP);
});

test('her nose lifts before the rain stops: the count starts at the tell less the light left, so the beats follow the rain', () => {
  const s = wet_scene(8.48);
  assert.equal(tick(s), 1);
  const p = game_here(s.g);
  assert.deepEqual([p.cr_hab[s.i], p.cr_hab_n[s.i], p.cr_hab_tell[s.i], p.cr_st[s.i]], [HAB_SHAKE, 3, 4, ST_HAB]);
  assert.deepEqual(notes(s.g), [[MSG_HAB_TELL, ALL_MISSING | ((ID + 1) << 3), PRI_TOLD]]);
  const after = wet_scene(9);
  tick(after);
  assert.equal(game_here(after.g).cr_hab_n[after.i], 0, 'the rain has stopped: the tell is spent in the full count');
});

test('four beats, the third turns her to her water; played, the day\'s shake is recorded, she is dry, and her sleep is untouched', () => {
  const s = wet_scene(8.48);
  game_cr_haunts(s.g, s.i, SLOT_WATER, 0);
  game_here(s.g).cr_x[s.i] = 7;
  const face = game_here(s.g).cr_face[s.i];
  tick(s);
  for (let b = 0; b < BEATS; b++) {
    assert.equal(tick(s), 1);
    assert.deepEqual(notes(s.g), [[MSG_HAB_BEAT, b | ((ID + 1) << 3), PRI_BEAT]]);
    assert.equal(game_here(s.g).cr_face[s.i], b < 2 ? face : -1, 'she turns to the water at the third beat: x 5 is west of her');
  }
  assert.equal(tick(s), 0);
  const p = game_here(s.g);
  const after = [p.cr_hab[s.i], p.cr_st[s.i], p.cr_wet[s.i], s.g.night.shake[ID], s.g.night.sleep[ID]];
  assert.deepEqual(after, [HAB_NONE, ST_IDLE, 0, DAY_PLAYED, 0]);
  assert.equal(tick(s), 0, 'it plays once a day');
});

test('lost: heard while it plays, the day\'s shake says lost and she is dry', () => {
  const s = wet_scene(8.48);
  tick(s);
  game_cr_ease_set(s.g, s.i, EASE_WATCH, 0);
  assert.equal(tick(s), 0);
  assert.deepEqual([s.g.night.shake[ID], game_here(s.g).cr_wet[s.i], game_here(s.g).cr_hab[s.i]], [DAY_LOST, 0, HAB_NONE]);
  assert.deepEqual(notes(s.g), [[MSG_HAB_LOST, 0, PRI_LOST]]);
});

test('the words of the shake: the tell with its card, the four beats and the card learned, as the reference has them', () => {
  const st = (a, b) => ({ msg_a: a, msg_b: b });
  assert.equal(
    habit_tell_line(st(GOT_COAT, HAB_SHAKE)), 'her nose lifts · the rain is thinning · shaking dry' + KEEP,
  );
  assert.equal(
    habit_tell_line(st(GOT_PLACE, HAB_SHAKE)),
    'her nose lifts · the rain is thinning · shaking dry' + KEEP,
  );
  assert.equal(habit_card(0, HAB_SHAKE), 'shaking dry · learned');
  assert.deepEqual([0, 1, 2, 3].map((b) => habit_beat_line(st(b, HAB_SHAKE))), [
    'a shiver runs from her head back', 'the fur flies', 'she turns to the water and trots on', 'the drops settle where she stood',
  ]);
});

test('her bed goes on her page when he sees her at it from dusk on: once, and it is a page of the walk (pageBed :2105)', () => {
  const s = scene(1500, RT_DUSK);
  assert.equal(s.g.her.bed_seen[ID], 0);
  tick(s);
  assert.equal(s.g.her.bed_seen[ID], 1);
  assert.equal(s.g.pages, 1);
  tick(s);
  assert.equal(s.g.pages, 1, 'the page entry is written once');
});

test('her bed is not seen by day, from off the screen, or when she is not at it', () => {
  const day = scene(300, RT_MORNING);
  habit_tick(day.g, day.lv, day.i, RT_MORNING, 0);
  assert.equal(day.g.her.bed_seen[ID], 0, 'not by day');
  const far = scene(1500, RT_DUSK, 20);
  tick(far);
  assert.equal(far.g.her.bed_seen[ID], 0, 'fifteen tiles off is off the screen');
  const elsewhere = scene(1500, RT_DUSK);
  game_here(elsewhere.g).cr_x[elsewhere.i] = 9;
  tick(elsewhere);
  assert.equal(elsewhere.g.her.bed_seen[ID], 0, 'four tiles from her bed');
});

test('the tell with a name fits the message box in three lines for every name and habit, and ends with the ask', () => {
  // e1-tell-fits-1: <Name> <tell> · <habit's name> · keep still to note it. If a habit ever runs past the box, the habit's name is the part
  // that goes, never the ask.
  const names = new Uint8Array(1);
  for (const hab of [HAB_SLEEP, HAB_CALM, HAB_SHAKE]) {
    let longest = '';
    for (let no = 1; no <= LOIKA_NAME_COUNT; no++) {
      names[0] = no;
      const line = habit_tell_line({ msg_a: GOT_COAT | ((0 + 1) << 3), msg_b: hab, names, tell_away: 0 });
      assert.ok(!line.includes('still to learn'));
      assert.ok(line.endsWith(KEEP));
      assert.ok(type_wrap(line, MSG_ROOM, 99).length <= 3, line);
      if (type_w(line, false) > type_w(longest, false)) longest = line;
    }
    assert.ok(type_wrap(longest, MSG_ROOM, 99).length <= 3, longest);
  }
  names[0] = 4;   // Dunnock
  assert.equal(
    habit_tell_line({ msg_a: GOT_COAT | (1 << 3), msg_b: HAB_SLEEP, names, tell_away: 0 }),
    'Dunnock walks a small circle · curling up to sleep · keep still to note it',
  );
});
