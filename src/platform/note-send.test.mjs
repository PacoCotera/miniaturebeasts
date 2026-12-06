// The playtest note (platform/note-send.mjs): what is sent, marked as the rewrite's, and what happens when the route does not take it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { note_context, note_sent_with, note_copy_text, note_form, note_send, NOTE_ROUTE, NOTE_TEXT_MAX } from './note-send.mjs';

const BUILD = { short: 'abc1234', built: '2026-12-04T06:30:00Z' };
const GAME = { cell: 12, x: 7, y: 9, phase: 2, save: '{"v":1}' };
const context = () => note_context(BUILD, GAME, { touch: true, w: 522, h: 935 });

test('the context is marked product rewrite and carries the build, the screen, the place and the save', () => {
  const c = context();
  assert.equal(c.product, 'rewrite');
  assert.equal(c.build, 'abc1234');
  assert.deepEqual(c.layout, { phone: true, w: 522, h: 935 });
  assert.equal(c.companion.tile, '7,9');
  assert.equal(c.companion.replay.save, '{"v":1}');
});

test('"Sent with it" and the copied text name the build, the place and the screen', () => {
  assert.equal(note_sent_with(context()), 'build abc1234 · cell 12 · tile 7,9 · phone 522 × 935');
  const copied = note_copy_text(context(), 'the pad sticks');
  assert.match(copied, /build abc1234/);
  assert.match(copied, /tile 7,9/);
  assert.match(copied, /the pad sticks$/);
});

test('the form holds only what the route takes: text, source, context and one shot', () => {
  const form = note_form('x'.repeat(NOTE_TEXT_MAX + 5), context(), new Blob(['png'], { type: 'image/png' }));
  assert.deepEqual([...form.keys()], ['text', 'source', 'context', 'shot']);
  assert.equal(form.get('text').length, NOTE_TEXT_MAX);
  assert.equal(JSON.parse(form.get('context')).product, 'rewrite');
  assert.deepEqual([...note_form('a', context(), null).keys()], ['text', 'source', 'context']);
});

test('a note is sent to the live game\'s route; an offline or refusing route leaves it unsent', async () => {
  let seen = null;
  globalThis.fetch = async (url, init) => { seen = { url, method: init.method }; return { ok: true }; };
  assert.equal(await note_send(note_form('a', context(), null)), 1);
  assert.deepEqual(seen, { url: NOTE_ROUTE, method: 'POST' });
  globalThis.fetch = async () => ({ ok: false });
  assert.equal(await note_send(note_form('a', context(), null)), 0);
  globalThis.fetch = async () => { throw new Error('offline'); };
  assert.equal(await note_send(note_form('a', context(), null)), 0);
});
