// Unit tests of the Loika's calm at his heel (state/partner-lights.mjs partner_calms) and what it does: one more heard step on the
// ladder, a tile less in a wild one's walking range. Run: node --test src/state/partner-calm.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { partner_calms } from './partner-lights.mjs';
import { ease_step, ease_env_fill } from '../rules/ease.mjs';
import { creatures_tick } from '../rules/creatures.mjs';
import { notice_threat } from '../rules/notice.mjs';
import { scene, wild, step_of, with_partner, GAIT_WALK, GAIT_CREEP } from '../rules/wild-scene.test.mjs';
import { game_set_pos, game_here } from './game.mjs';
import { game_partner_stay } from './partner.mjs';
import { once_has } from './once.mjs';
import { game_cr_ease_set } from './creature-routine.mjs';
import { SP_LOIKA, SP_UNTUVA } from '../data/species.mjs';
import { PARTNER_CALM_REACH, ONCE_CALM, PARTNER_STAY } from '../data/partner.mjs';
import {
  EASE_GRAZE, EASE_UP, EASE_WATCH, EASE_GONE, EASE_EV_CALMED, EASE_EV_HEARD, EASE_EV_GONE, EASE_SAY_CALMED_FIRST,
} from '../data/ease.mjs';
import { ST_IDLE, ST_ALERT } from '../data/creatures.mjs';
import { MSG_EASE_SAY } from '../data/codes.mjs';

const TUIKIS = 1;
const SHY = 16;   // walking range 3

test('her calm reaches a creature within 4 tiles of him, and only with a Loika at his heel', () => {
  const s = scene(20, 11);
  const near = wild(s, { id: 40, sp: SP_LOIKA, x: s.g.x + PARTNER_CALM_REACH, y: s.g.y });
  const far = wild(s, { id: 41, sp: SP_LOIKA, x: s.g.x + PARTNER_CALM_REACH + 1, y: s.g.y });
  assert.equal(partner_calms(s.g, near), 0, 'no partner');
  with_partner(s, SP_UNTUVA);
  assert.equal(partner_calms(s.g, near), 0, 'a partner of another kind');
  s.g.dock.mibi_sp[0] = SP_LOIKA;
  assert.deepEqual([partner_calms(s.g, near), partner_calms(s.g, far)], [1, 0]);
  game_partner_stay(s.g, PARTNER_STAY);
  assert.equal(partner_calms(s.g, near), 0, 'told to stay, none');
});

// A Loika grazing at (5, 5), he at (7, 5) walking: the ladder with and without her calm
function ladder(calm) {
  const s = scene(20, 11);
  game_set_pos(s.g, 7, 5);
  const i = wild(s, { id: 8, sp: SP_LOIKA, x: 5, y: 5, wary: 50 });
  ease_env_fill(s.g, s.lv, 1);
  if (calm) with_partner(s, SP_LOIKA);
  const x = { moved: 1, gait: GAIT_WALK, px: 8, py: 5, turned: 0 };
  return [EASE_GRAZE, 1, 2].map(() => [ease_step(s.g, i, x, 0, 0), game_here(s.g).cr_ease[i]]);
}

test('a wild Loika: with the calm a heard step lifts her ears first, then watching, then a bolt; without it watching comes first', () => {
  assert.deepEqual(ladder(1), [[EASE_EV_CALMED, EASE_UP], [EASE_EV_HEARD, EASE_WATCH], [EASE_EV_GONE, EASE_GONE]]);
  assert.deepEqual(ladder(0), [[EASE_EV_HEARD, EASE_WATCH], [EASE_EV_GONE, EASE_GONE], [0, EASE_GONE]]);
});

test('the calm softens only the first heard step, and its first line comes once with the partner\'s words', () => {
  const s = scene(20, 11);
  game_set_pos(s.g, 7, 5);
  const i = wild(s, { id: 8, sp: SP_LOIKA, x: 5, y: 5, wary: 50 });
  with_partner(s, SP_LOIKA);
  game_cr_ease_set(s.g, i, EASE_UP, 0);
  creatures_tick(s.g, s.lv, 0, step_of(1, GAIT_WALK, { px: 8, py: 5 }));
  assert.equal(game_here(s.g).cr_ease[i], EASE_WATCH, 'ears up goes on to watching as ever');
  assert.equal(once_has(s.g.once, ONCE_CALM), 0);
  const t = scene(20, 11);
  game_set_pos(t.g, 7, 5);
  wild(t, { id: 8, sp: SP_LOIKA, x: 5, y: 5, wary: 50 });
  with_partner(t, SP_LOIKA);
  creatures_tick(t.g, t.lv, 0, step_of(1, GAIT_WALK, { px: 8, py: 5 }));
  assert.equal(once_has(t.g.once, ONCE_CALM), 1);
  const said = Array.from({ length: t.g.note_n }, (_, k) => [t.g.note_kind[k], t.g.note_b[k]]);
  assert.deepEqual(said, [[MSG_EASE_SAY, EASE_SAY_CALMED_FIRST]]);
});

test('the other kinds notice his walking a tile later under her calm, never under one tile; his creeping is as before', () => {
  for (const [sp, range] of [[SHY, 3], [TUIKIS, 4]]) {
    const at = (calm, d, gait) => {
      const s = scene(20, 11);
      const i = wild(s, { id: 40, sp, x: s.g.x + d, y: s.g.y });
      if (calm) with_partner(s, SP_LOIKA);
      creatures_tick(s.g, s.lv, 0, step_of(1, gait));
      return game_here(s.g).cr_st[i];
    };
    assert.equal(at(0, range, GAIT_WALK), ST_ALERT);
    assert.equal(at(1, range, GAIT_WALK), ST_IDLE, 'kind ' + sp + ': one less');
    assert.equal(at(1, range - 1, GAIT_WALK), ST_ALERT);
    assert.equal(at(0, 1, GAIT_CREEP), at(1, 1, GAIT_CREEP));
  }
});

test('with no partner a bold one in fog, one tile off, does not notice his walking step (as before the calm)', () => {
  const s = scene(20, 11);
  const i = wild(s, { id: 40, sp: SHY, x: s.g.x + 1, y: s.g.y });
  game_here(s.g).cr_bold[i] = 61;
  const foggy = { moved: 1, walking: 1, fog: 1 };
  assert.equal(notice_threat(s.g, i, foggy), 0);
  with_partner(s, SP_LOIKA);
  assert.equal(notice_threat(s.g, i, foggy), 0, 'nor under her calm');
  assert.equal(notice_threat(s.g, i, { moved: 1, walking: 1, fog: 0 }), 1, 'in clear air she does');
});
