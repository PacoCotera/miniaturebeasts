// The Probe screen and her page, kept out of main.mjs: their pictures made into LVGL images, their screens built, and one press or one
// redraw while either is open. The rules (rules/probe.mjs, rules/her.mjs) answer; the screens (ui/probe.mjs, ui/herpage.mjs) only show what
// their records say. main.mjs asks `faces_open` first and hands the press and the redraw on.
import { TILE_COUNT, TILE_KEEPS, PIECE_KEEPS, PIECE_HER, PIECE_DAY, PIECE_BG, PIECE_SLOT, PIECE_ENERGY } from './data/probe-tiles.mjs';
import { POD_MAX } from './data/hold.mjs';
import {
  CREATURE_ROWS, CREATURE_SIZE, CREATURE_MINI_SIZE, creature_row_get, CREATURE_ROW_FIRST, CREATURE_ROW_FRAMES, CREATURE_ROW_MINI,
} from './data/creatures.mjs';
import { ACT_BACK, ACT_CONFIRM, ACT_UP, ACT_DOWN } from './data/codes.mjs';
import { WORD_PARTS } from './data/words.mjs';
import { probe_new, probe_fill } from './rules/probe.mjs';
import { her_record_new, her_fill, her_kind_fill, her_can_find } from './rules/her.mjs';
import { sharpen_bar } from './rules/sharpen.mjs';
import { probe_build, probe_is_open, probe_open, probe_close, probe_key, probe_show, probe_hide } from './ui/probe.mjs';
import {
  herpage_build, herpage_is_open, herpage_open, herpage_close, herpage_id, herpage_key, herpage_kind, herpage_show, herpage_hide,
  herpage_move, herpage_bar, herpage_said, herpage_unsay, her_picture_key,
} from './ui/herpage.mjs';
import { menu_hide } from './ui/menu.mjs';
import { POSE_STAND } from './data/watch.mjs';
import { PARTNER_WATCH_KIND } from './data/partner.mjs';
import { band_minis_build } from './ui/screen.mjs';
import { haunt_card_images_build } from './ui/haunt-card.mjs';
import { platform_image } from './platform/browser.mjs';
import { pic_of } from './render/blit.mjs';
import { marktiles_make, MARKTILE_SIZE } from './ui/probe-marks.mjs';

const FACE_STAYS = 0;       // the press was the face's own: it stays open
export const FACE_TO_MENU = 1;     // the Probe was closed: the menu it was opened from is up again
const FACE_TO_FIELD = 2;    // her page was closed: the field is up again
export const FACE_TO_MAP = 3;      // her page was closed by "Find her": the map opens on the Loika (faces_her_id)

const probe_rec = probe_new();
const her_rec = her_record_new();
let pods = [];   // the pod shells' pictures as images, { dsc, dx, dy } each

// A picture of palette numbers (0 where nothing is drawn) as an image in the module: { dsc, dx, dy }.
function pod_image(module, pic, palette) {
  const bytes = new Uint8Array(pic.width * pic.height * 4);
  for (let i = 0; i < pic.pixels.length; i++) {
    const colour = pic.pixels[i];
    bytes[i * 4] = palette[colour * 3 + 2];
    bytes[i * 4 + 1] = palette[colour * 3 + 1];
    bytes[i * 4 + 2] = palette[colour * 3];
    bytes[i * 4 + 3] = colour === 0 ? 0 : 255;
  }
  return { dsc: platform_image(module, pic.width, pic.height, bytes), dx: pic.dx, dy: pic.dy };
}

// The field guide's picture of each kind the creature pack holds: its idle, as the reference's guide draws it, by kind; null for a kind
// the pack has no frames of.
export function guide_images(module, art) {
  const images = [];
  for (let kind = 0; kind < CREATURE_ROWS; kind++) {
    if (creature_row_get(art.creature_rows, kind, CREATURE_ROW_FRAMES) === 0) { images.push(null); continue; }
    const first = creature_row_get(art.creature_rows, kind, CREATURE_ROW_FIRST);
    const picture = Object.assign(pic_of(art.creature_frames[first], CREATURE_SIZE, CREATURE_SIZE, false), { dx: 0, dy: 0 });
    images.push(pod_image(module, picture, art.palette));
  }
  return images;
}

// The mini of each kind the creature pack holds as an image, by kind: her picture on the goal band's chip. A kind's row gives 1 + the
// place of its mini among the minis, or 0 for none: that kind has null.
export function mini_images(module, art) {
  const images = [];
  for (let kind = 0; kind < CREATURE_ROWS; kind++) {
    const at = creature_row_get(art.creature_rows, kind, CREATURE_ROW_MINI);
    const picture = at === 0 ? null : pic_of(art.creature_minis[at - 1], CREATURE_MINI_SIZE, CREATURE_MINI_SIZE, false);
    images.push(picture === null ? null : pod_image(module, Object.assign(picture, { dx: 0, dy: 0 }), art.palette));
  }
  return images;
}

// A kind's mini as a row icon of the menu's list (Find a kind): the mini at twice its size, centred in a 28 x 28 picture of palette numbers
// (0 clear); null where the page has no creature art or the kind has no mini. Made on first use and kept by kind.
const ICON_SIDE = 28;
const kind_icons = [];
export function faces_kind_icon(art, kind) {
  if (kind_icons[kind] !== undefined) return kind_icons[kind];
  const at = art === null ? 0 : creature_row_get(art.creature_rows, kind, CREATURE_ROW_MINI);
  if (at === 0) return null;   // not kept: the art may load later
  const mini = art.creature_minis[at - 1];
  const size = CREATURE_MINI_SIZE * 2;
  const edge = (ICON_SIDE - size) >> 1;
  const pixels = new Uint8Array(ICON_SIDE * ICON_SIDE);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) pixels[(edge + y) * ICON_SIDE + edge + x] = mini[(y >> 1) * CREATURE_MINI_SIZE + (x >> 1)];
  }
  kind_icons[kind] = pic_of(pixels, ICON_SIDE, ICON_SIDE, false);
  return kind_icons[kind];
}

// The pack's piece that holds the picture of a tile: its own number, but the dotted ring's, which comes after the day's pieces.
function piece_of(tile) {
  return tile === TILE_KEEPS ? PIECE_KEEPS : tile;
}

// The Riding page's pictures (ui/riding.mjs), by kind: her own at the left of the page, and the small one in each of the places
// "also riding". The Loika's is her stand pose of the faces' pack (the watch view's cut, 150 px at 2x), cut to what it draws; each
// kind with a page picture (her Companion page's, 96 x 88) has it alone (no rim, no card ground) at 3x, nearest, cut the same way;
// any other kind's is its idle walk frame at 4x. The small ones are the field guide's idle pictures at 1x.
// A kind the pack has no frames of has null: the page leaves that picture out.
const WALK_SCALE = 4;
const PAGE_SCALE = 3;
const PAGE_RIM = 3;          // the clay frame and its inset, on each side of her page picture
const PAGE_GROUND = [241, 235, 223];   // the card ground (r, g, b)
const PAGE_GROUND_NEAR = 12;           // a pixel this near the ground (sum of the channel gaps) is clear

// Her page picture (bgra, width x height) as the kind alone: without its rim, the card ground made clear.
function page_alone(bgra, width, height) {
  const wide = width - 2 * PAGE_RIM;
  const high = height - 2 * PAGE_RIM;
  const out = new Uint8Array(wide * high * 4);
  for (let y = 0; y < high; y++) {
    for (let x = 0; x < wide; x++) {
      const from = ((y + PAGE_RIM) * width + x + PAGE_RIM) * 4;
      const gap = Math.abs(bgra[from + 2] - PAGE_GROUND[0]) + Math.abs(bgra[from + 1] - PAGE_GROUND[1])
        + Math.abs(bgra[from] - PAGE_GROUND[2]);
      if (gap > PAGE_GROUND_NEAR) out.set(bgra.subarray(from, from + 4), (y * wide + x) * 4);
    }
  }
  return { bgra: out, width: wide, height: high };
}

// The picture bgra (width x height, alpha a byte) cut to the rows and columns that draw, each pixel scale x scale, as an image
// in the module's memory with its size: { dsc, width, height }.
function bgra_cut(module, bgra, width, height, scale) {
  let left = width; let top = height; let right = -1; let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (bgra[(y * width + x) * 4 + 3] === 0) continue;
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return null;
  const wide = (right - left + 1) * scale;
  const high = (bottom - top + 1) * scale;
  const out = new Uint8Array(wide * high * 4);
  for (let y = 0; y < high; y++) {
    for (let x = 0; x < wide; x++) {
      const from = ((top + Math.floor(y / scale)) * width + left + Math.floor(x / scale)) * 4;
      out.set(bgra.subarray(from, from + 4), (y * wide + x) * 4);
    }
  }
  return { dsc: platform_image(module, wide, high, out), width: wide, height: high };
}

// Her page picture as the Riding page draws it: alone, at PAGE_SCALE, cut to what draws.
function page_cut(module, page) {
  const alone = page_alone(page.bgra, page.width, page.height);
  return bgra_cut(module, alone.bgra, alone.width, alone.height, PAGE_SCALE);
}

// The picture bgra (width x height) halved: each pixel of the result is the first drawn one of its 2 x 2 block (clear when none draws).
function halved(bgra, width, height) {
  const wide = width >> 1;
  const high = height >> 1;
  const out = new Uint8Array(wide * high * 4);
  for (let y = 0; y < high; y++) {
    for (let x = 0; x < wide; x++) {
      for (let k = 0; k < 4; k++) {
        const from = ((y * 2 + (k >> 1)) * width + x * 2 + (k & 1)) * 4;
        if (bgra[from + 3] === 0) continue;
        out.set(bgra.subarray(from, from + 4), (y * wide + x) * 4);
        break;
      }
    }
  }
  return { bgra: out, width: wide, height: high };
}

// The Log's entry picture of each kind that has her page: the page picture alone, halved to fit an entry's margin; null for the
// others (the Loika's entry has the sketch). module: the LVGL module; loaded: the art files. Returns a list by kind.
export function log_pictures(module, loaded) {
  const out = [];
  for (let kind = 0; kind < CREATURE_ROWS; kind++) {
    const page = loaded.probe[her_picture_key(kind) ?? ''];
    if (!page) { out.push(null); continue; }
    const alone = page_alone(page.bgra, page.width, page.height);
    const half = halved(alone.bgra, alone.width, alone.height);
    const cut = bgra_cut(module, half.bgra, half.width, half.height, 1);
    out.push(cut === null ? null : cut.dsc);
  }
  return out;
}

// A walk frame of palette numbers (0 clear) as bgra.
function frame_bgra(pixels, palette) {
  const bytes = new Uint8Array(pixels.length * 4);
  for (let i = 0; i < pixels.length; i++) {
    const colour = pixels[i];
    if (colour === 0) continue;
    bytes[i * 4] = palette[colour * 3 + 2];
    bytes[i * 4 + 1] = palette[colour * 3 + 1];
    bytes[i * 4 + 2] = palette[colour * 3];
    bytes[i * 4 + 3] = 255;
  }
  return bytes;
}

// A square cut of a pose (the faces' pack, square pictures of one size) as it is drawn.
function face_cut(module, bgra) {
  const side = Math.sqrt(bgra.length / 4);
  return bgra_cut(module, bgra, side, side, 1);
}

// module: the LVGL module; loaded: the realm and the art files. Returns { her, young }, each a list by kind.
export function riding_images(module, loaded) {
  const art = loaded.art;
  const her = [];
  for (let kind = 0; kind < CREATURE_ROWS; kind++) {
    if (kind === PARTNER_WATCH_KIND) { her.push(face_cut(module, loaded.faces.cut[POSE_STAND])); continue; }
    const page = loaded.probe[her_picture_key(kind)];
    if (page) { her.push(page_cut(module, page)); continue; }
    if (creature_row_get(art.creature_rows, kind, CREATURE_ROW_FRAMES) === 0) { her.push(null); continue; }
    const first = creature_row_get(art.creature_rows, kind, CREATURE_ROW_FIRST);
    her.push(bgra_cut(module, frame_bgra(art.creature_frames[first], art.palette), CREATURE_SIZE, CREATURE_SIZE, WALK_SCALE));
  }
  const small = (image) => (image === null ? null : { dsc: image.dsc, width: CREATURE_SIZE, height: CREATURE_SIZE });
  const young = guide_images(module, art).map(small);
  return { her, young };
}

// Builds the two screens on the screen's objects; module: the LVGL module; hud: the top bar's pieces. The goal band takes its minis here.
export function faces_build(module, loaded, scene, hud, margin) {
  const art = loaded.probe;
  const image = (i) => ({ dsc: platform_image(module, art.widths[i], art.heights[i], art.bgra[i]) });
  // a tile of a mark of the map stands on the map's own piece; the others are the pack's (the dotted ring's has its own piece)
  const marks = marktiles_make(art.bgra, loaded.mapart, loaded.art.palette);
  const tile = [];
  for (let i = 0; i < TILE_COUNT; i++) {
    tile.push(marks[i] === null ? image(piece_of(i)) : { dsc: platform_image(module, MARKTILE_SIZE, MARKTILE_SIZE, marks[i]) });
  }
  const day = [];
  for (let i = 0; i < WORD_PARTS.length; i++) day.push(image(PIECE_DAY + i));
  const slot = Array.from({ length: POD_MAX }, (_, i) => image(PIECE_SLOT + i));
  pods = scene.hold_art.pod_one.map((art) => pod_image(module, art, loaded.art.palette));
  const guide = guide_images(module, loaded.art);
  probe_build({ tile, bg: image(PIECE_BG), slot, energy: image(PIECE_ENERGY), pods, guide });
  const paw = pod_image(module, art.paw, loaded.art.palette);
  const her_untuva = platform_image(module, art.her_untuva.width, art.her_untuva.height, art.her_untuva.bgra);
  const her_tuikis = platform_image(module, art.her_tuikis.width, art.her_tuikis.height, art.her_tuikis.bgra);
  const her_peplos = platform_image(module, art.her_peplos.width, art.her_peplos.height, art.her_peplos.bgra);
  const her_rupar = platform_image(module, art.her_rupar.width, art.her_rupar.height, art.her_rupar.bgra);
  const her_azkon = platform_image(module, art.her_azkon.width, art.her_azkon.height, art.her_azkon.bgra);
  const her_wickle = platform_image(module, art.her_wickle.width, art.her_wickle.height, art.her_wickle.bgra);
  const her_tuliko = platform_image(module, art.her_tuliko.width, art.her_tuliko.height, art.her_tuliko.bgra);
  herpage_build({ day, margin, her: image(PIECE_HER), her_untuva: { dsc: her_untuva }, her_tuikis: { dsc: her_tuikis },
    her_peplos: { dsc: her_peplos },
    her_rupar: { dsc: her_rupar }, her_azkon: { dsc: her_azkon }, her_wickle: { dsc: her_wickle }, her_tuliko: { dsc: her_tuliko },
    paw }, hud);
  haunt_card_images_build(paw.dsc, art.haunt.map((place) => platform_image(module, place.width, place.height, place.bgra)));
  band_minis_build(mini_images(module, loaded.art));   // her picture on the goal band's last-seen line
}

export function faces_is_open() {
  return probe_is_open() === 1 || herpage_is_open() === 1 ? 1 : 0;
}

export function faces_probe_open() {
  probe_open();
}

export function faces_her_open(id) {
  herpage_open(id);
}

// The Loika whose page is, or was last, up.
export function faces_her_id() {
  return herpage_id();
}

// ✓ on one of her young's bars: it is sharpened with Data (or refused), and her page says what happened.
function sharpen_press(game, realm, bar) {
  const code = sharpen_bar(game, herpage_id(), bar);
  her_fill(her_rec, game, realm, herpage_id());
  herpage_said(her_rec, code, bar);
}

// ✓ on her page: a bar is sharpened, or "Find her" opens the map (a kind's page has none). -1 when it does nothing.
function confirm_press(game, realm) {
  const bar = herpage_bar();
  if (bar >= 0) { sharpen_press(game, realm, bar); return FACE_STAYS; }
  if (herpage_kind() < 0 && her_can_find(game, herpage_id()) === 1) { herpage_close(); return FACE_TO_MAP; }
  return -1;
}

// One press while a face is open. Back shuts it (the Probe to the menu it came from, her page to what is under it: the field, or the Log it
// was opened from); the pad moves the Probe's brackets and turns her page to the others met.
export function faces_press(game, realm, action) {
  if (probe_is_open() === 1) {
    if (action === ACT_BACK) { probe_close(); return FACE_TO_MENU; }
    probe_fill(probe_rec, game, realm);
    probe_key(probe_rec, action);
    return FACE_STAYS;
  }
  if (action === ACT_BACK) { herpage_close(); return FACE_TO_FIELD; }
  herpage_unsay();
  if (action === ACT_UP || action === ACT_DOWN) { herpage_move(action); return FACE_STAYS; }
  const done = action === ACT_CONFIRM ? confirm_press(game, realm) : -1;
  if (done >= 0) return done;
  herpage_key(game, action);
  return FACE_STAYS;
}

// The open face as the game stands, 1; with none open both lie below the screen, 0. part: the part of day now; docked: 1 draws none.
// A face lies over the menu it was opened from, whose cover and words lie above the faces' layer: they are taken off.
export function faces_show(game, realm, part, docked) {
  if (docked === 1) { probe_hide(); herpage_hide(); return 0; }   // docked: no face
  if (faces_is_open() === 1) menu_hide();
  if (probe_is_open() === 1) {
    herpage_hide();
    probe_fill(probe_rec, game, realm);
    probe_show(probe_rec);
    return 1;
  }
  probe_hide();
  if (herpage_is_open() === 1) {
    if (herpage_kind() >= 0) her_kind_fill(her_rec, game, herpage_kind());
    else her_fill(her_rec, game, realm, herpage_id());
    herpage_show(her_rec, part);
    return 1;
  }
  herpage_hide();
  return 0;
}

