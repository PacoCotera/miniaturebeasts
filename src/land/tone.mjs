// The grass tone (reference gen7/place.mjs lines 1113-1144: toneField): the lipless tone layer over plain grass, in patches of a few tiles
// from a noise field at world position (about 3 to 8 tiles a patch), never a per-tile repeat. A tile carries tone only when the 3 x 3 tiles
// round it are all grass (or all raised top, with the cells two rows below raised too), so every dual tile that touches a tone corner is
// wholly one ground: tone never meets a lip, a face or an edge. The numbers are the map rules' `tone`.
//   land_tone_new(tone, cap)   makes the record once: the rule's numbers (tone is map-rules.json's `tone`: { enabled, noise: { threshold },
//                              clear, patchMax }) and room for an area of cap tiles
//   land_tone(C, Tn)           the tone of the area Tn.x0, Tn.y0, Tn.w, Tn.h (world tiles, set by the caller) of the seed the context C
//                              holds, into Tn.out: 1 or 0 a tile, in rows of Tn.w. All zero when the rules lay no tone
// The reference remembers each patch it decides (a Map by tile): a patch stands or falls whole, whichever of its tiles asks first, so the
// memory only saves time and no answer depends on it; here every patch is decided again.
// The doubles: the noise's value (simplex_at) and the rule's threshold Tn.at, which it is compared with; every other number is whole.
import { simplex_at } from './simplex.mjs';
import { TV_GRASS, TV_CLIFF } from './terrain-k.mjs';
import { land_world_t, land_world_top } from './world-read.mjs';

const RAISED = 100;          // a raised tile is told by its top, plus this
const QUEUE_ROOM = 9;        // a patch's queue holds the tile that breaks the limit and the eight beside the last one asked

export function land_tone_new(tone, cap) {
  const room = tone.patchMax + QUEUE_ROOM;
  return {
    enabled: tone.enabled !== false, at: tone.noise.threshold, clear: tone.clear, patch_max: tone.patchMax,
    x0: 0, y0: 0, w: 0, h: 0, out: new Uint8Array(cap), qx: new Int32Array(room), qy: new Int32Array(room), n: 0,
  };
}

// A raised tile is told by its top, so tone lies only on a grass top and never across a lip.
function tone_ground(C, gx, gy) {
  const v = land_world_t(C, gx, gy);
  return v === TV_CLIFF ? RAISED + (land_world_top(C, gx, gy) || TV_GRASS) : v;
}

// A tile that may carry tone: grass (or the raised top) with the whole block round it that same ground, so a full cell is clear of every
// edge (path, water, sand, cliff, thicket, scrub).
function tone_clear(C, Tn, gx, gy, v) {
  for (let dy = -Tn.clear; dy <= Tn.clear; dy++) {
    for (let dx = -Tn.clear; dx <= Tn.clear; dx++) if (tone_ground(C, gx + dx, gy + dy) !== v) return false;
  }
  return true;
}

function queued(Tn, x, y) {
  for (let i = 0; i < Tn.n; i++) if (Tn.qx[i] === x && Tn.qy[i] === y) return true;
  return false;
}

// Queues the tiles beside (px, py) that the noise puts above the threshold and the patch has not met.
function queue_beside(C, Tn, px, py) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const a = px + dx;
      const b = py + dy;
      if ((dx !== 0 || dy !== 0) && !queued(Tn, a, b) && simplex_at(C.nG, a, b) > Tn.at) {
        Tn.qx[Tn.n] = a;
        Tn.qy[Tn.n++] = b;
      }
    }
  }
}

// A patch is the 8-connected blob of tiles the noise puts above the threshold; it is kept whole or dropped whole: one tile that is not
// clear drops the patch (never clipped, which went boxy beside paths and ponds).
function patch_ok(C, Tn, gx, gy) {
  const v = tone_ground(C, gx, gy);
  if (v !== TV_GRASS && v !== RAISED + TV_GRASS) return false;
  Tn.qx[0] = gx;
  Tn.qy[0] = gy;
  Tn.n = 1;
  for (let i = 0; i < Tn.n; i++) {
    const px = Tn.qx[i];
    const py = Tn.qy[i];
    if (tone_ground(C, px, py) !== v || !tone_clear(C, Tn, px, py, v) || Tn.n > Tn.patch_max) return false;
    queue_beside(C, Tn, px, py);
  }
  return true;
}

export function land_tone(C, Tn) {
  Tn.out.fill(0, 0, Tn.w * Tn.h);
  if (!Tn.enabled) return;
  for (let y = 0; y < Tn.h; y++) {
    for (let x = 0; x < Tn.w; x++) {
      const gx = Tn.x0 + x;
      const gy = Tn.y0 + y;
      if (simplex_at(C.nG, gx, gy) > Tn.at && patch_ok(C, Tn, gx, gy)) Tn.out[y * Tn.w + x] = 1;
    }
  }
}
