// Format 47 to 48 (the tables by creature id hold every id of the realm's list, 1,025 places, were 320): an old game could meet a young
// creature of an id past the old table again and again, each sighting adding a row to the met list. A creature is met once, so an id in
// the list more than once keeps its first row; a list with no repeat is not changed.
export function migrate_47_to_48(rec) {
  rec.format = 48;
  const seen = new Set();
  let kept = 0;
  for (let k = 0; k < rec.named_count; k++) {
    const id = rec.named_id[k];
    if (seen.has(id)) continue;
    seen.add(id);
    rec.named_id[kept++] = id;
  }
  for (let k = kept; k < rec.named_count; k++) rec.named_id[k] = 0;
  rec.named_count = kept;
}
