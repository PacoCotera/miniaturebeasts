// The map's strikes beside the reference's own code (rewrite-weather-strikes-2, item 6a): for each of the 48 playtest seeds, each of its start places as the anchor, expedition 1 and 2, and three paths of
// 400 actions on the map under the band (stay on the anchor's cell; follow the band's centre; sweep across the map and back), the reference's lines of `advance` that the strikes read and make
// (index.html:1743-1781: the stray's landing and the pass's reset, the band and the bank, the stray's roll) and `mapStrikeTick` (:1879-1892), `strayHit`, `strayMiss` and `shieldHit` (:1856-1877), ported
// here word for word over the reference's own hash, makeRng, stormFor and tuning, play beside rules/day.mjs day_spend, rules/strike.mjs strike_tick_map and strike_roll. After every action they must be
// equal: the stray's aimed cell and the action it lands at, the map's warned strike and its action, the pass's flag, the action of the last hit, the plates, the hits, the cells marked and the cells lit.
// Output: one JSON line with counts and the first difference (a scenario and a field); exit 1 when anything differs.
// usage: node parity/check-strikes.mjs [<reference tree: default .scratch/refx>]
import { readFileSync, readdirSync } from 'node:fs';
import { game_new, game_set_cell } from '../src/state/game.mjs';
import { weather_set_out } from '../src/rules/weather.mjs';
import { strike_set_out, strike_tick_map, strike_roll } from '../src/rules/strike.mjs';
import { day_spend } from '../src/rules/day.mjs';
import { dock_set_out } from '../src/state/dock.mjs';
import { MAP_W, MAP_H } from '../src/data/expedition.mjs';

const REF = process.argv[2] || new URL('../.scratch/refx/', import.meta.url).pathname;
const { hash, rnd, makeRng, clamp, MW, MH, DIRS } = await import(REF + '/prototypes/exploration/src/logic/world.mjs');
const { stormFor } = await import(REF + '/prototypes/exploration/src/logic/storm.mjs');
const { SAFE_AFTER_HIT, STRAY } = await import(REF + '/prototypes/exploration/src/data/tuning.mjs');
if (MW !== MAP_W || MH !== MAP_H) throw new Error('the reference map is not the rewrite map');

const LAND = new URL('../baked/land/f901589-2/seeds/', import.meta.url).pathname;
const seeds = readdirSync(LAND).filter((n) => /^[0-9]+$/.test(n)).map(Number).sort((a, b) => a - b);
const cxy = (c) => ({ x: c % MW, y: (c / MW) | 0 });

// ---- the reference's lines, ported from index.html ----
function ref_setout(seed, expN, anchor) {
  const R = makeRng(hash(seed, 'exp', expN));
  const st = stormFor(anchor); if (expN === 1) st.x -= 2 * st.dir;
  const fogOn = R.chance(0.45);
  const fog = fogOn ? { x: 2.5 + R.int(11), y: 3.5 + R.int(13), r: 2.4, dx: (R.f() - 0.5) * 0.16, dy: (R.f() - 0.5) * 0.16, at: 14 + R.int(16) } : null;
  const ex = { n: expN, actions: 0, storm: st, fog, stormCells: {}, tripStorm: false, pos: 0, stray: null, mstrike: null, passWarned: 0, hitAt: -99, shield: 3, dark: false, stats: { hits: 0 } };
  return { seed, expN, ex, rev: new Array(MW * MH).fill(0), lit: 0, landed: 0, hit: 0, missed: 0 };
}
const stormCovers = (S, col) => { const st = S.ex.storm; return !!st && col + 1 > st.x && col < st.x + st.w; };
const stormLull = (S) => { const st = S.ex.storm; return !!st && (st.t || 0) % 12 >= 9; };
const stormOff = (S, col) => { const st = S.ex.storm; return st ? Math.abs(col + 0.5 - (st.x + st.w / 2)) : 99; };
const stormRain = (S, col) => stormOff(S, col) < 1.5 && !stormLull(S);
const stormPeak = (S, col) => stormOff(S, col) < 0.65;
function stormLevel(S) {
  const ex = S.ex, st = ex.storm; if (!st) return 0; const col = cxy(ex.pos).x;
  if (stormRain(S, col)) return stormPeak(S, col) ? 3 : 2;
  if (stormCovers(S, col)) return 1;
  const gap = st.dir > 0 ? col - (st.x + st.w) : st.x - (col + 1);
  return gap < 4 ? 1 : 0;
}
const fogActive = (S) => !!S.ex.fog && S.ex.actions >= S.ex.fog.at;
function inFog(S, c) { if (!fogActive(S)) return false; const f = S.ex.fog, p = cxy(c); return Math.hypot(p.x + 0.5 - f.x, p.y + 0.5 - f.y) < f.r; }
const stormMark = (ex, c) => { ex.stormCells[c] = 1; };
const revealCell = (S, c) => { S.rev[c] = 1; };
function shieldHit(S) {   // :1856
  const ex = S.ex; ex.shield--; ex.passWarned = 0; ex.hitAt = ex.actions; ex.stats.hits++;
  if (ex.shield <= 0) { ex.dark = true; S.hit++; return; }   // goDark (:1781) reads in the rewrite as no plates left
  S.hit++;
}
function strayHit(S) { stormMark(S.ex, S.ex.pos); shieldHit(S); }   // :1866, the map's side
function strayMiss(S, sk) { stormMark(S.ex, sk.cell); S.missed++; }   // the tile or cell was empty   // :1873, the map's side
function mapStrikeTick(S) {   // :1879-1892
  const ex = S.ex;
  if (ex.mstrike && ex.mstrike.at <= ex.actions) {
    const c = ex.mstrike.c; ex.mstrike = null; stormMark(ex, c); revealCell(S, c); ex.passWarned = 1; S.landed++;
  }
  const p = cxy(ex.pos);
  if (!ex.mstrike && stormRain(S, p.x) && rnd(S.seed, 'ms', ex.n, ex.actions) < 0.3) {
    const opts = []; for (const [dx, dy] of Object.values(DIRS)) { const x = p.x + dx, y = p.y + dy; if (x >= 0 && y >= 0 && x < MW && y < MH) opts.push(y * MW + x); }
    ex.mstrike = { c: opts[Math.floor(rnd(S.seed, 'mo', ex.n, ex.actions) * opts.length)], at: ex.actions + 1 };
  }
}
// One action on the map: the reference's lines of advance('map'). The count and the clock first, the stray, the pass, the band, the bank, the map's tick, the roll.
function ref_advance(S) {
  const ex = S.ex; ex.actions++;
  const col = cxy(ex.pos).x;
  if (ex.stray && ex.stray.at <= ex.actions) {
    const sk = ex.stray; ex.stray = null;
    const there = sk.scope === 'map' && sk.cell === ex.pos;
    if (there && !ex.dark && stormRain(S, col) && !inFog(S, ex.pos)) strayHit(S); else strayMiss(S, sk);
  }
  if (!stormRain(S, col)) ex.passWarned = 0;
  if (ex.storm) {
    const over = stormCovers(S, cxy(ex.pos).x); if (over) ex.tripStorm = true;
    ex.storm.x += (over ? 0.2 : ex.storm.v) * ex.storm.dir;
    ex.storm.t = (ex.storm.t || 0) + 1;
    if (ex.storm.x > MW + 1 || ex.storm.x + ex.storm.w < -1) { ex.storm = null; }
    else {
      const cols = []; for (let x = 0; x < MW; x++) if (stormCovers(S, x)) cols.push(x);
      if (cols.length && !stormLull(S)) {
        const x = cols[hash(S.seed, 'sm', ex.n, ex.actions) % cols.length], y = hash(S.seed, 'smy', ex.n, ex.actions) % MH, c = y * MW + x;
        if (hash(S.seed, 'chg', ex.n, ex.actions) % 4 === 0) stormMark(ex, c);
        if (hash(S.seed, 'lit', ex.n, ex.actions) % 7 === 0 && !S.rev[c]) { revealCell(S, c); S.lit++; }
      }
    }
  }
  if (fogActive(S)) { ex.fog.x = clamp(ex.fog.x + ex.fog.dx, 1, MW - 1); ex.fog.y = clamp(ex.fog.y + ex.fog.dy, 1, MH - 1); }
  mapStrikeTick(S);
  const lvl = stormLevel(S);
  if (!ex.stray && !ex.dark && lvl >= 2 && !inFog(S, ex.pos) && ex.passWarned && ex.actions - ex.hitAt >= SAFE_AFTER_HIT && (ex.n !== 1 || ex.stats.hits < 1) && rnd(S.seed, 'stray', ex.n, ex.actions) < (lvl === 3 ? STRAY.peak : STRAY.strong)) {
    ex.stray = { at: ex.actions + 1, scope: 'map', cell: ex.pos, x: 0, y: 0 };
  }
}

// ---- the paths: the Probe's cell at action n (1 to 400), from the band at that moment ----
const ROW = 9;
const paths = {
  stay: (anchor) => () => anchor,
  follow: () => (S) => { const st = S.ex.storm; const col = st ? clamp(Math.round(st.x + st.w / 2 - 0.5), 0, MW - 1) : 0; return ROW * MW + col; },
  sweep: () => (S, n) => { const k = (n >> 3) % 30; const col = k < 15 ? k : 29 - k; return ROW * MW + col; },
};

function rewrite_setout(seed, expN, anchor) {
  const g = game_new();
  g.exp_n = expN; g.trip.seed = seed; g.weather.anchor = anchor;
  dock_set_out(g.dock, 3, 3);
  weather_set_out(g, seed, anchor);
  strike_set_out(g);
  return g;
}
const list_of = (arr) => Array.from(arr).map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
const ref_stray = (S) => (S.ex.stray ? [S.ex.stray.at, S.ex.stray.scope, S.ex.stray.cell] : null);
const mine_stray = (g) => (g.strike.stray_on ? [g.strike.stray_at, g.strike.stray_scope === 0 ? 'map' : 'patch', g.strike.stray_cell] : null);
const ref_ms = (S) => (S.ex.mstrike ? [S.ex.mstrike.c, S.ex.mstrike.at] : null);
const mine_ms = (g) => (g.strike.ms_on ? [g.strike.ms_cell, g.strike.ms_at] : null);

const t = { scenarios: 0, actions: 0, compared: 0, wrong: 0, strays_aimed: 0, hits: 0, misses: 0, warned_landed: 0, warned_aimed: 0, plates_lost_out: 0, first: null };
function same(label, field, want, got) {
  t.compared += 1;
  if (JSON.stringify(want) === JSON.stringify(got)) return;
  t.wrong += 1;
  if (t.first === null) t.first = { scenario: label, field, reference: want, rewrite: got };
}

for (const seed of seeds) {
  const realm = JSON.parse(readFileSync(LAND + seed + '/realm.json', 'utf8'));
  for (const anchor of realm.start_places) {
    for (const expN of [1, 2]) {
      for (const name of Object.keys(paths)) {
        const label = `seed ${seed} anchor ${anchor} exp ${expN} ${name}`;
        const S = ref_setout(seed, expN, anchor);
        const g = rewrite_setout(seed, expN, anchor);
        const at = paths[name](anchor);
        t.scenarios += 1;
        let was_stray = false;
        let was_ms = false;
        for (let n = 1; n <= 400; n++) {
          S.ex.pos = at(S, n);
          game_set_cell(g, S.ex.pos, 0);
          ref_advance(S);
          day_spend(g, null, 1, 1);
          strike_tick_map(g);
          strike_roll(g, 0);
          t.actions += 1;
          same(label, `action ${n} count`, S.ex.actions, g.cr_acts);
          same(label, `action ${n} stray`, ref_stray(S), mine_stray(g));
          same(label, `action ${n} warned strike`, ref_ms(S), mine_ms(g));
          same(label, `action ${n} pass warned`, S.ex.passWarned, g.strike.pass_warned);
          same(label, `action ${n} last hit`, S.ex.hitAt, g.strike.hit_at);
          same(label, `action ${n} plates`, Math.max(S.ex.shield, 0), g.dock.exp_shield);
          same(label, `action ${n} hits`, S.ex.stats.hits, g.strike.hits);
          same(label, `action ${n} marks`, Object.keys(S.ex.stormCells).map(Number).sort((a, b) => a - b), list_of(g.weather.marks));
          same(label, `action ${n} lit`, list_of(S.rev), list_of(g.rev));
          if (S.ex.stray && !was_stray) t.strays_aimed += 1;
          if (S.ex.mstrike && !was_ms) t.warned_aimed += 1;
          was_stray = !!S.ex.stray; was_ms = !!S.ex.mstrike;
        }
        t.hits += S.hit; t.misses += S.missed; t.warned_landed += S.landed;
        if (S.ex.shield <= 0) t.plates_lost_out += 1;
      }
    }
  }
}
console.log(JSON.stringify({ seeds: seeds.length, ...t }));
process.exit(t.wrong ? 1 : 0);
