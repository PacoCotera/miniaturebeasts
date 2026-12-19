// Her partner's place in the top bar of the walk: her mini face and her name after the pod slots, and "<name> stays" while she waits
// where she was told to stay. The objects are screen.mjs's own record's (ui.pt_face, ui.pt_name). Only LVGL's own calls, from api.json.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, SCREEN_H } from '../data/walk.mjs';
import { WORD_PARTNER_STAYS } from '../data/partner-words.mjs';
import {
  PARTNER_FACE_X as FACE_X, PARTNER_FACE_Y as FACE_Y, PARTNER_NAME_X as NAME_X, PARTNER_NAME_Y as NAME_Y,
} from '../data/partner.mjs';
import { image_make, type_label_make, TYPE_NORMAL, COL_BONE } from './parts.mjs';
import { type_clean } from './type.mjs';

// parent: the top bar. Returns her name's label, off the screen.
export function partner_bar_name(parent) {
  const label = type_label_make(parent, COL_BONE, TYPE_NORMAL);
  lv.obj_set_pos(label, 0, SCREEN_H);
  return label;
}

// minis: one { dsc } for each kind of the creature pack, null for a kind with no mini. Returns her face's image, off the screen.
export function partner_bar_face(parent, minis) {
  return image_make(parent, minis.find((mini) => mini !== null).dsc, SCREEN_W, FACE_Y);
}

// st: the status record: pt_kind (-1 for no partner), pt_stays and pt_name. face, label, minis: what the two builders above made.
export function partner_bar_show(st, face, label, minis) {
  if (face === 0) return;   // the pictures are not built yet
  const mini = st.pt_kind >= 0 && st.pt_kind < minis.length ? minis[st.pt_kind] : null;
  if (mini === null) {
    lv.obj_set_pos(face, SCREEN_W, FACE_Y);
    lv.obj_set_pos(label, 0, SCREEN_H);
    return;
  }
  lv.image_set_src(face, mini.dsc);
  lv.obj_set_pos(face, FACE_X, FACE_Y);
  lv.label_set_text(label, type_clean(st.pt_name + (st.pt_stays === 1 ? WORD_PARTNER_STAYS : '')));
  lv.obj_set_pos(label, NAME_X, NAME_Y);
}
