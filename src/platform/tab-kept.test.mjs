// The kept tab (platform/tab-kept.mjs): a reload opens on the tab last in view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tab_kept, tab_keep } from './tab-kept.mjs';

function storage_with(initial) {
  const values = new Map(Object.entries(initial));
  globalThis.window = {
    localStorage: { getItem: (key) => (values.has(key) ? values.get(key) : null), setItem: (key, text) => { values.set(key, text); } }
  };
}

test('with nothing kept the page opens on the Companion', () => {
  storage_with({});
  assert.equal(tab_kept(true), 'companion');
});

test('a tab kept is the tab it opens on, and the Companion is kept as well', () => {
  storage_with({});
  tab_keep('station');
  assert.equal(tab_kept(true), 'station');
  tab_keep('companion');
  assert.equal(tab_kept(true), 'companion');
});

test('the Station kept but not on this server, or a value that is no tab, opens the Companion', () => {
  storage_with({ 'mbrw-play-tab': 'station' });
  assert.equal(tab_kept(false), 'companion');
  storage_with({ 'mbrw-play-tab': 'elsewhere' });
  assert.equal(tab_kept(true), 'companion');
});

test('storage that cannot be read opens the Companion', () => {
  globalThis.window = { get localStorage() { throw new Error('private window'); } };
  assert.equal(tab_kept(true), 'companion');
});
