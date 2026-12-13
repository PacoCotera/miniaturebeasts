// The dressing after the draw (dress.mjs says what it is for): lighter and darker rock, the pieces, the reeds and the trees, laid on the
// patch's two planes. The state of one dressing is one object (`dress`, from dressing()) the functions here and in dress-rocks.mjs read.
import { spr_of, blit_rle } from '../../src/render/blit.mjs';
import { TILE } from '../../src/data/walk.mjs';
import { PATCH_COLS, PATCH_ROWS, PW, hash, field, rgb_of, is_rock_rgb } from './dress-field.mjs';
import { dressing, tile_at, foot, is_free, take, put, block } from './dress-state.mjs';
import { pieces_load, SPLIT_STONE } from './pieces.mjs';
import {
  TREE, HEATHER, DRY_TUFT, TALL, REED_SHORE, REED_WATER, ROCK_ZONES, ROCK_BETWEEN, FLOOR_ZONES, FLOOR_BETWEEN, pick, kind_of,
} from './dress-pieces.mjs';
import { dress_water } from './dress-water.mjs';
import { landmark_spot, boulder_groups, wind_pines } from './dress-rocks.mjs';

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ---- lighter and darker rock: the palette number nearest the rock's own colour a little lighter or darker ----
function nearest(pal, colour, rock_only = false) {
  let best = 0, gap = 1e9;
  for (let i = 0; i < 208; i++) {
    const [red, green, blue] = rgb_of(pal, i);
    if (rock_only && !is_rock_rgb([red, green, blue])) continue;
    const dist = (red - colour[0]) ** 2 + (green - colour[1]) ** 2 + (blue - colour[2]) ** 2;
    if (dist < gap) { gap = dist; best = i; }
  }
  return best;
}

function tone_tables(pal) {
  const table = { dark: new Uint8Array(256), light: new Uint8Array(256) };
  for (let i = 0; i < 256; i++) {
    table.dark[i] = i; table.light[i] = i;
    if (i >= 208 || !is_rock_rgb(rgb_of(pal, i))) continue;
    const colour = rgb_of(pal, i);
    table.dark[i] = nearest(pal, colour.map((value) => value * 0.9));
    table.light[i] = nearest(pal, colour.map((value) => Math.min(255, value * 1.09 + 3)));
  }
  return table;
}

// the landmark shadow's table: every rock colour -> the rock colour nearest it times `factor` (the hue stays grey); others stay
function shade_table(pal, factor) {
  const table = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    table[i] = i;
    if (i < 208 && is_rock_rgb(rgb_of(pal, i))) table[i] = nearest(pal, rgb_of(pal, i).map((value) => value * factor), true);
  }
  return table;
}

function tone_rock(plane, pal, salt) {
  const table = tone_tables(pal);
  for (let y = 0; y < PATCH_ROWS * TILE; y++) {
    for (let x = 0; x < PW; x++) {
      const level = field(salt, x, y, 150) * 0.7 + field(salt + 1, x, y, 52) * 0.3 + (hash(salt, x >> 1, y >> 1, 7) - 0.5) * 0.1;
      const at = y * PW + x;
      if (level < 0.4) plane[at] = table.dark[plane[at]]; else if (level > 0.6) plane[at] = table.light[plane[at]];
    }
  }
}

// ---- clusters of one mix that thin out from their middle, singles between ----
// kit: { name, zones, between, dense, sparse }
function mix_and_rate(dress, kit, tx, ty) {
  const area = field(dress.salt + 7, tx * TILE + TILE / 2, ty * TILE + TILE / 2, 6 * TILE), zone = area > 0.55;
  const pick_at = Math.floor(hash(dress.salt, Math.floor(tx / 5), Math.floor(ty / 5), 3) * kit.zones.length);
  return {
    mix: zone ? kit.zones[pick_at] : kit.between,
    rate: zone ? kit.dense * Math.min(1, (area - 0.55) * 5 + 0.4) : kit.sparse,
  };
}

function scatter_tile(dress, kit, tx, ty) {
  const { mix, rate } = mix_and_rate(dress, kit, tx, ty), salt = dress.salt;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (hash(salt, tx, ty, 10 + attempt) >= rate / (attempt === 0 ? 1 : 2)) continue;
    const kind = kind_of(pick(mix, hash(salt, tx, ty, 20 + attempt)), hash(salt, tx, ty, 25 + attempt), hash(salt, tx, ty, 30 + attempt));
    put(dress, { kind, tx, ty, attempt, as_prop: false }, (letter) => letter === kit.name);
  }
}

function scatter(dress, kit) {
  for (let ty = 0; ty < PATCH_ROWS; ty++) {
    for (let tx = 0; tx < PATCH_COLS; tx++) {
      if (tile_at(dress, tx, ty) !== kit.name || dress.rows[ty][tx] === 'x') continue;
      scatter_tile(dress, kit, tx, ty);
    }
  }
}

// ---- the reeds the grass shore has, on the rock shore: in the shore tile beside the water, and in the water beside it ----
function reeds_at(dress, tx, ty) {
  const letter = dress.rows[ty][tx], salt = dress.salt;
  if (letter === 'h' && tile_at(dress, tx, ty) === 'rock' && hash(salt, tx, ty, 80) < 0.55) {
    const kind = REED_SHORE[Math.floor(hash(salt, tx, ty, 81) * REED_SHORE.length)];
    put(dress, { kind, tx, ty, attempt: 0, as_prop: true }, () => true);
  }
  const beside = SIDES.some(([dx, dy]) => dress.rows[ty + dy]?.[tx + dx] === 'h' && tile_at(dress, tx + dx, ty + dy) === 'rock');
  if (letter === 's' && beside && hash(salt, tx, ty, 82) < 0.32) {
    const kind = REED_WATER[Math.floor(hash(salt, tx, ty, 83) * REED_WATER.length)];
    put(dress, { kind, tx, ty, attempt: 0, as_prop: true }, () => true);
  }
}

function reeds(dress) {
  for (let ty = 0; ty < PATCH_ROWS; ty++) for (let tx = 0; tx < PATCH_COLS; tx++) reeds_at(dress, tx, ty);
}

// ---- trees where the floor is wide: a trunk on one blocked tile and its crown over it ----
function wide_floor(dress, tx, ty) {
  for (let j = -2; j <= 0; j++) {
    for (let i = -2; i <= 2; i++) {
      if (tile_at(dress, tx + i, ty + j) !== 'floor' || dress.rows[ty + j][tx + i] === 'x') return false;
    }
  }
  return true;
}

function plant_tree(dress, tx, ty) {
  const [trunk, crown] = TREE[hash(dress.salt, tx, ty, 71) < 0.5 ? 0 : 1];
  const x = tx * TILE + TILE / 2, y = ty * TILE + TILE - 4, box = foot(spr_of(dress.set, trunk), x, y);
  if (!is_free(dress, box, (letter) => letter === 'floor')) return;
  take(dress, box);
  dress.props.push([y, trunk, x]);
  dress.crowns.push([crown, x, y]);
  block(dress, tx, ty);
}

function plant_trees(dress) {
  for (let ty = 2; ty < PATCH_ROWS - 1; ty++) {
    for (let tx = 2; tx < PATCH_COLS - 2; tx++) {
      if (!wide_floor(dress, tx, ty) || hash(dress.salt, tx, ty, 70) >= 0.3) continue;
      plant_tree(dress, tx, ty);
    }
  }
}

// ---- drawing the props in order, then the crowns ----
// a signed piece (not a sprite of the set): its pixels into the sprite plane
function draw_piece(dress, piece, x, y) {
  for (let j = 0; j < piece.height; j++) {
    for (let i = 0; i < piece.width; i++) {
      const colour = piece.pixels[j * piece.width + i], px = x - piece.ax + i, py = y - piece.ay + j;
      if (colour && px >= 0 && py >= 0 && px < PW && py < PATCH_ROWS * TILE) dress.sprite_plane[py * PW + px] = colour;
    }
  }
}

function draw_sprite(dress, kind, x, y) {
  const spr = spr_of(dress.set, kind);
  blit_rle(dress.sprites, x - spr.ax, y - spr.ay, spr);
}

function draw_props(dress) {
  dress.props.sort((first, second) => first[0] - second[0]);
  for (const [y, kind, x] of dress.props) {
    if (typeof kind === 'object') draw_piece(dress, kind, x, y); else draw_sprite(dress, kind, x, y);
  }
  for (const [kind, x, y] of dress.crowns) draw_sprite(dress, kind, x, y);
}

// the landmark shown at the spot: the split stone is a sprite of the set, the others signed pieces
function landmark_prop(dress, landmark) {
  const [sx, sy] = dress.spot;
  const kind = landmark === 'split' ? SPLIT_STONE : dress.art[landmark === 'arch' ? 'rock-arch' : 'standing-stone'];
  dress.props.push([sy * TILE + TILE - 6, kind, sx * TILE + TILE / 2]);
  return typeof kind === 'object' ? kind.width : spr_of(dress.set, kind).width;
}

// the base of the landmark: 'ring' a ragged cushion of the set's own green pieces (heather, dry and tall tufts) round the foot, mostly at
// the front and sides, a third of the piece's width beyond it on each side (props, so the ones in front draw over the foot and the ones
// behind under it), or 'shadow' a dark contact shadow on the rock under it, thrown to the lower right
const RING = [HEATHER, TALL, TALL, HEATHER, DRY_TUFT];
function landmark_ring(dress, width) {
  const fx = dress.spot[0] * TILE + TILE / 2, fy = dress.spot[1] * TILE + TILE - 6, salt = dress.salt;
  const count = 8 + Math.floor(hash(salt, 1, 2, 200) * 3), back = 2, reach_x = width / 2 + width / 3;
  for (let n = 0; n < count; n++) {
    const wild = hash(salt, n, 5, 202), reach = 0.9 + hash(salt, n, 6, 203) * 0.5;
    // the first two stand behind (the back is hidden), the rest spread over the front half, uneven
    const angle = n < back ? -Math.PI / 2 + (wild - 0.5) * 1.6 : ((n - back + wild * 0.9) / (count - back)) * Math.PI * 1.2 - Math.PI * 0.1;
    const x = Math.round(fx + Math.cos(angle) * reach_x * reach), y = Math.round(fy + Math.sin(angle) * 9 * reach);
    const kind = kind_of(RING[Math.floor(hash(salt, n, 7, 204) * RING.length)], hash(salt, n, 8, 205), hash(salt, n, 9, 206));
    dress.props.push([y, kind, x]);
  }
}

// a soft ellipse of the rock's own colours, darker at its edge and darker still at its core (map palette only), set to the lower right
function landmark_shadow(dress, ground, pal) {
  const fx = dress.spot[0] * TILE + TILE / 2 + 5, fy = dress.spot[1] * TILE + TILE - 6 + 2;
  const edge = shade_table(pal, 0.7), core = shade_table(pal, 0.56);
  for (let y = fy - 12; y <= fy + 12; y++) {
    for (let x = fx - 32; x <= fx + 32; x++) {
      const d = ((x - fx) / 30) ** 2 + ((y - fy) / 10) ** 2, at = y * PW + x;
      if (d > 1 || dress.sprite_plane[at] !== 0) continue;
      ground[at] = (d < 0.4 ? core : edge)[ground[at]];
    }
  }
}

function landmark_base(dress, base, ground, pal, width) {
  if (base === 'ring') landmark_ring(dress, width); else if (base === 'shadow') landmark_shadow(dress, ground, pal);
  else if (base) throw new Error('base: ring or shadow');
}

function dress_rock(dress) {
  landmark_spot(dress, 'rock');
  boulder_groups(dress, 'rock');
  wind_pines(dress, 'rock');
  scatter(dress, { name: 'rock', zones: ROCK_ZONES, between: ROCK_BETWEEN, dense: 1.3, sparse: 0.22 });
  reeds(dress);
}

function dress_floor(dress) {
  plant_trees(dress);
  scatter(dress, { name: 'floor', zones: FLOOR_ZONES, between: FLOOR_BETWEEN, dense: 1.1, sparse: 0.3 });
}

// img: { ground, sprites } the ground and sprite planes (palette numbers, PW wide), plan: from plan_of, rows: the classes (boulders
// and trunks are written into them as x). options: { set, seed, cell, landmark, base }; base: with a landmark, null, 'ring' or 'shadow' (see landmark_base); landmark: null, or 'stone', 'arch' or 'split': the
// one landmark shown at the patch's landmark spot (never part of the shipped picture, only of the sheet). Returns
// { landmark: [tx, ty] } on a rock patch: the spot, a clear 3 x 3 tiles of rock off the middle, kept free of standing and scatter
// whichever landmark is shown. The wind pines are scenery and are always laid.
export function paint(img, plan, rows, pal, options) {
  const dress = dressing(img, rows, pal, options);
  if (plan.rock) tone_rock(img.ground, pal, dress.salt);
  if (plan.rock) dress.art = pieces_load(pal);
  if (plan.rock) dress_rock(dress);
  if (plan.floor) dress_floor(dress);
  if (plan.water) dress_water(dress);
  if (dress.spot && options.landmark) { const width = landmark_prop(dress, options.landmark); landmark_base(dress, options.base, img.ground, pal, width); }
  draw_props(dress);
  return { landmark: dress.spot };
}
