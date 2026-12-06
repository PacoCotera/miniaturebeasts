// The weather's rules beside the reference's own code (rewrite-weather-1, docs/weather.md "How it is checked"): for each of the 48 playtest seeds, each of its start places as the anchor, expedition 1 and 2, and
// three paths of 400 actions (stay on the anchor's cell under the band; follow the band's centre; sweep across the map and back, leaving the band and coming back), the reference's stormFor and the band's,
// the flash's and the bank's lines of `advance` (index.html:1743-1767, ported here word for word over the reference's own hash, makeRng and stormFor) play beside rules/weather.mjs and day_spend. At
// the set-out and after every action they must be equal bit for bit: the band's x, direction and clock, the level at his column, the flash's cell, the cells marked, the cells lit, the trip's flag, the bank's
// centre and its start action. Output: one JSON line with counts and the first difference (a scenario and a field); exit 1 when anything differs.
// RE-PINNED for the clock-paced storm (rewrite-storm-pace-1, docs/differences.md): the reference's advance is ported with the new pace, not the
// reference's own: the band moves 0.03 columns a light (0.024 over him), its clock counts light (lull 90 of 120), a flash only on a beat (once
// in 8 light), and a band only on the first expedition and on those whose draw hash(seed, 'storm', n) is under a half. A path's every fifth
// action spends 10 light (a crossing), the others 1. Stays the reference's own: stormFor, the hash, the bank, the flash's cell and its draws.
// usage: node parity/check-weather.mjs [<reference tree: default .scratch/refx>]
import { readFileSync, readdirSync } from 'node:fs';
import { game_new, game_set_cell } from '../src/state/game.mjs';
import { weather_set_out, weather_flash_cell } from '../src/rules/weather.mjs';
import { day_spend } from '../src/rules/day.mjs';
import { weather_level } from '../src/state/weather.mjs';
import { MAP_W, MAP_H } from '../src/data/expedition.mjs';

const REF = process.argv[2] || new URL('../.scratch/refx/', import.meta.url).pathname;
const { hash, makeRng, clamp, MW, MH } = await import(REF + '/prototypes/exploration/src/logic/world.mjs');
const { stormFor } = await import(REF + '/prototypes/exploration/src/logic/storm.mjs');
if (MW !== MAP_W || MH !== MAP_H) throw new Error('the reference map is not the rewrite map');

const LAND = new URL('../baked/land/f901589-3/seeds/', import.meta.url).pathname;
const seeds = readdirSync(LAND).filter((n) => /^[0-9]+$/.test(n)).map(Number).sort((a, b) => a - b);
const cxy = (c) => ({ x: c % MW, y: (c / MW) | 0 });

// ---- the reference's lines, ported from index.html (1634-1653 the band's reads, 1713-1724 the set-out, 1743-1767 advance) ----
function ref_setout(seed, expN, anchor) {
  const R = makeRng(hash(seed, 'exp', expN));
  const st = expN === 1 || makeRng(hash(seed, 'storm', expN)).f() < 0.5 ? stormFor(anchor) : null; if (st && expN === 1) st.x -= 2 * st.dir;
  const fogOn = R.chance(0.45);
  const fog = fogOn ? { x: 2.5 + R.int(11), y: 3.5 + R.int(13), r: 2.4, dx: (R.f() - 0.5) * 0.16, dy: (R.f() - 0.5) * 0.16, at: 14 + R.int(16) } : null;
  return { seed, expN, ex: { n: expN, actions: 0, storm: st, fog, stormCells: {}, tripStorm: false, pos: 0 }, rev: new Array(MW * MH).fill(0), lit: 0 };
}
const stormCovers = (S, col) => { const st = S.ex.storm; return !!st && col + 1 > st.x && col < st.x + st.w; };
const stormLull = (S) => { const st = S.ex.storm; return !!st && (st.t || 0) % 120 >= 90; };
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
// One action: the reference's lines. Returns the flash's cell (-1 for none).
function ref_advance(S, light) {
  const ex = S.ex; ex.actions++;
  let flash = -1;
  if (ex.storm) {
    const over = stormCovers(S, cxy(ex.pos).x); if (over) ex.tripStorm = true;
    ex.storm.x += (over ? 0.024 : 0.03) * light * ex.storm.dir;
    const beat = Math.floor(((ex.storm.t || 0) + light) / 8) > Math.floor((ex.storm.t || 0) / 8);
    ex.storm.t = (ex.storm.t || 0) + light;
    if (ex.storm.x > MW + 1 || ex.storm.x + ex.storm.w < -1) { ex.storm = null; }
    else {
      const cols = []; for (let x = 0; x < MW; x++) if (stormCovers(S, x)) cols.push(x);
      if (beat && cols.length && !stormLull(S)) {
        const x = cols[hash(S.seed, 'sm', ex.n, ex.actions) % cols.length], y = hash(S.seed, 'smy', ex.n, ex.actions) % MH, c = y * MW + x;
        flash = c;
        if (hash(S.seed, 'chg', ex.n, ex.actions) % 4 === 0) ex.stormCells[c] = 1;
        if (hash(S.seed, 'lit', ex.n, ex.actions) % 7 === 0 && !S.rev[c]) { S.rev[c] = 1; S.lit++; }
      }
    }
  }
  if (ex.fog && ex.actions >= ex.fog.at) { ex.fog.x = clamp(ex.fog.x + ex.fog.dx, 1, MW - 1); ex.fog.y = clamp(ex.fog.y + ex.fog.dy, 1, MH - 1); }
  return flash;
}

// ---- the paths: the Probe's cell at action n (1 to 400), from the band at that moment ----
const ROW = 9;
const paths = {
  stay: (anchor) => () => anchor,
  follow: () => (S) => { const st = S.ex.storm; const col = st ? clamp(Math.round(st.x + st.w / 2 - 0.5), 0, MW - 1) : 0; return ROW * MW + col; },
  sweep: () => (S, n) => { const k = (n >> 3) % 30; const col = k < 15 ? k : 29 - k; return ROW * MW + col; },
};

const rewrite_setout = (seed, expN, anchor) => {
  const g = game_new();
  g.exp_n = expN; g.trip.seed = seed; g.weather.anchor = anchor;
  weather_set_out(g, seed, anchor);
  return g;
};
const mine_band = (g) => (g.weather.band_on ? [g.weather.values[0], g.weather.band_dir, g.weather.band_t] : null);
const ref_band = (S) => (S.ex.storm ? [S.ex.storm.x, S.ex.storm.dir, S.ex.storm.t || 0] : null);
const mine_bank = (g) => (g.weather.bank_on ? [g.weather.values[1], g.weather.values[2], g.weather.bank_at] : null);
const ref_bank = (S) => (S.ex.fog ? [S.ex.fog.x, S.ex.fog.y, S.ex.fog.at] : null);
const list_of = (arr) => Array.from(arr).map((v, i) => (v ? i : -1)).filter((i) => i >= 0);

const t = { scenarios: 0, actions: 0, compared: 0, wrong: 0, bands_covering_the_probe: 0, flashes: 0, marks: 0, lit: 0, bands_gone: 0, banks_on: 0, bank_moves: 0, first: null };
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
        if (S.ex.fog) t.banks_on += 1;
        same(label, 'set-out band', ref_band(S), mine_band(g));
        same(label, 'set-out bank', ref_bank(S), mine_bank(g));
        let prev_cells = 0;
        let prev_lit = 0;
        let prev_bank = JSON.stringify(ref_bank(S));
        for (let n = 1; n <= 400; n++) {
          S.ex.pos = at(S, n);
          game_set_cell(g, S.ex.pos, 0);
          const was_over = S.ex.storm ? stormCovers(S, cxy(S.ex.pos).x) : false;
          const had_band = S.ex.storm !== null;
          const light = n % 5 === 0 ? 10 : 1;
          const flash = ref_advance(S, light);
          g.spent = 0;   // the weather is read, not the day: 400 actions of up to 10 light would turn the day
          day_spend(g, null, light);
          t.actions += 1;
          if (was_over) t.bands_covering_the_probe += 1;
          if (had_band && S.ex.storm === null) t.bands_gone += 1;
          if (flash >= 0) t.flashes += 1;
          same(label, `action ${n} count`, S.ex.actions, g.acts);
          same(label, `action ${n} band`, ref_band(S), mine_band(g));
          same(label, `action ${n} level`, stormLevel(S), weather_level(g.weather, cxy(S.ex.pos).x));
          same(label, `action ${n} flash`, flash, S.ex.storm && g.weather.beat ? weather_flash_cell(g.weather, seed, g.exp_n, g.acts) : -1);
          same(label, `action ${n} marks`, Object.keys(S.ex.stormCells).map(Number).sort((a, b) => a - b), list_of(g.weather.marks));
          same(label, `action ${n} lit`, list_of(S.rev), list_of(g.rev));
          same(label, `action ${n} trip`, S.ex.tripStorm ? 1 : 0, g.weather.trip);
          same(label, `action ${n} bank`, ref_bank(S), mine_bank(g));
          same(label, `action ${n} bank drift`, S.ex.fog ? [S.ex.fog.dx, S.ex.fog.dy] : null, g.weather.bank_on ? [g.weather.values[3], g.weather.values[4]] : null);
          const cells = Object.keys(S.ex.stormCells).length;
          if (cells > prev_cells) t.marks += 1;
          if (S.lit > prev_lit) t.lit += 1;
          if (JSON.stringify(ref_bank(S)) !== prev_bank) t.bank_moves += 1;
          prev_cells = cells; prev_lit = S.lit; prev_bank = JSON.stringify(ref_bank(S));
        }
      }
    }
  }
}
console.log(JSON.stringify({ seeds: seeds.length, ...t }));
process.exit(t.wrong ? 1 : 0);
