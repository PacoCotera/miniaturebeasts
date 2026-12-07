// Unit tests of the carry ring (render/ring.mjs): the frames drawn are the signed pictures of assets/fx/ pixel for pixel, the radius is the
// status record's, and the heard picture and the dash's crawl are chosen as data/ring.mjs says. Run: node --test src/render/ring.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { png_decode } from '../../tools/png.mjs';
import { fxart_load } from '../store/fxart.mjs';
import { ring_draw, ring_beat } from './ring.mjs';
import { port_of } from './blit.mjs';
import { fx_new } from './fx.mjs';
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { PACK_FX, PACK_NAME, PACK_EXT } from '../data/pack-file.mjs';
import { RING_MIN, RING_MAX, RING_CALM, RING_HEARD, RING_BEAT_MS, ring_side } from '../data/ring.mjs';

const pack = Uint8Array.from(readFileSync(new URL('../../baked/pack/' + PACK_NAME[PACK_FX] + PACK_EXT, import.meta.url)));
const art = fxart_load(pack);
const BACKGROUND = 200;
const CENTRE_X = 225;
const CENTRE_Y = 266;
const VOID = 0;
const CREAM = 43;
const RED = 34;   // the walk palette's numbers of the signed frames' three colours

function scene(carry, edit) {
  const sc = { st: { wl: { ring: carry } }, fx: fx_new(), marks: art, now: 0, motion: 1 };
  if (edit !== undefined) edit(sc);
  return sc;
}

function view_of(sc, camera) {
  const pixels = new Uint8Array(VIEW_W * VIEW_H).fill(BACKGROUND);
  ring_draw(port_of(pixels, camera), sc, CENTRE_X + camera.x, CENTRE_Y + camera.y);
  return pixels;
}

// The signed frame `name` of assets/fx/ as the view would show it round the middle: palette numbers, BACKGROUND where it is clear.
function expected_view(name) {
  const png = png_decode(readFileSync(new URL('../../assets/fx/' + name + '.png', import.meta.url)));
  const expected = new Uint8Array(VIEW_W * VIEW_H).fill(BACKGROUND);
  const number_of = new Map([[0x0c0a12, VOID], [0xfff4a6, CREAM], [0xc93440, RED]]);
  const left = CENTRE_X - (png.width >> 1);
  const top = CENTRE_Y - (png.height >> 1);
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const at = (y * png.width + x) * 4;
      const vx = left + x;
      const vy = top + y;
      if (png.data[at + 3] === 0 || vx < 0 || vy < 0 || vx >= VIEW_W || vy >= VIEW_H) continue;
      const rgb = (png.data[at] << 16) | (png.data[at + 1] << 8) | png.data[at + 2];
      expected[vy * VIEW_W + vx] = number_of.get(rgb);
    }
  }
  return expected;
}

test('the pack holds a frame for every radius, calm three times and heard once', () => {
  assert.equal(art.err, 0);
  assert.equal(art.ring.length, (RING_MAX - RING_MIN + 1) * (RING_CALM + 1));
  assert.equal(ring_side(3), 291, 'the signed ring of 3 tiles at 48 px is 291 px square');
});

test('every radius and frame is drawn as its signed picture, pixel for pixel, clipped to the view', () => {
  for (let radius = RING_MIN; radius <= RING_MAX; radius++) {
    for (let frame = 0; frame <= RING_CALM; frame++) {
      const heard = frame === RING_HEARD;
      const sc = scene(radius, (one) => {
        if (heard) one.fx.ring_heard_at = 0;
        else one.now = frame * RING_BEAT_MS;
      });
      const name = 'ring-' + radius + '-48-' + (heard ? 'heard' : 'f' + frame);
      assert.deepEqual(view_of(sc, { x: 0, y: 0 }), expected_view(name), name);
    }
  }
});

test('the ring follows the camera: the same ring a camera\'s corner over draws as the middle moved', () => {
  const sc = scene(2);
  const near = view_of(sc, { x: 0, y: 0 });
  const moved = view_of(sc, { x: 37, y: 21 });
  assert.deepEqual(moved, near, 'the middle is handed in the place\'s pixels, so the picture is the same');
});

test('a carry beyond the frames is drawn at the last radius, none at all when no ring is asked for', () => {
  assert.deepEqual(view_of(scene(RING_MAX + 4), { x: 0, y: 0 }), view_of(scene(RING_MAX), { x: 0, y: 0 }));
  assert.ok(view_of(scene(0), { x: 0, y: 0 }).every((pixel) => pixel === BACKGROUND), 'nothing is drawn for 0');
});

test('the dash crawls a frame each beat, three to the round, and stands still with less motion asked for', () => {
  assert.deepEqual([0, 1, 2, 3].map((beat) => ring_beat(beat * RING_BEAT_MS, 1)), [0, 1, 2, 0]);
  assert.equal(ring_beat(2 * RING_BEAT_MS, 0), 0);
});

test('the heard picture takes the place of the crawl while a wild one\'s hearing is fresh', () => {
  const calm = view_of(scene(3, (sc) => { sc.now = 0; }), { x: 0, y: 0 });
  const heard = view_of(scene(3, (sc) => { sc.fx.ring_heard_at = 0; }), { x: 0, y: 0 });
  assert.notDeepEqual(heard, calm);
  assert.ok(heard.includes(RED) && !calm.includes(RED), 'heard is the ring in red');
});
