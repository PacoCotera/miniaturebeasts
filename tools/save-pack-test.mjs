// Tests of the save converter. Run: node tools/save-pack-test.mjs
// Part 1: synthetic old saves (fixtures.mjs), one for each shape the reference's loader or the chain handles, and every refusal. Part 2:
// the real saves of the pack (the owner's 178, 180 and the
// #182 report's, and the 53 bug-report saves), read from disk and never copied into this repo: each must convert, and what the record holds
// is checked against the old save read independently.
// Nothing prints a value of a real save, only counts and field names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { save_convert } from '../src/convert/convert.mjs';
import { codec_write, codec_read } from '../src/store/save/codec.mjs';
import { pages_new } from '../src/store/save/record-pages.mjs';
import { chain_check, chain_run, step_8_to_10 } from '../src/convert/chain.mjs';
import { DROPPED } from '../src/convert/dropped.mjs';
import { ST_WORDS } from '../src/data/creatures.mjs';
import { BOOK_MAX, BOOK_PRINTS, BOOK_MET, BOOK_FED } from '../src/data/log.mjs';
import { ID_MAX } from '../src/data/night.mjs';
import { DAY_PLAYED, DAY_LOST, DAY_MISSED } from '../src/data/habit.mjs';
import { HINT_REED, HINT_SHORE, HINT_SWEEP, HINT_GROVE, HINT_OUTCROP, HINT_BED } from '../src/data/diet.mjs';
import { WORD_PRINTS_WHEN as PRINTS_WHEN, WORD_PRINTS_WHEN_YDAY as PRINTS_WHEN_YDAY } from '../src/data/prints-words.mjs';
import { fix_v10_idle, fix_v10_afoot, fix_v10_old_seen, fix_v10_sparse, fix_v8_flat } from './rigs/convert-fixtures.mjs';
import {
  SAVE_OK, SAVE_ERR_BROKEN, SAVE_ERR_NEWER, SAVE_ERR_RESET, SAVE_ERR_SIZE, SAVE_ERR_FIELD, SAVE_ERR_NOWORLD, ROWS_MAX, CR_MAX, FACE_LEFT,
  CARRY_FRUIT, AFOOT_YES
} from '../src/data/save-limits.mjs';

const NOW = Date.UTC(2026, 11, 1);
const conv = (o) => save_convert(o, NOW);
const row_at = (rec, cell, y) => {
  for (let i = 0; i < rec.tile_count; i++) if (rec.tile_cell[i] === cell) return rec.tile_rows[i * ROWS_MAX + y]; return -1;
};
const unlisted = (out) => out.dropped.filter((d) => !d.listed).map((d) => d.field);

// ---- part 1: synthetic saves ----

test('a v10 save between expeditions converts, with its seen rows and cell flags', () => {
  const out = conv(fix_v10_idle());
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.equal(r.seed, 12345);
  assert.equal(r.cr_count, 40);
  assert.equal(r.rev[100], 1);
  assert.equal(r.rev[101], 1);
  assert.equal(r.been[100], 1);
  assert.equal(r.walked[100], 1);
  assert.equal(r.into[100], 1);
  assert.equal(r.tile_count, 1);
  assert.equal(row_at(r, 100, 3), 0b1011);
  assert.equal(row_at(r, 100, 27), 4294967295);
  assert.equal(r.exp_on, 0); assert.equal(r.afoot, 0);
  assert.deepEqual(unlisted(out), []);
});

test('a v10 save on foot: tile, facing, hand, creature tokens, fruit on the ground, the bush emptied', () => {
  const out = conv(fix_v10_afoot());
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.equal(r.afoot, AFOOT_YES);
  assert.equal(r.exp_cell, 100);
  assert.equal(r.exp_x, 7);
  assert.equal(r.exp_y, 9);
  assert.equal(r.exp_facing, FACE_LEFT);
  assert.equal(r.exp_carry, CARRY_FRUIT); assert.equal(r.exp_hold, 2); assert.equal(r.exp_shield, 3); assert.equal(r.exp_smax, 4);
  assert.equal(r.cargo_d, 1); assert.equal(r.cargo_e, 2); assert.equal(r.cargo_s, 3);
  assert.equal(r.reach_count, 3); assert.equal(r.pl_exp_in.reduce((a, b) => a + b, 0), 1); assert.equal(r.pl_exp_in[100], 1);
  assert.equal(r.lc_count, 1);
  assert.equal(r.lc_cell[0], 100);
  assert.equal(r.lc_id[0], 5);
  assert.equal(r.lc_x[0], 3);
  assert.equal(r.lc_y[0], 4);
  assert.equal(r.fr_count, 2); assert.equal(r.fr_put[0], 1); assert.equal(r.fr_put[1], 0);
  assert.equal(r.bare_count, 1);
  assert.equal(r.bare_cell[0], 100);
  assert.equal(r.bare_kind[0], 'b'.charCodeAt(0));
  assert.equal(r.bare_n[0], 3);
  assert.deepEqual(unlisted(out), []);
  const names = out.dropped.map((d) => d.field);
  assert.ok(!names.includes('exp.live{}.cr[].st')); assert.ok(names.includes('cells{}{}.took'));
  assert.ok(!names.includes('cells{}{}.ch'));   // ch is carried (pc_ch) since format 9
  assert.equal(r.lc_live[100], 1); assert.equal(r.lc_live[99], 0);
  assert.equal(r.lc_st[0], 0);
  assert.equal(r.lc_t[0], 2);
  assert.equal(r.lc_hide[0], 0);
  assert.equal(r.lc_face[0], 1);
  assert.equal(r.lc_gone[0], 0);
});

test(
  'a creature token keeps what she is doing, her timer, hiding, facing and bolt; a place with a live entry is marked even with no creature',
  () => {
  const old = fix_v10_afoot();
  old.exp.live['100'].cr = [
    { id: 5, sp: 0, x: 3, y: 4, st: 'approach', t: 3, hide: 2, face: -1, gone: { t: null, night: 3 } },
    { id: 6, sp: 0, x: 5, y: 5, st: 'flee', face: 1, gone: null }
  ];
  old.exp.live['101'] = { key: '101', cr: [], fr: [], fid: 1 };
  const out = conv(old);
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.equal(r.lc_count, 2);
  assert.equal(r.lc_st[0], ST_WORDS.indexOf('approach'));
  assert.equal(r.lc_t[0], 3);
  assert.equal(r.lc_hide[0], 2);
  assert.equal(r.lc_face[0], -1);
  assert.equal(r.lc_gone[0], 1);
  assert.equal(r.lc_st[1], ST_WORDS.indexOf('flee'));
  assert.equal(r.lc_t[1], 0);
  assert.equal(r.lc_hide[1], 0);
  assert.equal(r.lc_face[1], 1);
  assert.equal(r.lc_gone[1], 0);
  assert.equal(r.lc_live[100], 1); assert.equal(r.lc_live[101], 1); assert.equal(r.lc_live[102], 0);
  const names = out.dropped.map((d) => d.field);
  for (const f of ['st', 't', 'hide', 'face', 'gone']) assert.ok(!names.includes('exp.live{}.cr[].' + f));
});

test('a creature\'s state word the rewrite has no code for is idle and counted as left out', () => {
  const old = fix_v10_afoot();
  old.exp.live['100'].cr = [{ id: 5, sp: 0, x: 3, y: 4, st: 'sing', t: 0 }];
  const out = conv(old);
  assert.equal(out.err, SAVE_OK);
  assert.equal(out.record.lc_st[0], 0);
  assert.ok(out.dropped.some((d) => d.field.startsWith('exp.live{}.cr[].st')));
});

test('a creature\'s b is kept in whole hundredths; a finer value is refused, never rounded', () => {
  const out = conv(fix_v10_idle());
  assert.equal(out.record.cr_b[1], 13);
  const bad = fix_v10_idle(); bad.regions[0].map.cr[0].b = 0.123;
  assert.equal(conv(bad).err, SAVE_ERR_FIELD);
});

test('an older v10 save with revealed, visited, called, veil and veilPre folds them into the rows, and the with slot into carried', () => {
  const out = conv(fix_v10_old_seen());
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.equal(r.rev[7], 1);
  assert.equal(r.rev[8], 1);
  assert.equal(r.been[7], 1);
  assert.equal(r.walked[7], 1);
  assert.equal(r.into[7], 1);
  assert.equal(r.into[8], 1);
  assert.equal(row_at(r, 7, 0), 1 | 16);
  assert.equal(row_at(r, 7, 1), 2);
  assert.equal(row_at(r, 7, 2), 4);
  assert.equal(row_at(r, 7, 3), 32);
  assert.equal(row_at(r, 8, 0), 8);
  assert.equal(r.carried_count, 1); assert.equal(r.carried_id[0], 3); assert.equal(r.lead_id, 3);
  assert.equal(r.mibi_count, 1); assert.equal(r.mibi_name[0], 'Mibi'); assert.equal(r.mibi_bonded[0], 1);
  assert.deepEqual(unlisted(out), []);
  const names = out.dropped.map((d) => d.field);
  assert.ok(names.includes('mibis[].mem')); assert.ok(!names.includes('veilPre')); assert.ok(!names.includes('with'));
});

test('a v10 save that lacks fields is filled as the loader fills it, nextId counted from the ids it holds', () => {
  const out = conv(fix_v10_sparse());
  assert.equal(out.err, SAVE_OK);
  assert.equal(out.record.next_id, 13);
  assert.equal(out.record.day_spent, 0);
  assert.equal(out.record.found_count, 0);
  assert.deepEqual(unlisted(out), []);
});

test('a flat v8 save goes through the v8 step: one region g1, the seen rows folded, began from the earliest real time', () => {
  const out = conv(fix_v8_flat());
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.equal(r.seed, 777); assert.equal(r.region_gen, 7); assert.equal(r.region_slot_x, 2);
  assert.equal(r.cr_count, 5); assert.equal(r.began, 1790000500000);
  assert.equal(r.rev[50], 1); assert.equal(row_at(r, 50, 0), 1); assert.equal(row_at(r, 50, 1), 3);
  const flat = fix_v8_flat(); delete flat.mibis[0].since;
  assert.equal(step_8_to_10(flat, NOW).began, NOW);
  assert.deepEqual(unlisted(out), []);
});

test('versions the reference does not play: reset (7, 9), newer (11, a newer land, a newer biome), broken, Station only', () => {
  const v9 = fix_v10_idle(); v9.v = 9;
  const v7 = fix_v10_idle(); v7.v = 7;
  const v11 = fix_v10_idle(); v11.v = 11;
  const g6 = fix_v10_idle(); g6.regions[0].gen = 6;
  const b4 = fix_v10_idle(); b4.biomeV = 4;
  const v6 = fix_v10_idle(); v6.v = 6;
  const nov = fix_v10_idle(); delete nov.v;
  const none = fix_v10_idle(); none.regions = [];
  const nomap = fix_v10_idle(); delete nomap.regions[0].map;
  const flat1 = fix_v8_flat(); delete flat1.gen;
  const station = { v: 10, wid: 'wx', st: { wid: 'wx' } };
  assert.equal(conv(v9).err, SAVE_ERR_RESET); assert.equal(conv(v7).err, SAVE_ERR_RESET);
  assert.equal(conv(v11).err, SAVE_ERR_NEWER);
  assert.equal(conv(g6).err, SAVE_ERR_NEWER);
  assert.equal(conv(b4).err, SAVE_ERR_NEWER);
  assert.equal(conv(flat1).err, SAVE_ERR_NEWER);
  assert.equal(conv(v6).err, SAVE_ERR_BROKEN);
  assert.equal(conv(nov).err, SAVE_ERR_BROKEN);
  assert.equal(conv(none).err, SAVE_ERR_BROKEN);
  assert.equal(conv(nomap).err, SAVE_ERR_BROKEN);
  assert.equal(conv(station).err, SAVE_ERR_NOWORLD);
  for (const x of [null, undefined, 7, 'text', [], [1]]) assert.equal(chain_check(x), SAVE_ERR_BROKEN);
  assert.equal(conv(v9).record, null);
});

test('a list over its maximum is refused, and a wrong kind of field is refused', () => {
  const big = fix_v10_idle();
  big.regions[0].map.cr = new Array(CR_MAX + 1).fill(0).map((_, i) => ({ id: i + 1, sp: 0, c: 1, cv: 0, b: 0, s: 0 }));
  assert.equal(conv(big).err, SAVE_ERR_SIZE);
  const carry = fix_v10_afoot(); carry.exp.carry = 'stone';
  assert.equal(conv(carry).err, SAVE_ERR_FIELD);
  const cell = fix_v10_idle(); cell.regions[0].map.cr[0].c = 999;
  assert.equal(conv(cell).err, SAVE_ERR_FIELD);
  const row = fix_v10_idle(); row.regions[0].map.seen.tile['100'] = new Array(ROWS_MAX + 1).fill(0);
  assert.equal(conv(row).err, SAVE_ERR_SIZE);
  const found = fix_v10_idle(); found.found = [5];
  assert.equal(conv(found).err, SAVE_ERR_FIELD);
  const seed = fix_v10_idle(); seed.regions[0].seed = 1;
  assert.equal(conv(seed).err, SAVE_ERR_BROKEN);
});

test('a second region and a key that is not a place cell are dropped and counted, not lost', () => {
  const s = fix_v10_idle();
  s.regions.push({ ...s.regions[0], id: 'g2', n: 2, map: { ...s.regions[0].map } });
  s.regions[0].map.seen.tile.c3 = [1];
  const out = conv(s);
  assert.equal(out.err, SAVE_OK);
  const d = out.dropped.find((x) => x.field === 'regions[2..]');
  assert.equal(d.count, 1);
  assert.ok(out.dropped.some((x) => x.field === 'seen.tile{} (a key that is not a place cell)'));
});

test('a field the converter has never met comes back with listed 0, so it cannot be lost silently', () => {
  const s = fix_v10_afoot();
  s.newThing = { a: 1 }; s.exp.newExp = [1, 2]; s.regions[0].map.newMap = 1;
  const names = unlisted(conv(s));
  assert.deepEqual(names.sort(), ['exp.newExp', 'newThing', 'regions[].map.newMap']);
});

test('the converter never changes the old save, and the same save gives the same record', () => {
  for (const make of [fix_v10_idle, fix_v10_afoot, fix_v10_old_seen, fix_v10_sparse, fix_v8_flat]) {
    const s = make(), before = JSON.stringify(s);
    const a = conv(s), b = conv(s);
    assert.equal(JSON.stringify(s), before);
    assert.deepEqual(a.record, b.record);
    assert.deepEqual(a.dropped, b.dropped);
  }
});

test('the chain steps are one function each and the whole chain is idempotent on a save it has already run', () => {
  const once = chain_run(fix_v10_old_seen(), NOW);
  assert.equal(once.err, SAVE_OK);
  const twice = chain_run(once.save, NOW);
  assert.deepEqual(twice.save, once.save);
});

test('every row of the dropped table is a field path with a step number and a reason', () => {
  const seen = new Set();
  for (const [field, step, why] of DROPPED) {
    assert.ok(typeof field === 'string' && field.length > 0);
    assert.ok(Number.isInteger(step) && step >= 0 && step <= 12);
    assert.ok(typeof why === 'string' && why.length > 8);
    assert.ok(!seen.has(field), 'duplicate row ' + field); seen.add(field);
  }
});

// ---- part 2: the real saves of the pack ----

const PACK = process.env.MB_SAVES || '/home/mb/mb/miniaturebeasts-internal/handover-pack-1/saves';
const REAL = [];
if (existsSync(PACK)) {
  for (const n of ['178', '180']) REAL.push({ name: 'owner ' + n, file: PACK + '/owner-178-180/' + n + '.save' });
  for (const d of readdirSync(PACK + '/bug-reports').sort())
    REAL.push({ name: 'report ' + d, file: PACK + '/bug-reports/' + d + '/replay.save' });
}

// Fields read independently of the converter: the old save's own numbers.
function independent(old) {
  const m = old.regions[0].map, rows = {};
  const add = (src) => {
    for (const k of Object.keys(src || {}))
      if (/^[0-9]+$/.test(k) && +k < 320) {
        rows[k] = rows[k] || []; src[k].forEach((v, y) => { rows[k][y] = ((rows[k][y] || 0) | v) >>> 0; });
      }
  };
  add(m.seen ? m.seen.tile : null); add(m.veil); add(old.veilPre);
  let bare = 0;
  for (const c of Object.values(m.cells || {})) for (const f of Object.values(c)) if (f && f.bare) bare++;
  let live = 0, fr = 0;
  for (const l of Object.values((old.exp && old.exp.live) || {})) { live += (l.cr || []).length; fr += (l.fr || []).length; }
  return { rows, bare, live, fr };
}

// veilPre is folded into the seen rows by the chain
const KNOWN_TOP = new Set(
  [
    'v', 'seed', 'began', 'turn', 'expN', 'tier', 'deepRead', 'totalActions', 'nextId', 'realmRev', 'biomeV', 'shield', 'walkTurn',
    'probeSeen', 'carrySeen', 'lead', 'known', 'found', 'met', 'carried', 'mibis', 'day', 'exp', 'regions', 'veilPre', 'named', 'metIds',
    'habits', 'dockSeen', 'retSeen', 'carryRefused', 'bay', 'trips', 'hold', 'book', 'pages', 'seenAt'
  ]
);

test('the pack\'s saves are there (the real-save tests below read them from disk)', () => {
  assert.ok(REAL.length >= 3, 'the pack\'s saves were not found at ' + PACK + ' (set MB_SAVES)');
});

for (const real of REAL) {
  test('real save converts: ' + real.name, () => {
    const text = readFileSync(real.file, 'utf8');
    const old = JSON.parse(text);
    const out = conv(old);
    assert.equal(out.err, SAVE_OK, 'err ' + out.err);
    assert.equal(JSON.stringify(old), JSON.stringify(JSON.parse(text)), 'the old save was changed');
    assert.deepEqual(unlisted(out), [], 'fields with no row in dropped.mjs');
    const r = out.record, ind = independent(old), m = old.regions[0].map;
    assert.equal(r.seed, old.seed);
    assert.equal(r.cr_count, m.cr.length);
    assert.equal(r.bare_count, ind.bare);
    assert.equal(r.lc_count, ind.live);
    assert.equal(r.fr_count, ind.fr);
    for (let i = 0; i < m.cr.length; i++) {
      assert.equal(r.cr_id[i], m.cr[i].id); assert.equal(r.cr_cell[i], m.cr[i].c); assert.equal(r.cr_b[i], Math.round(m.cr[i].b * 100));
    }
    assert.equal(r.tile_count, Object.keys(ind.rows).length);
    for (const k of Object.keys(ind.rows)) for (let y = 0; y < ind.rows[k].length; y++) assert.equal(row_at(r, +k, y), ind.rows[k][y]);
    const revs = m.seen ? m.seen.rev : m.revealed;
    assert.equal(r.rev.reduce((a, b) => a + b, 0), revs.reduce((a, b) => a + b, 0));
    if (old.exp && old.exp.patch) {
      assert.equal(r.exp_x, old.exp.patch.x); assert.equal(r.exp_y, old.exp.patch.y); assert.equal(r.exp_cell, +old.exp.patch.key);
    }
    assert.equal(r.afoot, old.exp && old.phase === 'patch' ? 1 : 0);
    // The stock (rewrite-d1-pods-1), counted from the old save itself: the pods lying with a tile on view (a hidden one is kept, flagged
    // pl_pod_hid), the case's pods and samples, the Bay's crates and their pods, the last trips.
    const lying = (m.pods || []).filter((p) => p.x >= 0 && p.y >= 0 && /^[0-9]+$/.test(String(p.k))).length;
    assert.equal(r.pl_pod_n.reduce((a, b) => a + b, 0), lying);
    const cargo = old.exp ? old.exp.cargo : old.hold;
    assert.equal(r.hold_pod_n, cargo ? (cargo.pods || []).length : 0);
    assert.equal(r.hold_sample_n, cargo ? (cargo.samples || []).length : 0);
    assert.equal(r.bay_n, (old.bay || []).length);
    for (let c = 0; c < r.bay_n; c++) {
      assert.equal(r.bay_pod_n[c], old.bay[c].pods.length);
      assert.equal(r.bay_sample_n[c], (old.bay[c].samples || []).length);
      assert.equal(r.bay_num[c], old.bay[c].n);
    }
    assert.equal(r.trip_count, Math.min((old.trips || []).length, 8));
    for (const k of Object.keys(old))
      if (!KNOWN_TOP.has(k))
        assert.ok(out.dropped.some((d) => d.field === k), 'top-level field ' + k + ' is neither converted nor dropped');
    assert.deepEqual(conv(old).record, r);
  });
}

// The Log's rows, her met rows and her last sightings (format 17), counted from the old save itself with the words written out here, not
// through the converter's tables.
const PLACES = ['meadow', 'pond edge', 'rock field', 'wood', 'ford', 'cliff'];
const PARTS = ['dawn', 'morning', 'midday', 'afternoon', 'dusk', 'night'];
// The time a prints row's sentence says, as book_when codes it: the part + 1, six more for yesterday's; 0 for none of the game's.
function WHEN_SAID(row) {
  const said = (w) => row.text.endsWith(' was here ' + w + '.');
  const today = PRINTS_WHEN.findIndex(said);
  if (today >= 0) return today + 1;
  const yday = PRINTS_WHEN_YDAY.findIndex(said);
  return yday >= 0 ? yday + 7 : 0;
}
const KIND_CODE = { met: BOOK_MET, fed: BOOK_FED, prints: BOOK_PRINTS };
const has_words = (r) => KIND_CODE[r.kind] !== undefined && PLACES.includes(r.place) && PARTS.includes(r.part)
  && (r.kind !== 'prints' || WHEN_SAID(r) > 0);
const logged = (old) => (old.book || []).filter(has_words);
const HAUNT_OF = { reed: HINT_REED, shore: HINT_SHORE, sweep: HINT_SWEEP, grove: HINT_GROVE, outcrop: HINT_OUTCROP };
let pages_ok = 0;
let sightings = 0;
let tracked = 0;
for (const real of REAL) {
  test('real save keeps its Log, her met rows, where she keeps and last sightings: ' + real.name, () => {
    const old = JSON.parse(readFileSync(real.file, 'utf8'));
    const r = conv(old).record;
    const all = logged(old);
    const rows = all.slice(Math.max(0, all.length - BOOK_MAX));   // the Log keeps its newest rows
    assert.equal(r.book_n, rows.length);
    rows.forEach((row, i) => {
      assert.deepEqual([r.book_day[i], r.book_turn[i], r.book_who[i]], [row.d, row.t || 0, row.id]);
      assert.equal(r.book_kind[i], KIND_CODE[row.kind]);
      assert.equal(r.book_when[i], row.kind === 'prints' ? WHEN_SAID(row) : 0);
      assert.equal(PLACES[r.book_land[i]], row.place);
      assert.equal(PARTS[r.book_part[i]], row.part);
    });
    for (const id of Object.keys(old.pages || {})) {
      const met = old.pages[id].met || all.find((row) => row.kind === 'met' && String(row.id) === id);
      if (!met) { assert.equal(r.her_day[+id], 0); continue; }
      assert.deepEqual(
        [r.her_day[+id], r.her_turn[+id], PLACES[r.her_land[+id]], PARTS[r.her_part[+id]]], [met.d, met.t || 0, met.place, met.part]
      );
    }
    for (const id of Object.keys(old.pages || {})) {
      PARTS.forEach((part, p) => {
        const q = old.pages[id][part], at = +id * PARTS.length + p;
        const kind = q ? (q.bed === 1 ? HINT_BED : HAUNT_OF[q.k]) : undefined;
        const want = kind === undefined ? [0, 0, 0] : [kind, q.x, q.y];
        assert.deepEqual([r.her_keep_k[at], r.her_keep_x[at], r.her_keep_y[at]], want, 'keeps ' + id + ' ' + part);
      });
    }
    const seen = Object.keys(old.seenAt || {});
    assert.equal(r.seen_cell.filter((c) => c >= 0).length, seen.length);
    for (const id of seen) {
      assert.deepEqual([r.seen_cell[+id], r.seen_turn[+id]], [+old.seenAt[id].k, old.seenAt[id].t]);
      assert.equal(r.seen_tile[+id], old.seenAt[id].y * 256 + old.seenAt[id].x, 'sighting tile ' + id);
    }
    sightings += seen.length;
    const signs = old.regions[0].map.signs || {};
    const read = Object.keys(signs).filter((key) => signs[key].tr.length > 0);
    assert.equal(r.pl_tracks.filter((kinds) => kinds !== 0).length, read.length);
    for (const key of read) {
      assert.equal(r.pl_tracks[+key], signs[key].tr.reduce((kinds, sp) => kinds | (1 << sp), 0), 'tracks of ' + key);
      assert.equal(r.pl_tracks_turn[+key], signs[key].t, 'turn of tracks of ' + key);
    }
    tracked += read.length;
    pages_ok += 1;
  });
}

// The step of format 16 to 17 on each real save: the converted record, written as the text a format 16 game wrote (none of the new
// fields), reads back as format 17 with the same record and the new fields at
// their start values; and written whole as format 17 it reads back the same.
let migrated_ok = 0;
for (const real of REAL) {
  test('real save: a format 16 text reads as 17 and a format 17 text round-trips: ' + real.name, () => {
    const rec = conv(JSON.parse(readFileSync(real.file, 'utf8'))).record;
    const text_17 = codec_write(rec);
    const back_17 = codec_read(text_17);
    assert.equal(back_17.err, SAVE_OK);
    assert.deepEqual(back_17.record, rec);
    const doc = JSON.parse(text_17);
    for (const k of Object.keys(pages_new())) delete doc[k];
    doc.format = 16;
    const back_16 = codec_read(JSON.stringify(doc));
    assert.equal(back_16.err, SAVE_OK);
    assert.deepEqual(back_16.record, { ...rec, ...pages_new() });
    migrated_ok += 1;
  });
}

// The fields every creature standing in a place holds (record-others.mjs), on each real save: the converter carries what the old save's
// token holds, whatever the kind, and the text the record is written as reads back to the same record.
let others_ok = 0;
let others_tokens = 0;
let others_not_loika = 0;
for (const real of REAL) {
  test('real save: the tokens\' bold, ready, go, fl, fid, wet, visit and edgeIn are carried and read back equal: ' + real.name, () => {
    const old = JSON.parse(readFileSync(real.file, 'utf8'));
    const rec = conv(old).record;
    const tokens = [];
    const live = old.exp ? old.exp.live : {};   // a save with no expedition has none
    for (const cell of Object.keys(live)) for (const token of live[cell].cr || []) tokens.push(token);
    assert.equal(rec.lc_count, tokens.length);
    tokens.forEach((token, at) => {
      assert.equal(rec.lc_bold[at], Math.round(token.b * 100), 'b');
      assert.equal(rec.lc_ready[at], token.ready ? 1 : 0, 'ready');
      assert.equal(rec.lc_go[at], token.go ? 1 : 0, 'go');
      assert.equal(rec.lc_fl[at], token.fl === null || token.fl === undefined ? -1 : token.fl, 'fl');
      assert.equal(rec.lc_fid[at], token.fid === undefined ? 0 : token.fid, 'fid');
      assert.equal(rec.lc_wet[at], token.wet ? 1 : 0, 'wet');
      assert.equal(rec.lc_edge_in[at], token.edgeIn ? 1 : 0, 'edgeIn');
      assert.equal(rec.lc_visitor[at], token.visitor > 0 ? token.visitor : -1, 'visitor');
      assert.deepEqual([rec.lc_visit_id[at], rec.lc_visit_until[at]], token.visit ? [token.visit.id, token.visit.until] : [-1, 0], 'visit');
      others_tokens += 1;
      if (token.sp !== 0) others_not_loika += 1;
    });
    assert.deepEqual(codec_read(codec_write(rec)).record, rec);
    others_ok += 1;
  });
}

// The day's shake record (format 23, night_shake): each `<id>:shake` key of the old save's day.hab, read here by its own pattern, is the
// record's byte of that Loika; no other Loika has one, and the sleep record is its own.
let shake_ok = 0;
let shake_keys = 0;
const DAY_OF = { played: DAY_PLAYED, lost: DAY_LOST, missed: DAY_MISSED };
const day_bytes = (hab, name) => Uint8Array.from({ length: ID_MAX }, (none, id) => DAY_OF[hab[id + ':' + name]] || 0);
for (const real of REAL) {
  test('real save: the day\'s shake keys are carried as night_shake, apart from the sleep record: ' + real.name, () => {
    const old = JSON.parse(readFileSync(real.file, 'utf8'));
    const rec = conv(old).record;
    const hab = (old.day && old.day.hab) || {};
    assert.deepEqual(rec.night_shake, day_bytes(hab, 'shake'));
    assert.deepEqual(rec.night_sleep, day_bytes(hab, 'sleep'));
    shake_keys += rec.night_shake.filter((state) => state !== 0).length;
    shake_ok += 1;
  });
}

// The day's calm window of each named Loika (night_calm_win): the keys cw:<id> and cwc:<id> of the old save's day.hab, read independently
// of the converter, and the text the record is written as reads back to the same record.
let calm_ok = 0;
const CALM_STATE = { drawn: 1, busy: 2, none: 3, off: 4 };
for (const real of REAL) {
  test('real save: the day\'s calm window keys cw: and cwc: are carried and read back equal: ' + real.name, () => {
    const old = JSON.parse(readFileSync(real.file, 'utf8'));
    const rec = conv(old).record;
    const want = new Uint8Array(rec.night_calm_win.length);
    for (const [key, value] of Object.entries(old.day && old.day.hab ? old.day.hab : {})) {
      const match = /^(cw|cwc):([0-9]+)$/.exec(key);
      if (!match || !value || +match[2] >= want.length) continue;
      want[+match[2]] |= match[1] === 'cwc' ? 8 : CALM_STATE[value];
    }
    assert.deepEqual(rec.night_calm_win, want);
    assert.deepEqual(codec_read(codec_write(rec)).record, rec);
    calm_ok += 1;
  });
}

test('every real save kept its pages fields and migrated: N of N', () => {
  assert.equal(shake_ok, REAL.length);
  console.log('real saves with the day\'s calm window kept: ' + calm_ok + ' of ' + REAL.length);
  assert.equal(calm_ok, REAL.length);
  console.log(
    'real saves with the day\'s shake record carried: ' + shake_ok + ' of ' + REAL.length + ' (' + shake_keys + ' shake keys); ' +
    'with their Log, her pages and last sightings kept: ' + pages_ok + ' of ' + REAL.length +
      '; 16 to 17 migrated and 17 round-tripped: ' + migrated_ok + ' of ' + REAL.length +
      '; tokens carried whole: ' + others_tokens + ' (' + others_not_loika + ' of a kind that is not the Loika) in ' + others_ok +
      ' of ' + REAL.length + ' saves; sightings with a tile: ' + sightings + '; places with tracks: ' + tracked
  );
  assert.equal(others_ok, REAL.length);
  assert.equal(pages_ok, REAL.length);
  assert.equal(migrated_ok, REAL.length);
});
