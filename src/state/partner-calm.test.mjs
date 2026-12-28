// Unit tests of the Loika's calm at his heel (state/partner-lights.mjs partner_calms) and what it does: one more heard step on the
// ladder, a tile less in a wild one's walking range; and of the Wickle's hiding (partner_hidden): on a tile of reeds no wild one
// notices him. Run: node --test src/state/partner-calm.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { partner_calms, partner_hidden, partner_calm_reach, partner_glow_reach, partner_reach } from './partner-lights.mjs';
import { ease_step, ease_env_fill, ease_carry, ease_heard, ease_ear_new, ease_ear_of } from '../rules/ease.mjs';
import { creatures_tick } from '../rules/creatures.mjs';
import { notice_threat } from '../rules/notice.mjs';
import { scene, wild, step_of, with_partner, GAIT_WALK, GAIT_CREEP } from '../rules/wild-scene.test.mjs';
import { game_set_pos, game_here } from './game.mjs';
import { game_partner_stay, game_partner_put } from './partner.mjs';
import { once_has } from './once.mjs';
import { game_cr_ease_set } from './creature-routine.mjs';
import { SP_LOIKA, SP_UNTUVA, SP_WICKLE } from '../data/species.mjs';
import { PARTNER_CALM_REACH, ONCE_CALM, PARTNER_STAY } from '../data/partner.mjs';
import { MIBI_ELDER_BIT } from '../data/dock.mjs';
import {
  EASE_GRAZE, EASE_UP, EASE_WATCH, EASE_GONE, EASE_EV_CALMED, EASE_EV_HEARD, EASE_EV_GONE, EASE_SAY_CALMED_FIRST,
} from '../data/ease.mjs';
import { ST_IDLE, ST_ALERT, FAM_REEDS } from '../data/creatures.mjs';
import { FAM_SWEEPS } from '../data/tileset.mjs';
import { MSG_EASE_SAY, MSG_SIGN_HIDE } from '../data/codes.mjs';
import { T_TALL, T_REEDS } from '../data/walk.mjs';
import { signs_after_act } from '../rules/signs.mjs';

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

test('her help reaches less far at lower vigour and an elder Loika calms twice as far, after vigour (owner 2026-12-22)', () => {
  const s = scene(20, 11);
  with_partner(s, SP_LOIKA);
  const dock = s.g.dock;
  const reach = (vigour, elder) => { dock.mibi_vigour[0] = vigour | (elder ? MIBI_ELDER_BIT : 0); return partner_calm_reach(s.g); };
  const full = [reach(0, 0), reach(100, 0), reach(80, 0), reach(60, 0), reach(50, 0)];
  assert.deepEqual(full, [4, 4, 3, 2, 2], 'none counts as full; never under 2');
  assert.deepEqual([reach(0, 1), reach(100, 1), reach(50, 1)], [8, 8, 4], 'an elder: 8 tiles, 4 at the lowest');
  dock.mibi_vigour[0] = 100 | MIBI_ELDER_BIT;
  const six = wild(s, { id: 50, sp: SP_LOIKA, x: s.g.x + 8, y: s.g.y });
  const nine = wild(s, { id: 51, sp: SP_LOIKA, x: s.g.x + 9, y: s.g.y });
  assert.deepEqual([partner_calms(s.g, six), partner_calms(s.g, nine)], [1, 0], 'the elder calms at 8 tiles, not 9');
  dock.mibi_vigour[0] = 50;
  const two = wild(s, { id: 52, sp: SP_LOIKA, x: s.g.x + 2, y: s.g.y });
  const three = wild(s, { id: 53, sp: SP_LOIKA, x: s.g.x + 3, y: s.g.y });
  assert.deepEqual([partner_calms(s.g, two), partner_calms(s.g, three)], [1, 0], 'vigour 0.5: 2 tiles, not 3');
  const at = (vigour) => { dock.mibi_vigour[0] = vigour; return [partner_glow_reach(s.g), partner_reach(s.g)]; };
  assert.deepEqual([at(0), at(100), at(80), at(50)], [[5, 3], [5, 3], [5, 3], [4, 2]], 'glow 3.5 + 1.5 x vigour, nose 1 + 2 x vigour');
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

// He stands on (x, y) with `partner` at his heel; (x, y) is reeds when `cover`, and so is (2, 5), where she stands; else plain ground.
function hidden_scene(partner, cover) {
  const s = scene(20, 11);
  game_set_pos(s.g, 3, 5);
  if (cover) for (const x of [2, 3]) s.lv.grid.tiles[5 * s.lv.grid.width + x] = T_REEDS;
  if (partner !== null) { with_partner(s, partner); game_partner_put(s.g, 2, 5); }
  return s;
}

test('he is hidden only in reeds, with a grown Wickle at his heel and not told to stay', () => {
  const s = hidden_scene(SP_WICKLE, 1);
  assert.equal(partner_hidden(s.g, s.lv, 3, 5), 1);
  assert.equal(partner_hidden(s.g, s.lv, 4, 5), 0, 'plain ground');
  s.lv.grid.tiles[5 * s.lv.grid.width + 4] = T_TALL;
  assert.equal(partner_hidden(s.g, s.lv, 4, 5), 0, 'tall grass as ground: no stems over his feet');
  game_partner_put(s.g, 1, 5);
  assert.equal(partner_hidden(s.g, s.lv, 3, 5), 0, 'she stands on open ground: the stems cover only him');
  game_partner_put(s.g, 2, 5);
  const cw = s.lv.cw;   // a prop on plain ground: a tuft (low grass) never hides him, a reed prop does
  Object.assign(cw, { prop_n: 2, prop_x: [6, 7], prop_y: [5, 5], prop_fam: [FAM_SWEEPS, FAM_REEDS] });
  assert.equal(partner_hidden(s.g, s.lv, 6, 5), 0, 'a tuft on open ground');
  assert.equal(partner_hidden(s.g, s.lv, 7, 5), 1, 'a reed prop');
  game_partner_stay(s.g, PARTNER_STAY);
  assert.equal(partner_hidden(s.g, s.lv, 3, 5), 0, 'told to stay');
  assert.equal(partner_hidden(hidden_scene(SP_LOIKA, 1).g, s.lv, 3, 5), 0, 'a Loika does not hide him');
  assert.equal(partner_hidden(hidden_scene(null, 1).g, s.lv, 3, 5), 0, 'no partner');
});

test('hidden, no wild one notices his step; his Call still startles; off the grass or with a Loika, all is as before', () => {
  for (const [partner, cover, noticed] of [[SP_WICKLE, 1, 0], [SP_WICKLE, 0, 1], [SP_LOIKA, 1, 1], [null, 1, 1]]) {
    const s = hidden_scene(partner, cover);
    const i = wild(s, { id: 40, sp: SHY, x: s.g.x + 2, y: s.g.y });
    creatures_tick(s.g, s.lv, 0, step_of(1, GAIT_WALK));
    assert.equal(game_here(s.g).cr_st[i] === ST_ALERT ? 1 : 0, noticed, 'partner ' + partner + ' cover ' + cover);
  }
  const s = hidden_scene(SP_WICKLE, 1);
  const i = wild(s, { id: 40, sp: SHY, x: s.g.x + 2, y: s.g.y });
  creatures_tick(s.g, s.lv, 0, step_of(0, GAIT_WALK, { reach: 4 }));
  assert.equal(game_here(s.g).cr_st[i], ST_ALERT, 'his Call startles her');
});

test('a hidden step and a hidden stay are not heard by a wild Loika, and the ring round his feet closes to nothing', () => {
  const heard = (partner, cover, moved) => {
    const s = hidden_scene(partner, cover);
    const i = wild(s, { id: 8, sp: SP_LOIKA, x: 4, y: 5, wary: 50 });
    ease_env_fill(s.g, s.lv, 1);
    const ear = ease_ear_new();
    ease_ear_of(ear, game_here(s.g), i);
    const ev = ease_step(s.g, i, { moved, gait: GAIT_WALK, px: 2, py: 5, turned: 0 }, 0, 0);
    return [ev, ease_carry(ear, 3, 5, GAIT_WALK), ease_heard(ear, 3, 5, GAIT_WALK), game_here(s.g).cr_crowd[i]];
  };
  assert.deepEqual(heard(SP_WICKLE, 1, 1), [0, 0, 0, 0], 'his step');
  assert.deepEqual(heard(SP_WICKLE, 1, 0), [0, 0, 0, 0], 'his staying counts no stay');
  assert.equal(heard(SP_WICKLE, 0, 1)[0], EASE_EV_HEARD, 'off the grass she hears him');
  assert.ok(heard(SP_WICKLE, 0, 1)[1] > 0);
  assert.equal(heard(SP_LOIKA, 1, 1)[0], EASE_EV_CALMED, 'a Loika at his heel hides nothing');
});

test('the hiding line comes with the first reeds, with her name, and not out of it', () => {
  const s = hidden_scene(SP_WICKLE, 1);
  wild(s, { id: 8, sp: SP_LOIKA, x: 9, y: 5 });
  signs_after_act(s.g, s.lv);
  assert.ok(Array.from({ length: s.g.note_n }, (_, k) => s.g.note_kind[k]).includes(MSG_SIGN_HIDE));
  const t = hidden_scene(SP_WICKLE, 0);
  wild(t, { id: 8, sp: SP_LOIKA, x: 9, y: 5 });
  signs_after_act(t.g, t.lv);
  assert.ok(!Array.from({ length: t.g.note_n }, (_, k) => t.g.note_kind[k]).includes(MSG_SIGN_HIDE));
});
