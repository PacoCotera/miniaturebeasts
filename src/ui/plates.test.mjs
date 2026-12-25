// A full pod slot in the top bar is filled with the pod's clay (the colour of her page's pod dot), not the shield plate's bone.
// Run: node --test src/ui/plates.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { lv_fake_install } from '../lvgl/lv-fake.mjs';
import { plates_build } from './plates.mjs';
import { COL_CLAY } from './parts.mjs';

test('the full pod slots are filled with COL_CLAY', () => {
  const log = lv_fake_install();
  plates_build(1, Array.from({ length: 64 }, () => ({ dsc: 3, width: 8, height: 8 })));
  const fills = log.filter((c) => c.name === 'obj_set_size' && c.args[1] === 12 && c.args[2] === 16).map((c) => c.args[0]);
  assert.equal(fills.length, 2);
  for (const obj of fills) {
    const colour = log.find((c) => c.name === 'obj_set_style_bg_color' && c.args[0] === obj);
    assert.equal(colour.args[1], COL_CLAY);
  }
});
