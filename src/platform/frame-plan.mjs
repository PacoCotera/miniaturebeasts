// The Companion's key tray geometry as the live page lays it for a phone held upright (play/src/keyplan.mjs, portrait): one measure,
// a = the D-pad's arm, and every other size a fixed multiple of it, so the keys are one family at every size. Pure (no page): lengths
// are CSS px, boxes [x, y, w, h] in the tray's own corner. The tray is the D-pad row alone.
const STEPS = [44, 48, 56];
export const EDGE = 12;

function r4(x) {
  return Math.round(x / 4) * 4;
}

export function sizes(step) {
  const mid = r4(1.2 * step);
  const big = r4(1.7 * step);
  const gap = Math.max(8, r4(step / 4));
  return {
    a: step, cross: 3 * step, mid, big, gap, group: r4(step / 2),
    clusterW: mid + gap + big, clusterH: Math.max(2 * mid + gap, big)
  };
}

// The largest step at which the D-pad and the actions stand side by side in a panel `w` wide.
export function pick_a(width) {
  let best = STEPS[0];
  for (const step of STEPS) {
    const sized = sizes(step);
    if (2 * EDGE + sized.cross + sized.group + sized.clusterW <= width) best = step;
  }
  return best;
}

// The tray's height: the D-pad row.
export function tray_h(step) {
  return 2 * EDGE + sizes(step).cross;
}

// Every key's box in a tray `w` wide: up, left, right, down, call, back, confirm, and the D-pad's hub.
export function tray_keys(step, width) {
  const sized = sizes(step);
  const height = tray_h(step);
  const py = height - EDGE - sized.cross;
  const x0 = width - EDGE - sized.clusterW;
  const y0 = py + Math.round((sized.cross - sized.clusterH) / 2);
  const col = 2 * sized.mid + sized.gap;
  const top = y0 + (Math.max(col, sized.big) - col) / 2;
  const keys = {
    up: [EDGE + step, py, step, step], left: [EDGE, py + step, step, step],
    right: [EDGE + 2 * step, py + step, step, step], down: [EDGE + step, py + 2 * step, step, step],
    call: [x0, top, sized.mid, sized.mid], back: [x0, top + sized.mid + sized.gap, sized.mid, sized.mid],
    confirm: [x0 + sized.mid + sized.gap, y0 + (Math.max(col, sized.big) - sized.big) / 2, sized.big, sized.big],
  };
  return { keys, hub: [EDGE + step, py + step, step, step], h: height };
}
