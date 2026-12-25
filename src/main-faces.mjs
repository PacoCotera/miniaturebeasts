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
import { her_record_new, her_fill, her_can_find } from './rules/her.mjs';
import { sharpen_bar } from './rules/sharpen.mjs';
import { probe_build, probe_is_open, probe_open, probe_close, probe_key, probe_show, probe_hide } from './ui/probe.mjs';
import {
  herpage_build, herpage_is_open, herpage_open, herpage_close, herpage_id, herpage_key, herpage_show, herpage_hide,
  herpage_move, herpage_bar, herpage_said, herpage_unsay,
} from './ui/herpage.mjs';
import { menu_hide } from './ui/menu.mjs';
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

// The pack's piece that holds the picture of a tile: its own number, but the dotted ring's, which comes after the day's pieces.
function piece_of(tile) {
  return tile === TILE_KEEPS ? PIECE_KEEPS : tile;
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
  const slot = [];
  for (let i = 0; i < POD_MAX; i++) slot.push(image(PIECE_SLOT + i));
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
  const bar = herpage_bar();
  if (action === ACT_CONFIRM && bar >= 0) { sharpen_press(game, realm, bar); return FACE_STAYS; }
  if (action === ACT_CONFIRM && her_can_find(game, herpage_id()) === 1) { herpage_close(); return FACE_TO_MAP; }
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
    her_fill(her_rec, game, realm, herpage_id());
    herpage_show(her_rec, part);
    return 1;
  }
  herpage_hide();
  return 0;
}

