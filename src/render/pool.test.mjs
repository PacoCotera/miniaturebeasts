// Unit tests of the Tuikis's pool of light (render/pool.mjs, data/pool.mjs): which beat of which habit shows which size, the two signed
// tables, and the oval's whole-number test against the signed depth formula in floating point.
// Run: node --test src/render/pool.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { pool_size, pool_table } from './pool.mjs';
import { POOL_OUTER, POOL_INNER, POOL_W, POOL_H } from '../data/pool.mjs';
import { BAYER4 } from '../data/walk.mjs';
import { SP_TUIKIS, SP_LOIKA } from '../data/species.mjs';
import { HAB_GLOW, HAB_DIG, HAB_NONE } from '../data/habit.mjs';

// One creature record of the place: kind, habit, the count of the habit and its tell.
const row = (sp, hab, n, tell, hide = 0) => ({ cr_sp: [sp], cr_hab: [hab], cr_hab_n: [n], cr_hab_tell: [tell], cr_hide: [hide] });

test('the second beat of her glow shows the small pool, the third the large; the tell, the first and the fourth none', () => {
  const sizes = [0, 1, 2, 3, 4].map((n) => pool_size(row(SP_TUIKIS, HAB_GLOW, n + 2, 2), 0));
  assert.deepEqual(sizes, [0, 1, 2, 0, 0]);
  assert.equal(pool_size(row(SP_TUIKIS, HAB_GLOW, 1, 2), 0), 0, 'in her tell');
});

test('only the glow habit of a Tuikis who is not hiding has a pool', () => {
  assert.equal(pool_size(row(SP_TUIKIS, HAB_DIG, 3, 1), 0), 0, 'her dig');
  assert.equal(pool_size(row(SP_TUIKIS, HAB_NONE, 3, 1), 0), 0, 'no habit');
  assert.equal(pool_size(row(SP_LOIKA, HAB_GLOW, 3, 1), 0), 0, 'another kind');
  assert.equal(pool_size(row(SP_TUIKIS, HAB_GLOW, 3, 1, 4), 0), 0, 'hiding');
});

test('the tables hold 256 numbers each and keep clear clear', () => {
  assert.equal(POOL_OUTER.length, 256);
  assert.equal(POOL_INNER.length, 256);
  assert.equal(POOL_OUTER[0], 0);
  assert.equal(POOL_INNER[0], 0);
});

// The signed rule in floating point: the depth (1 - sqrt((dx/a)^2 + (dy/b)^2)) * b at the pixel's centre, over its divisor, is
// more than (bayer + 0.5) / 16 for a lit pixel.
function lit(size, scale, divisor, px, py) {
  const a = (POOL_W[size] / 2) * scale, b = (POOL_H[size] / 2) * scale;
  const depth = (1 - Math.sqrt(((px + 0.5) / a) ** 2 + ((py + 0.5) / b) ** 2)) * b;
  return depth / divisor > (BAYER4[(py & 3) * 4 + (px & 3)] + 0.5) / 16;
}

test('the whole-number test lights the pixels the signed formula does, in both sizes', () => {
  for (const size of [1, 2]) {
    for (let py = -30; py < 30; py++) {
      for (let px = -50; px < 50; px++) {
        const heart = lit(size, 0.6, 6, px, py), rim = lit(size, 1, 8, px, py);
        // the matrix is read in place pixels: the centre is at (400, 400), a multiple of 4, so the phase is kept
        const table = pool_table(size, 400, 400, px + 400, py + 400);
        const want = heart ? POOL_INNER : rim ? POOL_OUTER : null;
        assert.equal(table, want, `size ${size} at ${px},${py}`);
      }
    }
  }
});
