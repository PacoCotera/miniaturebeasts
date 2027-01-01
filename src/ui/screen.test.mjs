// The Companion's screen: the message box (its width from its longest line, its place above the bottom line or under the goal band when the
// explorer would stand behind it), the goal band, the start map's title bar, the chip and the cover. Run: node --test src/ui/screen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCREEN_H, SCREEN_W, BAR_H, LINE_H } from '../data/walk.mjs';
import { PHASE_START, PHASE_PLACE } from '../data/expedition.mjs';
import { WORD_EXPEDITION } from '../data/end-words.mjs';
import { status_new } from '../rules/status.mjs';
import {
  message_show, message_rect, screen_hide_message, screen_show, screen_peek, screen_chip, screen_cover, screen_root, screen_top,
  screen_cover_words, screen_game, screen_view_changed, screen_corner_changed,
} from './screen.mjs';
import { type_w, type_clean, TYPE_H } from './type.mjs';
import { lines_message } from './lines.mjs';
import { MSG_SIGN_WARN } from '../data/codes.mjs';
import { screens_fixture, said_since } from './screens-fixture.mjs';
import { beyond_marks_show } from './beyond-marks.mjs';
import { map_whole_left, map_whole_top } from '../render/map.mjs';
import { MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import { LANDK_CLIFFS, LANDK_HILLS, LANDK_TALLWOOD } from '../data/map.mjs';

const log = screens_fixture();
const MSG_LINE = 20;
const MSG_EDGE = 8;

function rect_now() {
  const rect = { x: 0, y: 0, w: 0, h: 0 };
  message_rect(rect);
  return rect;
}

test('a message box is as wide as its longest line plus 26 and 20 px a line and 12 tall, centred', () => {
  message_show('A short line', -1, 0);
  const rect = rect_now();
  assert.equal(rect.w, type_w('A short line', 0) + 26);
  assert.equal(rect.h, MSG_LINE + 12);
  assert.equal(rect.x, Math.round((SCREEN_W - rect.w) / 2));
});

test('it stands 8 px above the bottom line, and under the goal band when the explorer’s foot would reach it', () => {
  message_show('Low', -1, 0);
  const low = rect_now();
  assert.equal(low.y, SCREEN_H - LINE_H - low.h - MSG_EDGE);
  message_show('High', SCREEN_H, 0);
  assert.equal(rect_now().y, BAR_H + MSG_EDGE);
  message_show('High', SCREEN_H, 1);
  assert.equal(rect_now().y > BAR_H + MSG_EDGE, true, 'the goal band takes the room at the top');
});

test('it keeps clear of the creature the line is about as of him: she low puts it high, she high keeps it low, both: she first', () => {
  message_show('Low', -1, 0);
  const low_y = rect_now().y;
  const high_y = BAR_H + MSG_EDGE;
  message_show('Her', 200, 0, SCREEN_H - 40);
  assert.equal(rect_now().y, high_y, 'she stands where the low box would be: it goes high');
  message_show('Her', SCREEN_H, 0, BAR_H + 10);
  assert.equal(rect_now().y, low_y, 'he is low, she is under the high place: no place is clear of both, she comes first');
  message_show('Her', 200, 0, 300);
  assert.equal(rect_now().y, low_y, 'clear of both: the low place');
  message_show('Her', 200, 0, -1);
  assert.equal(rect_now().y, low_y, 'no creature: as before');
});

test('a long text wraps to three lines at most, and no text takes the box away', () => {
  message_show(Array(60).fill('word').join(' '), -1, 0);
  assert.equal(rect_now().h, 3 * MSG_LINE + 12);
  message_show('', -1, 0);
  assert.equal(rect_now().h, 0);
  message_show('Back again', -1, 0);
  screen_hide_message();
  assert.equal(rect_now().h, 0);
});

test('a sign’s card is 48 high and 60 wider than its line, and goes to the top as the plain box does', () => {
  const st = { ...status_new(), phase: PHASE_PLACE };
  screen_show({ ...st, msg_kind: MSG_SIGN_WARN }, 'meadow', -1, 0);
  const card = rect_now();
  assert.equal(card.h, 48);
  assert.equal(card.w, type_w(type_clean(lines_message({ ...st, msg_kind: MSG_SIGN_WARN }, 'meadow')), 0) + 60);
  assert.equal(card.y, SCREEN_H - LINE_H - 48 - MSG_EDGE);
  screen_show({ ...st, msg_kind: MSG_SIGN_WARN }, 'meadow', SCREEN_H, 0);
  assert.equal(rect_now().y, BAR_H + MSG_EDGE, 'the card goes to the top as the plain box does');
  screen_hide_message();
});

test('the start map’s top bar is titled with the expedition, and the bar is its own again in a place', () => {
  const st = { ...status_new(), phase: PHASE_START, exp_n: 2 };
  let from = log.length;
  screen_show(st, 'meadow', -1, 1);
  assert.ok(said_since(log, from).includes(type_clean(WORD_EXPEDITION + 2)));
  from = log.length;
  screen_show({ ...st, phase: PHASE_PLACE }, 'meadow', -1, 1);
  assert.equal(said_since(log, from).includes(type_clean(WORD_EXPEDITION + 2)), false);
});

test('in a place the bottom line names the menu, which is what back opens', () => {
  const from = log.length;
  screen_show({ ...status_new(), phase: PHASE_PLACE }, 'meadow', -1, 1);
  const said = said_since(log, from);
  assert.ok(said.includes(type_clean('menu')));
  assert.equal(said.includes(type_clean('Leave')), false);
});

test('the peek shows no message and no goal', () => {
  screen_show({ ...status_new(), phase: PHASE_PLACE }, 'meadow', -1, 1);
  screen_peek(status_new(), '');
  assert.equal(rect_now().h, 0);
});

test('the chip and the cover are put on the screen and taken off it', () => {
  const put_y = (action) => {
    const from = log.length;
    action();
    return log.slice(from).filter((call) => call.name === 'obj_set_pos').map((call) => call.args[2]);
  };
  assert.deepEqual(put_y(() => screen_chip(1)), [6]);
  assert.deepEqual(put_y(() => screen_chip(0)), [SCREEN_H]);
  assert.deepEqual(put_y(() => screen_cover(1)), [BAR_H]);
  assert.deepEqual(put_y(() => screen_cover(0)), [SCREEN_H]);
});

test('the layers the other screens are made on are all there, and a rewritten picture is asked to be drawn again', () => {
  assert.ok(screen_root() > 0 && screen_top() > 0 && screen_cover_words() > 0 && screen_game() > 0);
  const from = log.length;
  screen_view_changed();
  screen_corner_changed();
  assert.equal(log.slice(from).filter((call) => call.name === 'obj_invalidate').length, 2);
});

// The land beyond (ui/beyond-marks.mjs): a chip with the land's name at the middle of each edge that has one, clear of the cursor's place.
function chips_shown(beyond, cursor, clear = [cursor], box = { x: 0, y: 0, w: 0, h: 0 }) {
  const from = log.length;
  beyond_marks_show({ ...status_new(), cell: cursor, start_beyond: beyond, start_clear: clear }, box);
  const calls = log.slice(from);
  const spots = new Map(calls.filter((call) => call.name === 'obj_set_pos').map((call) => [call.args[0], call.args.slice(1)]));
  return calls.filter((call) => call.name === 'label_set_text' && call.args[1] !== '').map((call) => ({
    words: call.args[1], x: spots.get(call.args[0])[0], y: spots.get(call.args[0])[1],
  }));
}

test('with no land beyond to tell of, no chip is on the screen', () => {
  assert.deepEqual(chips_shown([-1, -1, -1, -1], 100), []);
});

test('each land beyond is named on its own side with an arrow off the edge, and the others are not', () => {
  const chips = chips_shown([LANDK_CLIFFS, -1, LANDK_HILLS, LANDK_TALLWOOD], 100);
  assert.deepEqual(chips.map((chip) => chip.words), ['▲ the Cliffs', '◀ the Hills', 'the Tallwood ▶']);
  const left = map_whole_left();
  const north_middle = chips[0].x + (type_w('▲ the Cliffs', 0) + 12) / 2;
  assert.ok(Math.abs(north_middle - (left + 192)) <= MAPFILE_TILES_W, 'north: along the middle of the edge');
  assert.ok(chips[1].x < left + 20 && chips[2].x > left + 384 - 170, 'west and east stand at their own edge');
});

test('a chip keeps off the cursor’s place and the start places, sliding along its edge', () => {
  const middle = 8 + 16 * 0;                       // the north edge's middle place
  const chips = chips_shown([LANDK_CLIFFS, -1, -1, -1], middle);
  const top = -map_whole_top(middle, 0);
  const width = type_w('▲ the Cliffs', 0) + 12;
  const place = { x: map_whole_left() + 8 * MAPFILE_TILES_W, y: top, w: MAPFILE_TILES_W, h: MAPFILE_TILES_H };
  assert.ok(chips[0].x + width <= place.x || chips[0].x >= place.x + place.w, 'it does not stand over the cursor’s place');
});

test('a chip slides along the whole edge, and where the whole edge is taken it is the arrow alone', () => {
  const top_row = Array.from({ length: 16 }, (_, column) => column);
  assert.deepEqual(chips_shown([LANDK_CLIFFS, -1, -1, -1], 100, top_row).map((chip) => chip.words), ['▲']);
  const gap = top_row.filter((column) => column < 3 || column > 5);   // a gap of three places: the name needs more room, the arrow less
  assert.ok(chips_shown([LANDK_CLIFFS, -1, -1, -1], 100, gap).every((chip) => chip.words.length > 0));
  const half = top_row.slice(8);   // the east half taken: the whole name stands in the west half
  assert.deepEqual(chips_shown([LANDK_CLIFFS, -1, -1, -1], 100, half).map((chip) => chip.words), ['▲ the Cliffs']);
});

test('a message box on the start map: the south chip stands 4 px above it at its own x; the other sides stay', () => {
  const box = { x: 40, y: SCREEN_H - 50, w: 200, h: 24 };
  const bare = chips_shown([LANDK_CLIFFS, LANDK_TALLWOOD, LANDK_HILLS, -1], 100);
  const boxed = chips_shown([LANDK_CLIFFS, LANDK_TALLWOOD, LANDK_HILLS, -1], 100, [100], box);
  assert.equal(boxed[1].x, bare[1].x);
  assert.equal(boxed[1].y + TYPE_H + 2 + 4, box.y, 'the chip (its words 2 px in) ends 4 px above the box');
  assert.ok(boxed[1].y < bare[1].y, 'it has moved up off the edge');
  assert.deepEqual([boxed[0], boxed[2]], [bare[0], bare[2]]);
});
