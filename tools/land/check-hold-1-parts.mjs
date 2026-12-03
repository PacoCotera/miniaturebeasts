// The table of the parts the hold-1 checker runs (rewrite-land-hold-1-3). A part is { name, run(E, ref, seed, cells) }: it answers null
// when equal, else { key, index } of the first difference (tools/land/ref.mjs); `cells` are the cells [X, Y] the checker picked, E the
// port's environment (check-hold-1-env.mjs), ref the reference's modules.
import { check_openings } from './check-hold-1-open.mjs';
import { check_landmarks } from './check-hold-1-lm.mjs';
import { check_plans } from './check-hold-1-plan.mjs';
import { check_mask } from './check-hold-1-mask.mjs';
import { check_content } from './check-hold-1-content.mjs';
import { check_decor } from './check-hold-1-decor.mjs';

export const PARTS = [
  { name: 'openings', run: check_openings },
  { name: 'landmarks', run: check_landmarks },
  { name: 'plans', run: check_plans },
  { name: 'mask', run: check_mask },
  { name: 'content', run: check_content },
  { name: "decor on the port's land", run: check_decor },
];
