// The Probe screen and her page, kept out of main.mjs: their pictures read and made into LVGL images, their screens built, and one press or one redraw while either is open. The rules (rules/probe.mjs,
// rules/her.mjs) answer; the screens (ui/probe.mjs, ui/herpage.mjs) only show what their records say. main.mjs asks `faces_open` first and hands the press and the redraw on.
import { probeart_load, PROBEART_OK, probeicons_load, PROBEICONS_OK } from './store/probeart.mjs';
import { TILE_COUNT, PIECE_HER, PIECE_DAY, PIECE_BG, PIECE_SLOT, PIECE_ENERGY } from './data/probe-tiles.mjs';
import { POD_MAX } from './data/hold.mjs';
import { ACT_BACK } from './data/codes.mjs';
import { WORD_PARTS } from './data/words.mjs';
import { probe_new, probe_fill } from './rules/probe.mjs';
import { her_record_new, her_fill } from './rules/her.mjs';
import { probe_build, probe_is_open, probe_open, probe_close, probe_key, probe_show, probe_hide } from './ui/probe.mjs';
import { herpage_build, herpage_is_open, herpage_open, herpage_close, herpage_id, herpage_key, herpage_show, herpage_hide } from './ui/herpage.mjs';
import { platform_fetch_json, platform_image } from './platform/browser.mjs';
import { BAKED } from './main-load.mjs';

const FACE_STAYS = 0;       // the press was the face's own: it stays open
export const FACE_TO_MENU = 1;     // the Probe was closed: the menu it was opened from is up again
const FACE_TO_FIELD = 2;    // her page was closed: the field is up again

const probe_rec = probe_new();
const her_rec = her_record_new();
let pods = [];   // the pod shells' pictures as images, { dsc, dx, dy } each

// What the two screens are made of: the pictures of baked/probe-art.json (the sign tiles, her cut, the parts of the day, the ground, the
// free places) and the field menu's three icons, which join the hold's art
// (scene.hold_art) where the menu reads them. Throws with the part's name when a file is not whole.
export async function faces_load(loaded, scene) {
  const art = probeart_load(await platform_fetch_json(BAKED + 'probe-art.json'));
  if (art.err !== PROBEART_OK) throw new Error('the Probe art is not whole (code ' + art.err + ')');
  loaded.probe = art;
  const icons = probeicons_load(await platform_fetch_json(BAKED + 'probe-icons.json'));
  if (icons.err !== PROBEICONS_OK) throw new Error('the Probe icons are not whole (code ' + icons.err + ')');
  scene.hold_art.icon_probe = icons.probe;
  scene.hold_art.icon_her = icons.her;
  scene.hold_art.icon_map = icons.map;
  scene.hold_art.icon_next = icons.next;
  scene.hold_art.icon_riding = icons.riding;
  scene.hold_art.icon_world = icons.world;
}

// A picture of palette numbers (0 where nothing is drawn) as an image in the module: { dsc, dx, dy }.
function pod_image(module, pic, palette) {
  const bytes = new Uint8Array(pic.w * pic.h * 4);
  for (let i = 0; i < pic.pixels.length; i++) {
    const v = pic.pixels[i];
    bytes[i * 4] = palette[v * 3 + 2];
    bytes[i * 4 + 1] = palette[v * 3 + 1];
    bytes[i * 4 + 2] = palette[v * 3];
    bytes[i * 4 + 3] = v === 0 ? 0 : 255;
  }
  return { dsc: platform_image(module, pic.w, pic.h, bytes), dx: pic.dx, dy: pic.dy };
}

// Builds the two screens on the screen's objects; module: the LVGL module; hud: the top bar's pieces.
export function faces_build(module, loaded, scene, hud) {
  const art = loaded.probe;
  const image = (i) => ({ dsc: platform_image(module, art.w[i], art.h[i], art.bgra[i]) });
  const tile = [];
  for (let i = 0; i < TILE_COUNT; i++) tile.push(image(i));
  const day = [];
  for (let i = 0; i < WORD_PARTS.length; i++) day.push(image(PIECE_DAY + i));
  const slot = [];
  for (let i = 0; i < POD_MAX; i++) slot.push(image(PIECE_SLOT + i));
  pods = scene.hold_art.pod_one.map((p) => pod_image(module, p, loaded.art.palette));
  probe_build({ tile, bg: image(PIECE_BG), slot, energy: image(PIECE_ENERGY), pods });
  herpage_build({ day, her: image(PIECE_HER) }, hud);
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

// One press while a face is open. Back shuts it (the Probe to the menu it came from, her page to the field); the pad moves the Probe's brackets and turns her page to the others met.
export function faces_press(game, realm, action) {
  if (probe_is_open()) {
    if (action === ACT_BACK) { probe_close(); return FACE_TO_MENU; }
    probe_fill(probe_rec, game, realm);
    probe_key(probe_rec, action);
    return FACE_STAYS;
  }
  if (action === ACT_BACK) { herpage_close(); return FACE_TO_FIELD; }
  herpage_key(game, action);
  return FACE_STAYS;
}

// The open face as the game stands, 1; with none open both lie below the screen, 0. part: the part of day now.
export function faces_show(game, realm, part) {
  if (probe_is_open()) {
    herpage_hide();
    probe_fill(probe_rec, game, realm);
    probe_show(probe_rec);
    return 1;
  }
  probe_hide();
  if (herpage_is_open()) {
    her_fill(her_rec, game, herpage_id());
    herpage_show(her_rec, realm.land, part);
    return 1;
  }
  herpage_hide();
  return 0;
}

