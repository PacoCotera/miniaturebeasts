// Her partner's place in the top bar of the walk: her name after the pod slots, and "<name> stays" while she waits
// where she was told to stay. The label is screen.mjs's own record's (ui.pt_name). Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H } from '../data/walk.mjs';
import { WORD_PARTNER_STAYS } from '../data/partner-words.mjs';
import {
  PARTNER_NAME_X as NAME_X, PARTNER_NAME_Y as NAME_Y,
} from '../data/partner.mjs';
import { type_label_make, TYPE_NORMAL, COL_BONE } from './parts.mjs';
import { type_clean } from './type.mjs';

// parent: the top bar. Returns her name's label, off the screen.
export function partner_bar_name(parent) {
  const label = type_label_make(parent, COL_BONE, TYPE_NORMAL);
  lv.obj_set_pos(label, 0, SCREEN_H);
  return label;
}

// st: the status record: pt_kind (-1 for no partner), pt_stays and pt_name. label: what the builder above made.
export function partner_bar_show(st, label) {
  if (st.pt_kind < 0) {
    lv.obj_set_pos(label, 0, SCREEN_H);
    return;
  }
  lv.label_set_text(label, type_clean(st.pt_name + (st.pt_stays === 1 ? WORD_PARTNER_STAYS : '')));
  lv.obj_set_pos(label, NAME_X, NAME_Y);
}
