// Unit tests of the bottom line naming a wild Loika in sight (parity D7): her name and what she is while her kind is not identified, leading the line without the place. Run: node --test src/ui/wild-line.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { status_new } from '../rules/status.mjs';
import { her_screen } from '../rules/her-screen.mjs';
import { lines_middle } from './lines.mjs';
import { game_new, game_set_pos, game_set_facing, game_here } from '../state/game.mjs';
import { night_met_add } from '../state/night.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';
import { LOIKA_NAMES } from '../data/loika-names.mjs';
import { game_cr_token } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';

test('a named Loika in sight leads the line, "<name> · a wild Loika"', () => {
  const st = status_new();
  st.phase = PHASE_PLACE;
  st.names[5] = LOIKA_NAMES.indexOf('Bracken') + 1;
  st.wild = 5;
  st.her = 5;
  const forms = lines_middle(st, 'meadow');
  assert.equal(forms[0], 'Bracken · a wild Loika');
  assert.equal(forms[1], 'meadow · nothing in sight to take');
});

test('none in sight: the line is the place and what is to take', () => {
  const st = status_new();
  st.phase = PHASE_PLACE;
  assert.equal(lines_middle(st, 'meadow')[0], 'meadow · nothing in sight to take');
});

function setup() {
  const g = game_new();
  g.phase = PHASE_PLACE;
  g.slot = 0;
  game_set_pos(g, 10, 10);
  game_set_facing(g, DIR_RIGHT);
  return g;
}

test('her_screen: the one he faces, else the nearest, first of the list on a tie', () => {
  const g = setup();
  game_cr_token(g, 0, cr_spec({ id: 1, x: 8, y: 10, face: 0 }));
  game_cr_token(g, 0, cr_spec({ id: 2, x: 11, y: 10, face: 0 }));
  game_cr_token(g, 0, cr_spec({ id: 3, x: 10, y: 8, face: 0 }));
  assert.equal(game_here(g).cr_n, 3);
  night_met_add(g.night, 1, 1);
  night_met_add(g.night, 2, 2);
  night_met_add(g.night, 3, 3);
  assert.equal(her_screen(g), 2, 'the one he faces');
  game_set_facing(g, 0);
  assert.equal(her_screen(g), 2, 'the nearest (one tile away)');
});
