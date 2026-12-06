// Records the step 9e replay on the pin's own play page (the Companion and the Station together, run by parity/ref-play-lib.mjs): loop-playthrough-8's path at the pin, pressed key by key. A slab's pod is taken (the
// journey of parity/replays/end-s1-c196-journey-pod.json), the light is put to the afternoon, fruit is picked and fed to a named Loika, night falls, she is taken up, her facts and the reach are read, the
// expedition is ended by the menu (the tally, the crate sealed), the Companion is Docked (the Station takes the crate), the crate is opened, the Companion is lifted and set out again.
// What it keeps: every press (its key, the place, the tile, the light, who is named and fed, the pods lying and in the case, every creature's tile: the same record step 6 keeps), and for the nine lines of the walkthrough
// (section 6 of the step-9 brief) the facts to be compared; from line 6 on the Companion's stored save (its bay) and the Station's part of it (`st`).
// usage: node parity/record-ref-9e.mjs <out.json> [--hatch]      (needs .scratch/refx and .scratch/refplay: parity/ref-unpack.sh, tools/stage-station.sh, parity/ref-play-tree.sh)
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ref_open, ref_key, ref_fixture } from './ref-play-lib.mjs';
import { layout_read, pick_fruit, feed, take_up, shuttle_until } from './ref-9e-moves.mjs';
import { ref_lines } from './ref-9e-lines.mjs';

const out = process.argv[2];
if (!out) throw new Error('usage: node parity/record-ref-9e.mjs <out.json>');
const HERE = dirname(fileURLToPath(import.meta.url));
const SEED = 1, CELL = 196, LOIKA = 94, AFTERNOON = 440, NIGHT_AT = 555;
const journey = JSON.parse(readFileSync(join(HERE, 'replays/end-s1-c196-journey-pod.json'), 'utf8')).keys;

// what one press leaves, read in the Companion's page (no outside names)
function look_page(a, w) {
  const m = w.__mb, S = m.S, P = S.exp && S.exp.patch, ex = S.exp, lay = P ? m.curLay() : null, L = P ? m.lineFor() : null;
  const pod = (q) => ({ id: q.id, x: q.x, y: q.y, how: q.how, g: q.g, loika: q.loika == null ? -1 : Number(q.loika), bx: q.bx == null ? -1 : q.bx, by: q.by == null ? -1 : q.by });
  return { phase: S.phase, place: P ? P.key : null, x: P ? P.x : -1, y: P ? P.y : -1, dir: P ? P.dir : '', pos: ex ? ex.pos : -1, spent: S.day.spent, days: ex ? ex.nights || 0 : 0, turn: S.turn, expN: S.expN,
    msg: m.FX.msg || '', label: L ? String(Array.isArray(L.ok) ? L.ok[0] : L.ok || '') : '',
    named: Object.keys(S.named || {}).sort((p, q) => p - q), fed: Object.keys(S.day.hab || {}).filter((k) => k.startsWith('fed:')).map((k) => k.slice(4)).sort((p, q) => p - q),
    pods: P ? S.pods.filter((q) => q.k === P.key).map(pod) : [],
    cargo: ex ? ex.cargo.pods.map((q) => ({ id: q.id, how: q.how || 'ground', g: q.g, gs: q.gs, k: q.k || null, d: q.got ? q.got.d : null, loika: q.loika == null ? -1 : Number(q.loika), nm: q.nm || null, bx: q.bx == null ? -1 : q.bx, by: q.by == null ? -1 : q.by })) : [],
    mats: ex ? [ex.cargo.e | 0, ex.cargo.d | 0, ex.cargo.s | 0] : [0, 0, 0], bay: S.bay.length,
    cr: P ? m.curLive().cr.map((c) => ({ id: c.id, x: c.x, y: c.y, st: c.st, hide: c.hide | 0, face: c.face })) : [],
    menu: !!(S.ui && S.ui.menu), w: lay ? lay.w : 0 };
}

const ref = await ref_open(SEED);
const doc = { about: 'the step 9e replay recorded on the pin\'s play page (commit f901589fb): slab pod, feed her, night and take her up, her facts, the reach, End, Dock, the crate opened, Lift, Expedition 2', seed: SEED, cell: CELL, loika: LOIKA, steps: [], lines: {}, errors: [] };
const rec = { now: null, async press(key, extra = {}) { await ref_key(ref, key); rec.now = await ref.mb(look_page); doc.steps.push({ key, ...extra, ...rec.now }); return rec.now; } };
const mark = (n, facts) => { doc.lines[n] = { after: doc.steps.length, ...facts }; console.log('line ' + n + ' after press ' + doc.steps.length); };
let failed = 0;
try {
  await ref_fixture(ref, CELL, [LOIKA]);
  rec.now = await ref.mb(look_page);
  doc.start = rec.now;   // the creatures' tiles and the light before the first press: the player stands them
  for (const k of journey) await rec.press(k);
  const lines = ref_lines(ref, rec);
  mark(1, await lines.hold());
  await ref.mb((a, w) => { w.__mb.S.day.spent = a; }, AFTERNOON);   // the afternoon: the step 6 fixture's start (a poke of the page, told to the player as an op)
  doc.steps.push({ op: 'spent', to: AFTERNOON });
  rec.now = await ref.mb(look_page);
  const lay = await layout_read(ref);
  await pick_fruit(rec, lay);
  await feed(rec, lay, LOIKA);
  mark(2, await lines.fed());
  await shuttle_until(rec, (s) => s.spent >= NIGHT_AT);
  await take_up(rec, lay, LOIKA);
  mark(3, await lines.hold());
  mark(4, await lines.page(LOIKA));
  await rec.press('back');   // the menu opens: it holds the reach's line
  mark(5, await lines.reach());
  await lines.end();
  mark(6, await lines.crate());
  doc.steps.push({ op: 'dock' });   // the page's Dock key; the player does the same
  mark(7, await lines.dock());
  doc.steps.push({ op: 'open' });   // the Station's own openBay
  mark(8, await lines.open());
  if (process.argv.includes('--hatch')) {   // the second replay: the Station hatches the pod and asks to take her along; Lift and Dock again
    doc.about = 'the step 9e second replay (hatch, the mibi and req messages) recorded on the pin\'s play page (commit f901589fb): the first replay to line 8, then the Station hatches the slab pod, asks to take her along, and the Companion is lifted and docked again';
    doc.steps.push({ op: 'hatch' });
    mark(10, await lines.hatch());
    doc.steps.push({ op: 'lift' }, { op: 'dock' });
    mark(11, await lines.redock());
  } else {
    doc.steps.push({ op: 'lift' });   // the Dock key again, then the Companion's ✓ until it is out on Expedition 2
    mark(9, await lines.lift());
  }
} catch (e) { failed = 1; doc.errors.push(String(e.stack || e).slice(0, 600)); console.error(e); }
doc.errors.push(...ref.errors);
writeFileSync(out, JSON.stringify(doc));
console.log(JSON.stringify({ out, presses: doc.steps.length, lines: Object.keys(doc.lines).join(','), errors: doc.errors.length }));
await ref.close();
process.exit(failed);
