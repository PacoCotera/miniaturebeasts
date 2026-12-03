// The teaching line the message box takes when nothing else holds it (the reference's loikaTeach, the fruit case): a named Loika is in
// sight
// whose kind is not yet identified, and no fruit is in the hand. The reference spends the line at the first feed, which is also what
// identifies her kind (the Station's known kinds, dock_known_has), so "not identified" stands for "not spent": no flag is added to the
// save.
// It runs on the first walk only; the rewrite stops it with a pod in the Case. Reads the game; writes nothing.
import { EASE_GONE } from '../data/ease.mjs';

// 1 when the line is due for `wild`, the named Loika in sight whose kind is not identified (rules/status.mjs out.wild, -1 for none),
// in the place where he stands.
export function teach_fruit_due(g, wild) {
  if (wild < 0 || g.carry !== 0 || g.hold.pod_n > 0) return 0;
  const here = g.place[g.slot];
  for (let i = 0; i < here.cr_n; i++) {
    if (here.cr_id[i] === wild) return here.cr_ease[i] < EASE_GONE ? 1 : 0;
  }
  return 0;
}
