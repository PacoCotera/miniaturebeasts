// The ways up and the earth banks that touch a window (reference gen7/place.mjs lines 670-681 and 725-730), as lists of { x, y, w, h } in
// world
// tiles: every way up is 2 wide and 1 tall (levels.mjs findWayup).
// land_win_wayups(C, win, X, Y)   the stairs' ways up (Rule 1.5: their faces were found on the block land; nothing is carved) and the
// land rule's stairs for
//                                   closed parts (pockets), kept when they touch the window
// land_win_banks(C, win, X, Y)    the earth banks that stand: their site is a straight south face that no one walks until a Rupar digs
// it, so they are not ways
//                                   up here; the page blocks them and opens a dug one
import { land_stair_wayup } from './ctx-ways.mjs';
import { land_pocket_wayups, land_bank_wayups } from './levels-cell.mjs';
import { WIN_X, WIN_Y, HX, HY } from './gates-k.mjs';
import { WAYUP_W, WAYUP_H, WAYUP_CAP, BANKS_CAP } from './window-k.mjs';

// 1 when a way up at (x, y) lies where the window reads it: a column before it to 3 after, and 3 rows above it to 3 below it, inside.
function wayup_inside(win, x, y) {
  return !(x - 1 < win.gx0 || x + 3 > win.gx0 + win.W || y - 3 < win.gy0 || y + 3 > win.gy0 + win.H);
}

function has_site(L, x, y) {
  for (let k = 0; k < L.n; k++) if (L.x[k] === x && L.y[k] === y) return true;
  return false;
}

// Adds the way up (x, y) to the list; a list that is full counts the refusal in win.over.
function list_add(win, L, cap, x, y) {
  if (L.n === cap) {
    win.over++;
    return;
  }
  L.x[L.n] = x;
  L.y[L.n] = y;
  L.w[L.n] = WAYUP_W;
  L.h[L.n++] = WAYUP_H;
}

// The stairs' ways up: a stair stands in its cell or the one south of it, so one further from the window than its cells has none in it
// (and is not looked for).
function stair_wayups(C, win, X, Y) {
  const out = win.wu;
  for (let i = 0; i < C.st_n; i++) {
    if (Math.abs(C.st_ax[i] - X) > HX + 1 || Math.abs(C.st_ay[i] - Y) > HY + 1) continue;
    if (!land_stair_wayup(C, i, out) || !wayup_inside(win, out[0], out[1])) continue;
    list_add(win, win.wayups, WAYUP_CAP, out[0], out[1]);
  }
}

// The listed sites of each cell of the window, read by `read`, that touch the window and are not in the list L yet.
function cell_sites(C, win, X, Y, read, L, cap) {
  for (let j = 0; j < WIN_Y; j++) {
    for (let i = 0; i < WIN_X; i++) {
      const cx = X - HX + i;
      const cy = Y - HY + j;
      read(C.V, cx, cy, win.sites);
      for (let k = 0; k < win.sites.n; k++) {
        const x = win.sites.x[k];
        const y = win.sites.y[k];
        if (wayup_inside(win, x, y) && !has_site(L, x, y)) list_add(win, L, cap, x, y);
      }
    }
  }
}

export function land_win_wayups(C, win, X, Y) {
  win.wayups.n = 0;
  stair_wayups(C, win, X, Y);
  cell_sites(C, win, X, Y, land_pocket_wayups, win.wayups, WAYUP_CAP);
}

export function land_win_banks(C, win, X, Y) {
  win.banks.n = 0;
  cell_sites(C, win, X, Y, land_bank_wayups, win.banks, BANKS_CAP);
}
