// The nursery shelf as one list (cassettes-shelf-1): the pod rows, then (when a
// cassette waits) the Cassettes block, whose heading takes `headH` above its first row.
// Rows are 48 tall and 8 apart; as many rows are in view as fit above
// `bottom`. `first` is the index of the first row in view; the list drags in whole rows.
// dim = dims(Sh, pods, cassettes): { top, pitch, rowH, bottom, headH, headAt (the index of the first cassette row, -1 with none), count }
const clamp = (value, low, high) => (value < low ? low : value > high ? high : value);
export const dims = (Sh, pods, cassettes) => ({
  top: Sh.top, pitch: Sh.pitch, rowH: Sh.h, bottom: Sh.top + Sh.pitch * Sh.visible - (Sh.pitch - Sh.h),
  headH: cassettes ? Sh.cassettes.head.h : 0, headAt: cassettes ? pods : -1, count: pods + cassettes });
// The rows in view from `first`: [{ index, y (the row's top), head (the Cassettes heading stands above this row) }]
export function slots(dim, first) {
  const out = []; let y = dim.top;
  for (let i = first; i < dim.count; i++) {
    const head = i === dim.headAt, top = y + (head ? dim.headH : 0);
    if (top + dim.rowH > dim.bottom) break;
    out.push({ index: i, y: top, head }); y = top + dim.pitch;
  }
  return out;
}
const shown = (dim, first) => slots(dim, first).length;
// The last first row that still fills the page: the list cannot drag past it.
export function maxFirst(dim) { for (let at = 0; at < dim.count; at++) if (at + shown(dim, at) >= dim.count) return at; return 0; }
// The first row on screen, moved only as far as keeps the ring's row in view.
export function firstFor(dim, ring, first) {
  const max = maxFirst(dim);
  if (ring.z !== "shelf") return clamp(first ?? 0, 0, max);
  let low = 0; while (low < dim.count && low + shown(dim, low) <= ring.i) low++;
  return clamp(first ?? 0, Math.min(low, max), Math.min(ring.i, max));
}
