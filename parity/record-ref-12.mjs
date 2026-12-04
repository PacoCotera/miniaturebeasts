// Records a full-loop parity replay on the reference (rewrite-parity-1, step 12): the game starts from an old save (the bytes put where the page loads a save from, read-only), the keys go through the page's
// own act(). The keys are a random walk with now and then a Call and now and then the check button (✓), and a step off a place's edge only toward a place the rewrite holds (the set's cells). After each press
// it records what the page holds that the rewrite models (step 8's fields) and, new here: the check button's label, the bottom line's middle, the message box, the part of the day, the pods lying in the
// place and the pods carried, and what the press did to the screen. The recording stops when the screen is no longer a place.
// The replay holds positions and counts of a game of his, so it is written under .scratch/ (git-ignored) and never committed; the save is read, never written.
// usage: node parity/record-ref-12.mjs <old save file> <presses> <rng seed> <out.json> [<seeds root: where the baked land of seeds not under baked/seeds is>]
import { writeFileSync } from 'node:fs';
import { page_from_save } from './ref-from-save.mjs';
import { record_loop } from './record-loop-lib.mjs';
import { readFileSync } from 'node:fs';
import { save_convert } from '../src/convert/convert.mjs';
import { set_files_at, cells_of_save } from './set-files-at.mjs';
import { places_cells } from './set-files.mjs';

const [file, count_arg, rng_arg, out, root] = process.argv.slice(2);
const count = Number(count_arg);
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

const p = page_from_save(file);
const seed = p.run('S.seed');
const record = save_convert(JSON.parse(readFileSync(file, 'utf8')), Date.UTC(2026, 11, 1)).record;
const cells = new Set(places_cells(set_files_at(seed, root, record ? cells_of_save(record) : undefined).places));
const phase0 = p.run('S.phase');
if (phase0 !== 'patch') { console.log(JSON.stringify({ out, presses: 0, not_on_foot: phase0 })); process.exit(3); }

// Weather is plan step 12's second part and a save's storm is dropped on purpose: the reference's is switched off here (a flash of lightning reveals a far cell of the map).
// WEATHER=1 (weather part 1): the save's band and bank stay and each press also records them (wx), for parity/check-core-12.mjs to compare with the rewrite's.
const weather_on = process.env.WEATHER === '1';
if (!weather_on) p.run('S.exp.storm = null; S.exp.hadStorm = true; S.exp.tripStorm = null;');
// FOG_HERE=1 (with WEATHER=1; weather part 2): before the first press the bank sits over him, centred on his cell, standing still; the recording's head says so (fog_here) and the checker lays the same bank.
const fog_here = weather_on && process.env.FOG_HERE === '1';
if (fog_here) p.run('(() => { const c = cxy(S.exp.pos); S.exp.fog = { x: c.x + .5, y: c.y + .5, r: 2.4, dx: 0, dy: 0, at: 0 }; })();');
// STORM_HERE=1 (with WEATHER=1; weather part 3, the strikes): before the first press the band stands over him (its west edge two and four tenths columns west of his column, going east, as the peak will pass over him), no
// bank, and no hit yet; the recording's head says so (storm_here) and the checker lays the same band. The strikes' fields are recorded with the weather's (sk).
const storm_here = weather_on && process.env.STORM_HERE === '1';
if (storm_here) p.run('(() => { const c = cxy(S.exp.pos); S.exp.storm = { x: c.x - 2.4, dir: 1, w: 3, v: .25, t: 0 }; S.exp.fog = null; S.exp.hitAt = -99; })();');
// ONE_PLATE=1 (with WEATHER=1; weather part 3, the dark Probe): before the first press the Probe has one plate left (S.exp.shield = 1), so the first strike that hits takes the last and the Probe goes dark; the recording's
// head says so (one_plate) and the checker does the same through dock_set_exp_shield. The dark flag, what going dark cost and the skulls are recorded with the strikes' (sk.dark, sk.rep, sk.skulls).
const one_plate = weather_on && process.env.ONE_PLATE === '1';
const no_plate = weather_on && process.env.NO_PLATE === '1';   // NO_PLATE=1: no plate left at the start, so the first press takes the Probe dark (the rare strike need not be waited for)
if (one_plate) p.run('S.exp.shield = 1;');
if (no_plate) p.run('S.exp.shield = 0;');
const wx_look = weather_on ?'wx: { band: ex.storm ? [ex.storm.x, ex.storm.dir, ex.storm.t || 0] : null, lvl: stormLevel(), bank: ex.fog ? [ex.fog.x, ex.fog.y, ex.fog.at] : null, marks: [...new Set([...Object.keys(ex.stormCells).map(Number), ...S.day.pend.storm])].sort((a, b) => a - b), trip: ex.tripStorm ? 1 : 0 }, sk: { plates: ex.shield, stray: ex.stray ? [ex.stray.at, ex.stray.scope, ex.stray.cell, ex.stray.x, ex.stray.y] : null, ms: ex.mstrike ? [ex.mstrike.c, ex.mstrike.at] : null, ps: P && curLive().strike ? [curLive().strike.x, curLive().strike.y, curLive().strike.at, curLive().strike.peak ? 1 : 0] : null, pass: ex.passWarned ? 1 : 0, hitAt: ex.hitAt, hits: ex.stats.hits, dark: ex.dark ? 1 : 0, rep: ex.darkRep ? [ex.darkRep.dropped, ex.darkRep.lost.map((l) => l.text)] : null, skulls: Object.keys(S.skulls || {}).map(Number).sort((a, b) => a - b) },' : '';   // sk (rewrite-weather-strikes-2): the plates, the stray, the map\'s and the place\'s warned strikes, the pass\'s flag, the last hit and the hits

// PIECES=1 (rewrite-pieces-2): the stone family is recorded. The walk no longer steps round a stone, a cup or a strike mark (a cave's tiles and the other creatures are still avoided), the check button is pressed
// on the labels of the stone family too, and each press records the pieces of the place the page holds: [id, kind, then the state it keeps: a stone's charge, warm turn, warm-seen turn and seen turn; a cup's full and
// at; a mark's took and read] for each stone, cup and strike mark (the fresh marks of a storm among them), the tufts lying there as [x, y], and the warm stones of the place by id (the field `pcs`, `tf`, `warm`).
// The checker (parity/check-core-12.mjs) compares them with the rewrite's.
const pieces_on = process.env.PIECES === '1';
// OTHER_KINDS=1 (rewrite-domain-rules-4): the walk does not step round a wild creature of another kind than the Loika, since the rewrite holds
// those kinds now and they stand in its way as in the reference's.
const steer_round_others = process.env.OTHER_KINDS !== '1';
const PIECE_KINDS = "['k', 'u', 'q', 'm']";
const pieces_look = pieces_on ? `pcs: P ? lay.feats.filter((f) => ${PIECE_KINDS}.includes(f.kind)).map((f) => { const s = fs(P.key, f.id); return f.kind === 'k' ? [f.id, f.kind, s.ch == null ? null : s.ch, s.wt == null ? null : s.wt, s.ws == null ? null : s.ws, s.wseen == null ? null : s.wseen] : f.kind === 'u' ? [f.id, f.kind, s.full == null ? null : s.full, s.at == null ? null : s.at] : [f.id, f.kind, s.took == null ? null : s.took, s.read == null ? null : s.read]; }) : [], tf: P ? curLive().tf.map((q) => [q.x, q.y]) : [], warm: P ? (ex.warm || []).filter((e) => e.startsWith(P.key + ':')).map((e) => e.slice(P.key.length + 1)) : [], ` : '';

// HABIT=1 (rewrite-her-sleep-tell-1): each Loika's habit (its kind and the actions of it gone by) is recorded too (hab: [k, n] or null), beside the facing every creature has.
const habit_look = process.env.HABIT === '1' ? 'hab: c.hb ? [c.hb.k, c.hb.n | 0] : null, ' : '';
// NOTES column (rewrite-habit-note-2; with NOTE=<range> or NOTES=1): what the notes wrote, by the page's own records. For each Loika of the place: her record of each habit (still, shake, calm, sleep) as
// a number (got: coat 1, face 2, place 4; a range noted 8; the keepsake given 16) and the day's note keys as bits (sleeper far, mid, near; plain sight far, mid, near; the sighting); and the satchel's samples as
// [her id, item] in the order they came. The checker compares them with the rewrite's records (hab_rec, noted, the hold's samples).
const notes_look = (process.env.NOTE || '') !== '' || process.env.NOTES === '1' ? `notes: (() => {
  const H = S.habits || {}, hd = S.day.hab || {}, ids = curLive().cr.filter((c) => c.sp === 0).map((c) => c.id).sort((a, b) => a - b), RG = ['far', 'mid', 'near'];
  const rec = (id, k) => { const r = (H[id] || {})[k]; return r ? (r.got.coat ? 1 : 0) | (r.got.face ? 2 : 0) | (r.got.place ? 4 : 0) | (Object.keys(r.ranges).length ? 8 : 0) | (r.sample && k !== 'shake' ? 16 : 0) : 0; };   // the shake habit's tuft stays the hold's: the converter drops that bit (convert_day.mjs)
  const day = (id) => RG.reduce((n, r, i) => n | (hd['sn:' + id + ':' + r] ? 1 << i : 0) | (hd['st:' + id + ':' + r] ? 1 << (3 + i) : 0), 0) | (hd['sight:' + id] ? 64 : 0);
  return { ids: ids.map((id) => [id, ['still', 'shake', 'calm', 'sleep'].map((k) => rec(id, k)), day(id)]), samples: (ex.cargo.samples || []).map((s) => [s.lo, s.item]) };
})(), ` : '';
const look = () => JSON.parse(p.run(`JSON.stringify((() => {
  const ex = S.exp, P = ex.patch, lay = P ? layout(P.key) : null;
  const L = P ? lineFor() : null;
  ${teach_pre}
  const first = (c) => String(Array.isArray(c) ? c[0] : c || '').replace(/\\x01/g, '');
  const bushes = lay ? lay.feats.filter((f) => f.kind === 'b') : [];
  return { ${wx_look} ${notes_look}phase: S.phase, pos: ex.pos, place: P ? P.key : null, x: P ? P.x : -1, y: P ? P.y : -1, dir: P ? P.dir : '', why: STEP_WHY, w: lay ? lay.w : 0, h: lay ? lay.h : 0, spent: S.day.spent, days: ex.nights || 0, actions: ex.actions, turn: S.turn,
    rows: P ? (S.seen.tile[P.key] || []).slice() : [], walked: lay ? !!S.seen.walked[lay.cell] : false, carry: ex.carry || '', cargo: [ex.cargo.e | 0, ex.cargo.d | 0, ex.cargo.s | 0], bare: bushes.map((f) => !!fs(P.key, f.id).bare),
    revCells: S.seen.rev.map((v, i) => v ? i : -1).filter((i) => i >= 0), been: S.seen.been.map((v, i) => v ? i : -1).filter((i) => i >= 0), crossings: ex.stats.crossings || 0, calls: ex.stats.calls || 0,
    ${pieces_look}ok: L ? L.ok : '', mid: L ? first(L.ctx) : '', ${msg_look}, part: dayPart(), pods: P ? S.pods.filter((q) => q.k === P.key).map((q) => [q.x, q.y]) : [], held: ex.cargo.pods.length, fr: P ? curLive().fr.map((q) => [q.x, q.y, q.put ? 1 : 0]) : [],
    cr: P ? curLive().cr.map((c) => ({ id: c.id, sp: c.sp, x: c.x, y: c.y, st: c.st, ease: c.ease | 0, hide: c.hide | 0, gone: c.gone ? 1 : 0, hb: c.hb ? 1 : 0, ${habit_look}visit: c.visit ? 1 : 0, visitor: c.visitor ? 1 : 0, held: c.held | 0, face: c.face,
      go: c.ind && c.ind.go ? { part: c.ind.go.part, t: c.ind.go.t ? [c.ind.go.t.x, c.ind.go.t.y] : null } : null, hs: c.ind ? ['water', 'grass', 'third', 'bed'].map((k) => c.ind.hs[k] ? [c.ind.hs[k].x, c.ind.hs[k].y] : null) : null })) : [] };
})())`));

// TEACH=1 (rewrite-parity-teach-1): the reference calls teachFill() only from renderFrame, and this page draws none, so a plain recording never holds the standing teaching line. With TEACH=1 each
// recording point reads the press's own note first (`msg`, as a plain recording holds it), then calls teachFill() once, as one frame would, and records the line it left standing (`teach`, empty when
// the box holds a note of the press). The checker compares the two columns apart on a recording that has `teach`.
const teach_on = process.env.TEACH === '1';
const teach_pre = teach_on ? "const own = FX.msg || ''; teachFill(); const standing = FX.msg && FX.msg === FX.teachMsg ? FX.msg : '';" : '';
const msg_look = teach_on ? 'msg: own, teach: standing' : "msg: FX.msg || ''";

// KNOWN=1 (rewrite-habit-note-2): before the first press the Loika's kind is known to the Station (S.known holds 0), as no old save has it; the recording's head says so (known) and the checker does the same
// through the dock's own writer. The check button's idle site (`Keep still` from mid and far) asks for a known kind.
const known_on = process.env.KNOWN === '1';
if (known_on) p.run('if (!S.known.includes(0)) S.known.push(0);');

// NOTE=far|mid|near (rewrite-habit-note-2): the keys are no longer random. The walk goes toward the nearest creature of the look that keeps a routine and is not bolted, one creeping step a press, until the larger
// of the two distances is in the range named (near: 2 or less; mid: 3 to 5; far: more than 5); when she is beside him it turns to face her; then the check button is pressed while the label starts with "Keep still",
// NOTE_PRESSES times (the note and its hold, the repeat which is the hold alone, one more), and the recording stops.
const note_range = process.env.NOTE || '';
const NOTE_PRESSES = 3;
let note_pressed = 0;
const RANGE_OF = { near: [0, 2], mid: [3, 5], far: [6, 99] };
function note_target(s) {
  let best = null;
  for (const c of s.cr) {
    if (c.sp !== 0 || c.hide || c.gone || c.ease >= 3) continue;
    const d = Math.max(Math.abs(c.x - s.x), Math.abs(c.y - s.y));
    if (best === null || d < best.d) best = { c, d };
  }
  return best;
}
function note_step_toward(s, c) {
  const dx = c.x - s.x, dy = c.y - s.y;
  const first = Math.abs(dx) >= Math.abs(dy) ? [dx > 0 ? 'right' : 'left', dy > 0 ? 'down' : 'up'] : [dy > 0 ? 'down' : 'up', dx > 0 ? 'right' : 'left'];
  for (const k of first) {
    const x = s.x + DIRV[k][0], y = s.y + DIRV[k][1];
    if (x >= 0 && y >= 0 && x < s.w && y < s.h && !piece_at(x, y) && !(x === c.x && y === c.y)) return k;
  }
  return null;
}
function note_key(s) {
  if (note_pressed >= NOTE_PRESSES) return null;
  const t = note_target(s);
  if (t === null) return null;
  const [low, high] = RANGE_OF[note_range];
  const at_range = t.d >= low && t.d <= high;
  if (at_range && String(s.ok).startsWith('Keep still')) { note_pressed += 1; return 'confirm'; }
  if (t.d < low || (at_range && t.d > 2)) return null;   // past the range, or at it and the label is not "Keep still": the save cannot make this branch
  if (t.d > 1) return note_step_toward(s, t.c);
  const dx = t.c.x - s.x, dy = t.c.y - s.y;   // beside him: turn to face her
  return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
}

let rng = Number(rng_arg) >>> 0;
const next = () => { rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0; return rng / 4294967296; };
let way = 'up';
// A set piece the rewrite does not hold yet, or a wild creature of another kind than the Loika, stands in the way in the reference and not in the rewrite: the walk does not press onto its tile.
let avoided = 0;
function piece_at(x, y) {
  const held = pieces_on ? "f.kind !== 'k' && f.kind !== 'u' && f.kind !== 'q' && f.kind !== 'm' && " : '';   // PIECES=1: the pieces of the stone family are stepped onto like any thing in the way
  const others = steer_round_others ? ` || curLive().cr.some((c) => c.sp !== 0 && c.x === ${x} && c.y === ${y})` : '';
  const found = p.run(`layout(S.exp.patch.key).feats.some((f) => f.x === ${x} && f.y === ${y} && ${held}f.kind !== 'b' && f.kind !== 's')${others}`);
  if (found) avoided += 1;
  return found;
}
// The check button (✓) is pressed only while the reference's label is one of the fruit's ("Pick up the fruit", "Veiled · Call to see", "Hands full") or empty. The acts of a stone, a strike mark, a beat or the
// fruit in the hand ("Put down the fruit", "Offer fruit") are listed in docs/differences.md and DECISIONS.md as not built; the idle acts ("Keep still", "Turn <way>", "Way back") lead toward what the
// place still holds, and the rewrite's lead is known to differ (docs/differences.md), so a press on them costs the one light the other word does not and shifts every press after it (found on the first run: 4 of 6
// replays that differed in state did so from such a press). The words of every press are compared all the same. The labels left out are counted.
const BUILT_LABEL = /^(|Pick up the fruit|Keep still|Face the pod|Turn [a-z-]+|Way back: [a-z-]+|Veiled · Call to see|Hands full)$/;
// The idle words ("Keep still", "Turn <way>") lead toward what the place still holds; in a place with a set piece the rewrite does not hold (a stone, a cup, a tuft, a strike mark) or a warm stone the lead
// points elsewhere (docs/differences.md), and a press would again cost the one light the rewrite's other word does not: there only the labels of the fruit are pressed.
const PIECES_LABEL = /^(Take the charge|Take the dew|Read the strike mark|Pick up the tuft|Press fruit on the stone|Press fruit on the tree|Face the stone|Face the strike mark)/;   // PIECES=1: the labels of the stone family, pressed too
const FRUIT_LABEL = process.env.PUT_DOWN === '1' ? /^(|Pick up the fruit|Veiled · Call to see|Hands full|Put down the fruit)$/ : /^(|Pick up the fruit|Veiled · Call to see|Hands full)$/;   // PUT_DOWN=1: the check button is pressed on "Put down the fruit" too (rewrite-fruit-ground-1)
const left_out = {};
function place_has_unbuilt() {
  if (pieces_on) return p.run(`layout(S.exp.patch.key).feats.some((f) => ['g', 'd', 'n'].includes(f.kind))`);   // PIECES=1: only a cave's pieces are not held
  return p.run(`layout(S.exp.patch.key).feats.some((f) => f.kind !== 'b' && f.kind !== 's') || (S.exp.warm || []).some((e) => e.startsWith(S.exp.patch.key + ':'))`);
}
// REST=1 (rewrite-domain-rules-5): a hold at camp by day is a rest the page runs in timers, a slice each 16 ms with the keys locked. After each key the page's clock is passed until the rest has ended, then the
// look is taken; the walk presses the check button wherever it reads "Keep still · until <part>" (NOTE=<range> already presses it on any "Keep still"). The checker runs the rewrite's slices the same way.
const rest_on = process.env.REST === '1';
function settle_rest() {
  for (let n = 0; n < 40 && p.run('FX.lockUntil > 0'); n++) p.pass(400);
}
// OFFER=1 (rewrite-domain-rules-5): the check button is pressed wherever it reads "Offer fruit": she takes the fruit, or, when she is not at ease, the offer's hold keeps still until she is.
const offer_on = process.env.OFFER === '1';
// WAIT=1 (rewrite-domain-rules-5): the menu's Wait row is pressed on one key in eight (menuWait: at camp by day a rest to the next part, else one wait).
const wait_on = process.env.WAIT === '1';
function next_key(s) {
  if (note_range !== '') return note_key(s);
  if (wait_on && next() < 0.125) return 'wait';
  if (offer_on && s.ok === 'Offer fruit') return 'confirm';
  if (rest_on && String(s.ok).startsWith('Keep still · until')) return 'confirm';
  const r = next();
  if (r < 0.04) return 'call';
  if (r < 0.1) {
    if (FRUIT_LABEL.test(s.ok) || (pieces_on && PIECES_LABEL.test(s.ok))) return 'confirm';
    if (!place_has_unbuilt() && process.env.IDLE_ACTS && BUILT_LABEL.test(s.ok)) return 'confirm';   // IDLE_ACTS=1: the idle acts too, where the place holds nothing unbuilt
    left_out[s.ok] = (left_out[s.ok] || 0) + 1;
    return 'call';
  }
  const dirs = Object.keys(DIRV).filter((d) => {
    const x = s.x + DIRV[d][0], y = s.y + DIRV[d][1];
    if (x >= 0 && y >= 0 && x < s.w && y < s.h) return !piece_at(x, y);
    return cells.has(JSON.parse(p.run(`stepCell(S.exp.pos, ${JSON.stringify(d)})`)));
  });
  way = next() < 0.3 || !dirs.includes(way) ? dirs[Math.floor(next() * dirs.length)] : way;
  return way;
}

const { start, steps } = record_loop(p, count, next_key, look, rest_on ? settle_rest : null);
const doc = { about: 'a step 12 replay recorded on the reference game (commit f901589fb) started from an old save, through its own act()', seed, fog_here: fog_here ? 1 : 0, storm_here: storm_here ? 1 : 0, one_plate: one_plate ? 1 : 0, no_plate: no_plate ? 1 : 0, known: known_on ? 1 : 0, note: note_range, start, presses: steps.length, left_out_checks: left_out, steps };
writeFileSync(out, JSON.stringify(doc));
const last = steps[steps.length - 1];
console.log(JSON.stringify({ out, presses: steps.length, left_the_place_screen: last.phase !== 'patch' ? last.phase : '', spent: last.spent, days: last.days, crossings: last.crossings, calls: last.calls, steps_avoided_onto_a_set_piece: avoided }));
