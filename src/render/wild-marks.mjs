// The marks the reference draws beside a wild one (drawCreature index.html f901589 :5871-5873): the glint over a Tuikis that glows, and the
// three short lines trailing a creature that flees, on the side she runs from. (x, y) is the corner of her picture,
// before her bob or her jiggle moves it.
import { ST_GLOW, ST_FLEE } from '../data/creatures.mjs';
import { SP_TUIKIS } from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { glint_blit } from './takemarks.mjs';

const GLOW_DX = 20;
const GLOW_DY = 2;
const FLEE_COLOUR = 7;   // the page's bone, palette number 7
const FLEE_W = 6;
const FLEE_LEFT_DX = -4;    // the lines trail her: left of her picture when she faces right,
const FLEE_RIGHT_DX = 30;   // right of it when she faces left
const FLEE_FIRST_DY = 14;
const FLEE_STEP_DY = 4;
const FLEE_LINES = 3;

// One flee line: FLEE_W pixels of bone from the place pixel (x, y), inside the view.
function flee_line(port, x, y) {
  const view_y = y - port.y;
  if (view_y < 0 || view_y >= VIEW_H) return;
  for (let i = 0; i < FLEE_W; i++) {
    const view_x = x + i - port.x;
    if (view_x >= 0 && view_x < VIEW_W) port.pixels[view_y * VIEW_W + view_x] = FLEE_COLOUR;
  }
}

export function wild_marks_draw(port, sc, i, x, y) {
  const pl = game_here(sc.game);
  if (pl.cr_st[i] === ST_GLOW && pl.cr_sp[i] === SP_TUIKIS && sc.glint !== null) {
    glint_blit(port, sc.glint, x + GLOW_DX, y + GLOW_DY, null);
  }
  if (pl.cr_st[i] !== ST_FLEE) return;
  const lines_x = pl.cr_face[i] < 0 ? x + FLEE_RIGHT_DX : x + FLEE_LEFT_DX;
  for (let k = 0; k < FLEE_LINES; k++) flee_line(port, lines_x, y + FLEE_FIRST_DY + k * FLEE_STEP_DY);
}
