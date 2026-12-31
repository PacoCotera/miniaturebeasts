// The key trays' geometry as the live page lays it (play/src/keyplan.mjs): one measure, a = the D-pad's arm, and every other size a fixed
// multiple of it, so the keys are one family at every size. Pure (no page): lengths are CSS px, boxes [x, y, w, h] in the tray's corner.
// The Companion's tray is the D-pad row alone. The Station's has its four room keys in a row above the D-pad row (the phone held upright:
// tray_keys), or, where the window is wide, the tray is a column each side of the face (side_keys): the D-pad with the rooms 2 x 2 under
// it at the left, the actions at the right.
const STEPS = [44, 48, 56];
export const EDGE = 12;
// a phone held sideways has no width to spare: the key columns' edge is half, and the keys beside the face are the smallest touch size (44)
export const EDGE_TIGHT = 6;
export const ROOMS = ['home', 'research', 'vivarium', 'library'];

function r4(x) {
  return Math.round(x / 4) * 4;
}

export function sizes(step, tight = false) {
  const mid = tight ? step : r4(1.2 * step);
  const big = tight ? r4(1.4 * step) : r4(1.7 * step);
  const gap = tight ? 8 : Math.max(8, r4(step / 4));
  return {
    a: step, cross: 3 * step, mid, big, gap, group: r4(step / 2), rowGap: r4(step / 3),
    clusterW: mid + gap + big, clusterH: Math.max(2 * mid + gap, big),
    roomsRowW: 4 * mid + 3 * gap, roomsGrid: 2 * mid + gap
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

// The tray's height: the D-pad row, and for the Station the room row above it.
export function tray_h(step, station = false) {
  const sized = sizes(step);
  return 2 * EDGE + sized.cross + (station ? sized.rowGap + sized.mid : 0);
}

// Call above Back, Confirm to their right, centred on that column; (x0, y0) is the cluster's top left.
function cluster_keys(sized, x0, y0) {
  const col = 2 * sized.mid + sized.gap;
  const top = y0 + (Math.max(col, sized.big) - col) / 2;
  return {
    call: [x0, top, sized.mid, sized.mid], back: [x0, top + sized.mid + sized.gap, sized.mid, sized.mid],
    confirm: [x0 + sized.mid + sized.gap, y0 + (Math.max(col, sized.big) - sized.big) / 2, sized.big, sized.big]
  };
}

// The D-pad's four arms with (x, y) the cross's top left.
function pad_keys(step, x, y) {
  return {
    up: [x + step, y, step, step], left: [x, y + step, step, step], right: [x + 2 * step, y + step, step, step],
    down: [x + step, y + 2 * step, step, step]
  };
}

// Every key's box in a tray `w` wide, the phone held upright: up, left, right, down, call, back, confirm, the D-pad's hub and, for the
// Station, the four rooms in one row centred above the D-pad row.
export function tray_keys(step, width, station = false) {
  const sized = sizes(step);
  const height = tray_h(step, station);
  const py = height - EDGE - sized.cross;
  const keys = {
    ...pad_keys(step, EDGE, py),
    ...cluster_keys(sized, width - EDGE - sized.clusterW, py + Math.round((sized.cross - sized.clusterH) / 2))
  };
  if (station) {
    const x0 = Math.round((width - sized.roomsRowW) / 2);
    ROOMS.forEach((id, i) => { keys[id] = [x0 + i * (sized.mid + sized.gap), EDGE, sized.mid, sized.mid]; });
  }
  return { keys, hub: [EDGE + step, py + step, step, step], h: height };
}

// The two key columns beside the Station's face: the D-pad's (with the rooms) and the actions'.
export function side_cols(step, tight = false) {
  const sized = sizes(step, tight);
  const edge = tight ? EDGE_TIGHT : EDGE;
  return { left: 2 * edge + Math.max(sized.cross, sized.roomsGrid), right: 2 * edge + sized.clusterW };
}

// The left column's content: the D-pad, a group's gap, the rooms 2 x 2.
export function side_h(step, tight = false) {
  const sized = sizes(step, tight);
  return sized.cross + sized.group + sized.roomsGrid;
}

// Every key's box in a panel `width` x `height` with a key column each side of the face: the D-pad and the rooms 2 x 2 under it at the
// left, the actions at the right, all centred on the panel's height.
export function side_keys(step, width, height, tight = false) {
  const sized = sizes(step, tight);
  const cols = side_cols(step, tight);
  const edge = tight ? EDGE_TIGHT : EDGE;
  const top = Math.round((height - side_h(step, tight)) / 2);
  const padX = edge + Math.round((cols.left - 2 * edge - sized.cross) / 2);
  const roomsX = edge + Math.round((cols.left - 2 * edge - sized.roomsGrid) / 2);
  const roomsY = top + sized.cross + sized.group;
  const keys = {
    ...pad_keys(step, padX, top),
    ...cluster_keys(sized, width - cols.right + edge, top + Math.round((sized.cross - sized.clusterH) / 2))
  };
  ROOMS.forEach((id, i) => {
    keys[id] = [roomsX + (i % 2) * (sized.mid + sized.gap), roomsY + Math.floor(i / 2) * (sized.mid + sized.gap), sized.mid, sized.mid];
  });
  return { keys, hub: [padX + step, top + step, step, step] };
}
