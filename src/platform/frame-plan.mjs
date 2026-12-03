// The key trays' geometry as the live page lays them for a phone held upright (play/src/keyplan.mjs, portrait): one measure, a = the
// D-pad's arm, and every other size a fixed multiple of it, so the keys are one family at every size. Pure (no page): lengths are CSS
// px, boxes [x, y, w, h] in the tray's own corner. The Companion's tray is the D-pad row alone; the Station's has its four room keys in
// a row above it.
const STEPS = [44, 48, 56];
export const EDGE = 12;

function r4(x) {
  return Math.round(x / 4) * 4;
}

export function sizes(a) {
  const mid = r4(1.2 * a);
  const big = r4(1.7 * a);
  const gap = Math.max(8, r4(a / 4));
  return {
    a, cross: 3 * a, mid, big, gap, group: r4(a / 2), rowGap: r4(a / 3), clusterW: mid + gap + big, clusterH: Math.max(2 * mid + gap, big),
    roomsRowW: 4 * mid + 3 * gap
  };
}

// The largest step at which the D-pad and the actions stand side by side in a panel `w` wide (the same for both devices, so switching never
// resizes the D-pad).
export function pick_a(w) {
  let best = STEPS[0];
  for (const a of STEPS) {
    const s = sizes(a);
    if (2 * EDGE + s.cross + s.group + s.clusterW <= w) best = a;
  }
  return best;
}

// The tray's height: the D-pad row, and for the Station the room row above it.
export function tray_h(station, a) {
  const s = sizes(a);
  return 2 * EDGE + s.cross + (station ? s.rowGap + s.mid : 0);
}

// Every key's box in a tray `w` wide: up, left, right, down, call, back, confirm (and the four rooms for the Station), and the D-pad's hub.
export function tray_keys(station, a, w) {
  const s = sizes(a);
  const h = tray_h(station, a);
  const py = h - EDGE - s.cross;
  const x0 = w - EDGE - s.clusterW;
  const y0 = py + Math.round((s.cross - s.clusterH) / 2);
  const col = 2 * s.mid + s.gap;
  const top = y0 + (Math.max(col, s.big) - col) / 2;
  const keys = {
    up: [EDGE + a, py, a, a], left: [EDGE, py + a, a, a], right: [EDGE + 2 * a, py + a, a, a], down: [EDGE + a, py + 2 * a, a, a],
    call: [x0, top, s.mid, s.mid], back: [x0, top + s.mid + s.gap, s.mid, s.mid],
    confirm: [x0 + s.mid + s.gap, y0 + (Math.max(col, s.big) - s.big) / 2, s.big, s.big],
  };
  if (station) {
    const rx = Math.round((w - s.roomsRowW) / 2);
    ['home', 'research', 'vivarium', 'library'].forEach((name, i) => { keys[name] = [rx + i * (s.mid + s.gap), EDGE, s.mid, s.mid]; });
  }
  return { keys, hub: [EDGE + a, py + a, a, a], h };
}
