// The place camera, as the reference has it (places/src/camera.mjs, half-screen steps): on each axis the view rests only on anchors spread
// evenly over its travel, no more than half a view apart, and moves to the next rest, one at a time, only when under CAM_MARGIN px of
// ground would show beyond the explorer's tile. Whole numbers only. Here the move is a cut (the reference's reduced-motion path); the
// camera has no slide between rests (only the pawn slides, render/pawnslide.mjs).
import { TILE, CAM_MARGIN, VIEW_W, VIEW_H, APRON } from '../data/walk.mjs';
import { game_set_cam } from '../state/game.mjs';

const ANCHOR_MAX = 8;

export function camera_new() {
  return { ix: -1, iy: -1, x: 0, y: 0, w: 0, h: 0, ax: new Int32Array(ANCHOR_MAX), nx: 0, ay: new Int32Array(ANCHOR_MAX), ny: 0 };
}

// The rests along one axis: travel T = the place's size minus the view's, view size V. Writes them to out and returns how many.
function anchors_make(out, travel, view) {
  if (travel <= 0) { out[0] = Math.trunc(travel / 2); return 1; }
  const count = Math.ceil(travel / (view / 2)) + 1;
  for (let k = 0; k < count; k++) out[k] = Math.round(k * travel / (count - 1));
  return count;
}

function nearest_rest(rests, count, centre, view) {
  let best = 0;
  for (let i = 1; i < count; i++) {
    if (Math.abs(rests[i] + (view >> 1) - centre) < Math.abs(rests[best] + (view >> 1) - centre)) best = i;
  }
  return best;
}

// The rest index once the explorer's tile [lo, lo + TILE) is considered, from rest i: moves one rest at a time until stable.
function axis_rest(rests, count, i, lo, view) {
  for (let k = 0; k < count; k++) {
    if (lo - rests[i] < CAM_MARGIN && i > 0) { i -= 1; continue; }
    if (rests[i] + view - (lo + TILE) < CAM_MARGIN && i < count - 1) { i += 1; continue; }
    break;
  }
  return i;
}

// Follows the explorer on tile (tx, ty) of the picture (apron included). Sets cam.x and cam.y, the view's top-left in picture pixels.
export function camera_follow(cam, pic_w, pic_h, tx, ty) {
  cam.w = pic_w;
  cam.h = pic_h;
  cam.nx = anchors_make(cam.ax, pic_w - VIEW_W, VIEW_W);
  cam.ny = anchors_make(cam.ay, pic_h - VIEW_H, VIEW_H);
  const x0 = tx * TILE;
  const y0 = ty * TILE;
  // the first look in this place: the rest nearest the explorer, then the rule
  if (cam.ix < 0 || cam.iy < 0 || cam.ix >= cam.nx || cam.iy >= cam.ny) {
    cam.ix = axis_rest(cam.ax, cam.nx, nearest_rest(cam.ax, cam.nx, x0 + (TILE >> 1), VIEW_W), x0, VIEW_W);
    cam.iy = axis_rest(cam.ay, cam.ny, nearest_rest(cam.ay, cam.ny, y0 + (TILE >> 1), VIEW_H), y0, VIEW_H);
  } else {
    cam.ix = axis_rest(cam.ax, cam.nx, cam.ix, x0, VIEW_W);
    cam.iy = axis_rest(cam.ay, cam.ny, cam.iy, y0, VIEW_H);
  }
  cam.x = cam.ax[cam.ix];
  cam.y = cam.ay[cam.iy];
}

// Is the whole of tile `at` (row * columns + column of the picture, apron included) in the picture of a first look from tile `hero`
// (a fresh camera: the rest nearest him, then the rule)? Rules hold this file because the first screen of a new world is placed by it.
export function camera_first_shows(pic_w, pic_h, hero, at) {
  const cam = camera_new();
  const cols = pic_w / TILE;
  camera_follow(cam, pic_w, pic_h, hero % cols, (hero / cols) | 0);
  const x = at % cols;
  const y = (at / cols) | 0;
  return x * TILE >= cam.x && (x + 1) * TILE <= cam.x + VIEW_W && y * TILE >= cam.y && (y + 1) * TILE <= cam.y + VIEW_H ? 1 : 0;
}

// The page's camera of the place he has just come into, before the page has drawn it: the first look, followed to where he stands.
export function camera_arrive(game, level) {
  const cam = camera_new();
  camera_follow(cam, (level.grid.width + 2 * APRON) * TILE, (level.grid.height + 2 * APRON) * TILE, game.x + APRON, game.y + APRON);
  return cam;
}

// What the page shows now: is the whole of the place's tile (x, y) in the picture, the page's camera (game.cam) followed to where he
// stands? 1 when the game has none (a rule run without a page asks the walk view's window instead).
export function camera_shown_has(game, x, y) {
  const cam = game.cam;
  if (cam === null) return 1;
  camera_follow(cam, cam.w, cam.h, game.x + APRON, game.y + APRON);
  const px = (x + APRON) * TILE;
  const py = (y + APRON) * TILE;
  return px >= cam.x && px + TILE <= cam.x + VIEW_W && py >= cam.y && py + TILE <= cam.y + VIEW_H ? 1 : 0;
}

// The camera the page draws this place with: the rule's own (game.cam), followed to where he stands; a loaded game has none yet, so
// it gets a fresh one, which the follow places as an arrival does.
export function camera_draw(game, pic_w, pic_h) {
  if (game.cam === null) game_set_cam(game, camera_new());
  camera_follow(game.cam, pic_w, pic_h, game.x + APRON, game.y + APRON);
  return game.cam;
}
