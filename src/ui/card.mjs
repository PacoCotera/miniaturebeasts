// The dusk, night and dawn cards over the whole screen (the reference's cardShow, cardPass and drawDuskCard): a rest at camp that ends in
// dusk, night or the new day raises the card of that part; while it is up the check button alone passes it and every
// other key is spent on it. The picture is the art desk's painting at 1:1 (store/cardart.mjs), written into one LVGL picture the page
// holds; the screen's own state is which card is up. Only LVGL's own calls, from api.json. (The reference moves a card a little from its
// own pixels when motion is on; the still is what reduced motion keeps.)
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H } from '../data/walk.mjs';
import { PART_DUSK, PART_NIGHT } from '../data/day.mjs';
import { CARD_NONE, CARD_DUSK, CARD_NIGHT, CARD_DAWN, CARD_W, CARD_H } from '../data/cards.mjs';
import { day_part } from '../state/night.mjs';
import { screen_top } from './screen.mjs';
import { menu_close } from './menu.mjs';

const st = { up: CARD_NONE, shown: CARD_NONE, image: 0 };   // image: the LVGL picture the card is written into

// dsc: the picture's descriptor handle (platform/image-live.mjs). It is made on the screen's top layer, over every other object.
export function card_build(dsc) {
  st.image = lv.image_create(screen_top());
  lv.image_set_src(st.image, dsc);
  lv.obj_set_pos(st.image, 0, SCREEN_H);
}

export function card_is_up() {
  return st.up !== CARD_NONE ? 1 : 0;
}

// A card comes up (the stills' own way in, and card_note's).
export function card_raise(kind) {
  st.up = kind;
}

// A rest the menu's Wait began leaves the menu open under the card, and the day's line box is hidden while a menu is up (main-boxes.mjs):
// the menu is shut as the card comes up (not main-keys.mjs's menu_shut, which clears the box), so the line is on the painting.
function raise_shutting_menu(kind) {
  menu_close();
  st.up = kind;
}

// After a press: the clock crossed into dusk or night, or the night passed (a new day). The reference raises one card per press, the last
// part reached. Returns 1 when a card is up.
export function card_note(game, spent_before, days_before) {
  if (game.days !== days_before) { raise_shutting_menu(CARD_DAWN); return 1; }
  const before = day_part(spent_before);
  const after = day_part(game.spent);
  if (after === before) return 0;
  if (after === PART_DUSK) { raise_shutting_menu(CARD_DUSK); return 1; }
  if (after === PART_NIGHT) { raise_shutting_menu(CARD_NIGHT); return 1; }
  return 0;
}

// The check button passes the card.
export function card_pass() {
  st.up = CARD_NONE;
}

// Puts the card up, or takes it away. pixels: the picture's bytes (blue, green, red, alpha a pixel); art: store/cardart.mjs's record. The
// picture is written only when another card is to be shown.
export function card_show(pixels, art, docked) {   // docked 1: the docked card lies there, the picture waits below the screen
  if (st.up === CARD_NONE || docked === 1) {
    st.shown = CARD_NONE;
    lv.obj_set_pos(st.image, 0, SCREEN_H);
    return;
  }
  if (st.shown !== st.up) {
    const table = art.table[st.up];
    const idx = art.px[st.up];
    for (let i = 0; i < CARD_W * CARD_H; i++) {
      const colour_at = idx[i] * 4;
      const pixel_at = i * 4;
      pixels[pixel_at] = table[colour_at];
      pixels[pixel_at + 1] = table[colour_at + 1];
      pixels[pixel_at + 2] = table[colour_at + 2];
      pixels[pixel_at + 3] = 255;
    }
    st.shown = st.up;
  }
  lv.obj_set_pos(st.image, 0, 0);
  lv.obj_invalidate(st.image);
}
