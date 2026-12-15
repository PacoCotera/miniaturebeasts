import { MSG_HAB_TELL } from '../../data/codes.mjs';

// Format 45 to 46 (a tell line's first number is the squares her record still lacks, as GOT_* bits; it was the one square she wants next):
// a tell line still waiting for the next press, made by the older code, would read the wrong words once, so it is dropped. The line only
// says again what her card already shows; the other waiting notes keep their order.
export function migrate_45_to_46(rec) {
  rec.format = 46;
  let kept = 0;
  for (let k = 0; k < rec.held_n; k++) {
    if (rec.held_kind[k] === MSG_HAB_TELL) continue;
    for (const key of ['held_kind', 'held_a', 'held_b', 'held_pri', 'held_age']) rec[key][kept] = rec[key][k];
    kept++;
  }
  for (let k = kept; k < rec.held_n; k++) for (const key of ['held_kind', 'held_a', 'held_b', 'held_pri', 'held_age']) rec[key][k] = 0;
  rec.held_n = kept;
}
