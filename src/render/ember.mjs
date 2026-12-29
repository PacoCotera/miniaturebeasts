// The Tuikis's tail ember: while she glows at dusk and at night, the bulb of her tail keeps its day gold instead of the grade (art's signed
// set, slot pixel/tuikis-game/tail-ember-set). No patch picture: FULL draws the bulb's own day pixels again, ungraded, over the graded
// frame (the signed ember pictures hold only those pixels); HALF draws them through a table that sends each day colour halfway to the
// colour the grade gave it, snapped to the nearest colour of the palette as the dusk table snaps. Half is the rise and the sink.
// By day nothing is drawn here (her bulb is its day colour already: the glint over her stays). Idle and curled frames only.
import { WILD_EMBER_MS } from '../data/effects.mjs';
import { LEVEL_DUSK, LEVEL_NIGHT } from '../data/day.mjs';
import { is_added } from '../data/light-steps.mjs';
import { SP_TUIKIS, SP_RUPAR, SP_AZKON, SP_TULIKO } from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { pic_of, port_blit } from './blit.mjs';
import { wild_slot } from './fx.mjs';
import { glow_of, EMBER_GLOWING, EMBER_SANK } from './wild-motion.mjs';

// A kind with a night table of its own (art signed 12-22): pairs of a palette number and the number the night shows it as, over the shared
// night table. The Azkon's coat and the Rupar's would turn rust or a flat blue shape there; the Tuikis (38, 41) keep the shared one.
// The Tuliko's face and chin go blue (226, 140; art signed 12-23).
const NIGHT_OF_KIND = new Map([
  [SP_AZKON, [5, 149, 4, 158, 6, 97, 38, 166, 41, 56]], [SP_RUPAR, [38, 166]], [SP_TULIKO, [226, 149, 140, 191]],
]);
const night_kinds = new WeakMap();   // the shared night table -> its tables by kind, 256 bytes each, made once

function night_of_kind(shared, kind) {
  const changes = NIGHT_OF_KIND.get(kind);
  if (changes === undefined || shared === null || shared === undefined) return shared;
  let tables = night_kinds.get(shared);
  if (tables === undefined) night_kinds.set(shared, tables = new Map());
  let table = tables.get(kind);
  if (table === undefined) {
    table = Uint8Array.from(shared);
    for (let k = 0; k < changes.length; k += 2) table[changes[k]] = changes[k + 1];
    tables.set(kind, table);
  }
  return table;
}

// The table a wild one of `kind` (a species number; -1 for none) is drawn through: the page's own dusk and night tables over its colours
// (baked with the pictures; the night table of a kind that has its own), none by day.
export function creature_lut(art, light, kind) {
  if (light.level === LEVEL_DUSK) return art.creature_dusk;
  return light.level === LEVEL_NIGHT ? night_of_kind(art.creature_night, kind) : null;
}

// Is it night (the partner at his heel curls then, whatever table each kind is drawn through).
export function light_is_night(light) {
  return light.level === LEVEL_NIGHT;
}

// Is it dusk.
export function light_is_dusk(light) {
  return light.level === LEVEL_DUSK;
}

// The table a Rupar's hole is drawn through (her ground pictures, with her night table).
export function creature_hole_lut(art, light) {
  return creature_lut(art, light, SP_RUPAR);
}

export const EMBER_NONE = 0;   // the grade's own look
export const EMBER_HALF = 1;
export const EMBER_FULL = 2;

// Which step her ember shows. `graded` is the light table she is drawn through (null by day, when nothing shows); glow is EMBER_GLOWING,
// EMBER_SANK or EMBER_QUIET (wild-motion.mjs glow_of), since when that began (ms). Half for WILD_EMBER_MS as it rises, full while she
// glows, half for as long as it sinks. With less motion (motion 0) there are no steps: full while she glows, then the grade.
export function ember_stage(graded, glow, since, now, motion) {
  if (graded === null) return EMBER_NONE;
  if (glow === EMBER_GLOWING) return motion !== 0 && now - since < WILD_EMBER_MS ? EMBER_HALF : EMBER_FULL;
  return glow === EMBER_SANK && motion !== 0 && now - since < WILD_EMBER_MS ? EMBER_HALF : EMBER_NONE;
}

// The table that sends each palette number to the number nearest the midpoint of its own colour and its colour in `graded` (a light
// table of 256 numbers). Clear (0) stays clear. Made once for each table.
const halves = new WeakMap();
export function ember_half_table(palette, graded) {
  let half = halves.get(graded);
  if (half !== undefined) return half;
  half = new Uint8Array(256);
  for (let k = 1; k < 256; k++) {
    const mid = [0, 1, 2].map((channel) => Math.round((palette[k * 3 + channel] + palette[graded[k] * 3 + channel]) / 2));
    let best = 1, nearest = Infinity;
    for (let other = 1; other < 256; other++) {
      if (is_added(other) === 1) continue;
      const red = palette[other * 3] - mid[0], green = palette[other * 3 + 1] - mid[1], blue = palette[other * 3 + 2] - mid[2];
      if (red * red + green * green + blue * blue < nearest) { best = other; nearest = red * red + green * green + blue * blue; }
    }
    half[k] = best;
  }
  halves.set(graded, half);
  return half;
}

// Her ember picture for the picture `shown` she is drawn with, or null when it has none: one of her four idle frames or one of her four
// curled frames (the loader pairs them, creatureart.mjs); her walk, eat, drink, flee and beat pictures have none.
export function ember_picture(art, shown) {
  const idle = art.creature_frames.indexOf(shown);
  if (idle >= 0) return art.creature_ember_idle[idle];
  const curled = art.creature_tuikis_curl.indexOf(shown);
  return curled >= 0 ? art.creature_ember_curl[curled] : null;
}

// What creature i of the place is drawn over her picture `picture` (pic_of of her shown frame) with: { pic, lut } for ember_blit at the
// same place, or pic null when she shows no ember. The same record each time. sc.ember is 1 when she shows one: it takes her glint's place.
const picked = { pic: null, lut: null };
export function ember_pick(art, sc, i, picture) {
  const pl = game_here(sc.game);
  const graded = creature_lut(art, sc.light, pl.cr_sp[i]);
  picked.pic = null;
  picked.lut = null;
  sc.ember = 0;
  const slot = graded !== null && pl.cr_sp[i] === SP_TUIKIS ? wild_slot(sc.fx, pl.cr_id[i]) : -1;
  if (slot < 0) return picked;
  const stage = ember_stage(graded, glow_of(sc.fx, slot), sc.fx.wild_at[slot], sc.now, sc.motion);
  const mask = stage === EMBER_NONE ? null : ember_picture(art, picture.pixels);
  if (mask === null) return picked;
  picked.pic = pic_of(mask, picture.width, picture.height, picture.flip);
  picked.lut = stage === EMBER_FULL ? null : ember_half_table(art.palette, graded);
  sc.ember = 1;
  return picked;
}

// Draws what ember_pick found over her picture drawn at (x, y); nothing when she shows no ember.
export function ember_blit(port, x, y, ember) {
  if (ember.pic !== null) port_blit(port, x, y, ember.pic, ember.lut);
}

// The Tuikis that walks with him glows at dusk and at night, at heel or told to stay: the whole ember (she has no clock of a rise or a
// sink), over the picture she is drawn with (a Tuikis's tail glows gold). Returns what ember_blit draws ungraded over her at the same
// place: no picture for none (by day, another kind, a frame with no ember picture).
export function ember_partner(art, light, kind, picture) {
  const mask = kind === SP_TUIKIS && creature_lut(art, light, kind) !== null ? ember_picture(art, picture.pixels) : null;
  return { pic: mask === null ? null : pic_of(mask, picture.width, picture.height, picture.flip), lut: null };
}
