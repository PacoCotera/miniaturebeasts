// Unit tests of the day's light on the picture. Run: node --test src/render/light.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lamp_hit, lamp_for, light_new, light_set, light_hero, night_cross_of } from './light.mjs';
import { walkart_load } from '../store/walkart.mjs';
import { light_load } from '../store/light.mjs';
import { PACK_OK } from '../store/pack.mjs';
const PARTNER_LAMP_R = 240;   // a Tuikis of full vigour: 5 tiles of 48 px
import { LAMP_R, LAMP_BAND, LEVEL_CLEAR, LEVEL_NIGHT, LEVEL_DUSK } from '../data/day.mjs';
import { PART_DAWN, PART_MORNING, PART_MIDDAY, PART_AFTERNOON, PART_DUSK, PART_NIGHT } from '../data/day.mjs';
import { BAYER4, VIEW_W, VIEW_H } from '../data/walk.mjs';
import { canvas_new, blit_rle } from './blit.mjs';

const pack = (name) => Uint8Array.from(readFileSync(new URL('../../baked/pack/' + name + '.pack', import.meta.url)));

// The reference's lampHit (exploration/src/render/edge.mjs), in floating point.
function reference_lamp_hit(px, py, e) {
  const dx = px + 0.5 - e.cx;
  const dy = py + 0.5 - e.cy;
  const d2 = dx * dx + dy * dy;
  const r0 = e.r - e.band;
  return d2 > r0 * r0 && BAYER4[(py & 3) * 4 + (px & 3)] < Math.min(1, (Math.sqrt(d2) - r0) / e.band) * 10;
}

test('the lamp in whole numbers is the reference\'s lampHit for every pixel round the lamp', () => {
  const e = { cx: 1000 + 24, cy: 1300 + 24, r: LAMP_R, band: LAMP_BAND };
  let hits = 0;
  for (let py = e.cy - 230; py <= e.cy + 230; py++) {
    for (let px = e.cx - 230; px <= e.cx + 230; px++) {
      const want = reference_lamp_hit(px, py, e);
      if (want) hits += 1;
      assert.equal(lamp_hit(px, py, { cx: e.cx, cy: e.cy, radius: LAMP_R }) === 1, want, `pixel ${px}, ${py}`);
    }
  }
  assert.ok(hits > 10000);
});

test('the lamp of a Tuikis at his heel (240 px) is the same rule over a wider round', () => {
  const e = { cx: 1000 + 24, cy: 1300 + 24, r: PARTNER_LAMP_R, band: LAMP_BAND };
  for (let py = e.cy - 290; py <= e.cy + 290; py += 3) {
    for (let px = e.cx - 290; px <= e.cx + 290; px++) {
      const hit = lamp_hit(px, py, { cx: e.cx, cy: e.cy, radius: PARTNER_LAMP_R }) === 1;
      assert.equal(hit, reference_lamp_hit(px, py, e), `pixel ${px}, ${py}`);
    }
  }
});

test('the levels pick the tables: nothing by day, the night\'s and the dusk\'s otherwise, and the lamp only at night', () => {
  const loaded = light_load(pack('light'));
  assert.equal(loaded.err, PACK_OK);
  const L = light_new(loaded.tables);
  light_set(L, LEVEL_CLEAR, PART_MIDDAY);
  assert.equal(L.ground, null);
  assert.equal(L.lamp, 0);
  assert.equal(L.dots, 1);
  light_set(L, LEVEL_DUSK, PART_DUSK);
  assert.equal(L.ground, loaded.tables.dusk);
  assert.equal(L.dots, 0);
  assert.equal(L.lamp, 0);
  light_set(L, LEVEL_NIGHT, PART_NIGHT);
  assert.equal(L.ground, loaded.tables.night);
  assert.equal(L.crown, loaded.tables.crown);
  assert.equal(L.lamp, 1);
  const water = [122, 112, 108, 134, 144];   // out of his sight the water has art's own answers (data/light-steps.mjs)
  for (let c = 1; c < 256; c++) if (!water.includes(c)) assert.equal(L.veil[c], loaded.tables.dark[loaded.tables.night[c]]);
  assert.deepEqual(water.map((c) => L.veil[c]), [250, 48, 48, 158, 151]);
  assert.equal(loaded.tables.night[0], 0);
  assert.equal(loaded.tables.dusk[0], 0);
});

test('dawn, morning and afternoon draw land, props, trunks and crowns through their own table; midday and the explorer stay plain', () => {
  const loaded = light_load(pack('light'));
  const L = light_new(loaded.tables);
  const own = [[PART_DAWN, loaded.tables.dawn], [PART_MORNING, loaded.tables.morning], [PART_AFTERNOON, loaded.tables.afternoon]];
  for (const [part, table] of own) {
    light_set(L, LEVEL_CLEAR, part);
    assert.deepEqual([L.ground, L.prop, L.trunk, L.crown], [table, table, table, table]);
    assert.equal(L.pawn, null);
    assert.equal(light_hero(L, null), null);
  }
  light_set(L, LEVEL_CLEAR, PART_MIDDAY);
  assert.equal(L.ground, null);
  light_set(L, LEVEL_NIGHT, PART_NIGHT);
  assert.equal(L.ground, loaded.tables.night);
});

test('the explorer at dusk goes through the dark table by the nearest colour of the page\'s palette, as the reference draws him: a darker orange for his body, the outline brown for his edge, a grey face', () => {
  const walk = walkart_load(pack('walk'));
  assert.equal(walk.err, PACK_OK);
  const pal = walk.art.palette;
  const hex = (n) => ((pal[n * 3] << 16) | (pal[n * 3 + 1] << 8) | pal[n * 3 + 2]).toString(16).padStart(6, '0');
  const L = light_new(light_load(pack('light')).tables);
  light_set(L, LEVEL_CLEAR, PART_MIDDAY);
  assert.equal(light_hero(L, pal), null);
  light_set(L, LEVEL_DUSK, PART_DUSK);
  const t = light_hero(L, pal);
  assert.equal(light_hero(L, pal), t);
  // numbers of the pawn's files: body f2671b, its edge a6420c, the dark 4b3023, the face ffd4bf, and the face's colours the page lacked (254, 255)
  assert.equal(hex(t[39]), 'a6420c');
  assert.equal(hex(t[38]), '4b3023');
  assert.equal(hex(t[13]), '242626');
  assert.equal(hex(t[37]), 'a29686');
  assert.equal(hex(t[255]), 'a29686');
  assert.equal(hex(t[254]), '8e7c73');
  light_set(L, LEVEL_NIGHT, PART_NIGHT);
  assert.equal(light_hero(L, pal), t);
  light_set(L, LEVEL_CLEAR, PART_MIDDAY);
  L.hero_by = 2;   // the half-way table of the day's change: his orange goes to a colour of its own between the day's and the dusk's
  assert.equal(hex(light_hero(L, pal)[39]), 'cc5413');
});

test('out of his sight the stony ground keeps its warmth by day: its steps in the veil; dusk and night as they were', () => {
  const loaded = light_load(pack('light'));
  const L = light_new(loaded.tables);
  const dark = loaded.tables.dark;
  const cases = [[PART_DAWN, [[207, 116], [211, 116], [191, 51], [218, 191], [237, 207]]], [PART_MIDDAY, [[207, 116], [237, 207]]],
    [PART_AFTERNOON, [[207, 180], [211, 180], [191, 51], [218, 116], [237, 116]]]];
  for (const [part, steps] of cases) {
    light_set(L, LEVEL_CLEAR, part);
    for (const [from, to] of steps) assert.equal(L.veil[from], to);
    assert.equal(L.veil[5], dark[5]);
  }
  light_set(L, LEVEL_DUSK, PART_DUSK);
  assert.equal(L.veil[207], dark[loaded.tables.dusk[207]]);
  assert.deepEqual([122, 112, 108, 134, 144].map((c) => L.veil[c]), [25, 250, 249, 108, 191]);
  light_set(L, LEVEL_NIGHT, PART_NIGHT);
  assert.equal(L.veil[207], dark[loaded.tables.night[207]]);
});

test('a sprite laid through the lamp goes dark past it as the ground does, and is whole inside it', () => {
  const lamp = { cx: 300, cy: 200, radius: LAMP_R, lamp: 1 };
  const port = { pixels: new Uint8Array(VIEW_W * VIEW_H), x: 300, y: 50 };
  // a block 120 wide and 40 high of colour 7, one record a row: skip 0, run 120, then the row's end [0, 0]
  const rows = [];
  for (let r = 0; r < 40; r++) rows.push(0, 120, ...new Array(120).fill(7), 0, 0);
  const spr = { rle: Uint8Array.from(rows), at: 0, width: 120, height: 40, ax: 0, ay: 0 };
  // the block straddles the lamp's edge (the round ends 168 px right of the centre)
  const wx = 300 - 60, wy = 200 - 20;
  const wx_wy = { x: wx, y: wy };
  assert.equal(lamp_for(lamp, port, wx_wy, spr), null, 'a box wholly inside the safe square needs no test');
  const edge = { x: 420, y: 200 };
  const box = lamp_for(lamp, port, edge, spr);
  assert.notEqual(box, null);
  const x = 420 - port.x, y = 200 - port.y;
  const canvas = canvas_new(port.pixels, VIEW_W, null, null);
  canvas.lamp = box;
  blit_rle(canvas, x, y, spr);
  let dark = 0, lit = 0;
  for (let j = 0; j < 40; j++) {
    for (let i = 0; i < 120; i++) {
      const px = port.x + x + i, py = port.y + y + j;
      const colour = port.pixels[(y + j) * VIEW_W + x + i];
      if (lamp_hit(px, py, lamp) === 1) { assert.equal(colour, 0); dark++; } else { assert.equal(colour, 7); lit++; }
    }
  }
  assert.ok(dark > 0 && lit > 0, 'dark ' + dark + ' lit ' + lit);
});

test('the night is all but the whole of a change in the last levels of the way into the night and most of it in the first half of the way out', () => {
  const at = (spent) => night_cross_of(spent);
  assert.deepEqual([1500, 1600, 1619].map(at), [0, 0, 0], 'the dusk picture is most of the frame');
  assert.deepEqual([1620, 1642].map(at), [0, 0], 'she is still drawn: her signs stay');
  assert.deepEqual([1643, 1649].map(at), [1, 1], 'all but gone: her signs go');
  assert.deepEqual([1650, 1700, 1739].map(at), [0, 0, 0], 'night: no change on');
  assert.deepEqual([1740, 1769].map(at), [1, 1]);
  assert.deepEqual([1770, 1799, 0, 100].map(at), [0, 0, 0, 0], 'the dawn picture is most of the frame');
});
