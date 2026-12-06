// The cover's see-through palette number (COVER_CLEAR) is one nothing painted on the cover uses: not the menu's pictures (the icons of
// every row) and not the painters of the box. If a painter wrote it, the box would have a hole where the screen under shows through.
// node --test src/render/end.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PACK_NAME, PACK_EXT, PACK_HOLD, PACK_PROBE } from '../data/pack-file.mjs';
import { VIEW_W, VIEW_H, COVER_CLEAR } from '../data/walk.mjs';
import { holdart_load } from '../store/holdart.mjs';
import { probeart_load } from '../store/probeart.mjs';
import { cover_clear, menu_draw, menu_big_draw, MENU_ROW_H } from './end.mjs';

const real = (family) => Uint8Array.from(readFileSync(new URL('../../baked/pack/' + PACK_NAME[family] + PACK_EXT, import.meta.url)));
const hold = holdart_load(real(PACK_HOLD)).art;
const probe = probeart_load(real(PACK_PROBE));
const ICONS = [hold.icon_send, hold.icon_cargo, hold.icon_log, ...probe.icon];

test('no menu icon uses the cover\'s see-through number', () => {
  for (const icon of ICONS) assert.equal(icon.pixels.includes(COVER_CLEAR), false);
});

test('cover_clear makes every number of the cover see-through', () => {
  const cover = new Uint8Array(VIEW_W * VIEW_H).fill(7);
  cover_clear(cover);
  assert.equal(cover.every((c) => c === COVER_CLEAR), true);
});

// The box is painted on a cover cleared to the see-through number and, for the other run, on one cleared to another number: a painter that
// wrote the see-through number shows as a pixel that is that number in both runs.
function painted_only_where_not_clear(draw) {
  const clear = new Uint8Array(VIEW_W * VIEW_H);
  cover_clear(clear);
  const other = new Uint8Array(VIEW_W * VIEW_H).fill(COVER_CLEAR - 1);
  draw(clear);
  draw(other);
  for (let i = 0; i < clear.length; i++) {
    const untouched = other[i] === COVER_CLEAR - 1;
    assert.equal(clear[i] === COVER_CLEAR, untouched, 'pixel ' + i);
  }
}

test('the small menu\'s painters never write the see-through number', () => {
  painted_only_where_not_clear((cover) => menu_draw(cover, { x: 8, y: 40, w: 250, row_h: MENU_ROW_H }, 2, ICONS.slice(0, 6)));
});

test('the large menu\'s painters (the dither and the dotted rule included) never write the see-through number', () => {
  painted_only_where_not_clear((cover) => menu_big_draw(cover, { x: 60, y: 116, w: 330, row_h: 62 }, 1, ICONS.slice(0, 6)));
});
