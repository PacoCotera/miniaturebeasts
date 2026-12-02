// The dusk, night and dawn cards over the whole screen (the reference's cardShow, cardPass and drawDuskCard): a press that crosses the clock into dusk or night, or ends the night, raises the card of that part;
// while it is up the check button alone passes it and every other key is spent on it. The picture is the art desk's painting at 1:1 (store/cardart.mjs), written into one LVGL picture the page holds; the
// screen's own state is which card is up. Only LVGL's own calls, from api.json. (The reference moves a card a little from its own pixels when motion is on; the still is what reduced motion keeps.)
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H } from '../data/walk.mjs';
import { PART_DUSK, PART_NIGHT } from '../data/day.mjs';
import { CARD_NONE, CARD_DUSK, CARD_NIGHT, CARD_DAWN, CARD_W, CARD_H } from '../data/cards.mjs';
import { day_part } from '../state/read-day.mjs';
import { screen_root } from './screen.mjs';

const st = { up: CARD_NONE, shown: CARD_NONE };
const obj = { image: 0 };

// dsc: the picture's descriptor handle (platform/image-live.mjs). Built last, so it lies over every other object of the screen.
export function card_build(dsc) {
  obj.image = lv.image_create(screen_root());
  lv.image_set_src(obj.image, dsc);
  lv.obj_set_pos(obj.image, 0, SCREEN_H);
}

export function card_is_up() {
  return st.up !== CARD_NONE ? 1 : 0;
}

export function card_kind() {
  return st.up;
}

// A card comes up (the stills' own way in, and card_note's).
export function card_raise(kind) {
  st.up = kind;
}

// After a press: the clock crossed into dusk or night, or the night passed (a new day). The reference raises one card per press, the last part reached. Returns 1 when a card is up.
export function card_note(g, spent_before, days_before) {
  if (g.days !== days_before) { st.up = CARD_DAWN; return 1; }
  const before = day_part(spent_before);
  const after = day_part(g.spent);
  if (after === before) return 0;
  if (after === PART_DUSK) { st.up = CARD_DUSK; return 1; }
  if (after === PART_NIGHT) { st.up = CARD_NIGHT; return 1; }
  return 0;
}

// The check button passes the card.
export function card_pass() {
  st.up = CARD_NONE;
}

// Puts the card up, or takes it away. pixels: the picture's bytes (blue, green, red, alpha a pixel); art: store/cardart.mjs's record. The picture is written only when another card is to be shown.
export function card_show(pixels, art) {
  if (st.up === CARD_NONE) {
    st.shown = CARD_NONE;
    lv.obj_set_pos(obj.image, 0, SCREEN_H);
    return;
  }
  if (st.shown !== st.up) {
    const table = art.table[st.up];
    const idx = art.px[st.up];
    for (let i = 0; i < CARD_W * CARD_H; i++) {
      const c = idx[i] * 4;
      const o = i * 4;
      pixels[o] = table[c];
      pixels[o + 1] = table[c + 1];
      pixels[o + 2] = table[c + 2];
      pixels[o + 3] = 255;
    }
    st.shown = st.up;
  }
  lv.obj_set_pos(obj.image, 0, 0);
  lv.obj_invalidate(obj.image);
}
