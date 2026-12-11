// economy-flows-1: three players on the real rules, 14 days, per seed. usage: node run.mjs <player> <out.json> [seeds...|all] [--whatif]
import { writeFileSync } from 'node:fs';
import { world_open, game_start } from './world.mjs';
import { expedition } from './trip.mjs';
import { link_new, dock_in, lift_out } from './dock.mjs';
import { visit, books_new } from './home.mjs';
import { SET_SEEDS } from '../../../src/data/sets.mjs';
import * as S from '../../../station/station/src/state.mjs';
import { SETTINGS } from './dock.mjs';
import { TIER_RANGE } from '../../../src/data/fit.mjs';

export const PLAYERS = {
  stroller: { cap_far: 2, avoid_storm: true, chase: false, warm_ok: true, fruit: true, sweep: false, first_until: 240, exps: 2,
    station: { pairs: 1, rooms: true, mend: false, tier2: false, watch: 'one' } },
  chaser: { cap_far: 4, avoid_storm: false, chase: true, warm_ok: false, fruit: true, sweep: true, first_until: 560, exps: 1,
    station: { pairs: 1, rooms: 'ahead', mend: true, tier2: true, watch: 'none' } },
  builder: { cap_far: 2, avoid_storm: true, chase: false, warm_ok: true, fruit: true, sweep: true, first_until: 280, exps: 2,
    station: { pairs: 4, rooms: true, mend: false, tier2: false, watch: 'all' } },
};
const DAYS = +(process.env.DAYS || 14), H = 3600e3, T0 = 1.8e12;

function rng_of(seed) { let h = seed >>> 0; return () => { h = (h + 0x6d2b79f5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// one lever at a time, in the bots only: LEVER_CROSS_S=<n> prices a pairing's Essence at n for this run
if (process.env.LEVER_CROSS_S) S.PRICE.crossS = +process.env.LEVER_CROSS_S;
if (process.env.LEVER_CROSS_E) S.PRICE.crossE = +process.env.LEVER_CROSS_E;
// income levers, one at a time, in the bots only (env): LEVER_CUP2=1 a cup gives 2 Essence, LEVER_TUFT2=1 a tuft gives 2; LEVER_RES_ESS=1 a cared-for resident gives 1 Essence a day;
// LEVER_REPEAT_D=1 a repeat sighting gives 1 Data a day per resident; LEVER_NEWKIND_D=1 a first sighting of a kind in a new place gives 1 Data;
// LEVER_MEND=<n> a plate costs n Energy; LEVER_CROSS_E / LEVER_CROSS_S the pairing's prices
const LEVER = { cup2: !!process.env.LEVER_CUP2, tuft2: !!process.env.LEVER_TUFT2, resEss: !!process.env.LEVER_RES_ESS, repeatD: !!process.env.LEVER_REPEAT_D, newkindD: !!process.env.LEVER_NEWKIND_D };
if (process.env.LEVER_MEND) S.PRICE.mend = +process.env.LEVER_MEND;
// The Station's grow-up (stageAt) reads the real clock; the bots keep the simulated one (a game day is one real day), so a young one grows in its two hours.
let SIMNOW = null;
const REAL_NOW = Date.now.bind(Date);
Date.now = () => (SIMNOW === null ? REAL_NOW() : SIMNOW);
const SINKS2 = !!process.env.SINKS2;
// economy-verify-1: the price sheet's levers (bots only). LEVER_HOME_POD=1 one wild adult joins the Station at the first dock (stand-in for the crate's pod);
// LEVER_WATCH_D=<n> watching at home pays 1 Data a resident watched, at most n a day (replaces benchWatch's pay); SINK_SECONDPOD=<n> Essence, SINK_SHARPEN=<n> Data a step (at most 2 a day),
// SINK_LENS=<n> Data a young read, SINK_FEATURE=<n> Energy a feature (at most 4 a room): all spend only; SINKS_CAS=1 the cassette counts of SINKS2 alone.
const SHEET = { homePod: !!process.env.LEVER_HOME_POD, watchD: +(process.env.LEVER_WATCH_D || 0), secondPod: +(process.env.SINK_SECONDPOD || 0), sharpen: +(process.env.SINK_SHARPEN || 0),
  lens: +(process.env.SINK_LENS || 0), feature: +(process.env.SINK_FEATURE || 0), cas: !!process.env.SINKS_CAS };
// why a seed did not pair: fewer than two grown mibis, else the stock short of one pairing's price, else something else (a rest, a refusal)
function lack_of(st, now) {
  const adults = st.mibis.filter((m) => !m.released && S.mibiStage(st, m, SETTINGS) !== 'juvenile').length, cost = S.crossCost(SETTINGS);
  const why = adults < 2 ? 'fewer than two adults' : st.s < cost.s ? 'essence' : st.e < cost.e ? 'energy' : 'other';
  return { why, adults, mibis: st.mibis.filter((m) => !m.released).length, tray: st.tray.length, caps: st.caps.filter((c) => c).length, e: st.e, s: st.s };
}
export function play(seed, who, whatif = false, founders = false, played = false) {
  const pol = PLAYERS[who], set = world_open(seed), g = game_start(set), rng = rng_of(seed * 7919 + 13);
  const ctx = { set, g, pol, rng, day: 0, reach: 2, whatif, founders, seed, route: played, homewatch: played, lever: LEVER, sinks2: SINKS2, sheet: SHEET, days_total: DAYS, podsIn: [] };
  const link = link_new(rng);
  const books = books_new();
  const days = [];
  let now = T0;
  let guard = 0;
  while (g.days < DAYS && guard++ < 400) {
    const day = Math.min(DAYS - 1, g.days);
    const clock0 = g.days * 600 + g.spent;
    ctx.day = day;
    ctx.reach = Math.min(pol.cap_far, TIER_RANGE[g.dock.tier]);
    const until = g.spent < 100 ? pol.first_until : Math.max(560, g.spent + 45);
    const startHold = [g.hold.mat[0], g.hold.mat[1], g.hold.mat[2]];
    const log = expedition(ctx, until);
    log.light_used = g.days * 600 + g.spent - clock0;
    now = T0 + (g.days * 600 + g.spent) * (24 * H / 600);
    const before = { e: 0, d: 0, s: 0 };
    SIMNOW = now;
    const r = dock_in(link, g, now);
    const st = r.st;
    if (founders && !ctx.seeded) { S.seedAdults(st, 'S01', seed * 13 + 1, 4, SETTINGS); ctx.seeded = 1; }
    else if (SHEET.homePod && !ctx.seeded) { S.seedAdults(st, 'S01', seed * 13 + 1, 1, SETTINGS); ctx.seeded = 1; }
    for (const p of st.tray) if (p.how !== 'cross' && !(ctx.podSeen ??= new Set()).has(p.id)) { ctx.podSeen.add(p.id); ctx.podsIn.push({ day, how: p.how, species: p.species }); }
    const after_bay = { e: st.e, d: st.d, s: st.s };
    const spent_before = JSON.stringify(books.spent);
    const stalls_before = books.stalls.length;
    const bk = JSON.parse(JSON.stringify(books));
    visit(ctx, link, now, books);
    const spentDelta = { e: {}, d: {}, s: {} };
    for (const k of ['e', 'd', 's']) for (const [a, n] of Object.entries(books.spent[k])) if (n - bk.spent[k][a] > 0) spentDelta[k][a] = n - bk.spent[k][a];
    lift_out(link, g, now + 60e3);
    SIMNOW = null;
    const row = days[day] ??= { day, trips: [], stock: null, stalls: [], gains: [{}, {}, {}], held: [], spent: { e: {}, d: {}, s: {} } };
    for (const k of ['e', 'd', 's']) for (const [a, n] of Object.entries(spentDelta[k])) row.spent[k][a] = (row.spent[k][a] || 0) + n;
    row.trips.push({ light_used: log.light_used, light: log.light, places: log.places, storm: log.storm, hits: log.hits, broke: log.broke, shield: log.shield, held: log.held || [0, 0, 0],
      arrived: after_bay, crate: r.opened.plays.map((p) => p.gained), lost: log.lost });
    for (let k = 0; k < 3; k++) for (const [src, n] of Object.entries(log.gain[k])) row.gains[k][src] = (row.gains[k][src] || 0) + n;
    row.stock = { e: st.e, d: st.d, s: st.s };
    for (const s of books.stalls.slice(stalls_before)) row.stalls.push(s);
  }
  const fst = link.doc?.st, lack = books.firstPair === undefined && fst ? lack_of(fst, now) : null;
  return { seed, who, lack, podsIn: ctx.podsIn, features: ctx.features || 0, days, podlog: ctx.podlog || [], books, finalDays: g.days, rooms: link.doc?.st?.rooms, mibis: link.doc?.st?.mibis.length, turn: link.doc?.st?.turn, stages: (link.doc?.st?.mibis || []).map((m) => S.mibiStage(link.doc.st, m, SETTINGS) + ':' + m.born + ':' + m.grownTurn), tier: g.dock.tier };
}

if (process.argv[1].endsWith('run.mjs')) {
  const [who, out, ...rest] = process.argv.slice(2);
  const whatif = rest.includes('--whatif'), founders = rest.includes('--founders'), played = rest.includes('--played');
  const nopt = rest.find((x) => x.startsWith('--n=')), seeds = rest[0] === 'all' || !rest.length ? SET_SEEDS.slice(0, nopt ? +nopt.slice(4) : SET_SEEDS.length) : rest.filter((x) => !x.startsWith('--')).map(Number);
  const res = [];
  for (const seed of seeds) {
    const t = Date.now();
    try { res.push(play(seed, who, whatif, founders, played)); console.log(who, seed, 'ok', Date.now() - t, 'ms'); } catch (e) { res.push({ seed, who, error: String(e.stack || e).slice(0, 400) }); console.log(who, seed, 'ERR', String(e).slice(0, 160)); }
  }
  writeFileSync(out, JSON.stringify(res));
}
