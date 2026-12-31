// The teaching line the message box takes when nothing else holds it: where the food comes from
// (the reference's loikaTeach :984-991, inside teachStep :899-915).
// Due when a named Loika is in sight with her ease below gone, it is the first walk, no fruit is in the hand
// and `teach:eats` is not spent. The flag is spent at the first feed from his hand (rules/feed.mjs, as
// awardMoment :3117 does), so the line stops for good then, whatever the Station knows.
// No pod in the Case: teachStep reaches loikaTeach only where the Case holds none (:905-909),
// the pod's own lines come first. Reads the game; writes nothing.
import { EASE_GONE } from '../data/ease.mjs';
import { ONCE_TEACH_EATS } from '../data/once.mjs';
import { once_has } from '../state/once.mjs';
import { first_walk } from './first-walk.mjs';
import { MSG_NONE, MSG_TEACH_STONE, MSG_TEACH_WARM, MSG_TEACH_STRIKE, CHECK_TAKE_CHARGE } from '../data/codes.mjs';
import { marks_near, marks_check_a } from './marks.mjs';
import { stones_near_on_screen, stones_check, stones_check_a } from './stones.mjs';
import { front_new, front_find, FRONT_STONE, FRONT_MARK } from './front.mjs';
import { MAT_E } from '../data/hold.mjs';

const near = { x: 0, y: 0, distance: 0, charged: 0 };   // what the module asked fills (tile, distance, charge)
const faced = front_new();

// The own line of the thing he faces: an unread mark, or a stone that gives something (not with Energy in the hold, as below); else none.
function front_line(game, lv) {
  front_find(game, lv, faced);
  if (faced.kind === FRONT_MARK) return marks_check_a(game, lv, faced.slot) > 0 ? MSG_TEACH_STRIKE : MSG_NONE;
  if (faced.kind !== FRONT_STONE || game.hold.mat[MAT_E] > 0 || stones_check(game, lv, faced.slot) !== CHECK_TAKE_CHARGE) return MSG_NONE;
  return stones_check_a(lv, game, faced.slot) === 0 ? MSG_TEACH_STONE : MSG_TEACH_WARM;
}

// The line for what is on the screen on the first walk (the reference's teachStep, its strike mark and stone lines): the nearer of an
// unread strike mark and a stone with something to take, the mark winning a tie; a stone with a storm charge says so
// (MSG_TEACH_STONE), one only warm says warm (MSG_TEACH_WARM); a stone only while the hold has no Energy and not while
// the check button is the fruit's (fruit in the hand and a tile in front that is no stone). MSG_NONE when neither is on the screen.
// First the thing he faces, if it is an unread mark or a stone that gives something: its own line, whatever is nearer.
export function teach_take_due(game, lv) {
  if (first_walk(game) === 0) return MSG_NONE;
  const in_front = front_line(game, lv);
  return in_front !== MSG_NONE ? in_front : nearest_line(game, lv);
}

// The own line of the stone he faces, when the first walk says it: a bump into a stone that gives sets it, Energy in the hold or not
// (front_line says none with Energy in the hold, as the fruit's line is then due; the bump names the stone all the same).
export function teach_stone_line(game, lv) {
  if (first_walk(game) === 0) return MSG_NONE;
  front_find(game, lv, faced);
  return stones_check_a(lv, game, faced.slot) === 0 ? MSG_TEACH_STONE : MSG_TEACH_WARM;
}

// The line of the nearest unread mark or stone on the screen (the rest of teach_take_due).
function nearest_line(game, lv) {
  const mark_d = marks_near(game, lv, near) === 1 ? near.distance : -1;
  const stone = stones_near_on_screen(game, lv, near);
  const fruit_is_check = game.carry !== 0 && faced.kind !== FRONT_STONE;
  if (mark_d >= 0 && (stone === 0 || mark_d <= near.distance)) return MSG_TEACH_STRIKE;
  if (stone === 0 || fruit_is_check) return MSG_NONE;
  return near.charged === 1 ? MSG_TEACH_STONE : MSG_TEACH_WARM;
}

// 1 when the line is due for `her`, the named Loika the screen names in the place where he stands (rules/her-screen.mjs, -1 for none).
export function teach_fruit_due(game, her) {
  if (her < 0 || game.carry !== 0 || game.hold.pod_n > 0) return 0;
  if (first_walk(game) === 0 || once_has(game.once, ONCE_TEACH_EATS) === 1) return 0;
  const here = game.place[game.slot];
  for (let i = 0; i < here.cr_n; i++) {
    if (here.cr_id[i] === her) return here.cr_ease[i] < EASE_GONE ? 1 : 0;
  }
  return 0;
}
