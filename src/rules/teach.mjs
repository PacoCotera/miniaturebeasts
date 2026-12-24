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
import { MSG_NONE, MSG_TEACH_STONE, MSG_TEACH_WARM, MSG_TEACH_STRIKE } from '../data/codes.mjs';
import { marks_near } from './marks.mjs';
import { stones_near_on_screen } from './stones.mjs';
import { stone_charge } from '../state/pieces.mjs';
import { level_piece_at } from '../state/level.mjs';
import { game_here } from '../state/game.mjs';
import { front_new, front_find, FRONT_STONE } from './front.mjs';

const near = { x: 0, y: 0, distance: 0 };   // what the module asked fills (its tile, its distance from him); only the distance is read here
const faced = front_new();

// The line for what is on the screen on the first walk (the reference's teachStep, its strike mark and stone lines): the nearer of an
// unread strike mark and a stone with something to take, the mark winning a tie; a stone with a storm charge says so (MSG_TEACH_STONE), one that is only warm says warm (MSG_TEACH_WARM); a stone only while the hold has no Energy and not while
// the check button is the fruit's (fruit in the hand and a tile in front that is no stone). MSG_NONE when neither is on the screen.
export function teach_take_due(game, lv) {
  if (first_walk(game) === 0) return MSG_NONE;
  const mark_d = marks_near(game, lv, near) === 1 ? near.distance : -1;
  const stone = stones_near_on_screen(game, lv, near);
  front_find(game, lv, faced);
  const fruit_is_check = game.carry !== 0 && faced.kind !== FRONT_STONE;
  if (mark_d >= 0 && (stone === 0 || mark_d <= near.distance)) return MSG_TEACH_STRIKE;
  if (stone === 0 || fruit_is_check) return MSG_NONE;
  return stone_charge(lv, game_here(game).piece, level_piece_at(lv, near.x, near.y, 0)) > 0 ? MSG_TEACH_STONE : MSG_TEACH_WARM;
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
