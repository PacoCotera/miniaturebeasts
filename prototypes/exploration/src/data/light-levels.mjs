// The light levels, numbered once: the page's tables (REMAP, REMAP_PLACE, REMAP_SHADE), the places' light pass (places/src/ground.mjs), the places' sprite pass, the props' tables and the clock
// all read these numbers and names. 0 clear, 1 storm, 2 dark2, 3 fog, 4 fade, 5 night (the clock's night: it draws through the one night table, dark2), 6 dusk (the clock's dusk, the one-step table).
export const LEVEL = { CLEAR: 0, STORM: 1, DARK2: 2, FOG: 3, FADE: 4, NIGHT: 5, DUSK: 6 };
export const LEVELS = [null, 'storm', 'dark2', 'fog', 'fade', 'dark2', 'dusk'];   // the table each level draws through, by its name in a tile set

// A set of tables in level order, from the table each level draws through (the clear level is null): the page's three sets (core, place, the Shade's place) are built here, not typed three times.
export const levelSet = ({ storm, dark2, fog, fade, dusk }) => {
  const set = []; set[LEVEL.CLEAR] = null; set[LEVEL.STORM] = storm; set[LEVEL.DARK2] = dark2; set[LEVEL.FOG] = fog; set[LEVEL.FADE] = fade; set[LEVEL.NIGHT] = dark2; set[LEVEL.DUSK] = dusk;
  return set;
};
