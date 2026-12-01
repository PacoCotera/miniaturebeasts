// What the screens say, as plain numbers: the rule queries gathered into one record that main hands to the ui after each press. The ui never calls a rule; it reads this.
// Writes nothing in the game; the record is the caller's own (made once, filled again each time).
import { LEFT_FRUIT, LEFT_KINDS, CHECK_PUSH, CHECK_TAKE_MAT, CHECK_TAKE_FIND, CHECK_POD } from '../data/hold.mjs';
import { finds_action, finds_front } from './finds.mjs';
import { day_part, day_level } from './day.mjs';
import { left_new, left_fill } from './left.mjs';
import { front_new, front_find } from './front.mjs';
import { CHECK_TAKE_HER } from '../data/night.mjs';

const scan = left_new();
const faced = front_new();

export function status_new() {
  return {
    check: 0, front: -1, left: 0, way: 0, walked: 0, carry: 0, msg_kind: 0, msg_a: 0, msg_b: 0, spent: 0, days: 0, part: 0, level: 0, edge: 0, phase: 2, cell: 0,
    near: LEFT_FRUIT,                          // step 4: the kind of the nearest thing in sight to take (pods, slab finds and fruit)
    lcount: new Uint8Array(LEFT_KINDS),        // how many of each kind are in sight, and the way to the nearest of each
    lway: new Uint8Array(LEFT_KINDS),
    mark_x: -1, mark_y: -1,                    // the tile of a slab, a pod or a slab's leftovers the check button acts on: it is marked with the amber corners
  };
}

export function status_fill(out, g, lv) {
  out.check = finds_action(g, lv);
  out.front = finds_front(g, lv);
  left_fill(g, lv, scan);
  out.left = scan.bar_n;
  out.way = scan.near_way;
  out.near = scan.near_kind;
  out.lcount.set(scan.count);
  out.lway.set(scan.way);
  out.mark_x = -1;
  out.mark_y = -1;
  if (out.check === CHECK_PUSH || out.check === CHECK_TAKE_MAT || out.check === CHECK_TAKE_FIND || out.check === CHECK_POD || out.check === CHECK_TAKE_HER) {
    front_find(g, lv, faced);
    out.mark_x = faced.x;
    out.mark_y = faced.y;
  }
  out.walked = g.walked;
  out.carry = g.carry;
  out.msg_kind = g.night.confirm >= 0 ? 0 : g.msg_kind;   // step 6: the take-her-up confirm has the message box's place (the reference's chooser covers it)
  out.msg_a = g.msg_a;
  out.msg_b = g.msg_b;
  out.spent = g.spent;
  out.days = g.days;
  out.part = day_part(g.spent);
  out.level = day_level(g.spent);
}
