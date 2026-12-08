// The carry ring round his feet: how far a step of his gait carries to the named Loika in sight, drawn from the pixel desk's frames (2 px, 6 px dashes with 4 px gaps, one flat cream)
// (data/ring.mjs) as they are, never redrawn. The radius is the one rules/ease.mjs asks "heard" by (the status record's wl.ring), so the
// ring and the hearing cannot part. The dash crawls a frame each RING_BEAT_MS; for a beat after a wild one hears him the heard picture
// stands instead. A radius beyond the frames' is drawn at the nearest one. Through no light table: the ring stays bright at night.
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import {
  RING_MIN, RING_MAX, RING_CALM, RING_HEARD, RING_PER_RADIUS, RING_PLACE_STEP, RING_BEAT_MS, ring_side,
} from '../data/ring.mjs';

// The frame of the crawl at `now`: 0 to RING_CALM - 1, always 0 with less motion asked for.
export function ring_beat(now, motion) {
  return motion === 1 ? Math.floor(now / RING_BEAT_MS) % RING_CALM : 0;
}

// The frame to draw: the heard picture while a wild one's hearing is fresh (fx.ring_heard_at, ms, -1 for none), else the crawl's.
function ring_frame(fx, now, motion) {
  return fx.ring_heard_at >= 0 ? RING_HEARD : ring_beat(now, motion);
}

// The ring of `radius` tiles with its middle pixel on the place pixel (cx, cy), laid on the port where it is lit and in the view.
function ring_blit(port, lit, radius, cx, cy) {
  const side = ring_side(radius);
  const left = cx - (side >> 1) - port.x;
  const top = cy - (side >> 1) - port.y;
  for (let k = 0; k < lit.length; k++) {
    const place = Math.floor(lit[k] / RING_PLACE_STEP);
    const x = left + (place % side);
    const y = top + Math.floor(place / side);
    if (x >= 0 && y >= 0 && x < VIEW_W && y < VIEW_H) port.pixels[y * VIEW_W + x] = lit[k] - place * RING_PLACE_STEP;
  }
}

// Draws the ring round the place pixel (cx, cy) when the status record asks for one (sc.st.wl.ring, in tiles, 0 for none).
export function ring_draw(port, sc, cx, cy) {
  const carry = sc.st.wl.ring;
  if (carry <= 0) return;
  const radius = Math.min(RING_MAX, Math.max(RING_MIN, carry));
  const frame = ring_frame(sc.fx, sc.now, sc.motion);
  ring_blit(port, sc.marks.ring[(radius - RING_MIN) * RING_PER_RADIUS + frame], radius, cx, cy);
}
