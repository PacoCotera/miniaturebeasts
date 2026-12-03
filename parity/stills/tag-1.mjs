// The stills of rewrite-screens-tag-1 (the wild one's name tag): where it stands under her feet, what pushes it, and what it stands under.
// Every scene starts from a save of the reference's own (a bug report's), opened on both sides, so the land and the name are the same.
// Her place is set the same way on both sides; the reference's other species (which the rewrite does not draw yet) is taken out of the place.
// The menu's rows: the reference's Probe is the 6th row (5 presses down), the rewrite's the 4th (3 presses down: her page, Map, End expedition, Probe).

const BUG = '/home/mb/mb/miniaturebeasts-internal/handover-pack-1/saves/bug-reports/mx1twvmu29a598/replay.save';
const SET_LIGHT = (spent) => [`ref:eval:window.__mb.S.day.spent = ${spent}`, `rw:eval:window.__mbw.spend(${spent} - window.__mbw.look().spent)`, 'wait:400'];

// Dunnock (Loika 96) stands on tile (x, y).
const HER_AT = (x, y) => [
  `ref:eval:(() => { const ex = window.__mb.S.exp, l = ex.live[ex.patch.key]; l.cr = l.cr.filter((c) => c.sp === 0); l.cr[0].x = ${x}; l.cr[0].y = ${y}; })()`,
  `rw:eval:window.__mbw.stand([[96, ${x}, ${y}, 1]])`,
  'wait:600',
];

export default [
  { id: 'a-open', save: BUG, keys: [...HER_AT(5, 7), 'shot:under-her-feet'] },
  // she is fed (the three-line box of the feeding stands over the foot of the view), then she is on the tile low in the view: every place below meets the box
  { id: 'b-box', save: BUG, keys: ['confirm', 'wait:300', ...HER_AT(5, 12), 'shot:message-box'] },
  { id: 'c-stone', save: BUG, keys: [...HER_AT(8, 9), 'shot:beside-a-stone'] },
  { id: 'd-edge', save: BUG, keys: [...HER_AT(5, 14), 'shot:above-her'] },
  { id: 'e-night', save: BUG, keys: [...SET_LIGHT(580), ...HER_AT(5, 7), 'shot:night'] },
  { id: 'f-menu', save: BUG, keys: [...HER_AT(5, 7), 'back', 'shot:menu-open', ...Array(5).fill('ref:down'), ...Array(3).fill('rw:down'), 'confirm', 'wait:800', 'shot:probe-open'] },
];
