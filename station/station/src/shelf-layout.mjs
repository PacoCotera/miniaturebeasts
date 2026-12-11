// The nursery shelf as one list (cassettes-shelf-1): the pod rows, then (when a
// cassette waits) the Cassettes block, whose heading takes `headH` above its first row.
// Rows are 48 tall and 8 apart; as many rows are in view as fit above
// `bottom`. `first` is the index of the first row in view; the list drags in whole rows.
// d = dims(Sh, pods, cassettes): { top, pitch, h, bottom, headH, headAt (the index of the first cassette row, -1 with none), n }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const dims = (Sh, pods, cassettes) => ({
  top: Sh.top, pitch: Sh.pitch, h: Sh.h, bottom: Sh.top + Sh.pitch * Sh.visible - (Sh.pitch - Sh.h),
  headH: cassettes ? Sh.cassettes.head.h : 0, headAt: cassettes ? pods : -1, n: pods + cassettes });
// The rows in view from `first`: [{ i, y (the row's top), head (the Cassettes heading stands above this row) }]
export function slots(d, first) {
  const out = []; let y = d.top;
  for (let i = first; i < d.n; i++) {
    const head = i === d.headAt, top = y + (head ? d.headH : 0);
    if (top + d.h > d.bottom) break;
    out.push({ i, y: top, head }); y = top + d.pitch;
  }
  return out;
}
const shown = (d, first) => slots(d, first).length;
// The last first row that still fills the page: the list cannot drag past it.
export function maxFirst(d) { for (let f = 0; f < d.n; f++) if (f + shown(d, f) >= d.n) return f; return 0; }
// The first row on screen, moved only as far as keeps the ring's row in view.
export function firstFor(d, ring, first) {
  const max = maxFirst(d);
  if (ring.z !== "shelf") return clamp(first ?? 0, 0, max);
  let low = 0; while (low < d.n && low + shown(d, low) <= ring.i) low++;
  return clamp(first ?? 0, Math.min(low, max), Math.min(ring.i, max));
}
