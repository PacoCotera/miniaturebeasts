// The conditions at the right of the bottom line: the room the section takes from the line, what it shows (the storm's bolts and way, the fog's
// mark and way, the wind and its words), and the peak's bolts turning cream on the clock. Run: node --test src/ui/cond-line.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCREEN_W, SCREEN_H } from '../data/walk.mjs';
import { WIND_NONE, WIND_WORDS } from '../data/wind.mjs';
import { COND_BLINK_MS } from '../data/look.mjs';
import { line_make, line_show } from './line.mjs';
import { cond_line_build, cond_line_sep, cond_line_show, cond_line_hide, cond_line_blink } from './cond-line.mjs';
import { screens_fixture, said_since } from './screens-fixture.mjs';
import { status_new } from '../rules/status.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { lines_middle, lines_sweep_need } from './lines.mjs';

const log = screens_fixture();
const art = { bolt: 11, cream: 12, fog: 13, wind: [14, 15, 16, 17] };
cond_line_build(0, art, 0xe6c84a);

const CLEAR = { lvl: 0, dir: 0, fog: 0, fdir: -1, wind: WIND_NONE };

// The picture handles (src) the section set on the screen since `from`: the pictures it shows are those not put below the screen.
function shown_since(from) {
  const at = new Map();
  for (const call of log.slice(from)) if (call.name === 'obj_set_pos') at.set(call.args[0], call.args[2]);
  return [...at.entries()].filter(([, y]) => y < SCREEN_H).length;
}

test('with no conditions the section takes no room and shows nothing', () => {
  assert.equal(cond_line_sep(CLEAR, 1), SCREEN_W);
  const from = log.length;
  cond_line_show(CLEAR, 1);
  assert.equal(shown_since(from), 0);
});

test('each condition takes room from the line, and the wind’s words take more than its mark alone', () => {
  const storm = { ...CLEAR, lvl: 2, dir: 1 };
  const fog = { ...CLEAR, fog: 1, fdir: -1 };
  const wind = { ...CLEAR, wind: 1 };
  assert.ok(cond_line_sep(storm, 0) < SCREEN_W);
  assert.ok(cond_line_sep(fog, 0) < SCREEN_W);
  assert.ok(cond_line_sep(wind, 1) < cond_line_sep(wind, 0));
  assert.ok(cond_line_sep({ ...storm, wind: 1 }, 0) < cond_line_sep(storm, 0));
});

test('the storm shows its bolts and the way the band moves', () => {
  let from = log.length;
  cond_line_show({ ...CLEAR, lvl: 2, dir: 1 }, 0);
  assert.ok(said_since(log, from).includes('▶'));
  from = log.length;
  cond_line_show({ ...CLEAR, lvl: 1, dir: -1 }, 0);
  assert.ok(said_since(log, from).includes('◀'));
});

test('the fog shows its mark and its way, and the wind its mark and, with room, its words', () => {
  let from = log.length;
  cond_line_show({ ...CLEAR, fog: 1, fdir: 1, wind: 2 }, 1);
  const said = said_since(log, from);
  assert.ok(said.includes('▶'));
  assert.ok(said.includes(WIND_WORDS[2]));
  from = log.length;
  cond_line_show({ ...CLEAR, wind: 2 }, 0);
  assert.equal(said_since(log, from).includes(WIND_WORDS[2]), false, 'no room: the mark stands alone');
});

test('the peak’s three bolts turn cream and back every 400 ms while motion is on, and stay yellow when less is asked for', () => {
  cond_line_show({ ...CLEAR, lvl: 3, dir: 1 }, 0);
  const put = (now, motion) => {
    const from = log.length;
    cond_line_blink(now, motion);
    return log.slice(from).filter((call) => call.name === 'obj_set_pos' && call.args[2] < SCREEN_H).map((call) => call.args[0]);
  };
  const yellow = put(0, 1);
  const cream = put(COND_BLINK_MS, 1);
  assert.equal(yellow.length, 3);
  assert.deepEqual(put(2 * COND_BLINK_MS, 1), yellow);
  assert.notDeepEqual(cream, yellow);
  assert.deepEqual(put(COND_BLINK_MS, 0), yellow);
  cond_line_hide();
  const from = log.length;
  cond_line_blink(COND_BLINK_MS, 1);
  assert.equal(log.length, from, 'with the section away nothing blinks');
});

test('where the check words do not fit beside the sweep’s words, they drop their way whole and are never cut mid-word', () => {
  const from = log.length;
  const rec = line_make(0);
  const forms = ['Bring it home · south', 'stone north-east'];
  line_show(rec, { ok: 'Way back: south', back: 'menu', forms, need: 'stone north-east' }, { with_wind: 330, without_wind: 330 });
  const said = said_since(log, from).filter((text) => text !== '');
  assert.ok(said.includes('Way back'));
  assert.ok(said.includes('menu'));
  assert.ok(!said.some((text) => text.includes('…')));
});

const SEPS = { with_wind: 340, without_wind: 340 };

// The text a label ended on since `from` (the line tries layouts before it settles on one).
function final_text(from, label) {
  const calls = log.slice(from).filter((call) => call.name === 'label_set_text' && call.args[0] === label);
  return calls[calls.length - 1].args[1];
}

test('a form that does not carry the stone keeps the check words whole', () => {
  const from = log.length;
  const rec = line_make(0);
  line_show(rec, { ok: 'Way back: south', back: 'menu', forms: ['Loika north'], need: 'stone north-east' }, SEPS);
  assert.equal(final_text(from, rec.ok), 'Way back: south');
  assert.equal(final_text(from, rec.back), 'menu');
  assert.equal(final_text(from, rec.mid_a), 'Loika north');
});

test('beside the stone, words without a colon drop the way out before any cut: no "…"', () => {
  const from = log.length;
  const rec = line_make(0);
  line_show(rec, { ok: 'Pick up the fruit', back: 'menu', forms: ['stone north-east'], need: 'stone north-east' }, SEPS);
  assert.equal(final_text(from, rec.ok), 'Pick up the fruit');
  assert.equal(final_text(from, rec.back), '');
  assert.equal(final_text(from, rec.mid_a), 'stone north-east');
});

test('at the place’s edge, where the cost words have no room beside the wind at its longest, the stone’s words stand in the middle', () => {
  const st = { ...status_new(), phase: PHASE_PLACE, edge: 1, wild: -1, sweep: 1, sweep_way: 2 };
  const wx = { ...CLEAR, lvl: 1, dir: 1, wind: WIND_WORDS.length - 1 };
  const seps = { with_wind: cond_line_sep(wx, 1), without_wind: cond_line_sep(wx, 0) };
  const from = log.length;
  const rec = line_make(0);
  line_show(rec, { ok: 'Way back: south', back: 'menu', forms: lines_middle(st, 'meadow'), need: lines_sweep_need(st) }, seps);
  assert.equal(final_text(from, rec.mid_a), 'stone north-east');
});

test('at the place’s edge, a diagonal way back in light weather: the line is not empty, the check words take the short form', () => {
  const st = { ...status_new(), phase: PHASE_PLACE, edge: 1, wild: -1, sweep: 1, sweep_way: 2 };
  const wx = { ...CLEAR, lvl: 1, dir: 1 };
  const seps = { with_wind: cond_line_sep(wx, 1), without_wind: cond_line_sep(wx, 0) };
  const from = log.length;
  const rec = line_make(0);
  line_show(rec, { ok: 'Way back: south-east', back: 'menu', forms: lines_middle(st, 'meadow'), need: lines_sweep_need(st) }, seps);
  assert.equal(final_text(from, rec.ok), 'Way back');
  assert.notEqual(final_text(from, rec.mid_a), '');
});

test('a border place’s word takes the room of the way out but never cuts the check words: where it does not stand whole, it is not shown', () => {
  const rec = line_make(0);
  const ok = 'Keep still · until morning';
  const forms = ['2 to take'];
  const far_forms = ['2 to take · the Cliffs north', 'the Cliffs north', '2 to take'];
  const put = (sep) => {
    const from = log.length;
    line_show(rec, { ok, back: 'menu', forms, far: 'the Cliffs north', far_forms }, { with_wind: sep, without_wind: sep });
    return [final_text(from, rec.ok), final_text(from, rec.back), final_text(from, rec.mid_a)];
  };
  assert.deepEqual(put(900), [ok, 'menu', '2 to take · the Cliffs north'], 'room for all: shown beside the way out');
  assert.deepEqual(put(400), [ok, '', 'the Cliffs north'], 'it takes the way out\'s room, the check words stay whole');
  assert.deepEqual(put(330), [ok, 'menu', ''], 'no room for it beside the whole check words: not shown, they are not cut');
});
