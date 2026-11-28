// Care and the carried set. The Companion carries up to three mibis (S.carried, in the order they were taken). Care happens here and nowhere else: Play together, once a world
// turn for all of them together. Three plays earn the bond; every young mibi grows up on the clock. The Companion owns plays, bonded, grownTurn, notches and outings; the Station
// only mirrors them at the dock.
import { S, stPart, isDocked, logEv } from "./state.mjs";
import { listWords } from "../data/text.mjs";
import { CARE_TEXT } from "../data/care-lines.mjs";

// Young for 2 world turns; an elder after 16 more as an adult (an elder at turn 18). The page sets them once at boot: the playtest preset shortens both.
let JUVENILE_TURNS = 2, ELDER_TURNS = 16;
export function setAges(juvenile, elder) { JUVENILE_TURNS = juvenile; ELDER_TURNS = elder; }
export const CARRY_MAX = 3;   // the carry cap
const BOND_PLAYS = 3;   // the bond: three plays together
export function mibiById(id) { return S.mibis.find(m => m.id === id) || null; }
// One definition of a mibi's stage on both pages (the Station's copy is the same text; a parity test proves it).
export function stageAt(m, turn, j, e) {
  if (m.grownTurn != null) return turn >= m.grownTurn + e ? 'elder' : 'adult';
  const age = turn - (m.born || 0), young = m.growAt > 0 ? Date.now() < m.growAt : age < j; return young ? 'juvenile' : m.growAt > 0 || age < j + e ? 'adult' : 'elder';   // a hatched mibi grows up on the real clock (growAt, ms); one without it, on turns
}
export function mibiStage(m) { return stageAt(m, S.turn, JUVENILE_TURNS, ELDER_TURNS); }
export function isAdult(m) { return !!m && mibiStage(m) !== 'juvenile'; }
export const isCarried = m => !!m && S.carried.includes(m.id);
export function carriedMibis() { return S.carried.map(mibiById).filter(Boolean); }
// A mibi the Station has released (read at the dock, between expeditions: `released` on the Companion's copy) is never
// shown, named or counted: not a row, a page, a dot, a face or a line.
export function liveMibis() { return S.mibis.filter(m => !m.released); }
export function homeMibis() { return S.mibis.filter(m => !m.released && !S.carried.includes(m.id)); }
// The partner: the lead if carried and grown; else the first grown mibi with you; else none.
export function partnerMibi() { const c = carriedMibis(), l = c.find(m => m.id === S.lead); return isAdult(l) ? l : c.find(isAdult) || null; }
// The lead, set on the Lead card: a grown mibi with you, between expeditions only.
export function setLead(m) { if (!m || S.exp || !isCarried(m) || !isAdult(m)) return false; S.lead = m.id; logEv(m.name + ' leads the Probe'); return true; }
// A juvenile grown on the clock this turn: never one with grownTurn.
export function grownNow(m) { return m.grownTurn == null && (m.growAt > 0 ? Date.now() >= m.growAt : S.turn - (m.born || 0) === JUVENILE_TURNS); }
export function agedNow(m) { return m.grownTurn != null ? S.turn === m.grownTurn + ELDER_TURNS : S.turn - (m.born || 0) === JUVENILE_TURNS + ELDER_TURNS; }
// The roster's order: the mibis with you in carried order, then (docked, between expeditions) the others as they hatched.
// Undocked or mid-expedition, a mibi at home is never shown.
export function rosterList() { const c = carriedMibis(); return S.exp || !isDocked() ? c : c.concat(homeMibis()); }
// Take and Leave, docked and between expeditions only. Take is refused when three are with you.
export function canSwap() { return !S.exp && isDocked(); }
// A mibi the Station has released (its copy in the Station's part) is never taken.
export function releasedIds() { const st = stPart(); return new Set(((st && st.mibis) || []).filter(q => q.released).map(q => q.id)); }
export function takeMibi(m) {
  if (!m || !canSwap()) return { ok: false, why: 'swap' };
  if (isCarried(m)) return { ok: false, why: 'carried' };
  if (m.released || releasedIds().has(m.id)) return { ok: false, why: 'released' };
  if (S.carried.length >= CARRY_MAX) return { ok: false, why: 'full' };
  S.carried.push(m.id); logEv(m.name + ' is with you'); return { ok: true };
}
export function leaveMibi(m) {
  if (!m || !canSwap() || !isCarried(m)) return { ok: false };
  S.carried = S.carried.filter(id => id !== m.id); if (S.lead === m.id) S.lead = null; logEv(m.name + ' stays home'); return { ok: true };
}
// The bond, after a play together only: three plays. A mibi already adult by the clock keeps its adulthood:
// grownTurn = born + JUVENILE_TURNS (the constant, never a developer setting).
function bondCheck(m) {
  if (!m || m.bonded || (m.plays || 0) < BOND_PLAYS) return false;
  m.bonded = true;
  if (m.grownTurn == null && (m.growAt > 0 ? Date.now() >= m.growAt : S.turn - (m.born || 0) >= JUVENILE_TURNS)) m.grownTurn = m.growAt > 0 ? S.turn : (m.born || 0) + JUVENILE_TURNS;
  logEv(m.name + ' is bonded with you'); return true;
}
// The save: S.with (one slot) becomes S.carried, once. withSeen stays, frozen: the Station's care step reads it.
export function migrateCarried(S) {
  if (Array.isArray(S.carried)) return S;
  S.carried = S.with != null && S.mibis.some(m => m.id === S.with) ? [S.with] : []; S.lead = S.with ?? null;
  S.carrySeen = 0; delete S.with; return S;
}
// Every load and after every dock read: defaults for the additive fields, idempotent; old Vivarium bonds back-filled once.
// A carried id the Companion does not know is dropped; one the Station has released (`released`, the ids released in st)
// only when passed, which syncStation does under the dock gate, between expeditions.
export function normalizeCare(S, released) {
  if (!Array.isArray(S.carried)) S.carried = [];
  const ids = new Set(S.mibis.map(m => m.id)), gone = released || new Set();
  S.carried = [...new Set(S.carried)].filter(id => ids.has(id) && !gone.has(id)).slice(0, CARRY_MAX);
  for (const m of S.mibis) if (gone.has(m.id)) m.released = true;   // from this read on the Companion treats it as gone
  if (S.lead != null && gone.has(S.lead)) S.lead = null;            // the lead clears; the partner is found again
  if (S.lead === undefined) S.lead = null; if (typeof S.carrySeen !== 'number') S.carrySeen = 0; if (!Array.isArray(S.carryRefused)) S.carryRefused = [];
  for (const m of S.mibis) {
    for (const k of ['outings', 'notches']) if (typeof m[k] !== 'number') m[k] = 0;
    if (typeof m.plays !== 'number') m.plays = typeof m.tends === 'number' ? m.tends : 0;   // once: tends already given count as plays; the old care fields stay in old saves, never read again
    if (!Array.isArray(m.habitsDone)) m.habitsDone = [];   // the field habits it did on walks: a set, never cleared (the Station records each once at the dock)
    if (m.grownTurn === undefined) m.grownTurn = null;  }
  return S;
}
// The Station's carry requests (st.carryReqs), at the dock and between expeditions only, in seq order, each once.
// An add is refused when the mibi is unknown, released, already carried or the Companion is full; a refusal is kept
// (the last three) so the Station can say "stayed home". A home is a no-op when the mibi is not carried.
export function carryApply(S, st) {
  const done = []; if (!st || S.exp) return done;
  const reqs = (Array.isArray(st.carryReqs) ? st.carryReqs : []).filter(r => r && r.seq > (S.carrySeen || 0)).sort((a, b) => a.seq - b.seq);
  for (const r of reqs) {
    S.carrySeen = r.seq;
    const m = S.mibis.find(x => x.id === r.id), q = (st.mibis || []).find(x => x.id === r.id);
    if (r.op === 'add') {
      const why = !m ? 'unknown' : q && q.released ? 'released' : S.carried.includes(r.id) ? 'carried' : S.carried.length >= CARRY_MAX ? 'full' : null;
      if (why) { S.carryRefused = (Array.isArray(S.carryRefused) ? S.carryRefused : []).concat([{ seq: r.seq, id: r.id, why }]).slice(-3); done.push({ op: 'add', id: r.id, ok: false, why }); }
      else { S.carried.push(r.id); done.push({ op: 'add', id: r.id, ok: true }); }
    } else if (r.op === 'home' && S.carried.includes(r.id)) {
      S.carried = S.carried.filter(id => id !== r.id); if (S.lead === r.id) S.lead = null; done.push({ op: 'home', id: r.id, ok: true });
    }
  }
  return done;
}
// Play together: once per world turn, undocked, between expeditions, with every mibi with you together.
export const canWalk = () => !S.exp && S.carried.length > 0 && !isDocked() && S.walkTurn !== S.turn;
// The press that would bond at least one carried mibi says so first: a carried, unbonded mibi with two plays.
export const playWouldBond = () => carriedMibis().some(m => !m.bonded && (m.plays || 0) + 1 >= BOND_PLAYS);
// The group play, state only: every mibi with you, in carried order, +1 outing and +1 play, then the bond on the third.
export function walkAll() {
  if (!canWalk()) return null; S.walkTurn = S.turn; const out = [];
  for (const q of carriedMibis()) { q.outings = (q.outings || 0) + 1; q.plays = (q.plays || 0) + 1; out.push({ m: q, bonded: bondCheck(q), grown: false }); }
  logEv('Played together · ' + listWords(out.map(o => o.m.name))); return out;
}
// The "plays left" lines, after a play: the unbonded mibis with one or two to go, one line per count, in carried order.
export function playsLeftLines(evs) {
  const out = [];
  for (const left of [2, 1]) { const names = evs.filter(e => !e.m.bonded && BOND_PLAYS - (e.m.plays || 0) === left).map(e => e.m.name); if (names.length) out.push(CARE_TEXT.playsLeft(names, left)); }
  return out;
}
