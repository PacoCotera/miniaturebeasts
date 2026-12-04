// The adapter's two small tables for the pods the Station returns to the wild (step 9g): the old Station names a returned pod by its text
// id and keeps a released mibi's line (its name and genome) on the pod; the rewrite carries a number and no genome. So the adapter gives
// each returned pod's id a number, once, in the order it first saw them, and keeps a side table of the lines by the mibi's number. Both
// live in the adapter's own part of the shared save (`retLog`, `retN`, `retSheds`), carried from one document to the next. Pure: a parsed
// document in, tables out. Not C-shaped and never ported (the device has a link driver in its place).

// the ids the document remembers numbering (the reference keeps its last 60 as well; the Station returns at most 30 at a time)
const RET_LOG_MAX = 60;
const SHED_TABLE_MAX = 32;     // the lines kept: one for each released mibi whose pod may still be on the ground or in the case
const NUMBER_MAX = 65535;             // a number is a u16 of dock_in

// The number the log gives id `id`, or 0.
function log_find(log, id) {
  let count = 0;
  for (let k = 0; k < log.length; k++) if (log[k][0] === id) count = log[k][1];
  return count;
}

// The number of each of the Station's returned pods `list` (0 for a row that has no id), given the document `doc` the adapter wrote before
// (or null). A pod seen before has its number; a new one takes the next, in the order of the list. Returns { nums, log, top }: the numbers,
// the log to keep (the last RET_LOG_MAX), and the highest number given.
export function ret_assign(doc, list) {
  const had = doc && Array.isArray(doc.retLog) ? doc.retLog : [];
  let top = doc && Number.isInteger(doc.retN) ? doc.retN : 0;
  const added = [];
  const nums = [];
  for (let i = 0; i < list.length; i++) {
    const id = list[i] ? list[i].id : null;
    if (typeof id !== 'string') { nums.push(0); continue; }
    let found = log_find(had, id) || log_find(added, id);
    if (found === 0) {
      top = (top % NUMBER_MAX) + 1;
      found = top;
      added.push([id, found]);
    }
    nums.push(found);
  }
  return { nums, log: had.concat(added).slice(-RET_LOG_MAX), top };
}

// The line of returned pod `r` as a table row: [the mibi's number, its name, its genome], or null when the pod is no mibi's line.
function shed_row(row) {
  if (!row || !Number.isInteger(row.shed) || row.shed <= 0) return null;
  return [row.shed, typeof row.of === 'string' ? row.of : null, row.genome === undefined ? null : row.genome];
}

// The table of lines: the ones the document had and those of the pods the Station now returns (the newest last, the oldest
// dropped past SHED_TABLE_MAX).
function ret_sheds(doc, list) {
  const table = doc && Array.isArray(doc.retSheds) ? doc.retSheds.slice() : [];
  for (let i = 0; i < list.length; i++) {
    const row = shed_row(list[i]);
    if (row === null) continue;
    const at = table.findIndex((event) => event[0] === row[0]);
    if (at >= 0) table[at] = row;
    else table.push(row);
  }
  return table.slice(-SHED_TABLE_MAX);
}

// The line of mibi `shed` in the table, or null.
export function ret_shed_find(table, shed) {
  const at = Array.isArray(table) ? table.findIndex((event) => event[0] === shed) : -1;
  return at < 0 ? null : table[at];
}

// What the document keeps of the returned pods: the log of numbers, the highest given, the ids the Companion has taken in (the reference's
// own `retSeen`: every id numbered up to `taken`), and the table of lines.
export function ret_fields(own, list, taken) {
  const given = ret_assign(own, list);
  const seen = given.log.filter((event) => event[1] <= taken).map((event) => event[0]);
  return { log: given.log, top: given.top, seen, sheds: ret_sheds(own, list) };
}
