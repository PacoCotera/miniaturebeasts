// A pod of the case made hers: the sleeper's id and her bed tile, for a meal pod of a record made before a nap was her pod, taken up whole
// (rules/pods.mjs pods_one_mibi). Its own file, so the case's own state stays as it was.

// The pod at `at` is the sleeper `id`'s, her bed on tile (bx, by).
export function hold_pod_set_loika(hold, at, id, bx, by) {
  hold.pod_loika[at] = id;
  hold.pod_bx[at] = bx;
  hold.pod_by[at] = by;
}
