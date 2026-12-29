// What a test of a screen needs first: the fake LVGL (lvgl/lv-fake.mjs), the Companion's screen built on it, and the handle sets the pages
// are built from. Every picture is the same handle: a test reads words and positions, never pictures.
import { lv_fake_install } from '../lvgl/lv-fake.mjs';
import { screen_build, card_icons_build, band_minis_build } from './screen.mjs';

const PICTURE = 3;
const PIECES = 64;   // more than data/hud.mjs has pieces
const PARTS = 6;

export const hud_pieces = Array.from({ length: PIECES }, () => ({ dsc: PICTURE, width: 8, height: 8 }));
export const part_pictures = Array.from({ length: PARTS }, () => PICTURE);
export const page_art = {
  one: part_pictures, two: part_pictures, sketch: PICTURE, kind: [], day: hud_pieces, margin: part_pictures, her: hud_pieces[0],
  her_untuva: { dsc: { untuva: 1 } }, her_tuikis: { dsc: { tuikis: 1 } }, her_peplos: { dsc: { peplos: 1 } },
  her_rupar: { dsc: { rupar: 1 } }, her_azkon: { dsc: { azkon: 1 } }, her_wickle: { dsc: { wickle: 1 } },
  her_tuliko: { dsc: { tuliko: 1 } }, paw: hud_pieces[0],
};

// The Riding page's pictures by kind: the same handle for every kind.
export const riding_pics = {
  her: Array.from({ length: 20 }, () => ({ dsc: PICTURE, width: 100, height: 120 })),
  young: Array.from({ length: 20 }, () => ({ dsc: PICTURE, width: 32, height: 32 })),
};

// Binds the fake, builds the screen and returns the log of every lv_ call made after the build.
export function screens_fixture() {
  const log = lv_fake_install();
  const day = { frame: PICTURE, overlay: PICTURE, strips: part_pictures };
  screen_build(PICTURE, PICTURE, hud_pieces, day, PICTURE);
  card_icons_build({ 0: PICTURE });
  band_minis_build(hud_pieces);
  log.length = 0;
  return log;
}

// The texts the labels were given since the log's `from`-th call.
export function said_since(log, from) {
  return log.slice(from).filter((call) => call.name === 'label_set_text').map((call) => call.args[1]);
}
