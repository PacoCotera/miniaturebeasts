// Tests of the morning find (rules/prints.mjs camp_find_dawn and camp_prints): after a night at the camp, the wild ones whose way passed
// within CAMP_RING tiles of it left prints, read as her other prints are; none where no way passed, none for a night where he stood, one
// night's worth after ten nights. On the real set of seed 1, the Loikas of its start place named.
// Run: node --test src/rules/prints-camp.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { set_build, SET_OK } from '../store/set.mjs';
import { set_files } from '../../parity/set-files.mjs';
import { expedition_start, expedition_press, expedition_next } from './expedition.mjs';
import { end_run } from './end.mjs';
import { turn_pass } from './turn.mjs';
import { cheb } from './cheb.mjs';
import { prints_marks, prints_check, prints_confirm, prints_tile, PRINTS_NEW } from './prints.mjs';
import { status_new } from './status.mjs';
import { prints_text } from '../ui/prints-lines.mjs';
import { game_new, game_here, game_light_spend, game_set_world, game_set_pos } from '../state/game.mjs';
import { night_met_add, night_read_add, day_part } from '../state/night.mjs';
import { PART_MORNING } from '../data/day.mjs';
import { camp_id, camp_site, camp_night, camp_tile, camp_read_has } from '../state/camp.mjs';
import { ACT_CONFIRM, MSG_MORNING_FIND } from '../data/codes.mjs';
import { CAMP_RING, PRINT_SAY_CAMP } from '../data/prints.mjs';
const NIGHT = 5;   // the part of day the night's way is told at (data/day.mjs PART_NIGHT)
import { WORD_PRINTS_CAME_BY } from '../data/prints-words.mjs';
import { loika_name } from '../data/loika-names.mjs';

const built = set_build(set_files(1));
assert.equal(built.err, SET_OK);
const world = built.world;

// Sets out on seed 1 and goes in; `named` names the Loikas of the place. Returns the game, standing at the flag.
function started(named) {
  const g = game_new();
  game_set_world(g, world);
  expedition_start(g, world);
  expedition_press(g, world, ACT_CONFIRM);
  expedition_press(g, world, ACT_CONFIRM);
  const pl = game_here(g);
  if (named) for (let i = 0; i < pl.cr_n; i++) night_met_add(g.night, pl.cr_id[i], 1 + i);
  return g;
}

// The expedition ends where he stands at the end of the day, the next set-out lets the night pass
// and he goes in: the morning after, in the place.
function camped(g) {
  game_light_spend(g, 1680);
  end_run(g, world);
  expedition_next(g, world);
  expedition_press(g, world, ACT_CONFIRM);   // set out: the night passes first
  expedition_press(g, world, ACT_CONFIRM);   // into the place: what the night left lies round the camp
}

const line_of = (g, kind) => (g.msg_kind === kind ? 1 : 0);
const paws = (g) => {
  const out = status_new();
  prints_marks(out, g, world.lv[g.slot]);
  return out.paw_n;
};

test('a camp on her way: prints lie within the ring, a line says so, and a print reads from beside it', () => {
  const g = started(true);
  const flag_x = g.x;
  const flag_y = g.y;
  camped(g);
  const camp = g.trip.camp;
  assert.ok(camp.count > 0, 'the flag of seed 1 lies on a wild one\'s way');
  assert.equal(camp.days, g.days);
  assert.equal(line_of(g, MSG_MORNING_FIND), 1);
  for (let k = 0; k < camp.count; k++) assert.ok(cheb(camp_tile(camp, k) % 64, (camp_tile(camp, k) / 64) | 0, flag_x, flag_y) <= CAMP_RING);
  const before = paws(g);
  const found = camp.count;
  g.trip.camp.count = 0;
  assert.ok(before > paws(g), 'the find draws its paws');
  // in the morning part the yesterday's haunts and her night haunt print as before: the find adds its own paws and takes none
  g.trip.camp.count = found;
  game_light_spend(g, 150);
  assert.equal(day_part(g.spent), PART_MORNING);
  const morning = paws(g);
  g.trip.camp.count = 0;
  assert.equal(morning, paws(g) + found, 'the find adds its paws and takes none of her haunts\' own');
  // beside the first print: read it (a new read, one light), then it opens again and spends nothing
  const again = started(true);
  camped(again);
  const find = again.trip.camp;
  game_set_pos(again, (camp_tile(find, 0) % 64) + 1, (camp_tile(find, 0) / 64) | 0);
  const lv = world.lv[again.slot];
  assert.equal(prints_check(again, lv), PRINTS_NEW);
  assert.equal(prints_confirm(again, 0), 1);
});

test('a find\'s print is offered although her haunt was read before: read, and no second light', () => {
  const g = started(true);
  camped(g);
  const camp = g.trip.camp;
  const lv = world.lv[g.slot];
  let night = -1;
  for (let k = 0; k < camp.count; k++) if (camp_night(camp, k) === 1) night = k;
  assert.ok(night >= 0);
  const sites = lv.cw.sites;
  night_read_add(g.night, camp_id(camp, night), sites.x[camp_site(camp, night)], sites.y[camp_site(camp, night)]);
  game_set_pos(g, (camp_tile(camp, night) % 64) + 1, (camp_tile(camp, night) / 64) | 0);
  assert.equal(prints_check(g, lv), PRINTS_NEW, 'offered as unread');
  assert.equal(prints_confirm(g, 0), 0, 'her haunt was read before: no light');
  assert.equal(camp_read_has(camp, night), 1);
  assert.notEqual(prints_check(g, lv), PRINTS_NEW, 'read this morning: not offered again as new');
});

test('the find\'s print is read first when an ordinary print lies as near', () => {
  const g = started(true);
  camped(g);
  const camp = g.trip.camp;
  const lv = world.lv[g.slot];
  const out = status_new();
  prints_marks(out, g, lv);
  assert.equal(out.paw_x[0], camp_tile(camp, 0) % 64, 'the find\'s prints are listed first');
  game_set_pos(g, camp_tile(camp, 0) % 64, (camp_tile(camp, 0) / 64) | 0);
  assert.equal(prints_check(g, lv), PRINTS_NEW);
  assert.equal(prints_tile(), camp_tile(camp, 0));
});

test('the find\'s words: the night\'s print says she came by in the night', () => {
  const g = started(true);
  camped(g);
  const camp = g.trip.camp;
  let night = -1;
  for (let k = 0; k < camp.count; k++) if (camp_night(camp, k) === 1) night = k;
  assert.ok(night >= 0);
  const say = NIGHT | (1 << 3) | (1 << PRINT_SAY_CAMP);
  const text = prints_text(g.night.name_no, camp_id(camp, night), say);
  assert.ok(text.endsWith(WORD_PRINTS_CAME_BY), text);
  assert.ok(text.startsWith(loika_name(g.night.name_no, camp_id(camp, night))));
});

test('a camp off every way leaves none and no line', () => {
  const g = started(true);
  game_set_pos(g, 1, 1);   // the far corner of the place: nothing that walks within the ring
  camped(g);
  assert.equal(g.trip.camp.cell, g.cell);
  assert.equal(g.trip.camp.count, 0);
  assert.equal(line_of(g, MSG_MORNING_FIND), 0);
});

test('a place where no wild one is named leaves none and no line', () => {
  const g = started(false);
  g.night.named.fill(0);   // the start place names the Loikas it shows at first sight: here none is met
  camped(g);
  assert.equal(g.trip.camp.count, 0);
  assert.equal(line_of(g, MSG_MORNING_FIND), 0);
});

test('a night that passed where he stood leaves none: the find lies on its own morning only', () => {
  const g = started(true);
  camped(g);
  const lying = paws(g);
  turn_pass(g, world.lv[g.slot]);   // the next night, spent in the place
  g.trip.camp.count = 0;
  const plain = paws(g);
  assert.ok(lying > 0 && plain >= 0);
  const found = started(true);
  camped(found);
  turn_pass(found, world.lv[found.slot]);
  assert.equal(paws(found), plain, 'nothing of the old find lies after that night');
});

test('entering the camp\'s place after the morning leaves no find and no line', () => {
  const g = started(true);
  game_light_spend(g, 1680);
  end_run(g, world);
  expedition_next(g, world);
  expedition_press(g, world, ACT_CONFIRM);   // set out: the night passes
  while (day_part(g.spent) <= PART_MORNING) game_light_spend(g, 10);
  expedition_press(g, world, ACT_CONFIRM);   // into the place, at midday
  assert.equal(g.trip.camp.count, 0);
  assert.equal(line_of(g, MSG_MORNING_FIND), 0);
});

test('ten nights at the camp leave one night\'s find', () => {
  const g = started(true);
  const named = game_here(g).cr_n;
  for (let night = 0; night < 10; night++) {
    camped(g);
    assert.ok(g.trip.camp.count <= 2 * named);
    assert.ok(g.trip.camp.count === 0 || g.trip.camp.days === g.days);
    for (let k = 0; k < g.trip.camp.count; k++) assert.ok(camp_site(g.trip.camp, k) >= 0);
  }
});
