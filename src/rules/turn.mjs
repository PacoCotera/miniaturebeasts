// The world turn at the day's end (the reference's nightPasses and worldTurn, as far as the places held here reach): the light is spent,
// the night passes, a new day starts at dawn where the explorer stands. Every picked bush bears again; nobody is fed in the new day; a pod
// of a Loika's on the ground opens (rules/night.mjs) and her day goes on; "Night passed" and the turn's line are the notes of the press.
// One scheme turns a place (turn_place): the place he stands in is turned when the night passes, and a place that was left behind is turned
// when he comes back to it, if its stamp (g.place[slot].turned) is behind the days that have passed. Writes only through state/. The turn's
// own stream (rules/turn-stream.mjs) roams the realm's creatures and takes the storm's marks. Not here: a bloom, young arriving, a missing
// kind's herd and the lines they make (docs/differences.md); the draws they make come after the marks' and move nothing the rewrite holds.
import { PART_DAWN, NOTE_PRI_NEW_DAY } from '../data/day.mjs';
import { EV_DAY_TURNED, MSG_NEW_DAY } from '../data/codes.mjs';
import {
  game_day_turn, game_set_bare, game_place_turned, game_place, game_note_add, game_emit, game_last_in_take,
} from '../state/game.mjs';
import { PLACE_RECS } from '../data/expedition.mjs';
import { FEAT_MAX } from '../data/walk.mjs';
import { CATCH_UP_MAX } from '../data/turn.mjs';
import { night_fed_clear } from '../state/night.mjs';
import { her_prints_clear } from '../state/her.mjs';
import { night_wake } from './night.mjs';
import { weather_marks_clear, weather_trail_spent } from '../state/weather.mjs';
import { turn_stream_run } from './turn-stream.mjs';
import { news_new, news_notes } from './turn-news.mjs';
import { camp_find_arrive } from './prints.mjs';
import { sweep_read } from './sweep.mjs';

// The place `slot`, the one he stands in, is turned to the day: its bushes bear again and the pods of hers on its ground open (`say`: with
// the line where she woke off her bed). Returns how many of its bushes were bare.
export function turn_place(game, lv, slot, say) {
  const bare = game_place(game, slot).bare;
  let borne = 0;
  for (let feature = 0; feature < lv.feat_n; feature++) {
    borne += bare[feature];
    game_set_bare(game, slot, feature, 0);
  }
  night_wake(game, lv, say);
  game_place_turned(game, slot, game.days);
  return borne;
}

// He comes into a place: if nights have passed since it was turned, it is turned now, without a line (it was said, or not, at the first
// light that had gone by). A place turned already may hold pods that kept shut through the dawn: they open once it is morning.
export function turn_arrive(game, lv, slot) {
  if (game_place(game, slot).turned < game.days) turn_place(game, lv, slot, 0);
  else night_wake(game, lv, 0);
  camp_find_arrive(game, lv);   // the camp's place on the morning after a night at it: what the night left
}

// The bushes this night bears again, in every place: those bare in a place that was up to date at dusk (stamped with today). A place left
// behind on an earlier day was counted by that night's line; its bushes bear again when he comes back to it.
function turn_borne(game) {
  let borne = 0;
  for (let cell = 0; cell < PLACE_RECS; cell++) {
    const place = game.place[cell];
    if (place.turned !== game.days) continue;
    for (let feature = 0; feature < FEAT_MAX; feature++) borne += place.bare[feature];
  }
  return borne;
}

// The cells the flashes marked, and those the day kept, are spent in the turn (the reference's `ex.stormCells = {}` in
// nightPasses and the day's pending list made new). The places that read them before they go: the turn's stream (the stones'
// charge) and the cups, ahead of this call.
function turn_marks_spent(game) {
  weather_marks_clear(game.weather);
  weather_trail_spent(game.weather);
}

// A land that was away while `missed` world turns passed (at most the last three: the owner's ruling) catches up as he comes into it:
// each missed turn's stream runs over it, in the order they came, with no line told. The world turn count is what it was. The marks the
// storm left in the land are spent by the first of them.
export function turn_catch_up(game, missed) {
  const now = game.trip.turn;
  const from = missed > CATCH_UP_MAX ? CATCH_UP_MAX : missed;
  for (let back = from; back > 0; back--) {
    game.trip.turn = now - back;
    turn_stream_run(game, news_new());
    weather_marks_clear(game.weather);
  }
  game.trip.turn = now;
}

// The night passes with no place under him (a set-out in the night's light; the reference's night end, worldTurnQuick): the creatures
// roam, the storm's marks are spent and the day starts at dawn. The places are turned as he comes into each (turn_arrive). The roam
// needs a tally to count into; no line is told of this night, so it is dropped.
export function turn_world_pass(game) {
  turn_stream_run(game, news_new());
  turn_marks_spent(game);
  game_day_turn(game);
  night_fed_clear(game.night);
  her_prints_clear(game.her);
}

// The night passes. The order of the notes is the reference's: her waking where her pod lay, "Night passed. A
// new day", then the turn's line.
export function turn_pass(game, lv) {
  game_last_in_take(game);   // the places entered so far are the last expedition's for the turn's draws (nightPasses :1848)
  const borne = turn_borne(game);
  // the creatures roam between cells, then the storm's marked cells charge their stones (the turn's own stream); the
  // marks are still on the record
  const news = news_new();
  turn_stream_run(game, news);
  turn_marks_spent(game);
  game_day_turn(game);
  night_fed_clear(game.night);
  her_prints_clear(game.her);   // a new day starts without the prints flag
  turn_place(game, lv, game.slot, 1);
  sweep_read(game, game.cell);   // the new day's stones give again: his own place is read again for the Map
  game_note_add(game, { kind: MSG_NEW_DAY, first: PART_DAWN, second: 0, pri: NOTE_PRI_NEW_DAY, age: 0 });
  news_notes(game, news, borne);   // the turn's lines: what changed, or that nothing did
  game_emit(game, EV_DAY_TURNED, game.days, 0);
}
