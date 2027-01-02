// Unit tests of ui/lines-wild.mjs: the bottom line's forms under a named Loika in sight, longest first (the reference's wildCtx, nameKind and the faced creature's forms).
// Run: node --test src/ui/lines-wild.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { status_new } from '../rules/status.mjs';

// A status with a name table of its own (a new one holds none: status_fill points it at the game's).
function status_named() {
  const st = status_new();
  st.names = new Uint16Array(64);
  return st;
}

import { lines_middle, lines_foot } from './lines.mjs';
import { CHECK_HER_NAME, CHECK_UNKNOWN, CHECK_FULL, CHECK_VEILED, CHECK_KEEP } from '../data/codes.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { LOIKA_NAMES } from '../data/loika-names.mjs';
import { EASE_UP, EASE_WATCH, EASE_WORD_ASLEEP } from '../data/ease.mjs';
import { LEFT_FRUIT } from '../data/hold.mjs';
import { WAY_N } from '../data/walk.mjs';
import { DIET_EATS_FRUIT, DIET_DEW, DIET_DEW_SETTLES, DIET_UNKNOWN, HINT_REED, HINT_NONE } from '../data/diet.mjs';
import { TAG_NONE, TAG_DATA, TAG_FULL } from '../data/diet.mjs';

const ID = 5;

// A Loika `ID` named Bracken in sight; `known` 1 once her kind is identified. The hearing words list: the top bar's art is not drawn
// (`hud` 0), as in the parity check's reference.
function sight(known) {
  const st = status_named();
  st.wl.hud = 0;
  st.phase = PHASE_PLACE;
  st.names[ID] = LOIKA_NAMES.indexOf('Bracken') + 1;
  st.her = ID;
  st.wild = known ? -1 : ID;
  return st;
}

test('unidentified and only in sight: her name and what she is, then the place', () => {
  const st = sight(0);
  st.wl.hear = 1;
  const forms = lines_middle(st, 'meadow');
  assert.equal(forms[0], 'Bracken · a wild Loika');
  assert.equal(forms[1], 'meadow · nothing in sight to take');
});

test('identified and in sight: stage word, hearing and stay, longest first, each part alone, then the place', () => {
  const st = sight(1);
  st.wl.ear = EASE_WATCH;
  st.wl.hear = 1;
  st.wl.hear_c = 1;
  st.wl.hear_w = 1;
  st.wl.stay = 7;
  assert.deepEqual(lines_middle(st, 'meadow').slice(0, 10), [
    'Bracken · watching · creep heard · walk heard · stay 7',
    'Bracken · creep heard · walk heard · stay 7',
    'Bracken · creep heard · walk heard',
    'Bracken · creep heard · stay 7',
    'Bracken · creep heard',
    'creep heard',
    'Bracken · watching',
    'Bracken · stay 7',
    'watching',
    'Bracken',
  ]);
  assert.equal(lines_middle(st, 'meadow')[10], 'meadow · nothing in sight to take');
});

test('with the top bar\'s art drawn the hearing words are left out: the stage word and the stay', () => {
  const st = sight(1);
  st.wl.hud = 1;
  st.wl.ear = EASE_WATCH;
  st.wl.hear = 1;
  st.wl.hear_c = 1;
  st.wl.stay = 7;
  assert.deepEqual(lines_middle(st, 'meadow').slice(0, 5), ['Bracken · watching · stay 7', 'Bracken · stay 7', 'Bracken · watching', 'watching', 'Bracken']);
  st.wl.stay = -1;
  assert.deepEqual(lines_middle(st, 'meadow').slice(0, 3), ['Bracken · watching', 'watching', 'Bracken']);
});

test('no stay count: the stay forms are left out; unheard says unheard', () => {
  const st = sight(1);
  st.wl.hear = 1;
  const forms = lines_middle(st, 'meadow');
  assert.equal(forms[0], 'Bracken · grazing · creep unheard · walk unheard');
  assert.ok(!forms.some((form) => form.includes('stay')));
});

test('a bolted one in view says "ears up" and her name only', () => {
  const st = sight(1);
  st.wl.ear = EASE_UP;
  assert.deepEqual(lines_middle(st, 'meadow').slice(0, 3), ['Bracken · ears up', 'ears up', 'Bracken']);
});

test('a curled sleeper reads "asleep"', () => {
  const st = sight(1);
  st.wl.ear = EASE_WORD_ASLEEP;
  assert.equal(lines_middle(st, 'meadow')[0], 'Bracken · asleep');
});

test('faced and unidentified: the forms that carry her name or her stage word, then name, kind and hint; no place', () => {
  const st = sight(0);
  st.wl.faced = 1;
  st.wl.hear = 1;
  st.wl.hear_c = 1;
  st.wl.stay = 4;
  st.wl.hint = HINT_REED;
  assert.deepEqual(lines_middle(st, 'meadow'), [
    'Bracken · a wild Loika · grazing · creep heard · walk unheard · stay 4',
    'Bracken · a wild Loika · creep heard · walk unheard · stay 4',
    'Bracken · a wild Loika · creep heard · walk unheard',
    'Bracken · a wild Loika · creep heard · stay 4',
    'Bracken · a wild Loika · creep heard',
    'Bracken · a wild Loika · grazing',
    'Bracken · a wild Loika · stay 4',
    'grazing',
    'Bracken · a wild Loika',
    'Bracken · a wild Loika · at the reeds',
    'Bracken · a wild Loika',
  ]);
});

test('faced and identified: her forms, then the name with the haunt and the kind\'s diet, then the diet alone', () => {
  const st = sight(1);
  st.wl.faced = 1;
  st.wl.hint = HINT_REED;
  st.wl.diet_short = DIET_EATS_FRUIT;
  st.wl.diet_long = DIET_EATS_FRUIT;
  const forms = lines_middle(st, 'meadow');
  assert.deepEqual(forms.slice(-8), [
    'Bracken · at the reeds · Loika · eats fruit',
    'Bracken · Loika · eats fruit',
    'Bracken · at the reeds',
    'Bracken',
    'Loika · eats fruit',
    'Loika · eats fruit',
    'Loika · eats fruit',
    'Loika · eats fruit',
  ]);
  assert.ok(!forms.some((form) => form.includes('meadow')), 'the place does not follow a faced Loika');
  st.wl.hint = HINT_NONE;
  assert.equal(lines_middle(st, 'meadow').at(-8), 'Bracken · Loika · eats fruit');
});

test('a creature of another kind in front, no Loika named: its diet words with the act tag, then without, in place of the place', () => {
  const st = status_named();
  st.phase = PHASE_PLACE;
  st.wl.cf = 1;
  st.wl.kind = 1;
  st.wl.diet_long = DIET_DEW_SETTLES;
  st.wl.diet_short = DIET_DEW;
  st.wl.cf_tag = TAG_DATA;
  assert.deepEqual(lines_middle(st, 'meadow'), [
    'Tuikis · drinks dew · settles when you keep still · +1 Data','Tuikis · drinks dew · +1 Data',
    'Tuikis · drinks dew · settles when you keep still', 'Tuikis · drinks dew']);
  st.wl.cf_tag = TAG_FULL;
  assert.equal(lines_middle(st, 'meadow')[1], 'Tuikis · drinks dew · Data full (20 of 20)');
  st.wl.diet_long = DIET_UNKNOWN;
  st.wl.diet_short = DIET_UNKNOWN;
  st.wl.cf_tag = TAG_NONE;
  assert.deepEqual(lines_middle(st, 'meadow'), ['A Tuikis'], 'a kind not identified is named as the box names it, never called unknown');
  st.wl.cf_id = 5;
  st.names[5] = 256 + 3;
  assert.deepEqual(lines_middle(st, 'meadow'), ['Beryl · a Tuikis'], 'a named one says her name with her kind');
});

test('none in sight: the place\'s own forms', () => {
  const st = status_named();
  st.phase = PHASE_PLACE;
  assert.equal(lines_middle(st, 'meadow')[0], 'meadow · nothing in sight to take');
});

test('a sleeper at her bed adds her sleep card: with the stage word unless she lies curled, then alone', () => {
  const st = sight(1);
  st.wl.ear = EASE_UP;
  st.wl.hear = 1;
  st.wl.card = 0;   // her coat is still to learn
  const asleep = 'asleep, curled up · still to learn: her coat';
  const hud = lines_middle({ ...st, wl: { ...st.wl, hud: 1, curled: 1 } }, 'meadow');
  assert.deepEqual(hud.slice(0, 2), ['Bracken · ' + asleep, 'Bracken · ' + asleep]);
  const stirred = lines_middle({ ...st, wl: { ...st.wl, hud: 1, curled: 0 } }, 'meadow');
  assert.equal(stirred[0], 'Bracken · ears up · ' + asleep);
  assert.equal(stirred[1], 'Bracken · ' + asleep);
  const plain = lines_middle({ ...st, wl: { ...st.wl, hud: 1, card: -1 } }, 'meadow');
  assert.ok(!plain.some((form) => form.includes('still to learn')));
});

test('fruit way leads the forms before a wild Loika in sight; the top line names her', () => {
  const st = sight(0);
  st.left = 1;
  st.near = LEFT_FRUIT;
  st.way = WAY_N;
  st.fruit_way = 1;
  assert.equal(lines_middle(st, 'meadow')[0], 'fruit north');
  assert.ok(lines_middle(st, 'meadow').includes('Bracken · a wild Loika'));
});

test('the foot: a label with no act has no check mark (a name or "Hands full" dim, "Veiled · Call to see" plain in bone), an act does not', () => {
  const foot = (check) => { const st = status_new(); st.check = check; const f = lines_foot(st, 'menu'); return [f.dim, f.plain]; };
  assert.deepEqual([CHECK_HER_NAME, CHECK_UNKNOWN, CHECK_FULL, CHECK_VEILED, CHECK_KEEP].map(foot),
    [[true, true], [true, true], [true, true], [false, true], [false, false]]);
});
