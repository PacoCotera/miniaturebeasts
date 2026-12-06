// The old save's part of the dock: the dock count taken, the returned pods taken in, the refusals kept. What the Station keeps of each
// mibi (`since`, `released`) is read with the mibis (convert.mjs).
import { scan_int, scan_len } from './scan.mjs';
import { REFUSED_MAX, REFUSE_FULL, REFUSE_CARRIED, REFUSE_RELEASED, REFUSE_UNKNOWN } from '../data/dock.mjs';

const I32_MAX = 2147483647;
const WHY = { full: REFUSE_FULL, carried: REFUSE_CARRIED, released: REFUSE_RELEASED, unknown: REFUSE_UNKNOWN };

// The number the platform's Station adapter gives each returned pod of the old Station: 1, 2, 3... in the order of its list, a pod
// with no text id none (platform/station-old-ret.mjs ret_assign). An old save has no number log of its own, so this is the numbering
// the adapter will give it at the first dock. `ret_seen` is the highest number such that every pod up to it is named in `retSeen`:
// the reference takes the pods in in list order, so the taken ones are the leading run; a gap stops the run and the pods after it
// are handed over again, never lost.
function ret_taken(returned, seen) {
  let run = 0;
  const ids = [];
  for (const row of returned) {
    if (!row || typeof row.id !== 'string' || ids.includes(row.id)) continue;
    ids.push(row.id);
    if (!seen.includes(row.id)) break;
    run = ids.length;
  }
  return run;
}

// dock_seen, ret_seen and the last REFUSED_MAX refusals (the reference keeps them all; the Station says "stayed home" only for the latest).
export function conv_dock(sc, rec, save) {
  rec.dock_seen = scan_int(sc, save.dockSeen, 0, 65535, 0);
  const returned = save.st && Array.isArray(save.st.returned) ? save.st.returned : [];
  rec.ret_seen = ret_taken(returned, Array.isArray(save.retSeen) ? save.retSeen : []);
  const rows = Array.isArray(save.carryRefused) ? save.carryRefused : [];
  const count = Math.min(scan_len(sc, rows, Infinity), REFUSED_MAX);
  rec.refused_count = count;
  for (let i = 0; i < count; i++) {
    const row = rows[rows.length - count + i] || {};
    rec.refused_seq[i] = scan_int(sc, row.seq, 0, 65535, 0);
    rec.refused_id[i] = scan_int(sc, row.id, 0, I32_MAX, 0);
    rec.refused_why[i] = Object.hasOwn(WHY, row.why) ? WHY[row.why] : REFUSE_UNKNOWN;
  }
}
