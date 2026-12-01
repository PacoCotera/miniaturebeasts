// What the screens say, as plain numbers: the rule queries gathered into one record that main hands to the ui after each press. The ui never calls a rule; it reads this.
// Writes nothing in the game; the record is the caller's own (made once, filled again each time).
import { finds_action, finds_front, finds_left_count, finds_nearest_way } from './finds.mjs';
import { day_part, day_level } from './day.mjs';

export function status_new() {
  return { check: 0, front: -1, left: 0, way: 0, walked: 0, carry: 0, msg_kind: 0, msg_a: 0, msg_b: 0, spent: 0, days: 0, part: 0, level: 0, edge: 0, phase: 2, cell: 0 };
}

export function status_fill(out, g, lv) {
  out.check = finds_action(g, lv);
  out.front = finds_front(g, lv);
  out.left = finds_left_count(g, lv);
  out.way = finds_nearest_way(g, lv);
  out.walked = g.walked;
  out.carry = g.carry;
  out.msg_kind = g.msg_kind;
  out.msg_a = g.msg_a;
  out.msg_b = g.msg_b;
  out.spent = g.spent;
  out.days = g.days;
  out.part = day_part(g.spent);
  out.level = day_level(g.spent);
}
