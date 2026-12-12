// The dressing of a patch whose ground is mostly rock or wood floor (render.mjs calls it; a meadow patch is not touched).
// The baked places dress their grass with a scatter (src/land/decor-scatter.mjs: clusters of flowers and tufts, flecks between) and leave
// rock and wood floor with a few pebbles and boulders. Here the patch's own picture is dressed with the pieces the world's picture set
// already holds (assets/tiles/tileset.json: rocks, boulders, pebbles, dry tufts, heather, thorn, shrubs, stumps, leaves, trees, reeds),
// placed by the same idea as the grass: clusters of one kind that thin out, singles between, pieces never on one another. Nothing is
// drawn by code and there is no new picture. In the order render.mjs calls it:
//   plan_of      whether the patch is dressed (rock a fifth or more, or wood floor a fifteenth or more) and which sand squares grass rings
//   edit_layers  before the draw: the bank the grass shore has, laid on rock shore from the same tile set; ringed sand taken off
//   paint        after the draw: lighter and darker areas of rock (soft patches), groups of boulders, then the pieces, the reeds and the trees
import { spr_of, blit_rle, canvas_new } from '../../src/render/blit.mjs';
import { TILE, APRON } from '../../src/data/walk.mjs';
import { ground_letter } from './classes.mjs';
import { pieces_load, SPLIT_STONE } from './pieces.mjs';

const W = 48, H = 28, PW = W * TILE, EMPTY = 0xffff;
export const ROCK_SHARE = 1 / 5;     // the meadow rule's "grey under a fifth": from a fifth the patch is rock ground
export const FLOOR_SHARE = 1 / 15;   // wood floor from a fifteenth (the shipped meadows hold at most 0.05, shares_of)

// ---- the pieces: sprite numbers of assets/tiles/tileset.json; a pair is the piece and its mirrored copy ----
const PEBBLE = [81, 82, 83];
const ROCK = [[44, 45], [46, 47]], ROCK_TURF = [[48, 49]];
const DRY_TUFT = [[56, 59], [57, 60], [58, 61]], TUFT_WIND = [[64, 65]], HEATHER = [[66, 67]], THORN = [[62, 63]], CLUMP_S = [[79, 80]];
const BOULDER = [[10, 11], [12, 13], [14, 15]];                    // props of one blocked tile each
const LEAF = [50, 51, 52, 53, 54, 55], STUMP = [9], SHRUB = [22, 23, 24, 25], TALL = [28, 29, 30, 31], BUSH_SMALL = [4, 5, 6, 176];
const SHRUB_GROWN = [[156, 157], [162, 163], [168, 169], [174, 175]];   // the scatter's grown shrubs, the largest of the woodland pieces
const REED_SHORE = [32, 33, 34, 35, 36, 37, 38, 39], REED_WATER = [40, 41, 42, 43];
const TREE = [[2, 0], [3, 1]];                                     // a trunk prop and its crown

// a cluster's mix: [pieces, weight]
const ROCK_ZONES = [
  [[PEBBLE, 45], [ROCK, 30], [DRY_TUFT, 10], [ROCK_TURF, 15]],
  [[DRY_TUFT, 40], [TUFT_WIND, 20], [HEATHER, 15], [THORN, 10], [PEBBLE, 15]],
  [[ROCK, 30], [ROCK_TURF, 25], [CLUMP_S, 15], [PEBBLE, 30]],
];
const ROCK_BETWEEN = [[PEBBLE, 50], [DRY_TUFT, 25], [ROCK, 15], [TUFT_WIND, 10]];
const FLOOR_ZONES = [
  [[SHRUB, 35], [BUSH_SMALL, 10], [SHRUB_GROWN, 20], [TALL, 20], [STUMP, 5], [DRY_TUFT, 10]],
  [[LEAF, 30], [STUMP, 12], [TALL, 20], [DRY_TUFT, 20], [SHRUB, 18]],
];
const FLOOR_BETWEEN = [[LEAF, 30], [TALL, 25], [DRY_TUFT, 25], [SHRUB, 20]];

// ---- numbers: a hash of four whole numbers to [0, 1), and a smooth field of it ----
function hash(a, b, c, d) {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483629) + Math.imul(d, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
function field(salt, x, y, scale) {
  const fx = x / scale, fy = y / scale, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = hash(salt, ix, iy, 1), b = hash(salt, ix + 1, iy, 1), c = hash(salt, ix, iy + 1, 1), d = hash(salt, ix + 1, iy + 1, 1);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

// ---- reading the patch ----
const rgb_of = (pal, i) => [pal[i * 3], pal[i * 3 + 1], pal[i * 3 + 2]];
const is_rock_rgb = ([r, g, b]) => ground_letter(r, g, b) === 'r';
const is_floor_rgb = ([r, g, b]) => r < 100 && g < 110 && g >= r && b < 80;

// what the ground under a tile is, by what most of nine sample points show: 'rock', 'floor' or ''
function tile_ground(g, pal, tx, ty) {
  let rock = 0, floor = 0;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const colour = rgb_of(pal, g[(ty * TILE + 8 + j * 16) * PW + tx * TILE + 8 + i * 16]);
    if (is_rock_rgb(colour)) rock++; else if (is_floor_rgb(colour)) floor++;
  }
  return rock >= 5 ? 'rock' : floor >= 5 ? 'floor' : '';
}

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// the sand squares ringed by grass: a run of path tiles off the patch's edge whose every side neighbour is grass, shore or blocked
function ringed_sand(rows) {
  const seen = new Set(), found = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (rows[y][x] !== 'p' || seen.has(y * W + x)) continue;
    const body = [], todo = [[x, y]];
    let ringed = true;
    seen.add(y * W + x);
    while (todo.length) {
      const [cx, cy] = todo.pop();
      body.push([cx, cy]);
      if (cx === 0 || cy === 0 || cx === W - 1 || cy === H - 1) ringed = false;
      for (const [dx, dy] of SIDES) {
        const letter = rows[cy + dy]?.[cx + dx], key = (cy + dy) * W + cx + dx;
        if (letter === 'p') { if (!seen.has(key)) { seen.add(key); todo.push([cx + dx, cy + dy]); } }
        else if (letter !== 'g' && letter !== 'h' && letter !== 'x') ringed = false;
      }
    }
    if (ringed && body.length <= 60) found.push(...body);
  }
  return found;
}

// the share of the patch that is rock ground and the share that is wood floor
export function shares_of(rows, g, pal) {
  const rock = rows.join('').split('r').length - 1;
  let floor = 0;
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) if (rows[ty][tx] === 'g' && tile_ground(g, pal, tx, ty) === 'floor') floor++;
  return { rock: rock / (W * H), floor: floor / (W * H) };
}

// null: a meadow, left as it is. Else what to do. g: the ground plane of the first draw (palette numbers, PW wide); rows: its classes.
export function plan_of(rows, g, pal) {
  const share = shares_of(rows, g, pal);
  const plan = { rock: share.rock >= ROCK_SHARE, floor: share.floor >= FLOOR_SHARE };
  if (!plan.rock && !plan.floor) return null;
  plan.ring = ringed_sand(rows);
  return plan;
}

// ---- before the draw: the place's own ground tiles (place.layer: layers of (width + 2 apron + 1) x (height + 2 apron + 1) points) ----
// the tile ids of tileset.json: pair 24 (rock over water, ids 197 to 210) and pair 14 (the bank over water, 100 to 113) have the same
// corner patterns in the same order; sand is 37 to 65, its soft top edge 114 to 127; 99 is a full tile of grass
const ROCK_EDGE_FROM = 197, ROCK_EDGE_TO = 210, BANK_FROM = 100;
const SAND_FROM = 37, SAND_TO = 65, SAND_TOP_FROM = 114, SAND_TOP_TO = 127, GRASS_FULL = 99;

// half: 0 the left place of the patch, 1 the right. Writes into the place record, which only this draw reads.
export function edit_layers(place, half, plan) {
  const cols = place.width + 2 * place.apron + 1, rows = place.height + 2 * place.apron + 1, points = cols * rows;
  const at = (layer, i, j) => layer * points + j * cols + i;
  if (plan.rock) {
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      for (let layer = 0; layer + 1 < place.layer_n; layer++) {
        const id = place.layer[at(layer, i, j)];
        if (id < ROCK_EDGE_FROM || id > ROCK_EDGE_TO || place.layer[at(layer + 1, i, j)] !== EMPTY) continue;
        place.layer[at(layer + 1, i, j)] = id - ROCK_EDGE_FROM + BANK_FROM;
      }
    }
  }
  for (const [x, y] of plan.ring) {
    const tx = x - half * 24;
    if (tx < 0 || tx >= place.width) continue;
    for (let j = y + APRON; j <= y + APRON + 1; j++) for (let i = tx + APRON; i <= tx + APRON + 1; i++) {
      const base = at(0, i, j);
      if (place.layer[base] >= SAND_FROM && place.layer[base] <= SAND_TO) place.layer[base] = GRASS_FULL;
      for (let layer = 1; layer < place.layer_n; layer++) {
        const id = place.layer[at(layer, i, j)];
        if ((id >= SAND_TOP_FROM && id <= SAND_TOP_TO) || (id > SAND_FROM && id <= SAND_TO)) place.layer[at(layer, i, j)] = EMPTY;
      }
    }
  }
}

// ---- after the draw ----
// lighter and darker rock: the palette number nearest the rock's own colour a little lighter or darker
function tone_tables(pal) {
  const table = { dark: new Uint8Array(256), light: new Uint8Array(256) };
  const near = (colour) => {
    let best = 0, gap = 1e9;
    for (let i = 0; i < 208; i++) {
      const c = rgb_of(pal, i), d = (c[0] - colour[0]) ** 2 + (c[1] - colour[1]) ** 2 + (c[2] - colour[2]) ** 2;
      if (d < gap) { gap = d; best = i; }
    }
    return best;
  };
  for (let i = 0; i < 256; i++) {
    table.dark[i] = i; table.light[i] = i;
    if (i >= 208 || !is_rock_rgb(rgb_of(pal, i))) continue;
    const c = rgb_of(pal, i);
    table.dark[i] = near(c.map((v) => v * 0.9));
    table.light[i] = near(c.map((v) => Math.min(255, v * 1.09 + 3)));
  }
  return table;
}

function tone_rock(g, pal, salt) {
  const table = tone_tables(pal);
  for (let y = 0; y < H * TILE; y++) {
    for (let x = 0; x < PW; x++) {
      const v = field(salt, x, y, 150) * 0.7 + field(salt + 1, x, y, 52) * 0.3 + (hash(salt, x >> 1, y >> 1, 7) - 0.5) * 0.1;
      const at = y * PW + x;
      if (v < 0.4) g[at] = table.dark[g[at]]; else if (v > 0.6) g[at] = table.light[g[at]];
    }
  }
}

function pick(mix, r) {
  let total = 0;
  for (const [, weight] of mix) total += weight;
  let left = r * total;
  for (const [pieces, weight] of mix) { left -= weight; if (left < 0) return pieces; }
  return mix[0][0];
}
// a sprite number out of a list of pieces (a number, or a pair of a piece and its mirror)
function kind_of(pieces, r1, r2) {
  const one = pieces[Math.floor(r1 * pieces.length)];
  return Array.isArray(one) ? one[r2 < 0.5 ? 0 : 1] : one;
}

// img: { g, s } the ground and sprite planes (palette numbers, PW wide), plan: from plan_of, rows: the classes (boulders and trunks
// are written into them as x: a mibi does not stand on them). landmark: null, or 'stone', 'arch' or 'split': the one landmark shown at the
// patch's landmark spot (never part of the shipped picture, only of the sheet). Returns { landmark: [tx, ty] } on a rock patch: the spot,
// a clear 3 x 3 tiles of rock off the middle, kept free of standing and scatter whichever landmark is shown. The wind pines are scenery
// and are always laid.
export function paint(img, plan, rows, pal, set, seed, cell, landmark = null) {
  const { g, s } = img, salt = seed * 1000 + cell;
  const ground = [];
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) ground.push(tile_ground(g, pal, tx, ty));
  const at = (tx, ty) => (tx < 0 || ty < 0 || tx >= W || ty >= H ? '' : ground[ty * W + tx]);
  if (plan.rock) tone_rock(g, pal, salt);
  const occupied = new Uint8Array(PW * H * TILE);
  const decals = canvas_new(g, PW, null, null), sprites = canvas_new(s, PW, null, null);
  const props = [], crowns = [];
  const art = plan.rock ? pieces_load(pal) : null;

  // a foot box: 0.7 of the sprite's width by a quarter of its height, ending at the anchor
  const foot = (spr, x, y) => {
    const fw = Math.max(2, Math.round(spr.width * 0.7)), fh = Math.max(2, Math.round(spr.height / 4));
    return [x - (fw >> 1), y - fh + 1, fw, fh];
  };
  // free: its corners stand on tiles `on` says yes to, and nothing else stands in it
  const free = ([bx, by, bw, bh], on) => {
    for (const [cx, cy] of [[bx, by], [bx + bw - 1, by], [bx, by + bh - 1], [bx + bw - 1, by + bh - 1]]) {
      if (cx < 0 || cy < 0 || cx >= PW || cy >= H * TILE || !on(at(cx / TILE | 0, cy / TILE | 0))) return false;
    }
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) if (occupied[(by + j) * PW + bx + i] !== 0 || s[(by + j) * PW + bx + i] !== 0) return false;
    return true;
  };
  const take = ([bx, by, bw, bh]) => { for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) occupied[(by + j) * PW + bx + i] = 1; };
  // one piece with its anchor in the tile (tx, ty), at try n: a decal into the ground plane, a prop kept to be drawn in order
  const put = (kind, tx, ty, on, n, as_prop) => {
    const spr = spr_of(set, kind);
    const x = tx * TILE + 6 + Math.floor(hash(salt, tx, ty, 40 + n) * (TILE - 12));
    const y = ty * TILE + 14 + Math.floor(hash(salt, tx, ty, 50 + n) * (TILE - 16));
    const box = foot(spr, x, y);
    if (!free(box, on)) return false;
    take(box);
    if (as_prop) props.push([y, kind, x]); else blit_rle(decals, x - spr.ax, y - spr.ay, spr);
    return true;
  };
  const block = (tx, ty) => { rows[ty] = rows[ty].slice(0, tx) + 'x' + rows[ty].slice(tx + 1); };

  // clusters of one mix that thin out from their middle, singles between
  const scatter = (name, zones, between, dense, sparse) => {
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      if (at(tx, ty) !== name || rows[ty][tx] === 'x') continue;
      const area = field(salt + 7, tx * TILE + TILE / 2, ty * TILE + TILE / 2, 6 * TILE), zone = area > 0.55;
      const mix = zone ? zones[Math.floor(hash(salt, Math.floor(tx / 5), Math.floor(ty / 5), 3) * zones.length)] : between;
      const rate = zone ? dense * Math.min(1, (area - 0.55) * 5 + 0.4) : sparse;
      for (let n = 0; n < 2; n++) {
        if (hash(salt, tx, ty, 10 + n) >= rate / (n === 0 ? 1 : 2)) continue;
        const kind = kind_of(pick(mix, hash(salt, tx, ty, 20 + n)), hash(salt, tx, ty, 25 + n), hash(salt, tx, ty, 30 + n));
        put(kind, tx, ty, (c) => c === name, n, false);
      }
    }
  };
  // groups of three or four boulders that touch or overlap (within about 40 px), a turf and a shrub against them: five or six a patch at
  // uneven distances, two against a grass edge; the rock between stays empty. A boulder blocks its tile.
  const WET = 'sdeh';
  const dry = (tx, ty) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const l = rows[ty + j]?.[tx + i]; if (l === undefined || WET.includes(l)) return false; } return true; };
  // the landmark spot: the middle tile of 3 x 3 tiles of dry rock, at least 7 tiles from the patch's middle; kept free of everything
  let spot = null;
  const landmark_spot = (name) => {
    const cand = [];
    for (let ty = 2; ty < H - 2; ty++) for (let tx = 2; tx < W - 2; tx++) {
      if (Math.hypot(tx - W / 2, ty - H / 2) < 7) continue;
      let ok = true;
      for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1 && ok; i++) ok = at(tx + i, ty + j) === name && rows[ty + j][tx + i] === 'r' && dry(tx + i, ty + j);
      if (ok) cand.push([tx, ty]);
    }
    cand.sort((a, b) => hash(salt, a[0], a[1], 120) - hash(salt, b[0], b[1], 120));
    if (!cand.length) return;
    spot = cand[0];
    take([(spot[0] - 1) * TILE, (spot[1] - 1) * TILE, 3 * TILE, 3 * TILE]);
  };
  const boulder_groups = (name) => {
    const cand = [];
    for (let ty = 1; ty < H - 1; ty++) for (let tx = 1; tx < W - 1; tx++) if (at(tx, ty) === name && rows[ty][tx] !== 'x' && dry(tx, ty)) cand.push([tx, ty]);
    const grass_beside = (tx, ty) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (rows[ty + j]?.[tx + i] === 'g') return true; return false; };
    cand.sort((a, b) => hash(salt, a[0], a[1], 90) - hash(salt, b[0], b[1], 90));
    const want = 5 + Math.floor(hash(salt, 1, 1, 91) * 2), centres = [];
    // no two centres nearer than 5 to 9 tiles (a different gap for each), so the distances are uneven
    const far = ([x, y]) => centres.every(([cx, cy], n) => Math.hypot(cx - x, cy - y) >= 5 + hash(salt, cx, cy, 97 + n) * 4) && (!spot || Math.hypot(spot[0] - x, spot[1] - y) >= 6);
    for (const c of cand) if (centres.length < 2 && grass_beside(...c) && far(c)) centres.push(c);
    for (const c of cand) if (centres.length < want && far(c)) centres.push(c);
    const free_on = (kind, x, y) => { const box = foot(spr_of(set, kind), x, y); return free(box, (c) => c === name) ? box : null; };
    for (const [n, [cx, cy]] of centres.entries()) {
      const x0 = cx * TILE + TILE / 2, y0 = cy * TILE + TILE / 2 + 6, k = 3 + Math.floor(hash(salt, cx, cy, 93) * 2);
      const a0 = hash(salt, cx, cy, 98) * Math.PI * 2, group = [], boxes = [];
      for (let m = 0; m < k * 4 && group.length < k; m++) {
        // the first on the middle, the next ones 12 to 24 px from the middle, round it
        const ang = a0 + m * 2.4, d = group.length === 0 ? 0 : 12 + hash(salt, cx + m, cy, 99 + n) * 12;
        const x = Math.round(x0 + Math.cos(ang) * d), y = Math.round(y0 + Math.sin(ang) * d * 0.6);
        const kind = kind_of(BOULDER, (group.length * 0.37 + hash(salt, cx, cy, 61 + m)) % 1, hash(salt, cx, cy, 62 + m));
        const tx = Math.floor(x / TILE), ty = Math.floor((y - 1) / TILE);
        if (at(tx, ty) !== name || rows[ty][tx] === 'x') continue;
        const box = free_on(kind, x, y);
        if (box) { group.push([kind, x, y, tx, ty]); boxes.push(box); }
      }
      if (group.length < 2) continue;
      for (const box of boxes) take(box);
      for (const [kind, x, y, tx, ty] of group) { props.push([y, kind, x]); block(tx, ty); }
      // a turf and a shrub against the group
      for (let m = 0; m < 2; m++) {
        const kind = kind_of(m === 0 ? ROCK_TURF : hash(salt, cx, cy, 95) < 0.5 ? HEATHER : THORN, hash(salt, cx, cy, 96 + m), hash(salt, cx, cy, 101 + m));
        for (let t = 0; t < 12; t++) {
          const [, gx, gy] = group[(m + t) % group.length], ang = hash(salt, cx, cy, 110 + t + m * 20) * Math.PI * 2;
          const x = Math.round(gx + Math.cos(ang) * 16), y = Math.round(gy + Math.sin(ang) * 10);
          const box = free_on(kind, x, y);
          if (!box) continue;
          take(box);
          blit_rle(decals, x - spr_of(set, kind).ax, y - spr_of(set, kind).ay, spr_of(set, kind));
          break;
        }
      }
    }
  };

  // wind pines: two or three, on rock, at the rock's edge or beside a boulder group, apart from each other and from the landmark spot
  const wind_pines = (name) => {
    const pine = art['wind-pine'], blocked = [];
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) if (rows[ty][tx] === 'x' && at(tx, ty) === name) blocked.push([tx, ty]);
    const edge = (tx, ty) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const l = rows[ty + j]?.[tx + i]; if (l !== undefined && at(tx + i, ty + j) !== name && 'gh'.includes(l)) return true; } return false; };
    const beside = (tx, ty) => blocked.some(([bx, by]) => Math.hypot(bx - tx, by - ty) <= 2.5);
    const cand = [];
    for (let ty = 3; ty < H - 1; ty++) for (let tx = 2; tx < W - 2; tx++) {
      if (at(tx, ty) === name && rows[ty][tx] === 'r' && dry(tx, ty) && (edge(tx, ty) || beside(tx, ty))) cand.push([tx, ty]);
    }
    cand.sort((a, b) => hash(salt, a[0], a[1], 130) - hash(salt, b[0], b[1], 130));
    const want = 2 + Math.floor(hash(salt, 2, 2, 131) * 2), done = [];
    for (const [tx, ty] of cand) {
      if (done.length >= want) break;
      if (done.some(([px, py]) => Math.hypot(px - tx, py - ty) < 9) || (spot && Math.hypot(spot[0] - tx, spot[1] - ty) < 5)) continue;
      const x = tx * TILE + TILE / 2, y = ty * TILE + TILE - 6, box = foot(pine, x, y);
      if (!free(box, (c) => c === name)) continue;
      take(box); props.push([y, pine, x]); block(tx, ty); done.push([tx, ty]);
    }
  };

  if (plan.rock) {
    landmark_spot('rock');
    boulder_groups('rock');
    wind_pines('rock');
    scatter('rock', ROCK_ZONES, ROCK_BETWEEN, 1.3, 0.22);
    reeds(rows, at, put, salt);
  }
  if (plan.floor) {
    // trees where the floor is wide: a trunk on one blocked tile and its crown over it
    for (let ty = 2; ty < H - 1; ty++) for (let tx = 2; tx < W - 2; tx++) {
      let all = true;
      for (let j = -2; j <= 0 && all; j++) for (let i = -2; i <= 2 && all; i++) all = at(tx + i, ty + j) === 'floor' && rows[ty + j][tx + i] !== 'x';
      if (!all || hash(salt, tx, ty, 70) >= 0.3) continue;
      const [trunk, crown] = TREE[hash(salt, tx, ty, 71) < 0.5 ? 0 : 1];
      const x = tx * TILE + TILE / 2, y = ty * TILE + TILE - 4, box = foot(spr_of(set, trunk), x, y);
      if (!free(box, (c) => c === 'floor')) continue;
      take(box);
      props.push([y, trunk, x]);
      crowns.push([crown, x, y]);
      block(tx, ty);
    }
    scatter('floor', FLOOR_ZONES, FLOOR_BETWEEN, 1.1, 0.3);
  }
  if (spot && landmark) props.push([spot[1] * TILE + TILE - 6, landmark === 'split' ? SPLIT_STONE : art[landmark === 'arch' ? 'rock-arch' : 'standing-stone'], spot[0] * TILE + TILE / 2]);
  props.sort((a, b) => a[0] - b[0]);
  for (const [y, kind, x] of props) {
    if (typeof kind === 'object') { for (let j = 0; j < kind.height; j++) for (let i = 0; i < kind.width; i++) { const c = kind.pixels[j * kind.width + i], px = x - kind.ax + i, py = y - kind.ay + j; if (c && px >= 0 && py >= 0 && px < PW && py < H * TILE) s[py * PW + px] = c; } continue; }
    const spr = spr_of(set, kind); blit_rle(sprites, x - spr.ax, y - spr.ay, spr);
  }
  for (const [kind, x, y] of crowns) { const spr = spr_of(set, kind); blit_rle(sprites, x - spr.ax, y - spr.ay, spr); }
  return { landmark: spot };
}

// the reeds the grass shore has, on the rock shore: in the shore tile beside the water, and in the water beside it
function reeds(rows, at, put, salt) {
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const letter = rows[ty][tx];
    if (letter === 'h' && at(tx, ty) === 'rock' && hash(salt, tx, ty, 80) < 0.55) {
      put(REED_SHORE[Math.floor(hash(salt, tx, ty, 81) * REED_SHORE.length)], tx, ty, () => true, 0, true);
    }
    const beside = SIDES.some(([dx, dy]) => rows[ty + dy]?.[tx + dx] === 'h' && at(tx + dx, ty + dy) === 'rock');
    if (letter === 's' && beside && hash(salt, tx, ty, 82) < 0.32) {
      put(REED_WATER[Math.floor(hash(salt, tx, ty, 83) * REED_WATER.length)], tx, ty, () => true, 0, true);
    }
  }
}
