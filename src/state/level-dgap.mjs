// The gaps of a place's Tuikis (state/level.mjs dgap_*): the gap of one creature of the list.
// The place in the gap list of the gap of the creature in place i of the creature list, -1 when she keeps none.
export function level_dgap_of(lv, i) {
  for (let k = 0; k < lv.dgap_n; k++) if (lv.dgap_who[k] === i) return k;
  return -1;
}
