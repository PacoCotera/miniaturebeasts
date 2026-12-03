// The stills of rewrite-screens-2 (the place by day and by night): the walk, the Call, and the light of each part of the day, each from a game gone in.
// The light is set by the light spent (600 in a day: parts start at 0, 50, 200, 350, 500, 550; src/data/day.mjs): the reference's S.day.spent, the rewrite's spend tool.
// Not ported: the long press of Call (the whole-place view) and the rain band and fog bank stills, which laid the weather by tools of their own whose scripts were not kept.
import { FIRST_PLACE } from './lib.mjs';

const SET_LIGHT = (spent) => [`ref:eval:window.__mb.S.day.spent = ${spent}`, `rw:eval:window.__mbw.spend(${spent} - window.__mbw.look().spent)`, 'wait:400'];
const light = (id, spent) => ({ id: `light-${id}`, save: FIRST_PLACE, keys: [...SET_LIGHT(spent), 'shot:place'] });

export default [
  { id: 'walk', save: FIRST_PLACE, keys: ['shot:start-day', 'left', 'left', 'down', 'down', 'shot:walk-day'] },
  { id: 'call', save: FIRST_PLACE, keys: ['call', 'wait:500', 'shot:call-tap'] },
  light('pre-dawn', 10),
  light('dawn', 40),
  light('midday', 250),
  light('dusk', 510),
  light('late-dusk', 545),
  light('night', 570),
];
