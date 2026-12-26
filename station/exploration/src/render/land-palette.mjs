// The palette the land is painted with, as arrays: the screen's colours (src/data/palette.mjs) with their step tables, and the game set's colours joined on (extendWithSet).
// A page holds one set of these arrays (basePalette() gives a fresh one; nothing here is shared between pages) and paints through them: the Companion's page, and the Station's map room.
// Every array is indexed by colour; C is the index of each colour's name.
import { PALETTE, DARK_OF, LIGHT_OF } from "../data/palette.mjs";

// The sage three (48-50) joined the first 48 later: a mixed colour of the first 48 still lands on the first 48 (so no fog, fade or wash table
// of an older colour changed when the sage came in), while a sage colour may land on any of the 51 (Hiljan and Tuliko fog to pale sage).
export const FIRST_N = 48;
// The nearest of the first n colours of RGB to (r, g, b).
export function nearestIn(RGB, r, g, b, n = RGB.length) { let best = 0, bd = 1e9; for (let i = 0; i < n; i++) { const [R, G2, B] = RGB[i], d = (R - r) ** 2 * 3 + (G2 - g) ** 2 * 4 + (B - b) ** 2 * 2; if (d < bd) { bd = d; best = i; } } return best; }
function mixLUT(RGB, C, target, t) { const [tr, tg, tb] = RGB[C[target]]; return RGB.map(([r, g, b], k) => nearestIn(RGB, r + (tr - r) * t, g + (tg - g) * t, b + (tb - b) * t, k < FIRST_N ? FIRST_N : RGB.length)); }

// The screen's own 51 colours and their tables, new arrays each call.
export function basePalette() {
  const C = {}; PALETTE.forEach(([n], i) => { C[n] = i; });
  const HEX = PALETTE.map(p => p[1]);
  const RGB = HEX.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  const DARK = PALETTE.map(([n]) => C[DARK_OF[n]]);
  const LIGHT = PALETTE.map(([n]) => C[LIGHT_OF[n]]);
  const LEVEL_LIGHT = LIGHT.map((l, c) => [C.orange, C.amber, C.white].includes(l) ? c : l);   // one step lighter, never into the reserved orange, amber or white
  const DARK2 = DARK.map(i => DARK[i]);
  const LIGHT_GRASS = PALETTE.map((_, i) => i), DARK_GRASS = PALETTE.map((_, i) => i);   // the level tone's grass-only steps: identity until a biome palette marks its grass
  const TINT = LEVEL_LIGHT.map((l, c) => c === C.lime ? c : l);   // the level tint's step: LEVEL_LIGHT capped at lime, so green never steps on to cream
  // the painted wood's dark on the map: its ground (pine) and trunk stubs (soil) would step down to ink, the colour of the unseen
  // land and of the fog's hatch, so the ground, the stubs and the crown's base keep their colours and only the highlights step down
  const WOOD_DARK = DARK.slice(); WOOD_DARK[C.pine] = C.pine; WOOD_DARK[C.forest] = C.forest; WOOD_DARK[C.soil] = C.soil;
  const FOGLUT = mixLUT(RGB, C, 'bone', .62),   // fog whitens and washes out: pale, low contrast
       FADE = mixLUT(RGB, C, 'stone', .5); FADE[C.river] = FADE[C.sea] = C.sea;   // faded water stays sea blue: stone's mix sent it to the same grey-purple as faded rock
  FOGLUT[C.sprout] = C.fog; FOGLUT[C.lime] = C.fog;   // the lightest grass fogs to fog, as grass does: it never grows brighter asleep than woken (the palette's place fog says the same)
  // The place view's own set at 48 px: a biome palette may override the storm, fog and fade tables (they default to the core's).
  const PLACE_STORM = DARK.slice(), PLACE_FOG = FOGLUT.slice(), PLACE_FADE = FADE.slice();
  return { C, HEX, RGB, DARK, LIGHT, LEVEL_LIGHT, DARK2, LIGHT_GRASS, DARK_GRASS, TINT, WOOD_DARK, FOGLUT, FADE, PLACE_STORM, PLACE_FOG, PLACE_FADE };
}

// ONE palette source for the map and walk art: the game set palette (art/places/sets/ninja-test/palette.json, baked into the set the places load: ts.palette; the core 48 first, then the set's colours),
// the same colours the walk view and the bake use. The arrays of P (a basePalette()) take each set colour they do not already hold as one more entry, its tables read off the set's own
// tables by index (dark, light, dark2, fog, fade, storm), so a set colour steps in the dark, the fog and the storm as the set says and a colour both hold keeps the page's own entry.
// The arrays grow in place. Returns true when they took a new colour (the tables a page builds over every colour are then built again).
export function extendWithSet(P, ts) {
  if (!ts || !ts.palette) return false;
  const { HEX, RGB, DARK, LIGHT, LEVEL_LIGHT, DARK2, LIGHT_GRASS, DARK_GRASS, TINT, FOGLUT, FADE, PLACE_STORM, PLACE_FOG, PLACE_FADE } = P;
  const tab = n => { const t = ts.lightTables.find(r => r.name === n); return t ? t.map : null; };
  const sets = ts.palette.map(c => [(c >> 16) & 255, (c >> 8) & 255, c & 255]), key = c => c[0] << 16 | c[1] << 8 | c[2];
  const has = new Map(); RGB.forEach((c, i) => { if (!has.has(key(c))) has.set(key(c), i); });
  const pageOf = i => i < 48 ? i : pageAt[i - 48], pageAt = [], fresh = [];
  sets.forEach((c, k) => { let p = has.get(key(c)); if (p == null) { p = RGB.length; RGB.push(c.slice()); HEX.push('#' + c.map(v => v.toString(16).padStart(2, '0')).join('')); has.set(key(c), p); fresh.push([p, 48 + k]);
    for (const a of [DARK, LIGHT, DARK2, FOGLUT, FADE, TINT, LEVEL_LIGHT, LIGHT_GRASS, DARK_GRASS, PLACE_STORM, PLACE_FOG, PLACE_FADE]) a[p] = p; } pageAt.push(p); });
  if (!fresh.length) return false;
  const dk = tab('dark'), lt = tab('light'), d2 = tab('dark2'), fg = tab('fog'), fd = tab('fade'), st = tab('storm');
  for (const [p, s] of fresh) { const at = t => t ? (t[s] > 0 ? pageOf(t[s]) : p) : p;
    DARK[p] = at(dk); LIGHT[p] = at(lt); DARK2[p] = at(d2); FOGLUT[p] = at(fg); FADE[p] = at(fd); PLACE_STORM[p] = at(st); PLACE_FOG[p] = FOGLUT[p]; PLACE_FADE[p] = FADE[p]; }
  return true;
}
