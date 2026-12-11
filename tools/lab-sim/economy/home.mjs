// economy-flows-1: what a player does at the Station after a dock, by the Station's own rules (station/station/src/state.mjs), and the books
// of what each act took. The acts are the ones the Station's screens press (intents/): grow a pod in a capsule, open a ready one, place
// the young, pair two adults, add a room, mend a plate, fit the upgrade, watch a resident. Nothing here spends by itself.
import * as S from '../../../station/station/src/state.mjs';
import { SETTINGS } from './dock.mjs';

export const ACTS = ['pair', 'room', 'tuck', 'bringout', 'mend', 'tier2', 'hatchnow'];

export function books_new() {
  const z = () => ({ pair: 0, room: 0, tuck: 0, bringout: 0, mend: 0, tier2: 0, hatchnow: 0, secondpod: 0, sharpen: 0, lens: 0, feature: 0, cassette: 0, reachcassette: 0 });
  return { spent: { e: z(), d: z(), s: z() }, earned: { e: 0, d: 0, s: 0 }, wanted: {}, stalls: [], home: [], blocks: {}, acts: { pair: 0, hatch: 0, room: 0, tier2: 0, plates: 0 } };
}

// the Station's stock moves only through the acts below and the dock's openBay (+ crate); each act is booked by the difference it made
function booked(st, books, act, fn) {
  const b = { e: st.e, d: st.d, s: st.s };
  const r = fn();
  for (const k of ['e', 'd', 's']) { const d = b[k] - st[k]; if (d > 0) books.spent[k][act] += d; else if (d < 0) books.earned[k] += -d; }
  return r;
}

const minutes = (n) => n * 60000;

// A day's visit: `pol.station` says what this player does. `now` is the simulated clock (ms).
export function visit(ctx, link, now, books) {
  const { pol } = ctx, doc = link.doc, st = doc.st, rng = ctx.rng;
  // economy-verify-2: the first pairing of a visit that did not happen, and why (no pair free of the rest, no free place, a pair blocked, Energy, Essence)
  const stop = (why) => (books.pairStops ??= []).push({ day: ctx.day, why });
  const want = (act, short) => { books.wanted[act] = (books.wanted[act] || 0) + 1; if (short) books.stalls.push({ day: ctx.day, act, short }); };
  // 1. pods on the shelf go into free capsules
  while (st.tray.length && S.capsuleFree(st) >= 0) {
    const r = S.growPod(st, st.tray[0], SETTINGS, now);
    if (!r.ok) break;
  }
  // 2. ready capsules open and the young are placed
  for (let guard = 0; guard < 6; guard++) {
    const i = S.readyCapsule(st, SETTINGS, now);
    if (i < 0) break;
    const r = S.withCapsule(st, i, () => S.openBud(st, doc, SETTINGS, now));
    if (!r || !r.ok) break;
    books.acts.hatch++; (ctx.lensQ ??= []).push({ day: ctx.day, stalled: false });
  }
  for (let i = 0; i < st.caps.length; i++) {
    const c = st.caps[i];
    if (c && c.young != null) {
      let r = S.placeYoung(st, c.young, null, SETTINGS, now);
      if (!r.ok && r.key === 'noPlace' && pol.station.rooms) {
        const b = S.addRoomBlock(st, SETTINGS);
        if (!b) { booked(st, books, 'room', () => S.addRoom(st, SETTINGS)); books.acts.room++; r = S.placeYoung(st, c.young, null, SETTINGS, now); }
        else want('room', b.short ? b.short.join('') : b.key);
      }
    }
  }
  // 4. the pairing: as often as the rest allows (the line-builder), when a pair is free (the stroller), the chaser pairs when it has spare
  const tries = pol.station.pairs;
  for (let n = 0; n < tries; n++) {
    if (S.capsuleFree(st) < 0 && st.tray.length >= 2) { if (n === 0) stop('place'); break; }
    const living = st.mibis.filter((m) => !m.released).sort((x, y) => x.id - y.id);
    let pair = null, rested = false;
    for (const a of living) { for (const b of living) {
      if (b.id <= a.id || S.pairBlock(st, doc, a, b, SETTINGS)) continue;
      if (S.restingLine(st, a, b, now)) { rested = true; continue; }
      pair = { a, b }; break;
    } if (pair) break; }
    if (!pair) {
      if (n === 0 && living.length >= 2) stop(rested ? 'rest' : 'blocked');
      if (rested) want('pair-rest');
      for (const a of living) for (const b of living) if (b.id > a.id) { const why = S.pairBlock(st, doc, a, b, SETTINGS); if (why) { const k = String(typeof why === 'string' ? why : why.key || why.msg || JSON.stringify(why)).slice(0, 60); books.blocks[k] = (books.blocks[k] || 0) + 1; } }
      break;
    }
    const cost = S.crossCost(SETTINGS);
    if (!S.canPay(st, cost.e, cost.d, cost.s)) { if (n === 0) stop(cost.e > st.e ? (cost.s > st.s ? 'energy and essence' : 'energy') : 'essence'); want('pair', (cost.e > st.e ? 'energy ' : '') + (cost.s > st.s ? 'essence' : '')); break; }
    const r = booked(st, books, 'pair', () => S.pairPod(st, doc, pair.a, pair.b, SETTINGS, now, rng));
    if (!r.ok) break;
    books.acts.pair++; want('pair'); books.firstPair ??= ctx.day;
    while (st.tray.length && S.capsuleFree(st) >= 0) { if (!S.growPod(st, st.tray[0], SETTINGS, now).ok) break; }
    // sheet: a second pod from the same pairing, spend only: only if one pairing's Essence is left after it and a capsule would be free (no stall when it is not bought: the reserve is the rule)
    const sh = ctx.sheet;
    if (sh && sh.secondPod && st.s - sh.secondPod >= cost.s && S.capsuleFree(st) >= 0) { st.s -= sh.secondPod; books.spent.s.secondpod += sh.secondPod; books.acts.secondpod = (books.acts.secondpod || 0) + 1; }
  }
  // 5. the Probe: the chaser mends every plate and buys the upgrade; the others take the dock's two free plates
  if (pol.station.mend) {
    if (!st.mendFull) S.setMendFull(st, true);
    for (let k = 0; k < 4; k++) { const r = booked(st, books, 'mend', () => S.mendPlate(st, SETTINGS)); if (!r.ok) break; books.acts.plates++; }
  }
  if (pol.station.tier2 && S.tier2Ready(st, SETTINGS)) { booked(st, books, 'tier2', () => S.installTier2(st, SETTINGS)); books.acts.tier2++; }
  else if (pol.station.tier2 && st.probe && st.probe.tier < 2) want('tier2', 'not ready');
  // 6. rooms the chaser buys ahead of need
  if (pol.station.rooms === 'ahead' && S.canAddRoom(st, SETTINGS) && !S.addRoomBlock(st, SETTINGS)) { booked(st, books, 'room', () => S.addRoom(st, SETTINGS)); books.acts.room++; }
  // 6b. sheet sinks (economy-verify-1), spend only, in this order: sharpening a wild one's notes, the lens's answer on a young, room features
  const sh = ctx.sheet, pay = (act, k, n) => { st[k] -= n; books.spent[k][act] += n; books.acts[act] = (books.acts[act] || 0) + 1; };
  if (sh && sh.sharpen && ctx.namedDays?.has(ctx.day)) {   // only on a day the bot met a named wild one; 1 Data a step, at most 2 a day, only with Data in stock, never a stall
    ctx.sharpened ??= {};
    while ((ctx.sharpened[ctx.day] || 0) < 2 && st.d >= sh.sharpen) { pay('sharpen', 'd', sh.sharpen); ctx.sharpened[ctx.day] = (ctx.sharpened[ctx.day] || 0) + 1; }
  }
  if (sh && sh.lens && ctx.lensQ) {   // one trait read of each young that hatched; unpaid waits for the next visit, a stall only after more than 2 days
    ctx.lensQ = ctx.lensQ.filter((q) => { if (st.d >= sh.lens) { pay('lens', 'd', sh.lens); return false; } if (ctx.day - q.day > 2 && !q.stalled) { q.stalled = true; books.stalls.push({ day: ctx.day, act: 'lens', short: 'data' }); } return true; });
  }
  if (sh && sh.feature) {   // while one pairing's Energy is left after it and the rooms built have a place (4 a room)
    ctx.features ??= 0;
    const ce = S.crossCost(SETTINGS).e;
    while (ctx.features < 4 * (st.rooms || 1) && st.e - sh.feature >= ce) { pay('feature', 'e', sh.feature); ctx.features++; }
  }
  // 7. the what-if sinks of 10.1 at greybox amounts, spend only (the bot pays; no body, note or cassette is made): a second pod 2 Essence after
  // a pairing, sharpening a wild one's notes 1 Data (up to 2 a visit), a cassette 2 Essence, a reach cassette 4 (every third visit)
  if (ctx.whatif) {
    const pay = (act, k, n) => { if (st[k] >= n) { st[k] -= n; books.spent[k][act] += n; books.acts[act] = (books.acts[act] || 0) + 1; return true; } want(act, k); return false; };
    if (books.acts.pair > (ctx.pairs_seen || 0)) { ctx.pairs_seen = books.acts.pair; pay('secondpod', 's', 2); }
    for (let k = 0; k < 2; k++) if (!pay('sharpen', 'd', 1)) break;
    ctx.visits = (ctx.visits || 0) + 1;
    if (st.s >= 4) pay('cassette', 's', 2);
    if (ctx.visits % 3 === 0 && st.s >= 4) pay('reachcassette', 's', 4);
  }
  // 7b. the proposed sinks on "as played" with the cassette counts of cassettes-engine-1 (3 to 5 found a realm, about 2.5 used, one of them a reach cassette in half the realms): spend only
  if (ctx.sinks2 || (sh && sh.cas)) {
    const pay = (act, k, n) => { if (st[k] >= n) { st[k] -= n; books.spent[k][act] += n; books.acts[act] = (books.acts[act] || 0) + 1; return true; } want(act, k); return false; };
    if (ctx.sinks2) {
      if (books.acts.pair > (ctx.pairs_seen || 0)) { ctx.pairs_seen = books.acts.pair; pay('secondpod', 's', 2); }
      for (let k = 0; k < 2; k++) if (!pay('sharpen', 'd', 1)) break;
    }
    const c = (ctx.cass ??= { found: 0, avail: 0, used: 0, cap: 2 + (ctx.seed & 1), total: 3 + (ctx.seed % 3), reach: ctx.seed % 2 === 0, reachDone: false });
    while (c.found < Math.floor(((ctx.day + 1) * c.total) / (ctx.days_total || 14))) { c.found++; c.avail++; }
    if (c.avail > 0 && c.used < c.cap && books.acts.pair > c.used) {
      const reach = c.reach && !c.reachDone;
      if (pay(reach ? 'reachcassette' : 'cassette', 's', reach ? 4 : 2)) { c.avail--; c.used++; if (reach) c.reachDone = true; }
    }
  }
  if (books.firstYoung === undefined && st.mibis.some((m) => m.from && m.from.how === 'cross')) books.firstYoung = ctx.day;
  // 8. at home (played scenario): the watch of a resident by the Station's own benchWatch (a minute in focus: 240 frames of 250 ms), and the levers' home sources
  if (ctx.homewatch) {
    const living = st.mibis.filter((m) => !m.released);
    ctx.visit_n = (ctx.visit_n || 0) + 1;
    const who = pol.station.watch === 'all' ? living : pol.station.watch === 'one' && living.length ? [living[ctx.visit_n % living.length]] : [];
    ctx.watched ??= new Set();
    if (sh && sh.watchD) {   // the sheet's watch: 1 Data a resident watched, first habit or not, until the day has paid watchD in all
      ctx.watchPaid ??= {};
      for (const m of who) if ((ctx.watchPaid[ctx.day] || 0) < sh.watchD) { st.d += 1; ctx.watchPaid[ctx.day] = (ctx.watchPaid[ctx.day] || 0) + 1; books.home.push({ day: ctx.day, src: 'watch', k: 'd', n: 1, m: m.id }); }
    } else
    for (const m of who) {
      let got = 0, habit = null;
      for (let f = 0; f < 240 && !habit; f++) { const r = S.benchWatch(st, doc, m, 250, SETTINGS); if (r.habit) { habit = r.habit; got = r.earned; } }
      if (got) books.home.push({ day: ctx.day, src: 'first-habit', k: 'd', n: got, m: m.id });
      else if (ctx.lever.repeatD && !ctx.watched.has(m.id + ':' + ctx.day)) { st.d += 1; books.home.push({ day: ctx.day, src: 'repeat-habit', k: 'd', n: 1, m: m.id }); }
      ctx.watched.add(m.id + ':' + ctx.day);
    }
    if (ctx.lever.resEss) for (const m of living) if (!ctx.watched.has('E' + m.id + ':' + ctx.day)) { ctx.watched.add('E' + m.id + ':' + ctx.day); st.s += 1; books.home.push({ day: ctx.day, src: 'resident', k: 's', n: 1, m: m.id }); }
  }
  return { e: st.e, d: st.d, s: st.s };
}
export { minutes };
