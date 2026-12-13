// The elder's family mark: a node with three lines fanning down to three dots, "the family below her" (the art director's
// mark, walk.md picture 10). A screen icon of the game, 16 x 16, drawn from these rows (A: amber); the master
// mark-elder-16.png is written from them (tools/make-elder-mark.mjs), and the land's label draws them in place.
export const ELDER_MARK_ROWS = [
  "................",
  "................",
  ".......AAA......",
  ".......AAA......",
  ".......AAA......",
  "........A.......",
  ".......AAA......",
  "......A.A.A.....",
  ".....A..A..A....",
  "....A...A...A...",
  "...A....A....A..",
  "..AAA..AAA..AAA.",
  "..AAA..AAA..AAA.",
  "..AAA..AAA..AAA.",
  "................",
  "................",
];
export const ELDER_MARK_SIDE = 16;
export const ELDER_MARK_RGB = [248, 180, 51];   // the amber of the screen's focus and its marks
// RGBA bytes of the mark, 16 x 16 (transparent where there is none).
export function elderMarkRgba() {
  const out = new Uint8Array(ELDER_MARK_SIDE * ELDER_MARK_SIDE * 4);
  ELDER_MARK_ROWS.forEach((row, y) => [...row].forEach((dot, x) => {
    if (dot === "A") out.set([...ELDER_MARK_RGB, 255], (y * ELDER_MARK_SIDE + x) * 4);
  }));
  return out;
}
