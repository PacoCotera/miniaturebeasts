// Unit test of the nap, dusk and night lines by kind (editor, design 12-22): the Azkon plods, the Rupar ambles, the Untuva trundles;
// dusk says "took to you" and "others" when the bonded ones are not all Loika (or not of one kind), and the Loika's lines are kept.
// Run: node --test src/ui/kinds-words.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { nap_pod_line, nap_woken_line } from './lines-wild.mjs';
import { night_dusk_kinds, night_night_kinds } from './night-lines.mjs';
import { night_dusk } from '../rules/night.mjs';
import { game_new } from '../state/game.mjs';
import { night_fed_add } from '../state/night.mjs';
import { MSG_DUSK_FED, MSG_DUSK_KINDS } from '../data/codes.mjs';
import { SP_AZKON, SP_RUPAR, SP_UNTUVA, SP_TUIKIS, SP_PEPLOS } from '../data/species.mjs';
import { AZKON_NAMES, UNTUVA_NAMES, PEPLOS_NAMES } from '../data/loika-names.mjs';

test('the nap words by kind: the verb is the kind\'s own, named or not', () => {
  const known = (sp) => ({ msg_a: sp, msg_b: 1 });
  assert.equal(nap_pod_line(known(SP_AZKON)), 'The Azkon wakes and plods on. Her pod lies where she slept.');
  assert.equal(nap_woken_line(known(SP_AZKON)), 'Your step wakes the Azkon. She plods off, and leaves no pod.');
  assert.equal(nap_pod_line(known(SP_RUPAR)), 'The Rupar wakes and ambles on. Her pod lies where she slept.');
  assert.equal(nap_woken_line(known(SP_RUPAR)), 'Your step wakes the Rupar. She ambles off, and leaves no pod.');
  assert.equal(nap_pod_line(known(SP_UNTUVA)), 'The Untuva wakes and trundles on. Her pod lies where she slept.');
  const named = { msg_a: SP_AZKON, msg_b: 1 | ((6 * 256 + 3) << 1) };
  assert.equal(nap_pod_line(named), AZKON_NAMES[2] + ' wakes and plods on. Her pod lies where she slept.');
  assert.equal(nap_woken_line(named), 'Your step wakes ' + AZKON_NAMES[2] + '. She plods off, and leaves no pod.');
});

test('the verb follows her kind always: a kind the Station has not identified keeps its own verb, named or not', () => {
  const unknown = (sp) => ({ msg_a: sp, msg_b: 0 });
  assert.equal(nap_pod_line(unknown(SP_AZKON)), 'The creature wakes and plods on. Her pod lies where she slept.');
  assert.equal(nap_woken_line(unknown(SP_AZKON)), 'Your step wakes the creature. She plods off, and leaves no pod.');
  assert.equal(nap_pod_line(unknown(SP_RUPAR)), 'The creature wakes and ambles on. Her pod lies where she slept.');
  assert.equal(nap_woken_line(unknown(SP_RUPAR)), 'Your step wakes the creature. She ambles off, and leaves no pod.');
  assert.equal(nap_pod_line(unknown(SP_UNTUVA)), 'The creature wakes and trundles on. Her pod lies where she slept.');
  assert.equal(nap_woken_line(unknown(SP_UNTUVA)), 'Your step wakes the creature. She trundles off, and leaves no pod.');
  const named = { msg_a: SP_AZKON, msg_b: (6 * 256 + 3) << 1 };
  assert.equal(nap_pod_line(named), AZKON_NAMES[2] + ' wakes and plods on. Her pod lies where she slept.');
  assert.equal(nap_woken_line(named), 'Your step wakes ' + AZKON_NAMES[2] + '. She plods off, and leaves no pod.');
});

test('dusk and night with bonded ones of more than one kind: "others", never "Loika"', () => {
  const names = [];
  names[1] = 2 * 256 + 1;
  const a = UNTUVA_NAMES[0];
  assert.equal(night_dusk_kinds({ names, msg_a: 1, msg_b: 3 }),
    'Dusk. ' + a + ' and 2 others took to you today. They will sleep in their pods if you do not wake them.');
  assert.equal(night_dusk_kinds({ names, msg_a: 1, msg_b: 2 }),
    'Dusk. ' + a + ' and 1 other took to you today. They will sleep in their pods if you do not wake them.');
  assert.equal(night_night_kinds({ names, msg_a: 1, msg_b: 2 }), 'Night. ' + a + ' and 2 others sleep in their pods');
  assert.equal(night_night_kinds({ names, msg_a: 1, msg_b: 1 }), 'Night. ' + a + ' and 1 other sleep in their pods');
});

test('dusk picks the kinds line from the kinds of the day\'s bonded ones; all Loika keeps its line', () => {
  const dusk = (kinds) => {
    const g = game_new();
    kinds.forEach((k, id) => { g.night.name_no[id] = k * 256 + 1 + id; night_fed_add(g.night, id); });
    night_dusk(g, 0);
    return g.note_kind[0];
  };
  assert.equal(dusk([0, 0, 0]), MSG_DUSK_FED);
  assert.equal(dusk([0, SP_UNTUVA]), MSG_DUSK_KINDS);
  assert.equal(dusk([SP_UNTUVA, SP_UNTUVA]), MSG_DUSK_KINDS);
  assert.equal(dusk([SP_TUIKIS, SP_TUIKIS]), MSG_DUSK_FED);   // the Tuikis' own line (settled) is kept
  assert.equal(dusk([SP_TUIKIS, 0]), MSG_DUSK_KINDS);
  assert.equal(dusk([SP_PEPLOS, SP_PEPLOS]), MSG_DUSK_KINDS);   // two Peplos say 'and 1 other', not 'Loika'
});

test('two or three Peplos bonded say the kinds lines with their names', () => {
  const name = PEPLOS_NAMES[0];
  const st = { names: [(SP_PEPLOS << 8) | 1], msg_a: 0, msg_b: 3 };
  assert.equal(night_dusk_kinds(st),
    'Dusk. ' + name + ' and 2 others took to you today. They will sleep in their pods if you do not wake them.');
  assert.equal(night_night_kinds({ ...st, msg_b: 2 }), 'Night. ' + name + ' and 2 others sleep in their pods');
  assert.equal(night_night_kinds({ ...st, msg_b: 1 }), 'Night. ' + name + ' and 1 other sleep in their pods');
});
