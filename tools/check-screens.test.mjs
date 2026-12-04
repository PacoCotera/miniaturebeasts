import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asks_outside, in_render_or_rules } from './check-screens.mjs';

const menu = { path: 'ui/menu.mjs', text: 'export function menu_is_open(m) { return m.open; }\nexport const x = () => menu_is_open(1);' };
const file = (path, text) => ({ path, text });

test('an ask in a made rules file fails, and is the hard row', () => {
  const asks = asks_outside([menu, file('rules/walk.mjs', 'export function go(m) { return menu_is_open(m); }')]);
  assert.deepEqual(asks.map((ask) => [ask.path, ask.name]), [['rules/walk.mjs', 'menu_is_open']]);
  assert.equal(in_render_or_rules(asks).length, 1);
});

test('an ask in main-screen.mjs, in the defining file, or in the rig passes', () => {
  const asks = asks_outside([menu, file('main-screen.mjs', 'menu_is_open(1);'), file('main-test.mjs', 'menu_is_open(2);')]);
  assert.equal(asks.length, 0);
});

test('an ask in another main-*.mjs file counts, and so does boot_active', () => {
  const boot = file('main-boot.mjs', 'export function boot_active() { return 1; }');
  const asks = asks_outside([menu, boot, file('main.mjs', 'if (boot_active()) menu_is_open(1);')]);
  assert.deepEqual(asks.map((ask) => ask.name), ['boot_active', 'menu_is_open']);
  assert.equal(in_render_or_rules(asks).length, 0);
});

test('a function defined outside ui/ and main-*, or not named like an ask, is not a screen', () => {
  const pan = file('input/pan.mjs', 'export function pan_active() { return 1; }');
  const opts = file('platform/options-panel.mjs', 'export function options_is_open() { return 1; }');
  const plain = file('ui/menu-draw.mjs', 'export function menu_draw() {}');
  const asks = asks_outside([pan, opts, plain, file('main.mjs', 'pan_active(); options_is_open(); menu_draw();')]);
  assert.equal(asks.length, 0);
});

test('a name in a comment or a string, or a method of that name, is not a call', () => {
  const asks = asks_outside([menu, file('main.mjs', '// menu_is_open()\nconst s = "menu_is_open()"; o.menu_is_open();')]);
  assert.equal(asks.length, 0);
});
