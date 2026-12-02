// The bottom line while the peek is held, as the reference lays it out (drawLine with nothing on either side): no check, no way out, no words of the place, only the wind section at the right, the part
// of the line the reference calls the conditions: a divider, the wind mark (a 16 x 16 picture, one a heading) and its words in fog, the whole part standing 8 px in from the right edge. Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, SCREEN_H, LINE_H } from '../data/walk.mjs';
import { WIND_NONE, WIND_DIRS, WIND_WORDS } from '../data/wind.mjs';
import { WIND_SECTION_PAD, WIND_MARK_DX, WIND_MARK_DY, WIND_WORD_DX, WIND_MARK_BOX, WIND_WORD_GAP } from '../data/look.mjs';
import { COL_SLATE, COL_FOG, rect_make, image_make, type_label_make, TYPE_NORMAL } from './parts.mjs';
import { type_w } from './type.mjs';

const LINE_Y = SCREEN_H - LINE_H;
const SEP_DY = 10;       // the divider's top under the line's top, as the other dividers
const TEXT_DY = 12;      // the words' top, as the rest of the line's
const pk = { sep: 0, mark: [], word: 0 };

// parent: the screen. dsc: the four wind marks as image descriptor handles, by heading. Everything stands below the screen until it is shown.
export function peek_line_build(parent, dsc) {
  pk.sep = rect_make(parent, 0, SCREEN_H, 1, LINE_H - 16, COL_SLATE);
  for (let d = 0; d < WIND_DIRS; d++) pk.mark.push(image_make(parent, dsc[d], 0, SCREEN_H));
  pk.word = type_label_make(parent, COL_FOG, TYPE_NORMAL);
  lv.obj_set_pos(pk.word, 0, SCREEN_H);
}

// Shows the wind of heading `wind` (data/wind.mjs), or takes the section away for WIND_NONE.
export function peek_line_show(wind) {
  for (let d = 0; d < WIND_DIRS; d++) lv.obj_set_pos(pk.mark[d], 0, SCREEN_H);
  if (wind === WIND_NONE) {
    lv.obj_set_pos(pk.sep, 0, SCREEN_H);
    lv.obj_set_pos(pk.word, 0, SCREEN_H);
    return;
  }
  const word = WIND_WORDS[wind];
  const width = WIND_MARK_BOX + WIND_WORD_GAP + type_w(word, 0);
  const sep = SCREEN_W - WIND_SECTION_PAD - width - WIND_SECTION_PAD;
  const edge = sep + WIND_SECTION_PAD + 1;
  lv.obj_set_pos(pk.sep, sep, LINE_Y + SEP_DY);
  lv.obj_set_pos(pk.mark[wind], edge + WIND_MARK_DX, LINE_Y + WIND_MARK_DY);
  lv.label_set_text(pk.word, word);
  lv.obj_set_pos(pk.word, edge + WIND_WORD_DX, LINE_Y + TEXT_DY);
}
