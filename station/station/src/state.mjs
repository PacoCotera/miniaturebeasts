// The Station's state: the save's Station part (`st` under mb-save-v8) and every rule as a pure
// function over it. No drawing, no DOM: the tests run this in Node. Screens call these and read
// the results; presentation events come back as return values, never as side effects on a renderer.
// The Companion page owns every top-level field of the save and reads these fields of `st`:
// accepted, dockN, known, probe, carryReqs, returned (with species, gs, and rg, the region it goes back to;
// none means region 1), and each mibi's id, name, sp, species, spName, born, since, sinceFloor, vigour
// (percent, written by normalize), elder (set once her family is seven generations deep), from, bonded.
// The care fields of a mibi (plays, grownTurn, notches, outings, bonded) are the Companion's; the Station mirrors them at the dock (mergeCare) and never writes one, except normalize's additive defaults and the one-time back-fill of plays from tends.
// Those keep their shape.
// mapSeen is the Station's own: what the docked save showed of the land at the last lift, so the map room can outline what the next
// trip adds (map-pane.mjs; base64 of 40,960 bytes, or null); mapSeenExp is the trip's number it was kept for (the game's exp_n).
import { currentLooks } from "../../species/framework/describe.mjs";
import { shedPod, SELF_KINSHIP, versionRefusal } from "../../species/framework/cross.mjs";
import { fromStream } from "../../species/framework/draws.mjs";
import { seeded24, seedFromText } from "../../core/base/random.mjs";
import { MIBI_NAMES as NAME_LIST_NOW, NAME_LISTS } from "../../play/src/names.mjs";
import { fill, capLine } from "./views/words.mjs";
import { landNameOf } from "./land.mjs";
import FRAME from "../../ui/specs/station/frame.json" with { type: "json" };
import CARE_KINDS from "../../ui/specs/station/care.json" with { type: "json" };
import HABITAT from "../../ui/specs/station/habitat.json" with { type: "json" };
import VIVARIUM from "../../ui/specs/station/vivarium.json" with { type: "json" };
import ROOM_RULES from "../../ui/specs/station/rooms-rules.json" with { type: "json" };
import { frameOf, frameIds, speciesIndex, speciesId, podGenome, chapterOf, chapterLooks, chapterSeal, genomeSha, nameCode, stampCode, checkGenome, genomeDigest, traitState, wornLooks, genomeProblems, quantizeGenome } from "./genome.mjs";

export const ST_SCHEMA = 4;
// The save is v10 (a realm of regions, written by the Companion; the release's reset starts every older save over, game.mjs readStored). The Station writes only `st`, keeps every other byte, and never writes over a save whose v is above SAVE_V.
export const SAVE_KEY = "mbrw-save-v8", SAVE_V = 10, SAVE_VS = [10], V7_KEY = "mbrw-exploration-v7";
export const OLD_SAVE_KEYS = ["mbrw-exploration-v1", "mbrw-exploration-v2", "mbrw-exploration-v3", "mbrw-exploration-v4", "mbrw-exploration-v5", "mbrw-exploration-v6", V7_KEY];
export const DEV_KEY = "mbrw-station-dev";
// The decided prices.
export const PRICE = { readTrait: 1, growE: 2, growS: 4, crossE: 0, crossS: 1 /* a pairing costs 1 Essence and no Energy (owner 2026-12-15 "ok" to the S1b price sheet) */, secondS: 2 /* a second pod from the same pairing: 2 Essence more (owner 2026-12-14 "yes to both") */, mend: 1, tier2E: 12, tier2D: 4 };
// Letting a pod go and releasing a mibi pay nothing (owner 2026-10-28 20:42 and 23:16): there is no price for them here.
// Pods at home: no rack and no cap (owner 2026-10-28 20:26, 20:36). Every pod brought home is in st.tray, in the order it came; st.waiting stays in the save's shape, always empty.
export const ROOM = 8, ROOMS_MAX = ROOM_RULES.max;   // places in a room, rooms in the Vivarium at most (rooms-rules.json)
export const ROOM_NAMES = ROOM_RULES.themes.map((t) => t.name), ROOM_THEMES = ROOM_RULES.themes.map((t) => t.id);
export const TIER = { 1: { shield: 3 }, 2: { shield: 4 } };
// The plates the dock leaves whole when it does not mend every plate (the bench's switch off): two, free; the switch on mends all at the price.
export const DOCK_MEND_FLOOR = 2;
// What Probe tier 2 gains, as data the bench shows (the fourth is reading the deep "?"). PLACEHOLDER wording; the copywriter's lists replace the strings.
export const TIER2_GAINS = [{ id: "reach", text: "reaches 4 cells" }, { id: "pods", text: "carries 3 pods" }, { id: "plates", text: "4 plates" }, { id: "deep", text: "reads the deep" }];
export const JUVENILE_TURNS = 2, CARRY_MAX = 3;   // young for 2 world turns; an elder is made by her family, never by turns
export const ELDER_DEPTH = 7;   // generations below her (owner 2026-11-19 20:5x: "id say... 7 generations. I like 7")
// A device clock before 2026 is unset: no `since` is written from it (normalize back-fills at the first good clock).
export const GOOD_CLOCK = Date.UTC(2026, 0, 1);
// The name lists live in ../../play/src/names.mjs (both devices read them): the current list es-pets-1 here, the archived en-short-1 (2026-10-27) for what pins today's English names.
export { NAME_LISTS, MIBI_NAMES_ARCHIVED, longestNames } from "../../play/src/names.mjs";
export const MIBI_NAMES = NAME_LIST_NOW;
// The list births draw from when no pool is passed: the current one. Tests, fixtures, goldens and layout cards that show the archived English names pin it with useNameList("en-short-1")
// (or the page's ?names=en-short-1); a game never calls it.
let listInUse = MIBI_NAMES;
export function useNameList(key) { const l = key == null ? MIBI_NAMES : Array.isArray(key) ? key : NAME_LISTS[key]; if (!l) throw new Error("no name list " + key); listInUse = l; return l; }
// --- names (the game designer's brief): a name never carries a digit and is never reused among living mibis, released ones included -----------------------------------------------------------
export const NAME_MAX = 10;
// PLACEHOLDER heads and tails for the compound names (tiers 2 and 3): the naming board's lists replace them; the tests inject their own.
export const NAME_HEADS = ["Ka", "Lo", "Mi", "Ne", "Pu", "Ro", "Su", "Te"], NAME_TAILS = ["ri", "sa", "mo", "vu", "li", "po"];
const SEPARATORS = " -’";
// How names compare: lowercase, accents removed, œ → oe, separators removed ("Mo-Mo" = "momo" = "Mómo"); the apostrophe folds to ’.
export const nameKey = (s) => String(s).replace(/'/g, "’").toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").split("").filter((c) => !SEPARATORS.includes(c)).join("");
// The pool in its fixed order: the twelve names, then heads[k mod H] + tails[⌊k / H⌋] for k = 0 … H·T − 1, then head + tail + tail in the same order (tails[(⌊k/H⌋) mod T], tails[⌊k / (H·T)⌋]); then, only if all of
// those are used (never reached in play: a safety net), capitalised letter names of two letters and up so a draw never fails. A candidate that is used (by nameKey), holds a digit or is longer than NAME_MAX is skipped.
export function* namePool({ names = listInUse, heads = NAME_HEADS, tails = NAME_TAILS } = {}) {
  for (const n of names) yield n;
  const H = heads.length, T = tails.length;
  for (let k = 0; k < H * T; k++) yield heads[k % H] + tails[Math.floor(k / H)];
  for (let k = 0; k < H * T * T; k++) yield heads[k % H] + tails[Math.floor(k / H) % T] + tails[Math.floor(k / (H * T))];
  for (let k = 0; ; k++) { let s = "", x = k; do { s = String.fromCharCode(97 + (x % 26)) + s; x = Math.floor(x / 26) - 1; } while (x >= 0); if (s.length < 2) s += "a"; yield s[0].toUpperCase() + s.slice(1); }
}
const usedKeys = (st) => st.namesUsed || (st.namesUsed = []);
// The next name: the first in pool order whose key is not used, appended to st.namesUsed (never pruned).
export function drawName(st, pool = {}) {
  const used = new Set(usedKeys(st));
  for (const c of namePool(pool)) { const k = nameKey(c); if (/\d/.test(c) || [...c].length > NAME_MAX || used.has(k)) continue; st.namesUsed.push(k); return c; }
}
export const PLACE_WORD = { meadow: "meadow", pond: "pond edge", rock: "rock field", wood: "wood", cave: "cave" };
// Where something lay, as a phrase after "found" or "left" (the editor's ground table, one place for every screen that says a pod's ground):
// in the meadow, at the pond edge, in the rock field, in the wood, in the cave.
export const PLACE_AT = {
  meadow: "in the meadow", pond: "at the pond edge", rock: "in the rock field", wood: "in the wood", cave: "in the cave"
};
export const placeAt = (place) => PLACE_AT[place] ?? "in the wild";
// The origin line is one sentence: "Found <where>, <what happened>." Each half is at most 24 characters with its comma or full stop, so the sentence breaks after the comma (design/style-guide/station-layouts.md, Pods, Origin).
export const FIND_WORD = { shake: "as {who} shook dry", calm: "as {who} felt safe", curl: "as {who} curled up", meal: "as {who} ate well",
  grab: "after a grab for fruit", warm: "as {who} warmed up", dig: "in a fresh hole", fog: "in a fog bank", still: "as {who} settled",
  air: "as {who} aired out", slab: "it lay under a slab", ground: "it lay buried", deep: "it lay deep below", cave: "it lay buried",
  shed: "of {name}'s line" }; // shed: a returned mibi's pod; the words are a placeholder until the copywriter's C18 lands (owed)
// Developer settings (their own key, never in the shared save). The economy is "decided" by default: the playtest runs
// on the decided prices with no free top-up on each crate (owner 2026-11-18 13:3x). "loose" stays as a developer
// choice; a saved "loose" the developer never chose (no economyChosen) is dropped on load (game.mjs loadSettings).
export const DEFAULT_SETTINGS = { jump: "arrival", light: null, economy: "decided", topUp: { e: 2, d: 3, s: 4 }, sealedOpen: false,
  rooms: null, budScale: 1, firstBud: true, sittingWait: "hours", adultTurns: JUVENILE_TURNS, mockDelay: 20, growCap: 10, painter: "mock",
  instantGrowPreset: "rule", watchMs: 60000, realmSleep: false, restOn: "room" };

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const plural = (n, w, p) => n + " " + (n === 1 ? w : p || w + "s");
// The release's one-time notice: a save that came out of the reset (the save says `resetFrom`) and a Station part that has not shown it yet (`st.resetSeen`).
export const resetNotice = (st, sv) => !!(sv && sv.resetFrom != null && st && !st.resetSeen);
export const aAn =(w) => (/^[aeiou]/i.test(w) ? "an " : "a ") + w;
// The article alone ("an" before a vowel); up: capital.
export const art = (word, capital) => (capital ? cap(aAn(word).split(" ")[0]) : aAn(word).split(" ")[0]);
export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const lowerFirst = (s) => (s ? s[0].toLowerCase() + s.slice(1) : s);   // a refusal after "Pair them · " reads on from the dot

// --- the record ------------------------------------------------------------------------------------
export const START = { e: 4, d: 6, s: 6 };   // fresh-save-amounts-1 (greybox, the owner's to tune): the first pairing and growing; a brand-new save only
// A Station part that is more than brand new: a mibi, a pod, a growing pod (caps), a room built, or a change in Energy, Data or Samples.
// Such a part belongs to its realm and is never dropped or written over by a Companion with another world
// (the same test is in src/platform/station-old-out.mjs).
const filled = (list) => Array.isArray(list) && list.some(Boolean);
export const kept = (st) => !!st && ([st.mibis, st.tray, st.waiting, st.caps].some(filled) || (st.rooms | 0) > 1
  || st.e !== START.e || st.d !== START.d || st.s !== START.s);
// --- the nursery's capsules (station step 5; owner 2026-11-21 15:0x "3 capsules is ok") ------------------------
// THE count of capsules: one number. A capsule holds nothing (null), a bud (growing, then ready), or a young that hatched and has not been moved yet ({ young: mibiId }: it waits in its capsule and the capsule grows no other pod; nothing makes one until step 7).
export const CAPSULES = 3;
// The rules that predate the capsules read and write `st.bud`, the one pod growing. It stays as an accessor (never saved: the save holds `st.caps`) on the capsule being worked (withCapsule), else the first bud, so
// the hatch and the cross room play as today until their steps. Setting it puts a bud in the working capsule, else the first free one; setting null empties the working capsule, else the first with a bud.
const WORKING = new WeakMap();
const isBud = (c) => !!c && !c.young;
const firstBud = (caps) => caps.findIndex(isBud);
export function installBud(st) {
  if (Object.getOwnPropertyDescriptor(st, "bud")?.get) return st;
  const old = st.bud; delete st.bud;
  if (!Array.isArray(st.caps)) st.caps = [];
  st.caps = st.caps.slice(0, CAPSULES); while (st.caps.length < CAPSULES) st.caps.push(null);
  if (old && typeof old === "object" && !st.caps.some(isBud)) { const i = st.caps.findIndex((c) => !c); st.caps[i >= 0 ? i : 0] = old; }
  Object.defineProperty(st, "bud", { configurable: true, enumerable: false,
    get() { const i = WORKING.has(this) ? WORKING.get(this) : firstBud(this.caps); return i >= 0 && isBud(this.caps[i]) ? this.caps[i] : null; },
    set(v) { const w = WORKING.has(this) ? WORKING.get(this) : null;
      if (!v) { const i = w ?? firstBud(this.caps); if (i != null && i >= 0) this.caps[i] = null; return; }
      const cur = firstBud(this.caps), i = w ?? (cur >= 0 ? cur : this.caps.findIndex((c) => !c)); this.caps[i >= 0 ? i : 0] = v; } });   // a bud that is there is replaced (the old single-bud way); a new bud goes to a free capsule through growPod, grow and doCross, never through this
  return st;
}
// Run a rule that speaks of `st.bud` on capsule i.
export function withCapsule(st, i, fn) { const had = WORKING.has(st), was = WORKING.get(st); WORKING.set(st, i); try { return fn(); } finally { if (had) WORKING.set(st, was); else WORKING.delete(st); } }
// Make capsule i (or none) the one `st.bud` speaks of until the next call: the Incubator's hatch plays on the capsule the player chose in the nursery.
export function setWorking(st, i) { if (i == null) WORKING.delete(st); else WORKING.set(st, i); }
export const capsuleFree = (st, want) => (want != null && !st.caps[want] ? want : st.caps.findIndex((c) => !c));   // the wanted capsule when it is free, else the first free one, -1 when none
export const capsuleBuds = (st) => st.caps.map((c, i) => (isBud(c) ? i : -1)).filter((i) => i >= 0);
export function freshSt(wid, turn, now = Date.now()) {
  return installBud({ schema: ST_SCHEMA, wid: wid == null ? null : wid, at: now, turn: turn || 0, e: START.e, d: START.d, s: START.s,
    tray: [], waiting: [], samples: [], accepted: [], devBay: [], known: [], met: [], knownIds: [], metIds: [], readOnce: {}, guide: {}, libSeen: {}, readEver: false, freeId: false, firstMibi: true,
    mibis: [], nextMibi: 1, nameN: 0, namesUsed: [], bud: null, rooms: 1, sheds: [], sitting: null, moments: {}, welcomeGiven: false, owed: [], doorAt: null, wish: {}, face: {}, sittingCrates: [], outbox: [],
    // eldersByFamily: a new game never holds an elder of the old turn clock (normalize keepOldElders runs once, on a save without
    // it); landSeed: your land's own seed, made at the first run and kept (land.mjs); an older save gets one when it is first read
    dock: { docked: false, at: now }, dockN: 0, carryReqs: [], carrySeq: 0, carryRefusedSeen: 0, probe: null, mendFull: false, watchDay: "",
      returned: [], log: [], tripRecs: [], mapSeen: null, mapSeenExp: null, landSeed: seedFromText("land:" + wid + ":" + now) >>> 0,
      eldersByFamily: true });
}
// Her diary (land-diary-1): one small entry for each thing that mattered, kept on the mibi in the save:
// { kind, turn, at (ms, when the clock is set), ...what }. Nothing is ever cut; the words are made when it is shown
// (views/diary-lines.mjs). A mibi from before has none: her first line is made from her record, the rest start here.
export function diaryNote(st, mibi, entry, now = Date.now()) {
  if (!mibi) return;
  if (!Array.isArray(mibi.diary)) mibi.diary = [];
  mibi.diary.push({ kind: entry.kind, turn: st.turn | 0, ...(now >= GOOD_CLOCK ? { at: now } : {}), ...entry });
}
// The land's own two lines (land-diary-own-1), counted in the minutes she is followed awake (intents/land.mjs minuteDone): the ground she
// stands on, and who of yours stands in her close view. Each is written ONCE per mibi when a tally first reaches OWN_MINUTES: her favourite
// ground, and her first companion (the line goes in both diaries; one that has a companion already keeps her first). Tallies live on the
// mibi (`spots` by ground letter; `ranged` by the other's id, kept on the one with the lower id so a pair has one count).
export const OWN_MINUTES = 3;
const hasNote = (mibi, kind) => (mibi.diary ?? []).some((entry) => entry.kind === kind);
// `where`: { patch, home (her patch is a home ground), mark (the landmark she stands at) }; each is kept on the entry only when it holds.
function ownSpot(st, mibi, ground, now, where) {
  if (!ground || hasNote(mibi, "spot")) return false;
  const spots = mibi.spots ?? (mibi.spots = {});
  if ((spots[ground] = (spots[ground] | 0) + 1) < OWN_MINUTES) return false;
  const kept = Object.fromEntries(["patch", "home", "mark"].filter((key) => where[key]).map((key) => [key, where[key]]));
  diaryNote(st, mibi, { kind: "spot", ground, ...kept }, now);
  return true;
}
function ownCompany(st, mibi, other, now) {
  if (!other || (hasNote(mibi, "ranges") && hasNote(other, "ranges"))) return false;
  const low = other.id < mibi.id ? other : mibi, key = String(Math.max(other.id, mibi.id)), ranged = low.ranged ?? (low.ranged = {});
  if ((ranged[key] = (ranged[key] | 0) + 1) < OWN_MINUTES) return false;
  let wrote = false;
  for (const [self, friend] of [[mibi, other], [other, mibi]]) {
    if (hasNote(self, "ranges")) continue;
    diaryNote(st, self, { kind: "ranges", with: friend.id, withName: friend.name }, now); wrote = true;
  }
  return wrote;
}
export function landOwn(st, mibi, { ground, ...where }, nearIds, now = Date.now()) {
  let wrote = ownSpot(st, mibi, ground, now, where);
  for (const id of nearIds) wrote = ownCompany(st, mibi, mibiById(st, id), now) || wrote;
  return wrote;
}
export function logEv(st, t) { st.log.push("T" + (st.turn + 1) + " · " + t); if (st.log.length > 60) st.log.splice(0, st.log.length - 60); }

// A pod's or mibi's frame: by species id, else by the Companion's index.
export const speciesOf = (x) => x.species ?? speciesId(x.sp);
export const frameFor = (x) => frameOf(speciesOf(x));
export const spName = (x) => frameFor(x)?.species.name ?? "unknown";
// A starting mibi's chapters read: every open one; a sealed chapter only once it is opened in play (readMibi), so its stamp carries no shut sealed chapter.
const openChapterIds = (frame) => frame.chapters.filter((c) => !c.sealed).map((c) => c.id);
const mibiFromGenome = (frame, genome) => {
  const sha = genomeSha(genome);
  return { genome, sha, code: nameCode(sha), read: openChapterIds(frame) };
};
// The migration steps, in order, each idempotent on its own output: forward only, logged. Step 2: a v8 `st` written by the stand-in (schema 1) becomes the research loop.
// Pods keep their identity (the genome is sampled from the pod's seed); studies start again; an existing
// mibi becomes a founder from its seed, fully read. The Companion-read fields keep their shape.
function toResearch(st, now) {
  const out = Object.assign(freshSt(st.wid, st.turn, now), st);
  out.schema = 2;
  const notes = [];
  const podOf = (p) => {
    const q = { id: p.id, sp: p.sp, species: speciesOf(p), g: p.g, how: p.how, gs: p.gs >>> 0, k: p.k ?? null, n: p.n || 0, idd: p.idd ? 1 : 0, newSp: 0, read: [], fresh: p.fresh ? 1 : 0 };
    const fr = frameOf(q.species); if (fr) q.genome = podGenome(fr, q.gs);
    if (p.st && p.st.some(Boolean)) notes.push(`${q.species} pod ${q.id}: its studies start again as chapters`);
    return q;
  };
  out.tray = (st.tray || []).map(podOf); out.waiting = (st.waiting || []).map(podOf);
  out.knownIds = [...new Set((st.known || []).map(speciesId).filter(Boolean))]; out.metIds = [...new Set((st.met || []).map(speciesId).filter(Boolean))];
  out.readOnce = {}; out.guide = {}; out.readEver = !!(st.studyPaid && Object.keys(st.studyPaid).length);
  out.mibis = (st.mibis || []).map((m, i) => {
    const q = { id: m.id, name: m.name, sp: m.sp, species: speciesOf(m), gs: m.gs >>> 0, born: m.born || 0, from: m.from || { n: 0, g: "", how: "" }, mem: m.mem || null, outings: m.outings || 0, notches: m.notches || 0, bonded: !!m.bonded, ...(m.places ? { places: m.places } : {}),
      parents: null, bay: i, paint: null, released: false };
    const fr = frameOf(q.species); if (fr) Object.assign(q, mibiFromGenome(fr, podGenome(fr, q.gs)));
    return q;
  });
  out.bud = null;
  if (st.inc && st.inc.m) { const m = st.inc.m, species = speciesOf(m), fr = frameOf(species);
    if (fr) { const genome = podGenome(fr, m.gs >>> 0); out.bud = { kind: "founder", species, sp: m.sp, genome, sha: genomeSha(genome), start: st.inc.start, minutes: st.inc.mins || 5, firstEver: false, parents: null, from: m.from, read: openChapterIds(fr) }; } }
  out.sitting = null; out.moments = {}; out.welcomeGiven = false; out.wish = {}; out.outbox = []; out.devBay = [];
  delete out.seen; delete out.studiedW; delete out.studyPaid; delete out.inc;
  rebuildGuide(out);
  logEv(out, `Save migrated to the research loop (schema 2)` + (notes.length ? " · " + notes.join(" · ") : ""));
  return out;
}
// Step 3, the carried set: the old single request ("swap") becomes an add in the queue when the Companion has not applied it (the Station never cleared withReq, so withSeen decides); the old mibi stays carried.
function toCarry(st, now, sv) {
  const r = st.withReq;
  if (r && r.seq > ((sv && sv.withSeen) || 0) && !carriedIds(st, sv).includes(r.id)) { st.carryReqs = [{ seq: 1, op: "add", id: r.id }]; st.carrySeq = 1; } else { st.carryReqs = []; st.carrySeq = 0; }
  delete st.withReq; st.carryRefusedSeen = st.carryRefusedSeen || 0;
  return st;
}
// Step 4, the rooms: the housed, in (bay, id) order, take room floor(i / 8) and slot i mod 8; a save over eight housed gets the rooms it needs, free (game designer); a released mibi holds no place; no pod is owed for a release made before this step.
// `bays` and each mibi's `bay` stay (room * 8 + slot) for one release, so a rolled-back Station reads a coherent save.
function toRooms(st) {
  const housedNow = st.mibis.filter((m) => !m.released).sort((a, b) => (a.bay ?? 0) - (b.bay ?? 0) || a.id - b.id);
  housedNow.forEach((m, i) => { m.room = Math.floor(i / ROOM); m.slot = i % ROOM; m.bay = m.room * ROOM + m.slot; });
  for (const m of st.mibis) if (m.released) { m.room = null; m.slot = null; }
  st.rooms = clamp(Math.ceil(housedNow.length / ROOM), 1, ROOMS_MAX); st.sheds = [];
  st.bays = Math.min(12, ROOM * st.rooms);
  return st;
}
const STEPS = [[2, toResearch], [3, toCarry], [4, toRooms]];
export function migrate(st, now = Date.now(), sv = null) {
  if (!st || st.schema >= ST_SCHEMA) return st;
  let out = st;
  for (const [n, step] of STEPS) if (n > (out.schema || 0)) { out = step(out, now, sv); out.schema = n; }
  return out;
}
// An older save may still hold the reading room's bench (readingPod, readHome, a pod's store). The Data a store held goes back to the pocket, so nothing paid is lost.
function dropBench(st) {
  for (const p of st.tray) if (p.store) { if (Number.isFinite(p.store.d) && p.store.d > 0) st.d += p.store.d | 0; delete p.store; }
  delete st.readingPod; delete st.readHome;
}
// The features built in rooms (features.mjs; additive, no schema bump): an older save has none.
function normalizeFeatures(st) {
  if (!Array.isArray(st.features)) st.features = [];
  if (!Number.isInteger(st.featBuilt)) st.featBuilt = st.features.length;
}
// Pairing time (additive, no schema bump): an older save keeps no clock of rests. `pairedAt` is dropped, everybody starts rested,
// and the expeditions it already holds never count.
function normalizePairTime(st) {
  for (const mibi of st.mibis || []) delete mibi.pairedAt;
  const pt = st.pairTime;
  if (pt && typeof pt === "object" && pt.seen && typeof pt.seen === "object") { pt.walks = pt.walks | 0; pt.floor = pt.floor | 0; return; }
  st.pairTime = { walks: 0, seen: {}, floor: Math.max(0, ...(Array.isArray(st.tripRecs) ? st.tripRecs : []).map((rec) => rec?.num | 0)) };
}
// What a record may lack after an older write.
export function normalize(st, now = Date.now()) {
  installBud(st);   /* the nursery's capsules (additive, no schema bump): an older save's one bud goes in the first capsule */
  for (const k of ["tray", "waiting", "samples", "accepted", "devBay", "known", "met", "knownIds", "metIds", "mibis", "returned", "log", "outbox", "releases", "sittingCrates", "owed", "sheds", "bayHeld", "tripRecs"]) if (!Array.isArray(st[k])) st[k] = [];
  if (!Array.isArray(st.cassettes)) st.cassettes = [];   /* cassettes brought home (keepCassettes; additive, no schema bump) */
  if (st.waiting.length) { st.tray.push(...st.waiting); st.waiting = []; }   /* no rack: the pods that waited on the mat are at home with the rest, in the order they came (additive, no schema bump) */
  dropBench(st);   /* the reading room's bench and the Data store are gone: a save that still carries them loses them (additive, no schema bump) */
  st.outbox = st.outbox.filter((o) => o.sitting);   /* the Caddy is called only for the sitting's portrait: an old Grow or Cross entry never goes (additive, no schema bump) */
  if (st.welcomePending) { st.owed.unshift({ key: null, at: 0, source: "welcome" }); st.welcomeGiven = true; }   /* an older save kept the waiting welcome as a flag: it joins the queue, first as it was (additive, no schema bump) */
  delete st.welcomePending;
  for (const o of st.owed) if (!o.source) o.source = "moment";   /* an older queue held moments only */
  if (st.doorAt === undefined) st.doorAt = null;   /* the sitting's door: null until it first opens on this save (sitting.mjs openSittingDoor); additive, no schema bump */
  for (const k of ["readOnce", "guide", "moments", "wish", "guideNotes", "face"]) if (!st[k] || typeof st[k] !== "object") st[k] = {};
  if (!st.libSeen || typeof st.libSeen !== "object") st.libSeen = libSnapshot(st);   /* the looks the Library had shown when it was last opened full screen (build spec 4.2, "new"): a save from before it holds none, so what it knows now is not new; additive, no schema bump */
  if (!st.taught || typeof st.taught !== "object") st.taught = {}; if (!st.taught.carry || typeof st.taught.carry !== "object") st.taught.carry = {}; if (!Number.isInteger(st.taught.carries)) st.taught.carries = 0;   /* the controls' teaching (taught.carry.{research,habitat,library}, taught.call, the carries made so far): additive, no schema bump */
  st.dock = st.dock || { docked: false, at: now };
  if (!(st.face.room >= 0 && st.face.room < ROOMS_MAX)) st.face.room = 0;   /* the room the whole last showed (additive, no schema bump) */
  for (const r of st.returned) if (r && r.species === undefined) r.species = speciesId(r.sp);   /* a returned pod from before it carried its species: 0-2 resolve, -1 stays null; additive, no schema bump */
  for (const p of st.tray.concat(st.waiting)) { p.species = speciesOf(p); if (!Array.isArray(p.read)) p.read = []; if (!Array.isArray(p.first)) p.first = [];   /* p.first (the traits whose look this pod showed first) is optional in a save: an older pod loads with none and shows no mark; no schema bump, the default is the migration */ const fr = frameFor(p); if (fr && !p.genome) p.genome = podGenome(fr, p.gs >>> 0, p.dv); }
  for (const m of st.mibis) { m.species = speciesOf(m); const fr = frameFor(m); m.spName = fr ? fr.species.name : null; if (fr && !m.genome) Object.assign(m, mibiFromGenome(fr, podGenome(fr, m.gs >>> 0))); if (fr) m.genome = quantizeGenome(fr, m.genome);   /* blends on the step (2026-10-09): idempotent; m.sha (the painting key) and m.code stay */ if (!m.from) m.from = { n: 0, g: "", how: "" }; if (!Array.isArray(m.habits)) m.habits = []; if (!Array.isArray(m.walked)) m.walked = []; if (m.portrait === undefined) m.portrait = null;
    if (!Number.isInteger(m.since) || m.since <= 0) { delete m.since; delete m.sinceFloor; if (now >= GOOD_CLOCK) { m.since = now; m.sinceFloor = true; } }   /* an older save holds no clock for the mibi: it has been yours for at least this long, written once and never again (additive, no schema bump); an unset clock writes nothing and the first good one does */
    if (!(m.growAt > 0) && m.grownTurn == null && (st.turn | 0) - (m.born || 0) < JUVENILE_TURNS && now >= GOOD_CLOCK) m.growAt = now + GROW_UP_MS;   /* a young mibi in a save with no hatch clock counts its two hours from this load (additive, no schema bump) */ if (m.grewSeen === undefined) m.grewSeen = !(m.growAt > now && m.grownTurn == null);   /* grew-up line: false while she is young, true for one grown already (additive, no schema bump) */
    m.plays = m.plays > 0 ? m.plays | 0 : m.tends > 0 ? m.tends | 0 : 0; if (m.grownTurn === undefined) m.grownTurn = null;   /* plays: the Companion's Play together count; an older save back-fills it once from its tends, which stay unread (additive, no schema bump) */ }
  keepOldElders(st); for (const m of st.mibis) { pageOf(m); m.vigour = Math.round(100 * vigourOf(m)); }   /* her page's state: an older mibi keeps what it had read (looked, doings fully sighted); additive, no schema bump */
  normalizePairTime(st); normalizeFeatures(st); if (!Array.isArray(st.roomMeta)) st.roomMeta = []; if (!Array.isArray(st.finds)) st.finds = [];   /* each room's theme, and the themed finds held at home (rooms-rules.json; additive, no schema bump): a room with no entry is the i-th theme, settled */
  if (!Array.isArray(st.carryReqs)) st.carryReqs = []; if (!(st.carrySeq >= 0)) st.carrySeq = 0; if (!(st.carryRefusedSeen >= 0)) st.carryRefusedSeen = 0;
  delete st.bench;   /* the bench's day ledger is gone (2026-11-03): an older save's copy is dropped, nothing else changes */
  knowKinds(st, st); syncKnown(st);   /* a save from before: the kinds its Station still holds (keepsakes, met list) are known */
  claimExisting(st); renameDigits(st);
  return st;
}
// Every name the save already holds is used: living and released mibis, the release records, the field-guide notes and the parents of a child or a bud.
function claimExisting(st) {
  const used = usedKeys(st), add = (n) => { if (typeof n === "string" && n) { const k = nameKey(n); if (!used.includes(k)) used.push(k); } };
  for (const m of st.mibis) { add(m.name); for (const q of m.parents || []) add(q?.name); }
  for (const r of st.releases) add(r?.name);
  for (const list of Object.values(st.guideNotes)) for (const n of Array.isArray(list) ? list : []) add(n?.name);
  if (st.bud) for (const q of st.bud.parents || []) add(q?.name);
}
// A name with a digit is renamed in id order from the pool, and what refers to it follows: the `of` of any mibi's origin, the parents of any child or the bud (by id), the release record (by id) and the field-guide
// note (by code). Idempotent; the log says each once.
function renameDigits(st) {
  for (const m of [...st.mibis].sort((a, b) => a.id - b.id)) {
    if (!/\d/.test(m.name)) continue;
    const old = m.name, fresh = drawName(st); followName(st, m, old, fresh);
    logEv(st, "Renamed " + old + " to " + fresh);
  }
}
// A mibi takes a new name and what refers to the old one follows.
function followName(st, m, old, fresh) {
  m.name = fresh;
  for (const x of st.mibis) { const of = x.from?.of; if (Array.isArray(of)) x.from.of = of.map((n) => (n === old ? fresh : n)); for (const q of x.parents || []) if (q && q.id === m.id) q.name = fresh; }
  if (st.bud) { const of = st.bud.from?.of; if (Array.isArray(of)) st.bud.from.of = of.map((n) => (n === old ? fresh : n)); for (const q of st.bud.parents || []) if (q && q.id === m.id) q.name = fresh; }
  for (const r of st.releases) if (r && r.id === m.id) r.name = fresh;
  for (const list of Object.values(st.guideNotes)) for (const n of Array.isArray(list) ? list : []) if (n && n.code === m.code && n.name === old) n.name = fresh;
}
// --- naming one's mibi (namer.json; The namer) -------------------------------------------------------------------------------------------------------------------------
// What stops a name from being saved, in the order the say line gives it: fewer than two letters; a character past NAME_MAX; a mark first, last or beside another mark (space, hyphen, ’); a species' name; a clan's name; a name another living
// mibi holds (the holder's name says it). `atDone` adds the mark last, which is only refused at Done. Returns null when the name can be saved, else { key: short | full | first | last | twice | species | clan | taken, holder? }.
export function nameProblem(st, m, text, atDone = true) {
  const t = String(text ?? "").replace(/'/g, "’"), cs = [...t], marks = cs.map((c) => SEPARATORS.includes(c));
  if (cs.filter((c, i) => !marks[i]).length < 2) return { key: "short" };
  if (cs.length > NAME_MAX) return { key: "full" };
  if (marks[0]) return { key: "first" };
  if (marks.some((x, i) => x && marks[i + 1])) return { key: "twice" };
  if (atDone && marks.at(-1)) return { key: "last" };
  const k = nameKey(t);
  for (const id of frameIds()) { const f = frameOf(id); if (nameKey(f.species.name) === k) return { key: "species" }; if (f.taxonomy?.clanName && nameKey(f.taxonomy.clanName) === k) return { key: "clan" }; }
  const held = st.mibis.find((x) => x !== m && !x.released && nameKey(x.name) === k); if (held) return { key: "taken", holder: held.name };
  return null;
}
// The next names of the pool, as births draw them, that this mibi could be given (not used, not held at home, not a species' or clan's name, not over the limit): n of them, nothing consumed.
export function peekNames(st, m, n = 12, pool = {}) {
  const used = new Set(usedKeys(st)), out = [];
  for (const c of namePool(pool)) {
    if (out.length >= n) break;
    if (/\d/.test(c) || [...c].length > NAME_MAX || used.has(nameKey(c)) || nameProblem(st, m, c)) continue;
    out.push(c);
  }
  return out;
}
// A young in her capsule who is given a name, or keeps hers, is named: the hatch card is done.
function nameYoung(st, mibi) { const waiting = st.caps.find((cap) => cap?.mibi === mibi); if (waiting) delete waiting.unnamed; }
// Saves a name: exactly the mibi's own is Keep (nothing written, nothing logged); a refused name changes nothing; otherwise the name is the mibi's (a change of case only is a rename too), what refers to the old one follows and its key is used.
export function renameMibi(st, m, text) {
  const t = String(text ?? "").replace(/'/g, "’");
  if (t === m.name) { nameYoung(st, m); return { ok: true, kept: true, name: m.name }; }
  const why = nameProblem(st, m, t); if (why) return { ok: false, why };
  nameYoung(st, m);
  const old = m.name; followName(st, m, old, t);
  diaryNote(st, m, { kind: "named", name: t, again: (m.diary || []).some((entry) => entry.kind === "named") });
  const used = usedKeys(st), k = nameKey(t); if (!used.includes(k)) used.push(k);
  logEv(st, "Renamed " + old + " to " + t);
  return { ok: true, kept: false, name: t, old };
}
// known/met as Companion indexes (the Companion reads them) follow knownIds/metIds, the Station's truth.
function syncKnown(st) {
  for (const id of st.knownIds) if (!st.metIds.includes(id)) st.metIds.push(id);
  st.known = st.knownIds.map(speciesIndex).filter((i) => i >= 0); st.met = st.metIds.map(speciesIndex).filter((i) => i >= 0);
}
export function rebuildGuide(st) {
  st.guide = {};
  for (const m of st.mibis) { const fr = frameFor(m); if (fr && m.genome) for (const ch of fr.chapters) for (const [t, looks] of chapterLooks(fr, ch, m.genome)) guideAdd(st, fr.species.id, t, looks); }
  for (const p of st.tray.concat(st.waiting)) { const fr = frameFor(p); if (fr && p.genome) for (const id of p.read) { const ch = chapterOf(fr, id); if (ch) for (const [t, looks] of chapterLooks(fr, ch, p.genome)) guideAdd(st, fr.species.id, t, looks); } }
}
export function guideAdd(st, species, traitId, looks) { const g = st.guide[species] || (st.guide[species] = {}), a = g[traitId] || (g[traitId] = []); for (const l of looks) if (!a.includes(l)) a.push(l); }
export const guideLooks = (st, species, traitId) => st.guide[species]?.[traitId] ?? [];
// A look is new in the Library (build spec 4.2) when it was found since the Library was last opened full screen: libSeen holds the guide as it stood at that open, and opening it again takes it up to date.
export const libSnapshot = (st) => JSON.parse(JSON.stringify(st.guide || {}));
// The Library's seen record is written when the player leaves the Library (game.mjs goScreen): `note` is { <species>: { <trait>: [looks] } } as taken on entry (library.mjs seenNote), added to st.libSeen look by look.
export const libRecord = (st, note) => { if (!st.libSeen || typeof st.libSeen !== "object") st.libSeen = {}; for (const [sp, traits] of Object.entries(note || {})) { const g = st.libSeen[sp] || (st.libSeen[sp] = {}); for (const [t, looks] of Object.entries(traits)) { const a = g[t] || (g[t] = []); for (const l of looks) if (!a.includes(l)) a.push(l); } } };
export const libNewLooks = (st, species, traitId) => { const seen = st.libSeen?.[species]?.[traitId] ?? []; return guideLooks(st, species, traitId).filter((l) => !seen.includes(l)); };

// The band of a crate's reach (explored of the land, `of`): thirds of it, all of it, none for a crate with no map (cargo.json regions.report.reach.thresholds)
export const reachBand = (c) => { const of = c.of | 0, x = c.explored | 0; return of <= 0 ? "" : x * 3 < of ? "underThird" : x * 3 < 2 * of ? "underTwoThirds" : x < of ? "underAll" : "all"; };

// --- what the Station can know about the Companion (read-only) -----------------------------------
export const hasWorld = (sv) => !!(sv && sv.wid && typeof sv.seed === "number");
export const docked = (st) => !!(st.dock && st.dock.docked);

// The Bay's table: the crates that crossed from the Companion's hold at the dock and wait here sealed, three at most (owner 11-25 07:1x: "three sealed crates ... that get unloaded at dock"). Opening takes from this list. Nothing aboard counts here.
export const BAY_MAX = 3;
export const bayCrates = (st) => (Array.isArray(st.bayHeld) ? st.bayHeld : []).filter((c) => !st.accepted.includes(c.id));
// The crates still aboard the Companion (its save's bay and the dev bay), not yet crossed or opened.
// The cassettes the Companion brought home (cassettes-build-1a3, owner 12-11 "yes, as drawn"). At each dock the Companion lists every
// one it carried or has brought, in its save's `cassettes`; the dock keeps each once, by its realm and number, in `st.cassettes`. A kept
// cassette waits: whose bed (the owner's id and name), the looks' words, the genes and the realm's seed. A row that is not whole is
// skipped, never an error. The nursery's shelf lists the waiting ones (cassette-shelf.mjs).
const cassetteRowOk = (row) => !!row && Number.isInteger(row.no) && Number.isInteger(row.seed) && Number.isInteger(row.owner)
  && typeof row.name === "string" && Array.isArray(row.words) && !!row.cassette && typeof row.cassette === "object";
const cassetteKey = (row) => row.seed + ":" + row.no;
// The cassette a crate says it carries (its key, seed:no), as the crate screen names it: whose, her kind, and rare or not.
// It waits on the shelf or sits in a pod; one already used up is not named. null when the Station keeps no such row.
export function cassetteHeld(st, key) {
  const row = (st.cassettes ?? []).find((kept) => kept.key === key) ?? (st.tray ?? []).find((pod) => pod.cassette?.key === key)?.cassette;
  return row ? { key, name: row.name, species: row.cassette.species, rare: row.cassette.reach === true } : null;
}
export function keepCassettes(st, sv) {
  if (!Array.isArray(st.cassettes)) st.cassettes = [];
  const listed = sv && Array.isArray(sv.cassettes) ? sv.cassettes : [];
  const known = (key) => st.cassettes.some((kept) => kept.key === key) || (st.cassettesUsed ?? []).includes(key) ||
    (st.tray ?? []).some((pod) => pod.cassette?.key === key);
  // waiting, used up, or in a pod
  const fresh = listed.filter(cassetteRowOk).filter((row) => !known(cassetteKey(row)));
  for (const row of fresh) {
    const { seed, no, owner, name } = row;
    const words = row.words.map(String);
    const cassette = structuredClone(row.cassette);
    st.cassettes.push({ key: cassetteKey(row), seed, no, owner, name, words, ...cassetteWhere(row), cassette });
  }
  return fresh.length;
}
// Where it lay: its spot (0 her place, 1 where she stops, 2 a plain stone) and, when listed, the place (a key of PLACE_WORD).
const cassetteWhere = (row) => ({ spot: [1, 2].includes(row.spot) ? row.spot : 0, ...(typeof row.place === "string" ? { place: row.place } : {}) });
export const aboardCrates = (st, sv) => (sv && Array.isArray(sv.bay) ? sv.bay : []).concat(st.devBay).filter((c) => !st.accepted.includes(c.id) && !(st.bayHeld || []).some((h) => h.id === c.id));
// The trip record of every ended expedition (homecoming-2a): its number, days and places walked, sent whether or not a crate was sealed.
// Each is kept once in st.tripRecs (the last TRIPS_KEPT): { num, days, walked, crate }, crate true when a sealed crate came with it.
// The crate carries it (crossCrates puts days and walked on the crate it holds); one with no crate is the empty crate record (emptyTrips).
// It also carries the habits noted (habit rows, whole numbers) and the landmarks found (names, and each one's kind: its number in the Companion's four kinds) on that expedition; a record without them reads as none.
// A trip an older Companion sent has no days: it is skipped, and an older crate has none (read as none).
const TRIPS_KEPT = 40;
const learnedOf = (row) => ({ habits: (Array.isArray(row.habits) ? row.habits : []).filter(Number.isInteger), landmarks: (Array.isArray(row.landmarks) ? row.landmarks : []).filter((name) => typeof name === "string"), landmarkKinds: Array.isArray(row.landmark_kinds) ? row.landmark_kinds.filter(Number.isInteger) : [] });
const tripFresh = (st, row) => !!row && Number.isInteger(row.n) && Number.isInteger(row.days) && !st.tripRecs.some((kept) => kept.num === row.n);
export function keepTrips(st, sv) {
  if (!Array.isArray(st.tripRecs)) st.tripRecs = [];
  const aboard = (sv && Array.isArray(sv.bay) ? sv.bay : []).concat(st.devBay, st.bayHeld);
  for (const row of sv && Array.isArray(sv.trips) ? sv.trips : []) {
    if (!tripFresh(st, row)) continue;
    const crate = aboard.some((one) => one.n === row.n), rec = { num: row.n, days: row.days, walked: row.walked | 0, ...learnedOf(row), crate };
    if (!crate) rec.shown = false;   // an empty crate waits to be opened at the dock; older records have no flag: nothing waits
    st.tripRecs.push(rec);
  }
  st.tripRecs = st.tripRecs.slice(-TRIPS_KEPT);
}
// The trips that carried nothing home: the empty crate records, oldest first.
export const emptyTrips = (st) => st.tripRecs.filter((rec) => !rec.crate);
// The empty crates the dock has not opened yet (their screen has not shown): oldest first.
export const emptyWaiting = (st) => emptyTrips(st).filter((rec) => rec.shown === false);
// The crossing (16b: the one place): the sealed crates leave the Companion's hold into the Station-held list, in their order, while there is room; the rest stay aboard. The Companion reads st.bayHeld and lets go of those it holds.
export function crossCrates(st, sv) {
  if (!Array.isArray(st.bayHeld)) st.bayHeld = [];
  keepTrips(st, sv);
  const crossed = [];
  for (const crate of aboardCrates(st, sv)) {
    if (st.bayHeld.length >= BAY_MAX) break;
    const held = JSON.parse(JSON.stringify(crate)), rec = st.tripRecs.find((kept) => kept.num === crate.n);
    if (rec) { held.days = rec.days; held.walked = rec.walked; held.habits = rec.habits ?? []; held.landmarks = rec.landmarks ?? []; held.landmarkKinds = rec.landmarkKinds ?? []; }
    st.bayHeld.push(held); crossed.push(crate.id);
  }
  st.devBay = st.devBay.filter((c) => !crossed.includes(c.id));
  return { crossed: crossed.length, aboard: aboardCrates(st, sv).length, held: st.bayHeld.length };
}
export const mibiById = (st, id) => st.mibis.find((m) => m.id === id) || st.caps?.find((c) => c?.young === id)?.mibi || null;   // a young waiting in her capsule is known by id too: she joins st.mibis when placed (placeYoung)
export const podById = (st, id) => st.tray.find((p) => p.id === id) || null;
// The carried set lives on the Companion (`sv.carried`); the Station reads it and asks for changes through the request queue `st.carryReqs`.
// carriedIds is the one accessor: the Companion's carried list (or the old single `with` of a save the Companion has not migrated), as ids of the Station's mibis that are not released.
export function carriedIds(st, sv) {
  if (st.lost) return [];   // a Companion held as lost carries nobody: what it carried is home
  const raw = sv && Array.isArray(sv.carried) ? sv.carried : sv && sv.with != null ? [sv.with] : [];
  return raw.filter((id) => { const m = mibiById(st, id); return m && !m.released; });
}
// The Companion's partner, as the Companion picks it: its lead if carried and grown, else the first grown mibi with it, else none (exploration partnerMibi). The Caddy's lifted line names it.
export function partnerOf(st, sv, settings = DEFAULT_SETTINGS) {
  const c = carriedIds(st, sv).map((id) => mibiById(st, id)).filter(Boolean), grown = (m) => !!m && isAdult(st, m, settings), l = c.find((m) => m.id === (sv && sv.lead));
  return grown(l) ? l : c.find(grown) || null;
}
// The requests the Companion has not applied yet, in seq order. The face shows them as pending, never as carried.
export const pendingCarry = (st, sv) => (st.carryReqs || []).filter((r) => r.seq > ((sv && sv.carrySeen) || 0)).sort((a, b) => a.seq - b.seq);
// The set as it will be once every request applies (the Companion's own rules: an add is refused when full, already carried or released; a home is a no-op when not carried).
export function projectCarried(st, sv) {
  const out = carriedIds(st, sv);
  for (const r of pendingCarry(st, sv)) {
    if (r.op === "home") { const i = out.indexOf(r.id); if (i >= 0) out.splice(i, 1); }
    else { const m = mibiById(st, r.id); if (m && !m.released && !out.includes(r.id) && out.length < CARRY_MAX) out.push(r.id); }
  }
  return out;
}
// R4b: the travellers' return. `st.face.carriedSeen` holds the ids the Companion carried when this was last read; each id in it that the carried set no longer holds has come home (the Companion applied its "home" at a dock): it walks in as a fresh arrival,
// its roomSince = now (the clock must be good), and the ids now carried are written back. Read on every save read while docked (sitting.mjs mergeHome) and at the dock. Returns the ids that came home.
// The Companion is lost (Settings, Your Companion): its carried mibis are home at once. `st.lost` (the time) holds it so, even in a walk,
// until the old one docks and has put them home itself (rules/dock.mjs take_lost). Returns the ids that came home.
export function markLost(st, sv, now = Date.now()) {
  const ids = carriedIds(st, sv);
  st.lost = now; st.lostWith = ids.slice(); logEv(st, "Companion lost");
  (st.face ??= {}).carriedSeen = [];   // they are home already: not new arrivals when the old one docks
  return ids;
}
// Who the Companion carried when it was lost, or now when it is not (the words of the Companion set aside).
export const carriedBeforeLost = (st, sv) => (st.lost ? (st.lostWith ?? []) : carriedIds(st, sv));
// The old Companion docked and its carried list is empty, or it has taken this dock (a mibi asked along since is then its own):
// it knows, and the mark goes.
function settleLost(st, sv) {
  const raw = sv && Array.isArray(sv.carried) ? sv.carried : sv && sv.with != null ? [sv.with] : [];
  if (st.lost && docked(st) && (raw.length === 0 || ((sv && sv.dockSeen) | 0) >= st.dockN)) { delete st.lost; delete st.lostWith; }
}
export function noteCarried(st, sv, now = Date.now()) {
  settleLost(st, sv);
  const f = (st.face ??= {}), was = Array.isArray(f.carriedSeen) ? f.carriedSeen : [], held = carriedIds(st, sv), back = was.filter((id) => !held.includes(id));
  for (const id of back) { const m = mibiById(st, id); if (m && !m.released && now >= GOOD_CLOCK) m.roomSince = now; }
  f.carriedSeen = held.slice(); return back;
}
export const homeMibis = (st, sv) => { const c = carriedIds(st, sv); return st.mibis.filter((m) => !m.released && !c.includes(m.id) && !inStore(m)); };   // tucked away: not at home
// A Station request to take a mibi with the Companion or bring it home: queued, applied by the Companion at the dock. why: "full" | "carried" | "not-carried" | "released" | "unknown".
function carryOp(st, sv, m, op) {
  if (!m || !mibiById(st, m.id)) return { ok: false, why: "unknown" };
  const proj = projectCarried(st, sv);
  if (op === "add") { if (m.released) return { ok: false, why: "released" }; if (inStore(m)) return { ok: false, why: "tucked" }; if (proj.includes(m.id)) return { ok: false, why: "carried" }; if (proj.length >= CARRY_MAX) return { ok: false, why: "full" }; }
  else if (!proj.includes(m.id)) return { ok: false, why: "not-carried" };
  st.carryReqs.push({ seq: ++st.carrySeq, op, id: m.id });
  logEv(st, op === "add" ? m.name + " chosen to go with you" : m.name + " chosen to come home");
  return { ok: true };
}
export const carryAdd = (st, sv, m) => carryOp(st, sv, m, "add");
export const carryHome = (st, sv, m) => carryOp(st, sv, m, "home");
// On save: the ops the Companion has applied or refused are gone (carrySeq is never reused).
export function trimCarryReqs(st, sv) { const seen = (sv && sv.carrySeen) || 0; if (st.carryReqs.some((r) => r.seq <= seen)) st.carryReqs = st.carryReqs.filter((r) => r.seq > seen); }
// The Companion's refusal to show once on Habitat: the newest refused add (why "full") that is a Station mibi and not yet seen. Other reasons show nothing.
export function carryRefusal(st, sv) {
  const seen = st.carryRefusedSeen || 0, list = sv && Array.isArray(sv.carryRefused) ? sv.carryRefused : [];
  const r = list.filter((x) => x && x.seq > seen && x.why === "full" && mibiById(st, x.id)).sort((a, b) => b.seq - a.seq)[0];
  return r ? { seq: r.seq, id: r.id, name: mibiById(st, r.id).name } : null;
}
export function seenCarryRefusal(st, sv) { const r = carryRefusal(st, sv); if (r) st.carryRefusedSeen = r.seq; return r; }
// The turn an adult became an elder by the old clock (16 turns an adult), or null: read
// only to keep an old save's elders, never to make one.
const OLD_ELDER_TURNS = 16;
function oldClockElderTurn(st, mibi) {
  const turn = stageTurn(st, mibi);
  if (mibi.grownTurn != null) return turn >= mibi.grownTurn + OLD_ELDER_TURNS ? mibi.grownTurn + OLD_ELDER_TURNS : null;
  const at = (mibi.born || 0) + JUVENILE_TURNS + OLD_ELDER_TURNS;
  return !(mibi.growAt > 0) && turn >= at ? at : null;
}
// Written once per save (st.eldersByFamily; a new game holds it from the start), with no day and no one through whom (nothing the old clock knew).
function keepOldElders(st) {
  if (st.eldersByFamily) return;
  st.eldersByFamily = true;
  for (const mibi of st.mibis) {
    const turn = mibi.elder ? null : oldClockElderTurn(st, mibi);
    if (turn != null) mibi.elder = { turn, through: null, throughName: null };
  }
}
// The stage: young on the clock (growAt, real ms; a mibi with none, on turns), an adult once grown, an elder once her
// family below runs ELDER_DEPTH generations (m.elder, written by settleElders); never by turns.
export function stageAt(m, turn, j) {
  if (m.elder) return 'elder';
  if (m.grownTurn != null) return 'adult';
  const age = turn - (m.born || 0); return (m.growAt > 0 ? Date.now() < m.growAt : age < j) ? 'juvenile' : 'adult';   // a hatched mibi grows up on the real clock (growAt, ms); one without it, on turns
}
export const GROW_UP_MS = 2 * 3600 * 1000;   // a young mibi grows up two real hours after it hatched (owner 2026-11-18 14:3x, 11-19 14:11)
export const mibiStage = (st, m, settings = DEFAULT_SETTINGS) => stageAt(m, stageTurn(st, m), settings.adultTurns ?? JUVENILE_TURNS);   // a tucked-away mibi's clocks are stopped (stageTurn)
// Warm her nest (owner 2026-12-31 "yes to warm"): on a young one's card, 10 Energy brings her grow-up 10 minutes nearer, at once,
// as often as she is young and he has the Energy. The grow-up time is her saved growAt, so a reload keeps what was paid;
// one with under 10 minutes left is grown by the press (stageAt reads growAt against the clock).
export const WARM_ENERGY = 10, WARM_MS = 10 * 60 * 1000;
export const warmable = (st, mibi, settings = DEFAULT_SETTINGS, now = Date.now()) =>
  !mibi.released && mibi.growAt > now && mibiStage(st, mibi, settings) === "juvenile";
export function warmNest(st, mibi, settings = DEFAULT_SETTINGS, now = Date.now()) {
  if (!warmable(st, mibi, settings, now) || st.e < WARM_ENERGY) return { ok: false };
  st.e -= WARM_ENERGY; mibi.growAt -= WARM_MS;
  logEv(st, "Warmed her nest · " + mibi.name + " · " + spendText(WARM_ENERGY, 0, 0));
  return { ok: true, grown: mibi.growAt <= now };
}
// The family below a mibi: the longest line of grown young that runs down from her, parent to young, through either parent.
// Her young count once they are grown (a pod, a bud or a young still growing does not); a young let go while still young never
// counts. The pedigree is walked through the records of mibis let go too.
const countsAsYoung = (st, child, settings) => (child.released ? !child.releasedYoung : mibiStage(st, child, settings) !== "juvenile");
function youngOf(st, settings) {
  const kids = new Map();
  for (const child of st.mibis.filter((one) => countsAsYoung(st, one, settings))) {
    for (const parent of (child.parents || []).filter((one) => one && one.id != null)) {
      kids.set(parent.id, [...(kids.get(parent.id) || []), child]);
    }
  }
  return kids;
}
function grownYoung(st, settings) {
  const kids = youngOf(st, settings), down = new Map();
  const line = (id, seen) => {
    if (down.has(id) || seen.has(id)) return down.get(id) ?? 0;
    seen.add(id);
    const depth = Math.max(0, ...(kids.get(id) || []).map((child) => 1 + line(child.id, seen)));
    seen.delete(id); down.set(id, depth); return depth;
  };
  return { line: (id) => line(id, new Set()), kids };
}
// The mibi at the seventh step of her deepest line: the young who made the seventh generation (the lowest id when several do).
function throughOf(mibi, fam) {
  let cur = mibi;
  for (let step = 1; step <= ELDER_DEPTH && cur; step++) {
    const deep = (child) => fam.line(child.id) >= ELDER_DEPTH - step;
    cur = (fam.kids.get(cur.id) || []).filter(deep).sort((first, second) => first.id - second.id)[0];
  }
  return cur ?? null;
}
// How deep her family runs now, never less than it has been (mibi.below: young let go or tucked away take nothing from it).
export function generationsBelow(st, mibi, settings = DEFAULT_SETTINGS, fam = grownYoung(st, settings)) {
  return Math.max(mibi.below | 0, fam.line(mibi.id));
}
// The moment her family reaches seven generations deep, an adult becomes an elder for good: mibi.elder = { turn, at, through,
// throughName } and a line in her diary. Returns the mibis that turned.
export function settleElders(st, settings = DEFAULT_SETTINGS, now = Date.now()) {
  const fam = grownYoung(st, settings), turned = [];
  for (const mibi of st.mibis.filter((one) => !one.released)) {
    const depth = fam.line(mibi.id); if (depth > (mibi.below | 0)) mibi.below = depth;
    if (mibi.elder || depth < ELDER_DEPTH || mibiStage(st, mibi, settings) === "juvenile") continue;
    const via = throughOf(mibi, fam), at = now >= GOOD_CLOCK ? { at: now } : {};
    mibi.elder = { turn: st.turn | 0, ...at, through: via?.id ?? null, throughName: via?.name ?? null };
    diaryNote(st, mibi, { kind: "elder", through: mibi.elder.through, throughName: mibi.elder.throughName }, now);
    logEv(st, mibi.name + " is an elder now"); turned.push(mibi);
  }
  return turned;
}
// Who walked with a trip record: its carried set, else (an older record) its partner.
export const tripCarried = (rec) => (Array.isArray(rec.carried) ? rec.carried : rec.partner != null ? [rec.partner] : []);
export const tierNow = (st, sv) => (st.probe && st.probe.tier) || (sv && sv.tier) || 1;
export const podName = (p) => (p.idd ? spName(p) + " pod" : "unknown pod");
// The sentence in its two halves, which are the two lines under the pod; a pod with no find has one.
export function podOriginLines(p) {
  const where = "Found " + (PLACE_AT[p.g] || "out in the wild"), find = FIND_WORD[p.how];
  return find ? [where + ",", find.replace("{who}", p.idd ? aAn(spName(p)) : "a wild mibi").replace("{name}", p.of || "a returned mibi") + "."] : [where + "."];
}
export const podOrigin = (p) => podOriginLines(p).join(" ");

// --- prices ------------------------------------------------------------------------------------------
export const price = (base, settings = DEFAULT_SETTINGS) => (settings.economy === "free" ? 0 : base);
export const canPay = (st, e, d, s) => st.e >= (e || 0) && st.d >= (d || 0) && st.s >= (s || 0);
// The materials a price is short of, as icons in the order of shortText, space-separated (the form of needKey's icons): "⚡ ◆", "◆"; "" when none is short.
export const shortIcons = (st, e, d, s) => [e > st.e ? "⚡" : "", d > st.d ? "◆" : "", s > st.s ? "❀" : ""].filter(Boolean).join(" ");
// What a refused spend says: the price and what she holds of it, "Needs ⚡8 · you have 0" (the Move to list's addShort form).
// With more than one material short each figure carries its icon: "Needs ⚡5 ◆2 · you have ⚡1 ◆0".
// Short of Energy alone, which a walk brings, it ends " · go out".
export function shortText(st, e, d, s) {
  const p = [["⚡", e, st.e], ["◆", d, st.d], ["❀", s, st.s]].filter(([, need, have]) => (need || 0) > have), many = p.length > 1;
  const asked = p.map(([icon, need]) => icon + need), held = p.map(([icon, , have]) => (many ? icon : "") + have);
  return "Needs " + asked.join(" ") + " · you have " + held.join(" ") + (p.length === 1 && p[0][0] === "⚡" ? " · go out" : "");
}
// The two forms of a log line or a button: what is gained and what is spent. One place, so the answer on the wording is a one-line change (forms PLACEHOLDER until the UI designer and copywriter answer).
export const gainText = (s) => "❀ +" + s;
export const spendText = (e, d, s) => [e ? "⚡ −" + e : "", s ? "❀ −" + s : "", d ? "◆ −" + d : ""].filter(Boolean).join(" ") || "free";
// [copy] the wait reads "⧗ 20 min": the unit word is here, one place. `w` the bud's wait in minutes, the last group (Create's Grow line, fix 6 N1a): "free" only when all four are 0
export const priceText = (e, d, s, w = 0) => [e ? "⚡ " + e : "", s ? "❀ " + s : "", d ? "◆ " + d : "", w ? "⧗ " + w + " min" : ""].filter(Boolean).join(" ") || "free";

// --- dock and the bay ------------------------------------------------------------------------------
export function probeNow(st, sv) {
  const c = sv || {}, tier = Math.max(c.tier || 1, st.probe ? st.probe.tier : 1), smax = TIER[tier].shield;
  if (st.probe && st.probe.seq > (c.probeSeen || 0)) return { shield: st.probe.shield, smax, tier };
  return { shield: c.shield == null ? smax : clamp(c.shield, 0, smax), smax, tier };
}
export function payMend(st, settings = DEFAULT_SETTINGS) {
  let paid = 0; const cost = price(PRICE.mend, settings);
  while (st.probe.shield < st.probe.smax && st.e >= cost) { st.e -= cost; st.probe.shield++; paid++; }
  if (paid) { st.probe.seq++; logEv(st, "Mended " + plural(paid, "plate") + (cost ? " · " + spendText(paid * cost, 0, 0) : "")); }
  return paid;
}
// The care the Companion earned, taken in at the dock and whenever the Station reads the save while docked. Max / OR only, so a repeated dock, a lift and redock and a reload change nothing; the Station never sets `bonded`
// itself and never writes a care field the Companion has not sent. Returns the ids of the mibis whose outings went up (they came home from a walk).
export function mergeCare(st, sv, seen = null) {   // seen: if given, each habit recorded for the first time is pushed to it as { id, habit } (the dock's plates)
  const home = [];
  for (const m of (sv && sv.mibis) || []) {
    const q = mibiById(st, m.id); if (!q) continue;
    const was = q.outings || 0;
    if (m.mem) q.mem = m.mem; if (m.places) q.places = m.places;
    q.outings = Math.max(was, m.outings || 0); q.notches = Math.max(q.notches || 0, m.notches || 0); q.plays = Math.max(q.plays || 0, m.plays || 0);
    if (m.grownTurn != null) q.grownTurn = q.grownTurn == null ? m.grownTurn : Math.max(q.grownTurn, m.grownTurn);
    q.bonded = !!q.bonded || !!m.bonded;
    if (q.outings > was) { home.push(q.id); for (const h of m.habitsDone || []) { const r = recordHabit(st, q, h); if (r.ok && seen) seen.push({ id: q.id, habit: h }); } }
  }
  for (const rec of (sv && Array.isArray(sv.trips)) ? sv.trips : []) for (const id of tripCarried(rec)) { const q = mibiById(st, id); if (q) for (const p of rec.places || []) recordWalk(st, q, p); }   // a set insert: the whole list every time is idempotent
  return home;
}
// Dock or lift (again: the Companion sits docked and docks once more, as when its expedition ended with a crate): docking always works; it brings the crates and the Probe (a break mended free, else up to two plates, then 1 Energy a plate while the switch is on).
export function dockKey(st, sv, settings = DEFAULT_SETTINGS, now = Date.now(), again = false) {
  if (!hasWorld(sv) && !st.devBay.length && !st.devWorld) return { ok: false, msg: "The Companion has no world yet: set out with it first" };
  if (docked(st) && !again) { st.dock = { docked: false, at: now }; logEv(st, "Companion lifted"); return { ok: true, lifted: true, msg: "Lifted · the Companion can set out" }; }
  const outMs = Math.max(0, now - (st.dock && Number.isFinite(st.dock.at) ? st.dock.at : now));   // the out-time of this outing: from the lift to the seat, a backwards clock counts as zero
  st.dock = { docked: true, at: now }; st.dockN = (st.dockN || 0) + 1;
  st.turn = Math.max(st.turn, (sv && sv.turn) || 0);
  const pr = probeNow(st, sv), broke = pr.shield <= 0, floor = Math.min(DOCK_MEND_FLOOR, pr.smax);
  let sh = pr.shield, free = 0; if (broke) { free = pr.smax; sh = pr.smax; } else if (sh < floor) { free = floor - sh; sh = floor; }
  st.probe = { shield: sh, smax: pr.smax, tier: pr.tier, seq: Math.max(st.probe ? st.probe.seq : 0, (sv && sv.probeSeen) | 0) + 1 };
  const paid = st.mendFull ? payMend(st, settings) : 0;
  // what came home with the Companion: the care it earned (mergeCare), the habits it did and the places it entered on the way
  const habits = [], home = mergeCare(st, sv, habits);
  // after crossCrates: the trip records are there to carry the receipt's pairing line
  const cross = crossCrates(st, sv), n = bayCrates(st).length, rested = turnPairTime(st, sv);
  const shelved = new Set(st.cassettes.map((kept) => kept.key));
  keepCassettes(st, sv);
  // the cassettes that came home outside a crate (a dark Probe's End, a full Bay, a dock mid-walk): the arrival names them
  const aboard = (sv && Array.isArray(sv.bay) ? sv.bay : []).concat(st.devBay);
  const crated = new Set(aboard.flatMap((c) => (Array.isArray(c.cassettes) ? c.cassettes : [])));
  const loose = st.cassettes.map((kept) => kept.key).filter((key) => !shelved.has(key) && !crated.has(key));
  logEv(st, "Companion docked" + (n ? " · " + plural(n, "crate") : "") + (cross.aboard ? " · " + cross.aboard + " aboard, the dock is full" : ""));
  return { ok: true, docked: true, loose, home, habits, rested, mend: { free, paid, broke, spent: paid * price(PRICE.mend, settings) }, crates: n, crossed: cross.crossed, aboard: cross.aboard, msg: n ? "Docked · " + plural(n, "sealed crate") + " in the bay" : broke ? "Docked · the shield is mended free" : "Docked · the bay is empty" };
}
// The world's events a crate carries (the Companion's `world.ev`, specs/world-events.md): [kind, place, who, n]. The kinds the Companion says; a kind or a shape this Station does not know is skipped, never an error.
export const WORLD_EV_KINDS = ["grown", "elder", "lampLow", "lampOut", "shift", "herd", "storm", "fruit", "stirring", "young", "quiet"];
export function readWorldEv(c) {
  const ev = c && c.world && Array.isArray(c.world.ev) ? c.world.ev : [];
  return ev.filter((e) => Array.isArray(e) && e.length === 4 && WORLD_EV_KINDS.includes(e[0]) && (e[1] === null || typeof e[1] === "string") && (e[2] === null || Number.isInteger(e[2])) && Number.isInteger(e[3]))
    .map(([kind, place, who, n]) => ({ kind, place, who, n }));
}
// A crate whose met list holds a kind makes it known when it is opened (a note of any range met it too): -> the kinds new to the player.
// At load the Station itself is the crate: what it still holds (st.met, st.samples) names kinds the same way.
function knowKinds(st, crate) {
  const fresh = [];
  for (const sp of [...(crate.met || []), ...(crate.samples || []).map((note) => note.sp)]) {
    const id = typeof sp === "string" ? sp : speciesId(sp);
    if (id && frameOf(id) && !st.knownIds.includes(id)) { st.knownIds.push(id); fresh.push(id); }
  }
  return fresh;
}
// Opening the bay: one arrival per crate, in order, each accepted exactly once (the ids are kept).
export function openBay(st, sv, settings = DEFAULT_SETTINGS, now = Date.now()) { return openCrates(st, sv, settings, now, bayCrates(st)); }
// The same for the crates named (a run opens them one at a time, T-20261016-216: the crates not yet opened stay sealed in the bay when the player leaves).
export function openCrates(st, sv, settings = DEFAULT_SETTINGS, now = Date.now(), cs = bayCrates(st)) {
  if (!cs.length) return { ok: false, plays: [] };   // the crates wait at the Bay, docked or not
  const plays = [];
  for (const c of cs) {
    st.accepted.push(c.id); if (st.accepted.length > 60) st.accepted.splice(0, st.accepted.length - 60);
    const top = settings.economy === "loose" && !c.dev ? settings.topUp || DEFAULT_SETTINGS.topUp : { e: 0, d: 0, s: 0 };
    st.e += (c.e | 0) + top.e; st.d += (c.d | 0) + top.d; st.s += (c.s | 0) + top.s;
    const ids = [], skipped = [], home = Math.max(st.turn, c.turn | 0);   // the turn the crate's pods come home at
    for (const q of c.pods || []) {
      const species = q.species ?? speciesId(q.sp), fr = frameOf(species);
      if (!fr) { skipped.push(q.id); continue; }   // a malformed record never breaks the bay; it is named, never dropped silently
      const pod = { id: c.id + ":" + q.id, sp: q.sp ?? speciesIndex(species), species, g: q.g, how: q.how, gs: q.gs >>> 0, k: q.k ?? null, ...(c.rg ? { rg: c.rg } : {}), n: c.n, idd: 0, newSp: 0, read: [], fresh: 1, homeTurn: home, ...(q.dv ? { dv: q.dv } : {}), genome: q.genome && !checkGenome(fr, q.genome).length ? q.genome : podGenome(fr, q.gs >>> 0, q.dv), shed: q.shed ?? null, ...(q.how === "night" && q.nm ? { nm: q.nm } : {}), ...(q.shed != null ? { of: q.of ?? (st.sheds || []).find((r) => r.id === q.shed)?.name ?? null } : {}), ...(q.why === "new" || q.why === "bond" ? { why: q.why } : {}) };   // why a shed pod is special (the Companion says it: a new species, you fed it); the card that shows it is not built
      if (q.shed != null) { const rec = (st.sheds || []).find((r) => r.id === q.shed); if (rec) rec.state = "found"; }   // a shed pod opened: its record is kept for the Library
      st.tray.push(pod);   // no rack: every pod comes home
      ids.push(pod.id);
    }
    for (const q of c.samples || []) { if (!Array.isArray(st.samples)) st.samples = []; st.samples.push({ id: c.id + ":" + q.id, lo: q.lo ?? null, name: q.name ?? null, sp: q.sp ?? null, habit: q.habit, item: q.item, chapter: q.chapter, n: c.n, turn: c.turn | 0 }); }   // W4: the samples a crate brings wait for the bench (a later stage); one per habit of a wild one, tagged with its chapter
    for (const sp of c.met || []) { const id = typeof sp === "string" ? sp : speciesId(sp); if (id && !st.metIds.includes(id)) st.metIds.push(id); }
    const before = st.turn; st.turn = Math.max(st.turn, c.turn | 0);
    const paid = st.mendFull && st.probe ? payMend(st, settings) : 0;
    const gained = { e: (c.e | 0) + top.e, d: (c.d | 0) + top.d, s: (c.s | 0) + top.s };   // what the crate brought, the top-up with it; the plates it paid for cost `spent` Energy
    const cass = (Array.isArray(c.cassettes) ? c.cassettes : []).map((key) => cassetteHeld(st, key)).filter(Boolean);   // sealed with it
    plays.push({ c, ids, cass, skipped, fresh: knowKinds(st, c), events: readWorldEv(c), paid, spent: paid * price(PRICE.mend, settings), gained, turnFrom: before, turnTo: st.turn, top });
    logEv(st, "Crate " + c.n + " opened · " + plural(ids.length, "pod") + " · +" + gained.e + " Energy +" + gained.d + " Data +" + gained.s + " Essence" + (cass.length ? " · " + plural(cass.length, "cassette") : "") + (skipped.length ? " · not opened, no species: " + skipped.join(", ") : ""));
  }
  st.devBay = st.devBay.filter((c) => !st.accepted.includes(c.id));
  if (Array.isArray(st.bayHeld)) st.bayHeld = st.bayHeld.filter((c) => !st.accepted.includes(c.id));
  syncKnown(st);
  return { ok: true, plays };
}

// --- what a mibi has done: habits watched, places been ----------------------------------------------------------
// A habit is one of the species' routine acts (the frame's `habits`). It is recorded when a resident is kept in focus for a minute of its routine (`watchResident`, the bench),
// and at the dock for what the mibi with the player did on the walk; a place is recorded once for every place the mibi entered while with the player (`recordWalk`, at the dock).
export const WATCH_MS = 60000;   // the default of settings.watchMs
// A habit only seen in the field: the bench's watch never records it (calm is felt, not watched); it is recorded at the dock from the habits the Companion's mibi did (mergeCare).
export const FIELD_ONLY_HABITS = ["calm", "tiptoe", "stone-sense", "slab-lift", "break-through", "bank-dig", "high-look", "ride-current", "pod-carry", "dew-find", "find-hug", "fog-lift", "fog-wait", "catch-strike", "beacon-sit", "wind-stream", "wave-hello", "hop-down"];
export const habitsOf = (m) => (Array.isArray(m.habits) ? m.habits : []);
// The places a mibi has been: where its pod came from, and every place it walked to.
// A founder keeps its pod's place first, then the walk order; a bred mibi's places are only the ones it walked to (its "from.g" is its parent's).
export const placesOf = (m) => [...new Set([m.from?.how === "cross" ? null : m.from?.g, ...(m.walked || [])].filter(Boolean))];
export function recordHabit(st, m, habit) {
  if (!m || !habit) return { ok: false };
  const fr = frameFor(m); if (!fr || !(fr.habits || []).includes(habit)) return { ok: false, msg: "not a habit of " + (fr ? fr.species.name : "that species") };
  if (!Array.isArray(m.habits)) m.habits = []; if (m.habits.includes(habit)) return { ok: false, again: true };
  m.habits.push(habit); diaryNote(st, m, { kind: "habit", habit });
  logEv(st, fill(HABITAT.strings.watchPlate, { name: m.name, habit: HABITAT.strings.watchHabits[habit] ?? habit })); return { ok: true };
}
export function recordWalk(st, m, place) {
  if (!m || !place) return { ok: false };
  if (!Array.isArray(m.walked)) m.walked = []; if (m.walked.includes(place) || m.from?.g === place) return { ok: false, again: true };
  m.walked.push(place); return { ok: true };
}
// The bench's watch: a resident kept in focus for a minute of its routine records the habit it was doing. Under a minute records nothing.
export function watchResident(st, m, habit, focusedMs) {
  if (!m || m.released) return { ok: false };
  if (!(focusedMs >= WATCH_MS)) return { ok: false, short: true };
  return seeAtHome(st, m, habit);
}

// --- Data for a watch (the owner's rule, 2026-11-03: Data comes only when something happens; the price sheet, economy-tuning-1) -----------------------------------------
// A watch of a resident at home pays HABIT_DATA, at most once a real local calendar day (owner 2026-12-15 "ok" to the S1b price sheet).
// A habit never seen before always pays its one, and counts as that day's one.
// The day it last paid is kept in the save (st.watchDay, "YYYY-MM-DD"; an older save has none and pays on its first watch),
// so a dock or a reload does not pay again.
export const HABIT_DATA = 1;
const pad2 = (num) => String(num).padStart(2, "0");
const dayKey = () => { const day = new Date(Date.now()); return day.getFullYear() + "-" + pad2(day.getMonth() + 1) + "-" + pad2(day.getDate()); };
const paidToday = (st) => st.watchDay === dayKey();
const markPaid = (st) => { st.watchDay = dayKey(); };
// A habit seen at home: recordHabit says ok for a first sighting and that pays. (A habit the Companion's mibi did on a walk is recorded at the dock and is paid in the walk's yield, not here.)
export function seeAtHome(st, m, habit) {
  const r = recordHabit(st, m, habit); if (r.ok) { st.d += HABIT_DATA; markPaid(st); }
  return r;
}
const watchClocks = new WeakMap();   // st -> { id: ms }, never saved
// Habits that need a thing only a room has (a bed: she curls up asleep); a watch on your land never gives them (land-doings-1).
export const ROOM_ONLY_HABITS = ["sleep-curled"];
const unseenHabit = (mibi, skip = []) => { const fr = frameFor(mibi); return fr && (fr.habits || []).find((name) => !FIELD_ONLY_HABITS.includes(name) && !skip.includes(name) && !habitsOf(mibi).includes(name)); };
// The watch clock of one resident: adds the frame's time (clamped to 250 ms) and says whether the watch is done; a done watch starts over.
function tickWatchClock(st, mibi, dtMs, need) {
  let clocks = watchClocks.get(st); if (!clocks) watchClocks.set(st, clocks = {});
  clocks[mibi.id] = (clocks[mibi.id] || 0) + Math.max(0, Math.min(250, +dtMs || 0));
  if (clocks[mibi.id] < need) return false;
  clocks[mibi.id] = 0; return true;
}
// The ms of watching her still to run before this watch is done, or null before it has begun (the clock of tickWatchClock, never saved).
export const watchLeftMs = (st, mibi, settings = DEFAULT_SETTINGS) => {
  const ran = watchClocks.get(st)?.[mibi.id];
  return ran ? (settings.watchMs ?? WATCH_MS) - ran : null;
};
// A done watch pays: the first habit not yet seen, else the day's one if none was paid today.
function payWatch(st, mibi, habit) {
  if (habit) { const seen = seeAtHome(st, mibi, habit); return { ok: true, done: true, earned: seen.ok ? HABIT_DATA : 0, habit: seen.ok ? habit : null }; }
  if (paidToday(st)) return { ok: true, done: true, earned: 0, habit: null };
  st.d += HABIT_DATA; markPaid(st);
  return { ok: true, done: true, earned: HABIT_DATA, habit: null };
}
// Whether a watch of this resident has anything left to pay now: a habit not yet seen, or the day's one unpaid.
export const watchPays = (st, mibi) => !!unseenHabit(mibi) || !paidToday(st);
// The resident shown on Habitat, watched for dtMs (clamped to 250 ms a frame). At watchMs of awake time the watch is done: it records the first of the frame's habits it has not been seen doing and earns for it; with none left it earns the day's one if none was paid today. The clock then starts over.
const watchWith = ({ st, sv, mibi, dtMs, settings, skip }) => {
  if (!mibi || mibi.released || carriedIds(st, sv).includes(mibi.id)) return { ok: false, earned: 0 };
  const habit = unseenHabit(mibi, skip);
  if (!tickWatchClock(st, mibi, dtMs, settings.watchMs ?? WATCH_MS)) return { ok: true, done: false, earned: 0, habit: null };
  return payWatch(st, mibi, habit);
};
export const benchWatch = (st, sv, mibi, dtMs, settings = DEFAULT_SETTINGS) => watchWith({ st, sv, mibi, dtMs, settings, skip: [] });
// The same watch on your land (land-doings-1): one clock and one day's pay with the room's; the habits only a room can show are not given.
export const landWatch = (st, sv, mibi, dtMs, settings = DEFAULT_SETTINGS) => (
  watchWith({ st, sv, mibi, dtMs, settings, skip: ROOM_ONLY_HABITS }));

// --- pods: read cost, glint, compare, return ----------------------------------------------------
// A chapter's read price: 1 Data a trait; half, rounded up, once it was read on an earlier pod of the species;
// the first read ever free; a read chapter is free to look at again; a sealed chapter has no price.
export function readCost(st, p, chapterId, settings = DEFAULT_SETTINGS) {
  const fr = frameFor(p), ch = fr && chapterOf(fr, chapterId); if (!ch) return null;
  if (p.read.includes(chapterId)) return 0;
  if (ch.sealed && !settings.sealedOpen) return null;
  if (!st.readEver) return 0;
  const n = ch.traits.length, half = (st.readOnce[fr.species.id] || []).includes(chapterId);
  return price((half ? Math.ceil(n / 2) : n) * PRICE.readTrait, settings);
}
// A glint: this chapter of the species has been read on some pod, this pod's chapter is unread, and this pod
// carries a look not yet seen in that species. It says "new here", never what.
// Only the goal's read rule and a pod's goal traits ask it now; no screen shows it.
export function glint(st, p, chapterId) {
  if (!p.idd || p.read.includes(chapterId)) return false;
  const fr = frameFor(p), ch = fr && chapterOf(fr, chapterId); if (!ch || !p.genome) return false;
  if (!(st.readOnce[fr.species.id] || []).includes(chapterId)) return false;
  return chapterLooks(fr, ch, p.genome).some(([t, ls]) => { const seen = guideLooks(st, fr.species.id, t); return ls.some((l) => !seen.includes(l)); });
}
// Letting a pod go (the pod inventory's design): it only tidies and pays nothing; a shed pod keeps its line (shed, of, genome) to be found again as itself; every read on it stays on the species (the field guide keeps what was read), and the Companion learns of it at the next dock.
export function returnPod(st, p) {
  if (!st.tray.includes(p)) return { ok: false };
  leavePod(st, p);
  st.returned.push({ id: p.id, sp: p.sp, species: speciesOf(p), g: p.g, gs: p.gs >>> 0, ...(p.dv ? { dv: p.dv } : {}), k: p.k || null,
    ...(p.rg ? { rg: p.rg } : {}), ...(p.shed != null ? { shed: p.shed, of: p.of ?? null, genome: structuredClone(p.genome) } : {}) });
    if (st.returned.length > 30) st.returned.shift();
  logEv(st, "Let " + aAn(podName(p)) + " pod go · its reads stay in the field guide");
  return { ok: true, msg: "Back to the " + (PLACE_WORD[p.g] || "wild") + " · its reads stay in the field guide" };
}
// A pod leaves home (grown, let go).
function leavePod(st, p) { st.tray = st.tray.filter((q) => q !== p); }

// --- the goal on a pod: the looks pinned for a species (st.wish, the goal's one record in the save) -------------------------------------
// A pod carries the goal when it glints on a chapter that holds a goal trait, or when a chapter read shows a goal look. Returns the goal's trait ids it touches ([] when none).
export function podGoalTraits(st, p) {
  if (!p || !p.idd) return [];
  const fr = frameFor(p), want = (st.wish && st.wish[speciesOf(p)]) || {}; if (!fr || !Object.keys(want).length) return [];
  const out = [];
  for (const ch of fr.chapters) for (const t of ch.traits) {
    if (!(t.id in want)) continue;
    if (p.read.includes(ch.id)) { const looks = chapterLooks(fr, ch, p.genome).find(([id]) => id === t.id)?.[1] ?? []; if (looks.includes(want[t.id])) out.push(t.id); }
    else if (glint(st, p, ch.id)) out.push(t.id);
  }
  return out;
}
export const podGoal = (st, p) => podGoalTraits(st, p).length > 0;

// --- residents and the Probe (as built) --------------------------------------------------------------
// The bench's switch: whether the dock mends every plate at its price (on) or only brings it to the floor, free (off). Nothing else sets it.
export function setMendFull(st, on) { st.mendFull = !!on; logEv(st, st.mendFull ? "The dock mends every plate" : "The dock mends two plates, free"); }
export function mendPlate(st, settings = DEFAULT_SETTINGS) {
  const pr = st.probe; if (!docked(st) || !pr || pr.shield >= pr.smax) return { ok: false };
  const cost = price(PRICE.mend, settings); if (st.e < cost) return { ok: false, msg: "Mend a plate · " + shortText(st, cost, 0, 0) };
  st.e -= cost; pr.shield++; pr.seq++; logEv(st, "Mended a plate" + (cost ? " · " + spendText(cost, 0, 0) : "")); return { ok: true };
}
export const tier2Ready = (st, settings = DEFAULT_SETTINGS) => docked(st) && !!st.probe && st.probe.tier < 2 && canPay(st, price(PRICE.tier2E, settings), price(PRICE.tier2D, settings), 0);
export function installTier2(st, settings = DEFAULT_SETTINGS) {
  if (!tier2Ready(st, settings)) return { ok: false }; st.e -= price(PRICE.tier2E, settings); st.d -= price(PRICE.tier2D, settings);
  st.probe = { shield: TIER[2].shield, smax: TIER[2].shield, tier: 2, seq: st.probe.seq + 1 };
  logEv(st, "the Probe upgrade is fitted"); return { ok: true, msg: "the Probe upgrade is fitted · " + TIER2_GAINS.map((g) => g.text).join(", ") };
}
// The bud: M2 grows it; for now a migrated bud only reports ready when its minutes have passed.
export const budProgress = (st, settings = DEFAULT_SETTINGS, now = Date.now()) => { const B = st.bud; if (!B) return 0; if (B.early) return 1; const scale = settings.budScale === "instant" ? 1e9 : settings.budScale || 1; return clamp(((now - B.start) * scale) / (B.minutes * 60000), 0, 1); };
// The wall-clock minutes a growing bud has left under the current settings (the preset's speed-up shortens the number shown), rounded up (the Incubator's "ready in about {n} min", owner ruling 3). At normal pace it is at least 1; with a speed-up, under a minute left is 0 ("ready in under a minute").
export const budMinutesLeft = (st, settings, now) => {
  const B = st.bud; if (!B) return 0;
  const scale = settings.budScale === "instant" ? 1e9 : settings.budScale || 1, left = (B.minutes / scale) * (1 - budProgress(st, settings, now));
  return scale > 1 && left < 1 ? 0 : Math.max(1, Math.ceil(left - 1e-9));
};
export const budReady = (st, settings, now) => !!st.bud && budProgress(st, settings, now) >= 1;
// Several capsules grow at once: the first ready one (its index, -1 for none), whether any is ready, and making the first ready one the capsule the legacy `st.bud` rules (the Incubator screen, Hatch) speak of.
export const readyCapsule = (st, settings, now) => capsuleBuds(st).find((i) => withCapsule(st, i, () => budReady(st, settings, now))) ?? -1;
export const anyBudReady = (st, settings, now) => readyCapsule(st, settings, now) >= 0;
export function pickCapsule(st, settings, now) { const i = readyCapsule(st, settings, now); setWorking(st, i >= 0 ? i : null); return i; }
// The leaves of the wait, one rule for the Incubator, its intents and Home's chamber: total the bud's minutes (at most max), full the whole minutes passed, rows 0 to rowsOf - 1 of the current leaf (rowsOf whole rows a minute: a row every 3 s at the real pace); rows is 0 once full reaches total.
export function budLeaves(st, settings, now, max, rowsOf = 20) {
  const B = st.bud; if (!B) return { total: 0, full: 0, rows: 0 };
  const total = Math.min(B.minutes || 0, max), done = budProgress(st, settings, now) * total, full = budReady(st, settings, now) ? total : Math.min(total, Math.floor(done));
  return { total, full, rows: full >= total ? 0 : Math.min(rowsOf - 1, Math.floor((done - full) * rowsOf)) };
}

// --- what most needs the player (the bottom line's right part; ✓ on the room does it) -----------------
// The words are frame.json strings.needs (one table); need() keeps the order and the facts. A count in a sentence is spelled out (a, two to six); above what the picture holds the count is dropped, never digits, never "many".
const COUNT_WORDS = ["", "a", "two", "three", "four", "five", "six"];
const countWord = (n, max) => (n >= 1 && n <= max ? COUNT_WORDS[n] : "");
const NEEDS = FRAME.strings.needs;
// a line of the table filled and cased: a dropped count leaves no space behind
const needLine = (t, values = {}) => capLine(fill(t, values).replace(/ {2,}/g, " ").trim());
// the notice of a count: its one-form at one, else its many-form with the spelled count ({N}, dropped above max)
const counted = (T, n, max) => (n === 1 ? needLine(T.noticeOne) : needLine(T.notice, { N: countWord(n, max) }));
// A young who hatched and waits in her capsule: the first one, { capsule, mibi }, or null. While one waits she is what the goal
// and the bottom line are about (her name and "waits", as her capsule says it).
export const waitingYoung = (st) => {
  const at = st.caps.findIndex((slot) => slot?.young != null);
  return at < 0 ? null : { capsule: at, mibi: st.caps[at].mibi, unnamed: !!st.caps[at].unnamed };
};
// Before she is named the line says "She" (the namer is how she gets her name).
const youngWho = ({ mibi, unnamed }) => (unnamed ? "She" : cap(mibi.name));
const youngNeed = (y) => ({ text: needLine(NEEDS.youngWaits.notice, { name: youngWho(y) }), act: "pods",
  label: needLine(NEEDS.youngWaits.label) });
const youngGoal = (y) => ({ key: "youngWaits", name: youngWho(y), step: { key: "youngWaits" },
  probe: null, meanwhile: null });
// the crates at the dock: the need's words, and its label ('Open the crate' when one waits)
const cratesNeed = (T, waits) => ({ text: counted(T, waits, 3), act: "bay", label: needLine(waits === 1 ? T.labelOne : T.label) });
// portrait: the name of the mibi whose portrait crate is ready (sitting.mjs readyPortraitName), docked or away; counted apart from the walk crates (strings.needs.portrait).
export function need(st, sv, settings = DEFAULT_SETTINGS, ui = {}, portrait = "") {
  const young = waitingYoung(st); if (young) return youngNeed(young);
  const cs = bayCrates(st, sv), N = NEEDS, waits = cs.length + emptyWaiting(st).length;   // an empty crate waits as a crate does
  if (waits) return cratesNeed(N.crates, waits);
  if (anyBudReady(st, settings)) return { text: needLine(N.budReady.notice), act: "inc", label: needLine(N.budReady.label) };
  if (portrait) return { text: needLine(N.portrait.notice, { name: portrait }) };
  if (ui.meet != null && mibiById(st, ui.meet)) { const m = mibiById(st, ui.meet); return { text: needLine(N.meet.notice, { name: m.name }), act: "meet", label: needLine(N.meet.label, { name: m.name }) }; }
  // the pair need (two adults could cross) is Home's line alone, never this frame notice: the Cross screen and the namer would say it over their own words
  // needKey's one order: the unseen new pods (news) above the full rack, the seen ones below it and below a pod that can be incubated now
  const unseen = st.tray.filter((p) => !p.seen), pods = (T, n) => ({ text: counted(T, n, 6), act: "pods", label: needLine(n === 1 ? T.labelOne : T.label) });
  if (unseen.length) return pods(N.fresh, unseen.length);
  if (st.waiting.length) return { text: needLine(N.waiting.notice), act: "pods", label: needLine(N.waiting.label) };   // no count: the rack is full, whatever waits on the mat
  if (capsuleFree(st) >= 0 && st.tray.length) { const p = st.tray[0], sp = cap(spName(p)); return { text: needLine(N.couldGrow.notice, { A: cap(aAn(sp).split(" ")[0]), Species: sp }), act: "pods", label: needLine(N.couldGrow.label) }; }   // ready to grow: a seen pod on the shelf and a free capsule (growing a pod is free)
  if (!hasWorld(sv) && !st.devBay.length && !st.tray.length && !st.waiting.length && !st.mibis.length) return { text: needLine(N.firstOut.notice), act: null };
  return { text: "", act: null };
}

// The room's one need, as facts (home.json strings.needs.order, the same order as need() above): the key of the first that holds, its count and the max the picture holds, the name or species and article it is about, the materials
// short for it, and the screen its ✓ goes to. The Home view builds the words from home.json's strings; the room's ✓ goes where `act` says. null when nothing needs the player.
export function needKey(st, sv, settings = DEFAULT_SETTINGS, ui = {}, afterCrates = false) {
  const cs = bayCrates(st, sv), art = (w) => aAn(w).split(" ")[0];
  if (!afterCrates && cs.length) return { key: "crates", n: cs.length, max: 3, act: "cargo" };
  if (anyBudReady(st, settings)) return { key: "budReady", act: "incubator" };
  const meet = ui.meet != null ? mibiById(st, ui.meet) : null;
  if (meet) return { key: "meet", name: meet.name, act: "meet" };
  const unseen = st.tray.filter((p) => !p.seen);
  if (unseen.length) return { key: "newPods", n: unseen.length, max: 6, act: "pods" };   // a pod the Nursery has not shown yet
  if (st.waiting.length) return { key: "waitingPods", n: st.waiting.length, max: 6, act: "pods" };
  if (capsuleFree(st) >= 0 && st.tray.length) { const p = st.tray[0]; return { key: "couldGrow", species: spName(p), a: art(spName(p)), act: "pods" }; }   // ready to grow: a seen pod on the shelf and a free capsule (growing a pod is free)
  return null;
}
// The one fact Idle's line says (frame.json idle.strings.order: crates, budReady, budGrowing, out; the first that holds), as a key for the view to put in words; null: none. Never a demand, and it is not needKey's order (which would hide a growing bud behind a new pod).
export function idleKey(st, sv, settings = DEFAULT_SETTINGS) {
  const waits = bayCrates(st, sv).length + emptyWaiting(st).length;   // an empty crate waits as a crate does
  if (waits) return { key: "crates", n: waits };
  if (anyBudReady(st, settings)) return { key: "budReady" };
  if (st.bud) return { key: "budGrowing" };
  if (!docked(st)) { const ms = carriedIds(st, sv).map((id) => mibiById(st, id)).filter(Boolean); if (ms.length) return { key: "out", n: ms.length, name: ms[0].name }; }
  return null;
}

// A species' field guide is complete when no look is unseen and a chapter that is open has traits: the same rule as library.mjs fieldGuide(...).complete, kept here so state.mjs never imports library.mjs
// (library.mjs imports state.mjs); tests/economy-x10.test.mjs holds the two equal.
export function guideComplete(st, id, settings = DEFAULT_SETTINGS) {
  const fr = frameOf(id); if (!fr) return false;
  let unseen = 0, open = false;
  for (const ch of fr.chapters) {
    const shut = !!ch.sealed && !settings.sealedOpen && !(st.readOnce[id] || []).includes(ch.id);
    if (!shut && ch.traits.length > 0) open = true;
    for (const t of ch.traits) { const seen = guideLooks(st, id, t.id); unseen += currentLooks(fr, t).filter((l) => !seen.includes(l)).length; }
  }
  return unseen === 0 && open;
}
// --- the next goal (ruling 4) ---------------------------------------------------
// Where a short price has to come from: "field" (a walk brings ⚡ and ❀), "bench" (the Probe bench's trickle and the mibis' watching bring ◆), "fieldOrPod" (❀ alone, with a pod in a well to return) or
// "fieldAndBench" (◆ and ⚡ or ❀); null when nothing is short. The one rule growBlockKey, needMore (Pods, Create) and goalKey's short step share.
export function shortFrom(st, e, d, s) {
  const eS = (e || 0) > st.e, dS = (d || 0) > st.d, sS = (s || 0) > st.s; if (!eS && !dS && !sS) return null;
  if (dS && (eS || sS)) return "fieldAndBench"; if (dS) return "bench";
  return sS && !eS && st.tray.length ? "fieldOrPod" : "field";
}
// The pairing step: while a pair could be paired now and Pair them would go through (the cost is met), the first pair's names,
// or with more than one pair every mibi of them. null when none.
function pairingTime(st, sv, settings) {
  const cost = crossCost(settings), pairs = canPay(st, cost.e, cost.d, cost.s) ? pairsNow(st, sv, settings) : [];
  if (!pairs.length) return null;
  const every = [...new Set(pairs.flat())].sort((first, second) => first.id - second.id);
  return { key: "pairTime", names: (pairs.length === 1 ? pairs[0] : every).map((mibi) => mibi.name), pairs: pairs.length };
}
// What the player works toward, as facts only (no words, no rects): where needKey answers "what needs me now". The first rung that holds; `doors` is { cross: boolean } (state.mjs does not import nav.mjs): a missing
// `doors`, or `doors.cross !== true`, is a shut Cross, and then the cross and readChild rungs are skipped and the ladder falls through to the guide. Returns
// { key, ...facts, step, meanwhile, probe } or null.
export function goalKey(st, sv, settings = DEFAULT_SETTINGS, doors) {
  const young = waitingYoung(st); if (young) return youngGoal(young);
  const crossOpen = !!doors && doors.cross === true, aT = settings.adultTurns ?? JUVENILE_TURNS;
  const living = st.mibis.filter((m) => !m.released).sort((a, b) => a.id - b.id), nc = bayCrates(st, sv).length + emptyWaiting(st).length, bud = st.bud;   // nc: the crates that wait, full or empty
  const short = (e, d, s) => ({ key: "short", icons: shortIcons(st, e, d, s), from: shortFrom(st, e, d, s) });
  const kn = (sp) => (sp && st.knownIds.includes(sp) ? sp : null);   // a goal fact names a species only once the player knows it (a pod of it identified, or adults of it arrived): never before it is known (game designer, 2026-10-15 07:56)
  const budStep = () => ({ key: "bud", ready: budReady(st, settings, Date.now()), minutes: budMinutesLeft(st, settings, Date.now()), species: kn(speciesOf(bud)), cross: bud.kind === "cross" && bud.parents?.length === 2, parents: bud.parents?.map((p) => p.name) ?? [] });
  // the pod chain for one species (or, with none named, for the first pod there is)
  const chain = (species) => {
    const mine = st.tray.filter((p) => !species || speciesOf(p) === species);
    const idd = mine.find((p) => p.idd);
    if (idd) { if (bud) return budStep();
      const c = growCost(st, settings); return canPay(st, c.e, c.d, c.s) ? { key: "grow", species: kn(speciesOf(idd)) } : short(c.e, c.d, c.s); }
    const fresh = mine.find((p) => !p.idd);
    if (fresh) return bud ? budStep() : { key: "grow", species: kn(speciesOf(fresh)), free: true };   // Identify is gone (the reading room): a pod waiting is grown with the nursery's Grow it, which costs nothing
    return { key: "findPod", species: kn(species) };
  };
  const speciesIn = (m) => speciesOf(m), members = (sp) => living.filter((m) => speciesIn(m) === sp);
  const unreadOf = (m) => { const fr = frameFor(m); return fr ? fr.chapters.find((c) => !m.read.includes(c.id) && (!c.sealed || settings.sealedOpen)) : null; };
  const readStep = (m) => { const ch = unreadOf(m), cost = mibiReadCost(st, m, ch.id, settings) || 0; return st.d >= cost ? { key: "read", name: m.name } : short(0, cost, 0); };
  // the guide's step for one species: a read on a pod of it in a well (a glinting chapter first, else the cheapest unread), else find one
  const guideStep = (sp) => {
    const cand = [];
    for (const p of st.tray) { if (!p.idd || speciesOf(p) !== sp) continue; const fr = frameOf(sp); if (!fr) continue;
      for (const ch of fr.chapters) { if (p.read.includes(ch.id) || (ch.sealed && !settings.sealedOpen)) continue; const cost = readCost(st, p, ch.id, settings); if (cost == null) continue; cand.push({ pod: p, chapter: ch.id, glint: glint(st, p, ch.id), cost }); } }
    cand.sort((a, b) => (b.glint ? 1 : 0) - (a.glint ? 1 : 0) || a.cost - b.cost);
    if (cand[0]) {   // a chapter is read: put Data in (the pocket)
      const c = cand[0];
      return st.d > 0 ? { key: "put", species: sp, pod: c.pod.id, chapter: c.chapter, glint: c.glint, cost: c.cost } : short(0, c.cost, 0); }
    if (st.tray.some((p) => !p.idd && speciesOf(p) === sp)) return { key: "grow", species: sp, free: true };
    return { key: "findPod", species: sp };
  };
  let g = null, pairStep = null;
  if (!living.length && !bud && !st.tray.length && !st.waiting.length && !nc) g = { key: "firstPod", step: { key: "goOut" } };
  else if (!living.length) g = { key: "firstMibi", step: bud ? budStep() : chain(null) };   // no species named: the chain runs on the first pod there is
  else if ((pairStep = pairingTime(st, sv, settings))) g = { key: "pairTime", step: pairStep };   // pairing time comes first
  else {
    const spOrder = [...new Set(living.map(speciesIn))], count = (sp) => members(sp).length + (bud && speciesOf(bud) === sp ? 1 : 0);
    const left = (each) => (each.growAt > 0 ? Math.max(0, each.growAt - Date.now()) : GROW_UP_MS);
    const nearest = living.filter((mibi) => !isAdult(st, mibi, settings)).sort((first, second) => Math.ceil(left(first) / 60000) - Math.ceil(left(second) / 60000) || (first.born || 0) - (second.born || 0))[0];   // the young one whose grow-up is nearest (the clock her own card reads); the same minute: hatched first, then the list order
    // one mibi and no partner: while she is young no pair can be made, so the step points at a pod that grows or hatches, else a walk;
    // the pod of her own kind to pair with is asked for once she is grown
    if (!spOrder.some((sp) => count(sp) >= 2)) {
      // nobody grown: the young one nearest, as the growUp rung names her
      const m = living.some((y) => isAdult(st, y, settings)) ? living[0] : nearest;
      const sp = speciesIn(m), grown = isAdult(st, m, settings), one = grown ? chain(sp) : bud ? budStep() : chain(null);
      const leftMs = left(m);   // young: the growUp words' time
      const step = one.key === "findPod" && !grown ? { key: "goOut" } : one;
      g = { key: "pair", name: m.name, species: grown ? sp : null, step, ...(grown ? {} : { young: true, leftMs }) };
    }
    if (!g) for (const sp of spOrder.concat(bud ? [speciesOf(bud)] : [])) {
      if (count(sp) < 2) continue;
      const adults = members(sp).filter((m) => isAdult(st, m, settings)); if (adults.length >= 2) continue;
      const two = members(sp).slice(0, 2), budIsSecond = two.length < 2 && !!bud && speciesOf(bud) === sp;
      const walkOf = (m) => Math.max(0, (m.born || 0) + aT - st.turn);
      const walks = Math.max(...two.map(walkOf), budIsSecond ? aT : 0);
      const who = nearest ?? two[0], leftMs = nearest ? left(nearest) : budIsSecond ? GROW_UP_MS : left(who);   // the banner's words count down to that one
      g = { key: "growUp", names: [who.name, budIsSecond ? null : two.find((other) => other !== who)?.name ?? null], walks, leftMs, step: budIsSecond ? budStep() : { key: "goOut" } }; break;
    }
    if (!g && crossOpen && !living.some((m) => m.from && m.from.how === "cross") && !(bud && bud.kind === "cross")) {
      for (const sp of spOrder) { const ad = members(sp).filter((m) => isAdult(st, m, settings)); if (ad.length < 2) continue;
        const [a, b] = ad, why = pairBlock(st, sv, a, b, settings), c = crossCost(settings);
        g = { key: "cross", names: [a.name, b.name], step: why ? { key: "blocked", why } : canPay(st, c.e, c.d, c.s) ? { key: "cross" } : short(c.e, c.d, c.s) }; break; }
    }
    if (!g && crossOpen) { const child = living.find((m) => m.from && m.from.how === "cross" && unreadOf(m)); if (child) g = { key: "readChild", name: child.name, step: readStep(child) }; }
    // the guide rung: the living species in lowest-mibi-id order, then the species of the pods in the wells and waiting, in tray order; the first whose guide is not complete
    if (!g) { const sp = [...new Set([...spOrder, ...st.tray.map(speciesOf), ...st.waiting.map(speciesOf)])].find((x) => x && st.knownIds.includes(x) && !guideComplete(st, x, settings)); if (sp) g = { key: "guide", species: sp, step: guideStep(sp) }; }
    // the rack rung: a pod in the rack and no rung above holds: the pod chain on the first pod there is (step lines only: the chain never goes out)
    if (!g && st.tray.length) g = { key: "rack", step: chain(null) };
  }
  // the Probe stands in when no rung holds and it is below tier 2; null only when the ladder is empty and the Probe is at tier 2
  if (!g && tierNow(st, sv) < 2) g = { key: "probe", step: st.probe && tier2Ready(st, settings) ? { key: "fit" } : { key: "goOut" }, e: [st.e, PRICE.tier2E], d: [st.d, PRICE.tier2D] };   // the Probe stands in; a save with no Probe goes out, never fits
  if (!g) return null;
  if (nc && g.step.key !== "openBay") g.step = { key: "openBay", crates: nc };   // a waiting crate, full or empty, is the step whatever the rung
  // the second goal, from growUp onward while the Probe is below tier 2
  g.probe = null; if (["growUp", "cross", "readChild", "guide", "rack"].includes(g.key) && tierNow(st, sv) < 2) g.probe = st.probe && tier2Ready(st, settings) ? { key: "fit" } : { key: "save", e: [st.e, PRICE.tier2E], d: [st.d, PRICE.tier2D] };
  const waits = ["goOut", "findPod"].includes(g.step.key) || (g.step.key === "bud" && !g.step.ready);   // a ready pod is nearer than the upgrade
  if (g.probe && g.probe.key === "fit" && (waits || (g.key === "guide" && g.step.key !== "openBay"))) g.step = { key: "fit" };
  // the read to suggest while the step is a wait
  g.meanwhile = null;
  if (["goOut", "findPod", "bud", "short"].includes(g.step.key)) {
    const cand = [];
    for (const p of st.tray) { if (!p.idd) continue; const fr = frameFor(p); if (!fr) continue;
      for (const ch of fr.chapters) { if (p.read.includes(ch.id) || (ch.sealed && !settings.sealedOpen)) continue; const cost = readCost(st, p, ch.id, settings); if (cost == null || st.d < cost) continue; cand.push({ pod: p, chapter: ch.id, glint: glint(st, p, ch.id), cost }); } }
    cand.sort((a, b) => (b.glint ? 1 : 0) - (a.glint ? 1 : 0) || a.cost - b.cost); g.meanwhile = cand[0] ? { pod: cand[0].pod, chapter: cand[0].chapter, glint: cand[0].glint, cost: cand[0].cost } : null;
  }
  return g;
}

// The one-line warning before a spend that would leave the goal's next price short: null, or { step, species | name, icons }. `price` is { e, d, s }, what the act pays; `act` is { key: "read" | "grow" |
// "growNow" | "mend" | "cross", pod?, mibi? } so that the act that IS the step never warns. Only grow, cross, read and fit are priced; a step that is a wait, a short, a block or the guide is not. The Probe's `save` never
// warns. Cross is never the priced step while its door is shut (goalKey is asked without doors, as every caller does today).
export function goalSpendWarn(st, sv, settings = DEFAULT_SETTINGS, price = {}, act = {}, doors) { return pairSpendWarn(st, sv, settings, price, act) ?? stepSpendWarn(st, sv, settings, price, act, doors); }
// A pair at home could cross now and this spend would leave the cross short (the designer's scheme c3): { step: "pair", name, name2, left, need } with the figures of what is short ("❀1" left, "❀2" needed); null otherwise.
function pairSpendWarn(st, sv, settings, price, act) {
  if (act.key === "cross" || !((price.e || 0) || (price.s || 0))) return null;
  const cn = crossNeed(st, sv, settings); if (!cn || cn.short) return null;   // no pair, or the cross cannot be paid even now: its own need says so
  const c = crossCost(settings), after = { e: st.e - (price.e || 0), s: st.s - (price.s || 0) }; if (after.e >= c.e && after.s >= c.s) return null;
  const left = [c.e > after.e ? "⚡" + Math.max(0, after.e) : "", c.s > after.s ? "❀" + Math.max(0, after.s) : ""].filter(Boolean).join(" "), need = [c.e > after.e ? "⚡" + c.e : "", c.s > after.s ? "❀" + c.s : ""].filter(Boolean).join(" ");
  return { step: "pair", name: cn.a.name, name2: cn.b.name, left, need };
}
function stepSpendWarn(st, sv, settings, price, act, doors) {
  const g = goalKey(st, sv, settings, doors); if (!g) return null;
  const step = g.step, p = { e: price.e || 0, d: price.d || 0, s: price.s || 0 }, grow = growCost(st, settings);
  let next = null, who = {}, key = step.key;
  if (step.key === "grow") { if (step.free) return null; if (act.key === "grow" && act.pod && speciesOf(act.pod) === step.species) return null; next = grow; who = { species: step.species }; }
  else if (step.key === "cross") { if (act.key === "cross") return null; next = crossCost(settings); who = { name: g.names[0] }; }
  else if (step.key === "put") { if (act.key === "put" && act.pod && speciesOf(act.pod) === step.species) return null; next = { e: 0, d: step.cost, s: 0 }; who = {}; key = "read"; }   // the guide's step: Data into the pod's store (the same warning as the price of its next chapter)
  else if (step.key === "read") { const m = g.key === "readChild" || g.key === "guide" ? st.mibis.find((x) => x.name === step.name && !x.released) : null; if (!m) return null; if (act.key === "read" && act.mibi && act.mibi.id === m.id) return null;
    const fr = frameFor(m), ch = fr && fr.chapters.find((c) => !m.read.includes(c.id) && (!c.sealed || settings.sealedOpen)); if (!ch) return null; next = { e: 0, d: mibiReadCost(st, m, ch.id, settings) || 0, s: 0 }; who = { name: m.name }; }
  else if (step.key === "fit") { if (act.key === "fit") return null; next = { e: price_(PRICE.tier2E, settings), d: price_(PRICE.tier2D, settings), s: 0 }; who = {}; }
  else return null;
  if (!canPay(st, next.e, next.d, next.s)) return null;   // it cannot be paid now: the act's own short or the step's own short says so
  const after = { e: st.e - p.e, d: st.d - p.d, s: st.s - p.s }; if (canPay(after, next.e, next.d, next.s)) return null;
  return { step: key, ...who, icons: shortIcons(after, next.e, next.d, next.s) };
}
const price_ = price;
// --- developer seeds and skips (dev.mjs calls these; they go through the same rules) ------------------
// A crate of pods of one species in the Station's own dev bay: it arrives like any crate, at the dock.
export function seedCrate(st, species, count, seed, now = Date.now()) {
  const fr = frameOf(species); if (!fr) return { ok: false, msg: "no frame " + species };
  const n = (st.devN = (st.devN || 0) + 1), id = "dev-" + n + "-" + (seed >>> 0).toString(36);
  const places = ["meadow", "pond", "rock", "wood", "cave"], hows = ["calm", "shake", "ground", "slab", "meal"];
  const pods = Array.from({ length: Math.min(6, Math.max(1, count | 0)) },
    (_, i) => { const gs = (Math.imul((seed >>> 0) + i * 7919, 2654435761) ^ (i * 40503)) >>> 0;
    return { id: "p" + i, species, sp: speciesIndex(species), g: places[(seed + i) % 5], how: hows[(seed + 2 * i) % 5], gs, k: null }; });
  const crate = { id, n, turn: st.turn, at: now, e: 3, d: 3, s: 4, pods, met: [species], explored: 0, of: 0, lines: [], dev: true };
  st.devBay.push(crate); st.devWorld = true;
  if (docked(st)) crossCrates(st, null);   // a dev crate seeded while docked crosses at once (room allowing), as at a dock
  logEv(st, "Developer crate " + n + " · " + plural(pods.length, fr.species.name + " pod") + " · seed " + (seed >>> 0));
  return { ok: true, crate };
}
// A pod from a pasted genome (validated whole against its frame), straight into a well.
export function seedPodFromGenome(st, genome, settings = DEFAULT_SETTINGS, now = Date.now()) {
  const fr = genome && frameOf(genome.species); if (!fr) return { ok: false, msg: "the genome names no species in the registry" };
  const problems = checkGenome(fr, genome); if (problems.length) return { ok: false, msg: problems.slice(0, 3).join("; ") };
  const n = (st.devN = (st.devN || 0) + 1), digest = genomeDigest(genome);
  const pod = { id: "dev-" + n + ":" + digest, sp: speciesIndex(fr.species.id), species: fr.species.id, g: "meadow", how: "ground", gs: parseInt(digest.slice(-8), 16) >>> 0, k: null, n: 0, idd: 0, newSp: 0, read: [], fresh: 1, homeTurn: st.turn | 0, genome: structuredClone(genome) };
  st.tray.push(pod);
  logEv(st, "Developer pod from a genome · " + digest);
  return { ok: true, pod };
}
export function skipRead(st, p, settings = DEFAULT_SETTINGS) {
  const fr = frameFor(p); if (!fr) return;
  p.seen = 1; p.fresh = 0; if (!st.knownIds.includes(fr.species.id)) st.knownIds.push(fr.species.id); syncKnown(st);
  for (const ch of fr.chapters) { if (p.read.includes(ch.id) || (ch.sealed && !settings.sealedOpen)) continue; p.read.push(ch.id);
    const once = st.readOnce[fr.species.id] || (st.readOnce[fr.species.id] = []); if (!once.includes(ch.id)) once.push(ch.id);
    for (const [t, ls] of chapterLooks(fr, ch, p.genome)) guideAdd(st, fr.species.id, t, ls); }
  st.readEver = true; logEv(st, "Developer: read " + p.id + " whole");
}
export function addMaterials(st, e, d, s) { st.e += e | 0; st.d += d | 0; st.s += s | 0; logEv(st, "Developer: +" + (e | 0) + " Energy +" + (d | 0) + " Data +" + (s | 0) + " Essence"); }
// Both copies of every locus of a genome, with the trait and chapter each belongs to (the inspect panel).
export function inspectGenome(frame, genome) {
  return frame.loci.map((l) => ({ id: l.id, kind: l.kind, chapter: l.chapter, trait: l.trait, copies: genome.loci[l.id] ?? null }));
}
export const stampCodeOf = (p) => { const fr = frameFor(p); return fr && p.genome ? stampCode(fr, p.genome, p.read || []) : null; };

// --- the founder from one pod ---
// The founder is the pod's genome as it is (shaping at grow is retired, owner 2026-11-19 12:4x).
export const founderGenome = (p) => p.genome;
export function growCost(st, settings = DEFAULT_SETTINGS) {
  return { e: price(PRICE.growE, settings), s: st.firstMibi ? 0 : price(PRICE.growS, settings), d: 0 };
}
// --- the rooms: up to four rooms of eight places; a housed mibi holds m.room (0-3) and m.slot (0-7); m.bay = room * 8 + slot is written for a rolled-back Station only ---
export const housed = (st) => st.mibis.filter((m) => !m.released && !inStore(m));   // a tucked-away mibi holds no place (one on its way back holds its reserved one)
export const roomCount = (st, settings = DEFAULT_SETTINGS) => clamp(settings.rooms || st.rooms || 1, 1, ROOMS_MAX);
export const inRoom = (st, i) => housed(st).filter((m) => m.room === i).sort((a, b) => a.slot - b.slot);
// The lowest free slot of room r, -1 when it is full.
export function freeSlot(st, room) {
  const taken = new Set(inRoom(st, room).map((resident) => resident.slot));
  for (let slot = 0; slot < ROOM; slot++) if (!taken.has(slot)) return slot;
  return -1;
}
// The first free place: `prefer` first if it has a free slot, else the first room with one; the lowest free slot; null when every place is taken.
export function freePlace(st, settings = DEFAULT_SETTINGS, prefer = null) {
  const rooms = roomCount(st, settings);
  const order = (prefer != null && prefer >= 0 && prefer < rooms ? [prefer] : []).concat(Array.from({ length: rooms }, (_, room) => room));
  for (const room of order) { const slot = freeSlot(st, room); if (slot >= 0) return { room, slot }; }
  return null;
}
export const vivFull = (st, settings = DEFAULT_SETTINGS) => freePlace(st, settings) === null;
// Why no place is free (dead ends B1): null when one is, else "full".
export const placeBlock = (st, settings = DEFAULT_SETTINGS) => (!vivFull(st, settings) ? null : "full");
// The room rules (rooms-rules.json): the ladder, the ceiling, the themes and the finds. `settings.roomRules` overrides a key (a test, the developer's panel); `needFind` is off until the Companion's trips produce finds.
export const roomRules = (settings = DEFAULT_SETTINGS) => ({ ...ROOM_RULES, ...(settings?.roomRules ?? {}) });
// The Energy the next room costs on the ladder, for `built` rooms already there: 0, 4, 8, 12, then 4 more each (the first four from the data, then one step more per room)
export const ladderPrice = (built, rules = ROOM_RULES) => { const L = rules.ladder, k = Math.max(1, built | 0); return L.first[k - 1] ?? L.first[L.first.length - 1] + L.step * (k - L.first.length); };
// What a room is: its theme (its place in the bought order is its index), and the name it carries. A save of before this has none stored: the theme of room i is the i-th of the themes. A saved `settleUntil` is ignored.
export const roomMeta = (st, i) => { const m = st.roomMeta?.[i]; return { theme: m?.theme ?? ROOM_THEMES[i] ?? null }; };
export const roomName = (st, i) => { const t = roomMeta(st, i).theme, k = ROOM_THEMES.indexOf(t); return k >= 0 ? ROOM_NAMES[k] : ROOM_RULES.standIn[i - ROOM_NAMES.length] ?? "Room " + (i + 1); };
export const themeIndex = (st, i) => Math.max(0, ROOM_THEMES.indexOf(roomMeta(st, i).theme));   // the painting's index (rooms.json order) of room i
// The finds at home: one per theme at most, held until its room is built (st.finds: the theme ids). A find of a theme whose room stands is no use and is not counted.
export const unbuiltThemes = (st, settings = DEFAULT_SETTINGS) => { const have = new Set(Array.from({ length: st.rooms || 1 }, (_, i) => roomMeta(st, i).theme)); return roomRules(settings).themes.map((t) => t.id).filter((id) => !have.has(id)); };
export const findsHome = (st, settings = DEFAULT_SETTINGS) => { const un = unbuiltThemes(st, settings); return (Array.isArray(st.finds) ? st.finds : []).filter((id, k, a) => un.includes(id) && a.indexOf(id) === k); };
export function addFind(st, theme, settings = DEFAULT_SETTINGS) { if (!unbuiltThemes(st, settings).includes(theme) || (st.finds ??= []).includes(theme)) return false; st.finds.push(theme); return true; }
// Whether a room can still be added: fewer than the ceiling and a theme left unbuilt (the Add a room row is gone otherwise)
export const canAddRoom = (st, settings = DEFAULT_SETTINGS) => (st.rooms || 1) < roomRules(settings).max && unbuiltThemes(st, settings).length > 0;
// The theme the next room takes: with finds required, the asked one (or the first find at home); else the first unbuilt theme in order
export const nextTheme = (st, settings = DEFAULT_SETTINGS, want = null) => { const R = roomRules(settings),
  un = unbuiltThemes(st, settings), fs = findsHome(st, settings); if (R.needFind) return want && fs.includes(want) ? want : fs[0] ?? null;
  return want && un.includes(want) ? want : un[0] ?? null; };
// What the Add a room row and its card show for a price: nothing for the free first room (its words say it), the price otherwise
export const roomPriceText = (cost) => (cost === 0 ? "" : priceText(cost, 0, 0));
export const roomAddWord = (cost, words) => (cost === 0 ? words.addFree : words.add);
export const roomPrice = (st, settings = DEFAULT_SETTINGS) => (canAddRoom(st, settings) ? price(ladderPrice(st.rooms || 1, roomRules(settings)), settings) : null);
export function addRoomBlock(st, settings = DEFAULT_SETTINGS) {
  const p = roomPrice(st, settings); if (p === null) return { key: "all" };
  if (roomRules(settings).needFind && !findsHome(st, settings).length) return { key: "find" };
  return canPay(st, p, 0, 0) ? null : { key: "short", short: ["e"] };
}
export function addRoom(st, settings = DEFAULT_SETTINGS, want = null) {
  const b = addRoomBlock(st, settings); if (b) return { ok: false, ...b };
  const theme = nextTheme(st, settings, want), R = roomRules(settings), p = roomPrice(st, settings);
  st.e -= p; st.rooms++;
  st.roomMeta = Array.from({ length: st.rooms }, (_, i) => (i === st.rooms - 1 ? { theme } : { ...roomMeta(st, i) }));
  if (R.needFind) st.finds = (st.finds ?? []).filter((id) => id !== theme);   // the find is spent with the room
  logEv(st, "Added the " + roomName(st, st.rooms - 1) + " room · " + (p === 0 ? "the first is free" : spendText(p, 0, 0)));
  return { ok: true, room: st.rooms - 1, theme };
}
// What stops a move to room i, as a key: null when nothing does.
export function moveBlock(st, m, i, settings = DEFAULT_SETTINGS) {
  if (!m || m.released) return { key: "released" };
  if (m.room === i) return { key: "own" };
  if (!(i >= 0 && i < roomCount(st, settings))) return { key: "noRoom" };
  const there = inRoom(st, i).length; if (there >= ROOM) return { key: "full" };
  return null;
}
// The room the whole last showed follows what is seen: a mibi seen up close or met, or moved, sets st.face.room to its room (a released mibi has none). The way in reads only st.face.room.
export function seeRoom(st, m) { if (m && !m.released && m.room != null) st.face.room = m.room; }
// A move is free and instant: the room and its lowest free slot; a mibi with the Companion moves too and keeps its place in the carried set.
export function moveMibi(st, m, i, settings = DEFAULT_SETTINGS, now = Date.now()) {
  const b = moveBlock(st, m, i, settings); if (b) return { ok: false, ...b };
  const taken = new Set(inRoom(st, i).map((x) => x.slot)); let slot = 0; while (taken.has(slot)) slot++;
  m.room = i; m.slot = slot; m.bay = i * ROOM + slot; seeRoom(st, m);   // the room the whole shows is the one the mibi moved to
  if (now >= GOOD_CLOCK) m.roomSince = now;   // R4b: when it moved in (ms UTC, additive, no schema bump): fresh in the room until the first settle an hour on (vivarium.json rules.show.freshMinS); an unset clock writes nothing
  logEv(st, m.name + " moves to the " + roomName(st, i) + " room");
  return { ok: true, room: i, slot };
}
// The integer-seeded generator the developer siblings and the shed pod draw from: the same seed, the same stream.
export const seededRng = (seed) => fromStream(seeded24(seed));
// The record fields of a place: room, slot and the rollback index.
const placeOf = (p) => ({ room: p.room, slot: p.slot, bay: p.room * ROOM + p.slot });
// Minutes a bud takes: the first ever five (the dev rule), else twenty plus one per shaped trait.
export const budMinutes = (st, nChanged, settings = DEFAULT_SETTINGS) => (st.firstMibi && settings.firstBud ? 5 : 20 + nChanged);
// What stops Grow, as a key, in the rules' order (busy, short): null when nothing does, else { key, short } where short is the icons of the materials the price is short of (key "short" only).
export function growBlockKey(st, p, settings = DEFAULT_SETTINGS) {
  if (!p) return { key: "gone", short: null };
  if (capsuleFree(st) < 0) return { key: "busy", short: null };
  const cost = growCost(st, settings); if (!canPay(st, cost.e, cost.d, cost.s)) return { key: "short", short: shortIcons(st, cost.e, cost.d, cost.s), from: shortFrom(st, cost.e, cost.d, cost.s) };
  return null;
}
export function growBlock(st, p, settings = DEFAULT_SETTINGS) {
  const k = growBlockKey(st, p, settings); if (!k) return "";
  if (k.key === "gone") return "no pod";
  if (k.key === "busy") return "the incubator is busy";
  const cost = growCost(st, settings); return shortText(st, cost.e, cost.d, cost.s);
}
// Grow: one pod becomes one fixed individual; the stamp is pressed; the pod goes into the incubator; the
// Grow paints nothing: the mibi is drawn from its layers; the own painting is made only at the sitting. Validated whole before anything is spent.
export function grow(st, p, settings = DEFAULT_SETTINGS, now = Date.now()) {
  const b = growBlock(st, p, settings); if (b) return { ok: false, msg: "Incubate · " + b };
  const fr = frameFor(p), cost = growCost(st, settings), genome = founderGenome(p), sha = genomeSha(genome);
  st.e -= cost.e; st.s -= cost.s; st.d -= cost.d;
  const first = !!st.firstMibi, minutes = budMinutes(st, 0, settings);
  const slot = Math.max(0, capsuleFree(st)); st.caps[slot] = { kind: "founder", species: fr.species.id, sp: p.sp, gs: p.gs, genome, sha,
    code: nameCode(sha), start: now, minutes, firstEver: first, parents: null, from: { n: p.n || 0, g: p.g, how: p.how, podId: p.id },
    read: [...p.read], shaped: [], early: false };
  st.firstMibi = false;
  leavePod(st, p);
  logEv(st, "Incubated " + aAn(fr.species.name) + " founder · " + st.caps[slot].code + " · " + plural(minutes, "minute") + " · " + spendText(cost.e, cost.d, cost.s));
  return { ok: true, bud: st.caps[slot], cost };
}
// Grow it (station step 5, the nursery's pod page; walk-4 picture 10): the pod goes into a free capsule and grows on the real clock. A pod is never read first (no sample, no price, nothing revealed) and nothing else is
// spent: no Energy, no Data, no Essence. Refused only for want of a free capsule (the nursery says so in one line). Returns { ok, bud, capsule } or { ok: false, why: "busy" | "gone" }.
export function growPod(st, p, settings = DEFAULT_SETTINGS, now = Date.now(), want = null) {
  if (!p || !st.tray.includes(p)) return { ok: false, why: "gone" };
  const i = capsuleFree(st, want); if (i < 0) return { ok: false, why: "busy" };
  const fr = frameFor(p); if (!fr) return { ok: false, why: "gone" };
  const genome = founderGenome(p), sha = genomeSha(genome), pair = p.kinship != null && Array.isArray(p.parents), minutes = pair ? p.minutes : budMinutes(st, 0, settings), first = !!st.firstMibi;
  if (pair) { st.caps[i] = { kind: "cross", species: fr.species.id, sp: p.sp, gs: null, genome, sha, code: nameCode(sha), start: now, minutes, firstEver: first, parents: p.parents, kinship: p.kinship, from: { n: 0, g: p.g, how: "cross", podId: null, of: p.parents.map((q) => q.name) }, read: [...(p.read || [])], shaped: [], early: false };   // a pod of your own pair grows as a cross did: its vigour sets its time
    st.firstMibi = false; leavePod(st, p); logEv(st, "Grew a pod of " + p.parents.map((q) => q.name).join(" + ") + " · capsule " + (i + 1) + " · " + plural(minutes, "minute")); return { ok: true, bud: st.caps[i], capsule: i }; }
  st.caps[i] = { kind: "founder", species: fr.species.id, sp: p.sp, gs: p.gs, genome, sha, code: nameCode(sha), start: now, minutes, firstEver: first, parents: p.parents ?? null, from: { n: p.n || 0, g: p.g, how: p.how, podId: p.id, ...(p.of ? { of: p.of } : {}) }, read: [...(p.read || [])], shaped: [], early: false };
  st.firstMibi = false; leavePod(st, p);
  logEv(st, "Grew " + aAn(fr.species.name) + " pod · capsule " + (i + 1) + " · " + plural(minutes, "minute"));
  return { ok: true, bud: st.caps[i], capsule: i };
}
// A chapter that is sealed and still shut stays unknown to a founder: it opens known in every chapter but that one.
export const shutSealed = (c, settings) => !!c.sealed && !settings.sealedOpen;
// The bud's chapters. A read chapter is known from the start. A bred bud (kind "cross") keeps every other chapter unread, always: while it grows, after Grow now and skipBud, at ready and after (what
// the Station could be sure of is B.read, set from the parents). A founder (a missing kind counts as one) clears its unread chapters one by one across the wait: with U the unread chapters in frame order
// (a shut sealed chapter is never among them) and n = |U|, U[k] is known when the bud is (k + 1) / (n + 1) grown.
export function budChapterKnown(st, chapterId, settings = DEFAULT_SETTINGS, now = Date.now()) {
  const B = st.bud; if (!B) return false; if (B.read.includes(chapterId)) return true;
  if (B.kind === "cross") return false;
  const fr = frameOf(B.species), unread = fr.chapters.filter((c) => !B.read.includes(c.id) && !shutSealed(c, settings)).map((c) => c.id), k = unread.indexOf(chapterId);
  return k >= 0 && budProgress(st, settings, now) >= (k + 1) / (unread.length + 1);
}
// Grow now (decided 2026-10-09): 1 Essence for every 2 minutes left on the bud, rounded up; no Energy, no Data. The price falls as the bud grows; the
// developer's "free" preset waives it. With no bud, or a ready one, there is nothing to pay.
export function instantGrowCost(st, settings = DEFAULT_SETTINGS, now = Date.now()) {
  const B = st && st.bud; if (!B || settings.instantGrowPreset === "free") return { e: 0, d: 0, s: 0 };
  const left = B.minutes * (1 - budProgress(st, settings, now));
  return { e: 0, d: 0, s: left > 1e-9 ? price(Math.ceil(left / 2 - 1e-9), settings) : 0 };
}
// Hatch now: pays the price for the minutes left, ends the wait and opens the bud as Open does, in one press (game text 1). A place is checked before anything is spent: none free (only a developer
// path reaches it) refuses with Open's words and spends nothing, then short of Essence refuses with "Hatch now · {short}". One log line, "Opened now · {name} · ...". Returns { ok, mibi, bud, cost }.
export function instantGrow(st, settings = DEFAULT_SETTINGS, now = Date.now()) {
  if (!st.bud || budReady(st, settings, now)) return { ok: false };
  const c = instantGrowCost(st, settings, now); if (!canPay(st, c.e, c.d, c.s)) return { ok: false, msg: "Open now · " + shortText(st, c.e, c.d, c.s) };
  st.e -= c.e; st.d -= c.d; st.s -= c.s; const bud = st.bud; bud.early = true;
  const r = hatchBud(st, settings, now, (m, sp) => "Opened now · " + m.name + " · " + sp + " · juvenile · in its capsule · " + spendText(c.e, c.d, c.s));
  return { ok: true, mibi: r.mibi, bud, cost: c };
}
// Open: a press; the juvenile steps out fully known, into a free place, wearing the placeholder until its painting lands (M3).
export function openBud(st, sv, settings = DEFAULT_SETTINGS, now = Date.now()) {
  if (!budReady(st, settings, now)) return { ok: false, msg: "The bud is still growing" };
  return hatchBud(st, settings, now, (m, sp) => "Opened · " + m.name + " · " + sp + " · juvenile · in its capsule");
}
// Each parent still with you keeps the young in her own diary, counted when the young hatches.
function noteYoung(st, parents, young, now) {
  for (const parent of parents || []) {
    const other = parents.find((one) => one !== parent), kept = parent && mibiById(st, parent.id);
    const entry = { kind: "young", young: young.id, youngName: young.name, partner: other?.id ?? null, partnerName: other?.name ?? "" };
    if (kept) diaryNote(st, kept, entry, now);
  }
}
// The hatch both presses share (`now` is the Station's clock, the mibi's `since` in ms UTC, left out while the clock is unset): the bud's mibi, known as the rules say, the field guide, the one log line `line(mibi, species name)`.
// She hatches into her capsule, `{ young, mibi }`, and joins st.mibis only when she is placed (placeYoung) or sent to the land (youngToLand): nothing that reads st.mibis meets a mibi with no place, and her clocks start at the placing.
function hatchBud(st, settings, now, line) {
  const B = st.bud, at = st.caps.indexOf(B), fr = frameOf(B.species), id = st.nextMibi++;
  const name = drawName(st);
  // a founder opens known in every chapter but a shut sealed one; a bred child only where the Station could be sure (switch parents matched), the rest read later
  const read = B.kind === "cross" ? [...(B.read || [])] : fr.chapters.filter((c) => (B.read || []).includes(c.id) || !shutSealed(c, settings)).map((c) => c.id);
  const m = {
    id, name, sp: B.sp, species: B.species, gs: B.gs, born: st.turn, ...(now >= GOOD_CLOCK ? { since: now } : {}), from: B.from, mem: null,
    outings: 0, notches: 0, bonded: false, genome: B.genome, sha: B.sha, code: B.code, read, parents: B.parents, room: null, slot: null,
    bay: null, paint: B.paint ?? null, released: false, shaped: B.shaped || [],
    ...(B.cassette ? { cassette: structuredClone(B.cassette) } : {})
  };
  // a young grown with a cassette keeps whose it was and which copy it wrote: her own record
  for (const ch of fr.chapters) if (read.includes(ch.id)) for (const [t, ls] of chapterLooks(fr, ch, m.genome)) guideAdd(st, fr.species.id, t, ls);
  m.page = { looked: [], sights: {}, carried: {} };   // her page starts empty: a chapter about her body fills at its first look, one about what she does by watching her (pageLook, pageSight)
  if (B.cassette) diaryNote(st, m, { kind: "cassette" }, now);
  noteYoung(st, B.parents, { id, name }, now);
  st.caps[at] = { young: id, mibi: m, unnamed: true };   // the hatch card shows until she is named (her ✓ on the capsule opens it again)
  logEv(st, line(m, fr.species.name));
  return { ok: true, mibi: m };
}
const youngCapsule = (st, id) => st.caps.findIndex((cap) => cap?.young === id);
// Is this mibi a young still waiting in her capsule?
export const inCapsule = (st, mibi) => !!mibi && st.caps.some((cap) => cap?.mibi === mibi);
// Is this young in her capsule and not yet named?
export const unnamedYoung = (st, mibi) => !!mibi && st.caps.some((cap) => cap?.mibi === mibi && cap.unnamed);
// Her place in room `room`, as the first free slot there, or null: the room is not one of the rooms or is full.
const placeIn = (st, room, settings) => { if (!(room >= 0 && room < roomCount(st, settings))) return null; const slot = freeSlot(st, room); return slot < 0 ? null : { room, slot }; };
// She leaves her capsule and joins st.mibis: born at this turn and grown up GROW_UP_MS from now, the clocks of a mibi at home (she does not age in her capsule).
export const lastTripNum = (st) => Math.max(0, ...(Array.isArray(st.tripRecs) ? st.tripRecs : []).map((rec) => rec?.num | 0));
function leaveCapsule(st, id, now) {
  const at = youngCapsule(st, id), young = st.caps[at].mibi; st.caps[at] = null;
  young.born = st.turn; if (now >= GOOD_CLOCK) { young.roomSince = now; young.growAt = now + GROW_UP_MS; young.grewSeen = false; }
  // st.newcomers: who may stay awake the night she hatched (restHere reads it). Entries older than a day or from before the last ended expedition are dropped here, so it never grows with the household; an absent value means none.
  if (now >= GOOD_CLOCK) st.newcomers = [...(st.newcomers || []).filter((row) => now - row.at < 86400000 && row.trip === lastTripNum(st)), { id: young.id, at: now, trip: lastTripNum(st) }];
  st.mibis.push(young); return young;
}
// Place the young of capsule `id` in room `room`. { ok, room, slot, mibi } or { ok: false, key: "gone" | "noPlace" }.
export function placeYoung(st, id, room, settings = DEFAULT_SETTINGS, now = Date.now()) {
  if (youngCapsule(st, id) < 0) return { ok: false, key: "gone" };
  const place = placeIn(st, room, settings); if (!place) return { ok: false, key: "noPlace" };
  const young = leaveCapsule(st, id, now); Object.assign(young, placeOf(place)); seeRoom(st, young);
  diaryNote(st, young, { kind: "hatched", room: place.room }, now);
  logEv(st, young.name + " takes a place in the " + roomName(st, place.room) + " room");
  return { ok: true, ...place, mibi: young };
}
// Make room for her by tucking `victim` away, then place her in its room. { ok: false, key } is tuckAway's or placeYoung's refusal; nothing is spent on one.
export function makeRoomFor(st, sv, id, victim, settings = DEFAULT_SETTINGS) {
  if (youngCapsule(st, id) < 0) return { ok: false, key: "gone" };
  const room = victim.room, tucked = tuckAway(st, sv, victim); if (!tucked.ok) return tucked;
  return placeYoung(st, id, room, settings);
}
// She goes to the land at once: kept outside time as a tucked-away mibi, her capsule free. { ok } or tuckAway's refusal (nothing moves).
export function youngToLand(st, sv, id, settings = DEFAULT_SETTINGS, now = Date.now()) {
  if (youngCapsule(st, id) < 0) return { ok: false, key: "gone" };
  const block = tuckBlock(st, sv, mibiById(st, id)); if (block) return { ok: false, ...block };
  const young = leaveCapsule(st, id, now);
  diaryNote(st, young, { kind: "hatched", land: true, ...(landNameOf(st) ? { landName: landNameOf(st) } : {}) }, now);
  return tuckAway(st, sv, young, now);
}
// Return a mibi to the wild: no Essence (owner 2026-10-28 23:16), a field-guide note, the release handed to the
// Companion at the next dock. Never a bonded mibi, one carried by the Companion or waiting to be. A young mibi may go.
export function returnMibiBlock(st, sv, m) {
  if (!m || m.released) return "already released";
  if (m.bonded) return "a bonded mibi stays";
  if (carriedIds(st, sv).includes(m.id)) return "already with you";
  if (pendingCarry(st, sv).some((r) => r.op === "add" && r.id === m.id)) return "goes at the next dock";
  if (inStore(m)) return "on your land · bring her back first";
  if (lastAtHome(st, sv, m)) return "your last mibi at home stays";   // the same guard as Tuck away (the put-away rules, audit m10)
  return "";
}
export function returnMibi(st, sv, m, settings = DEFAULT_SETTINGS) {
  const b = returnMibiBlock(st, sv, m); if (b) return { ok: false, why: b };   // the block is the Wild module's context, not a plate
  m.releasedYoung = mibiStage(st, m, settings) === "juvenile" || undefined; m.released = true; m.releasedAt = st.turn; m.room = m.slot = null;   // pays nothing (owner 2026-10-28 23:16): the shed pod of its line is its only gift;   // its place is free at once
  st.sittingCrates = st.sittingCrates.filter((crate) => crate.mibiId !== m.id);   // her portrait crate and its foot line go with her
  if (!Array.isArray(st.releases)) st.releases = [];
  st.releases.push({ id: m.id, name: m.name, sp: m.sp, species: m.species, k: m.from?.k ?? null, g: m.from?.g ?? null, code: m.code, turn: st.turn }); if (st.releases.length > 30) st.releases.shift();
  // the shed pod of its line (owner 2026-10-26 16:33): due no sooner than the later of its growing up and its release, plus two turns; its kinship no lower than the mibi's own
  const aT = settings.adultTurns ?? JUVENILE_TURNS, grown = m.grownTurn ?? (m.born ?? 0) + aT, own = m.genome?.origin?.kinship ?? 0, k = Math.max(SELF_KINSHIP, own);
  const genome = shedPod(frameFor(m), m, { rng: seededRng((m.id * 2654435761) >>> 0), kinship: k });
  if (!Array.isArray(st.sheds)) st.sheds = [];
  st.sheds.push({ id: m.id, name: m.name, sp: m.sp, species: m.species, g: m.from?.g ?? null, due: Math.max(grown, st.turn) + 2, kinship: k, genome, state: genome ? "due" : "none" });
  const notes = st.guideNotes || (st.guideNotes = {}); (notes[m.species] || (notes[m.species] = [])).push({ name: m.name, code: m.code, g: m.from?.g ?? null, turn: st.turn });
  logEv(st, "Returned " + m.name + " to the wild · its place remembers it");
  return { ok: true, msg: m.name + " goes back to the " + (PLACE_WORD[m.from?.g] || "wild") + " · the Companion takes it at the next dock" };
}
// Developer skips for M2.
export function skipBud(st, settings = DEFAULT_SETTINGS, how = "ready") { const B = st.bud; if (!B) return; if (how === "ready") B.early = true; else { B.early = false; B.start = Date.now() - (B.minutes * 60000) / 2; } logEv(st, "Developer: bud " + how); }
export function seedAdults(st, species, seed, n = 2, settings = DEFAULT_SETTINGS) {
  const fr = frameOf(species); if (!fr) return { ok: false, msg: "no frame " + species };
  const made = [];
  for (let i = 0; i < n; i++) { if (vivFull(st, settings)) break; const gs = (Math.imul((seed >>> 0) + i * 104729, 2654435761) ^ (i * 7)) >>> 0, genome = podGenome(fr, gs), sha = genomeSha(genome), id = st.nextMibi++;
    const name = drawName(st);
    const m = { id, name, sp: speciesIndex(species), species, gs, born: st.turn - JUVENILE_TURNS, ...(Date.now() >= GOOD_CLOCK ? { since: Date.now() } : {}), from: { n: 0, g: "meadow", how: "ground", podId: null }, mem: null, outings: 0, notches: 0, bonded: false, genome, sha, code: nameCode(sha), read: openChapterIds(fr), parents: null, ...placeOf(freePlace(st, settings, st.face?.room ?? 0)), paint: null, released: false, shaped: [] };
    st.mibis.push(m); made.push(m); for (const ch of fr.chapters) for (const [t, ls] of chapterLooks(fr, ch, genome)) guideAdd(st, fr.species.id, t, ls); }
  if (made.length && !st.knownIds.includes(species)) { st.knownIds.push(species); syncKnown(st); }   // a species that arrives as adults is known (its Library frame and Book open)
  st.firstMibi = false; logEv(st, "Developer: " + plural(made.length, "adult " + fr.species.name) + " · seed " + (seed >>> 0));
  return { ok: !!made.length, mibis: made, msg: made.length ? made.map((m) => m.name).join(" and ") + " live in the vivarium" : "the Vivarium is full" };
}

// --- The cross (decided; M4): two adults of one species make one child --------
import { cross as crossGenomes, forecast as crossForecast, kinship as pedigreeKinship, directKin, vigourOf, vigourOfF, podMinutes, PAIR_TIME } from "./genome.mjs";
export const crossCost = (settings = DEFAULT_SETTINGS, pods = 1) => ({ e: price(PRICE.crossE, settings), d: 0,
  s: price(PRICE.crossS, settings) + (pods > 1 ? price(PRICE.secondS, settings) : 0) });
// The pedigree by id, never by digest (two mibis with equal genomes are two mibis): an id names a mibi's record in the vivarium, else the
// parent snapshot a child holds (a parent no longer in the vivarium counts as a founder beyond it).
export function genomeLookup(st) {
  const byId = new Map();
  for (const m of st.mibis) for (const p of m.parents || []) if (p && p.id != null && !byId.has(p.id)) byId.set(p.id, p);
  for (const m of st.mibis) if (m.id != null) byId.set(m.id, m);
  return (id) => byId.get(id) ?? null;
}
// A young one who has grown up, her page not opened since: grewSeen is false from her hatch, true once her page opens.
export const grewUnseen = (st, mibi, settings) => mibi.grewSeen === false && !mibi.released && isAdult(st, mibi, settings);
// The one in room `room` whose room says that she grew up: none when another of her kind is grown (she can pair already).
export function grewIn(st, room, settings) {
  const grown = st.mibis.filter((mibi) => !mibi.released && isAdult(st, mibi, settings));
  return st.mibis.find((mibi) => mibi.room === room && grewUnseen(st, mibi, settings)
    && !grown.some((other) => other !== mibi && speciesOf(other) === speciesOf(mibi))) ?? null;
}
// An elder crosses as an adult does (a juvenile does not): for the cross and for the partner list.
export const isAdult = (st, m, settings) => { const s = mibiStage(st, m, settings); return s === "adult" || s === "elder"; };
// Out with the Companion while it is away: a mibi in the carried set cannot be crossed until the Companion docks.
export const isAway = (st, sv, m) => !!m && !docked(st) && carriedIds(st, sv).includes(m.id);
// R4b: a mibi in the carried set, docked or away: never drawn in a room, its place reserved, its tile and card say where it is and hold every action (isAway is only the Companion's being out)
export const isCarried = (st, sv, m) => !!m && carriedIds(st, sv).includes(m.id);
// Direct kin (a parent, grandparent or great-grandparent, or two children of one pair) never cross; null, or { rel, by }. The pedigree is walked through the records of mibis let go too.
export const directKinOf = (st, a, b) => directKin(a, b, genomeLookup(st));
export const FAMILY = "family \u00b7 find another out exploring";   // the one refusal line, wherever a family pair is refused (vivarium.json strings.why.partnerFamily says the same; a test holds them equal)
// Refused before cost, on the pick itself, reasons that never change first: the same individual, another species, gone to
// the wild, family, then not adult, tucked away, carried (R4b, the owner: no breeding while a mibi is carried, docked or
// away). The pod goes to the nursery's shelf, so room in the Vivarium and a busy incubator never hold a pairing back.
const pairWho = (a, b) => (!a || !b ? "pick two" : a === b || a.id === b.id ? "one mibi is not a pair" : "");
const pairKind = (a, b) => (speciesOf(a) !== speciesOf(b) ? "another species" : a.genome && b.genome && versionRefusal(frameFor(a), a.genome, b.genome) ? "too different" : "");   // a version-4 and a version-5 Loika carry different loci: never crossed, never a crash
const pairHistory = (st, a, b) => (a.released || b.released ? "gone to the wild" : directKinOf(st, a, b) ? FAMILY : "");
const pairStage = (st, a, b, settings) => (!isAdult(st, a, settings) || !isAdult(st, b, settings) ? "not adult" : "");
const pairTucked = (st, a, b) => (inStore(a) || inStore(b) ? "on your land" : "");   // it cannot cross until it is back (the put-away rules)
const pairCarried = (st, sv, a, b) => (isCarried(st, sv, a) || isCarried(st, sv, b) ? "away" : "");
export function pairBlock(st, sv, a, b, settings = DEFAULT_SETTINGS) {
  return pairWho(a, b) || pairKind(a, b) || pairHistory(st, a, b) || pairStage(st, a, b, settings) || pairTucked(st, a, b) || pairCarried(st, sv, a, b);
}
// Pairing time (owner 12-26): a mibi who has paired rests (`rests`) until the next pairing time. It comes for everybody after
// PAIR_TIME.length finished expeditions of PAIR_TIME.places places or more. st.pairTime = { walks, seen, floor }: the expeditions
// counted so far (they count only while somebody rests), the last expedition number read for each Companion, and the newest
// number an older save held when it was updated (those never count). Pair them refuses a pair where either one rests (restingLine).
export const rests = (mibi) => !!mibi?.rests;
export const pairTimeAway = (st) => Math.max(0, PAIR_TIME.length - (st.pairTime?.walks | 0));
export const anyRests = (st) => st.mibis.some(rests);
// The pairs at home that could be paired now (lowest ids first, the Pair screen's order): no block, nobody rests.
export function pairsNow(st, sv, settings = DEFAULT_SETTINGS) {
  const living = st.mibis.filter((mibi) => !mibi.released).sort((first, second) => first.id - second.id), pairs = [];
  for (const first of living) for (const second of living) {
    if (second.id > first.id && !pairBlock(st, sv, first, second, settings) && !restingLine(st, first, second)) pairs.push([first, second]);
  }
  return pairs;
}
export const pairableNow = (st, sv, settings = DEFAULT_SETTINGS) => pairsNow(st, sv, settings).length > 0;
// The refusal for a pair where one rests: names the first who rests; "" when both are rested.
export function restingLine(st, first, second) {
  const who = [first, second].find(rests);
  return who ? who.name + " rests until the next pairing time" : "";
}
// The expeditions a Companion's save brings home, counted at the dock: each new one of PAIR_TIME.places places or more counts
// while anybody rests. At PAIR_TIME.length everybody is rested, the count is 0 and the dock's other expeditions are dropped.
// Returns the ids of the mibis rested now, or []. The trip record of the expedition that decided it carries the receipt's line (rec.pair):
// { came: ids } when it brought the pairing time, { short: places } when it was too short to count while somebody rests; none otherwise.
function turnPairTime(st, sv) {
  const pt = st.pairTime, key = String(sv?.companionId ?? ""), from = Number.isInteger(pt.seen[key]) ? pt.seen[key] : pt.floor;
  const rows = (Array.isArray(sv?.trips) ? sv.trips : []).filter((trip) => Number.isInteger(trip?.n) && trip.n > from).sort((early, late) => early.n - late.n);
  let came = [];
  for (const row of rows) {
    pt.seen[key] = row.n;
    const rested = countTrip(st, pt, row);
    if (rested.length) came = rested;
  }
  return came.map((mibi) => mibi.id);
}
// One expedition read at the dock: it counts when it walked PAIR_TIME.places places or more, and only while somebody rests.
// Returns the mibis
// rested when it brought the pairing time. Its trip record keeps what it did, for the receipt: { came: ids } or { short: places }.
function countTrip(st, pt, row) {
  const rec = st.tripRecs.find((kept) => kept.num === row.n);
  if (!anyRests(st)) return [];
  if ((row.walked | 0) < PAIR_TIME.places) { if (rec) rec.pair = { short: row.walked | 0 }; return []; }
  if (++pt.walks < PAIR_TIME.length) return [];
  const came = st.mibis.filter(rests);
  for (const mibi of came) mibi.rests = false;
  pt.walks = 0;
  if (rec) rec.pair = { came: came.map((mibi) => mibi.id) };
  return came;
}
// The partners of an adult or an elder, in place order. A carried partner, docked or away (R4b), is kept in the list marked `away: true` (its face is drawn dimmed and it cannot be picked), not dropped.
// tucked away or on its way back: listed dimmed, never picked (the put-away rules); family: listed, marked with the relation, never picked
export const crossPartners = (st, sv, a, settings = DEFAULT_SETTINGS) => st.mibis.filter((m) => m !== a && !m.released &&
  speciesOf(m) === speciesOf(a) && isAdult(st, m, settings)).map((m) => { const kin = directKinOf(st, a, m), away = isCarried(st, sv, m) ||
  inStore(m); return kin || away ? { ...m, ...(away ? { away: true } : {}), ...(kin ? { family: kin.rel } : {}) } : m; });
// The first pair at home that could be paired now (same species, adults, not family, both at home: pairBlock holds nothing back; a rest or a busy capsule never does), in mibi id order: { a, b } or null.
export function crossPair(st, sv, settings = DEFAULT_SETTINGS) {
  const living = st.mibis.filter((m) => !m.released).sort((x, y) => x.id - y.id);
  for (const a of living) for (const b of living) if (b.id > a.id && !pairBlock(st, sv, a, b, settings)) return { a, b };
  return null;
}
// The pair need's facts for Home (home.json strings.needs.pair): { a, b, short } where short is the materials the cross is short of as "⚡2 ❀2" (figures: what the cross costs) or null; null when no pair could cross.
export function crossNeed(st, sv, settings = DEFAULT_SETTINGS) {
  const p = crossPair(st, sv, settings); if (!p) return null;
  const c = crossCost(settings), short = [c.e > st.e ? "⚡" + c.e : "", c.s > st.s ? "❀" + c.s : ""].filter(Boolean).join(" ");
  return { a: p.a, b: p.b, short: short || null };
}
// A child of close kin or the same line: its parents' kinship is a quarter or more (the card says "from close kin"); a founder or a pod has no parents
export const bredClose = (st, m) => Array.isArray(m?.parents) && m.parents.length === 2 && pedigreeKinship(m.parents[0], m.parents[1], genomeLookup(st)) >= 0.25;
export function kinshipOf(st, a, b) { const k = pedigreeKinship(a, b, genomeLookup(st)); return k; }   // the mibi records: compared by id, parents by their ids
export const kinshipWord = (k) => (k <= 0 ? "no kin in common" : k >= 0.5 ? "the same line" : k >= 0.25 ? "close kin · a quarter" : k >= 0.125 ? "half kin · an eighth" : k >= 0.0625 ? "cousins · a sixteenth" : "distant kin");
// Chapters a child is known in before any read: every trait firm (switch parents match); a blend is never firm.
export function childKnownChapters(fr, fc) { return fr.chapters.filter((c) => !c.sealed && c.traits.every((t) => fc.traits.find((x) => x.trait === t.id)?.firm)).map((c) => c.id); }
// Four examples of the young a pair could have (picture 6): the same draw as Pair them, from a stream seeded by the two ids, so the four stay while the picks stay. Genomes only; nothing is kept or spent.
// Where a pair's young can land on the coat's two blends (station step 8-5): the engine's own range and the parents' values, 0 to 1 along the catalogue; null where the kind has no such trait. Not read-gated (the pairing screen shows it).
export const COAT_TRAITS = { tint: "body-hue", shade: "body-value" };
// the two coat blends of a forecast (landAllOf): the pairing screen's and a pod's page's stretches
export function coatLand(all) {
  if (!all) return null;
  return { tint: all.blends[COAT_TRAITS.tint] ?? null, shade: all.blends[COAT_TRAITS.shade] ?? null };
}
export function landOf(st, a, b) { return coatLand(landAllOf(st, a, b)); }
// Where a pair's young can land on EVERY trait of the kind (station step 9-1, the shelf's board; the same forecast as landOf, which is this function's two blends): blends[traitId] = { range, parents } as landOf gives it
// (raw catalogue values), sets[traitId] = the looks a young can wear, in the order of the trait's looks (the four pairings of the lead locus, with every pairing of the trait's other loci the parents carry).
// a pod passes the kinship it kept: its parents are snapshots without a pedigree
export function landAllOf(st, a, b, kinship = kinshipOf(st, a, b)) {
  const fr = frameFor(a); if (!fr) return null;
  const full = crossForecast(fr, a, b, { kinship, lookup: genomeLookup(st) }), blends = {}, sets = {};
  for (const q of full.traits) {
    if (q.kind === "blend" && q.range && q.parents) { blends[q.trait] = { range: q.range, parents: q.parents }; continue; }
    if (q.kind !== "switch" || !q.seeds) continue;
    const t = fr.chapters.flatMap((c) => c.traits).find((x) => x.id === q.trait); if (!t) continue;
    let combos = [{}];
    for (const id of t.loci.filter((x) => x !== q.locus)) { const prs = (a.genome.loci[id] ?? []).flatMap((x) => (b.genome.loci[id] ?? []).map((y) => [x, y])); if (prs.length) combos = combos.flatMap((c) => prs.map((p) => ({ ...c, [id]: p }))); }
    const got = new Set();
    for (const s of q.seeds) for (const c of combos) { for (const look of wornLooks(fr, t, { ...a.genome, loci: { ...a.genome.loci, [q.locus]: s.copies, ...c } })) got.add(look); }
    sets[q.trait] = (t.looks ?? []).filter((l) => got.has(String(l)));
  }
  return { blends, sets };
}
export function exampleYoung(st, a, b, n = 4) {
  const fr = frameFor(a), k = kinshipOf(st, a, b); let h = 2166136261;
  for (const ch of a.id + "|" + b.id) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const rng = () => { h = (h + 0x6d2b79f5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = []; for (let i = 0; i < n; i++) { const genome = crossGenomes(fr, a, b, { rng, kinship: k, lookup: genomeLookup(st) }); if (!genomeProblems(fr, genome).length) out.push({ sp: a.sp, species: fr.species.id, genome, read: [] }); }
  return out;
}
// Two pods from one pairing: a second pod is its own fresh draw, 2 Essence more; the parents rest once.
const drawPods = (st, first, second, count, rng) => {
  const frame = frameFor(first), kin = kinshipOf(st, first, second), genomes = [];
  for (let at = 0; at < count; at++) genomes.push(crossGenomes(frame, first, second, { rng, kinship: kin, lookup: genomeLookup(st) }));
  return genomes.some((genome) => genomeProblems(frame, genome).length) ? null : { frame, kin, genomes, first, second };
};
const keptParent = (mibi) => ({ id: mibi.id, name: mibi.name, code: mibi.code, sha: mibi.sha, genome: structuredClone(mibi.genome) });
function shelvePod(st, drawn, genome, settings) {
  const sha = genomeSha(genome), number = (st.pairN = (st.pairN || 0) + 1), { frame, kin, first, second } = drawn;
  const read = childKnownChapters(frame, crossForecast(frame, first, second, { kinship: kin }));
  const pod = { id: "pair-" + number + ":" + sha, sp: first.sp, species: frame.species.id, g: first.from?.g ?? "meadow", how: "cross",
    gs: parseInt(String(sha).slice(-8), 16) >>> 0, k: null, n: 0, idd: 0, newSp: 0, read, fresh: 1, homeTurn: st.turn | 0, genome, sha,
    parents: [keptParent(first), keptParent(second)], kinship: kin, minutes: podMinutes(budMinutes(st, 0, settings), vigourOfF(kin)) };
  st.tray.push(pod); return pod;
}
export function pairPod(st, sv, first, second, settings = DEFAULT_SETTINGS, now = Date.now(), rng = Math.random, pods = 1) {
  const block = pairBlock(st, sv, first, second, settings); if (block) return { ok: false, msg: "Pair them · " + block };
  const resting = restingLine(st, first, second); if (resting) return { ok: false, msg: resting };
  const count = pods === 2 ? 2 : 1, cost = crossCost(settings, count);
  if (!canPay(st, cost.e, cost.d, cost.s)) return { ok: false, msg: "Pair them · " + lowerFirst(shortText(st, cost.e, cost.d, cost.s)) };
  const drawn = drawPods(st, first, second, count, rng);
  if (!drawn) return { ok: false, msg: "This pairing would not build · nothing spent" };
  st.e -= cost.e; st.s -= cost.s;
  const made = drawn.genomes.map((genome) => shelvePod(st, drawn, genome, settings));
  first.rests = second.rests = true;   // two pods rest them once
  const what = count > 1 ? "two pods" : "a pod", kinship = Math.round(drawn.kin * 1000) / 1000;
  const names = first.name + " + " + second.name;
  logEv(st, "Paired " + names + " · " + what + " on the shelf · kinship " + kinship + " · " + spendText(cost.e, cost.d, cost.s));
  return { ok: true, pod: made[0], pods: made, cost };
}
// Reading a child (or any mibi with chapters still unread): the same prices as a pod's chapters.
export function mibiReadCost(st, m, chapterId, settings = DEFAULT_SETTINGS) { return readCost(st, { ...m, idd: 1, read: m.read }, chapterId, settings); }
export function readMibi(st, m, chapterId, settings = DEFAULT_SETTINGS) {
  const fr = frameFor(m), ch = fr && chapterOf(fr, chapterId); if (!ch) return { ok: false };
  if (m.read.includes(chapterId)) return { ok: false, again: true };
  if (ch.sealed && !settings.sealedOpen) return { ok: false, msg: "Read " + ch.name + " · sealed · opens with " + chapterSeal(fr, ch) };
  const cost = mibiReadCost(st, m, chapterId, settings); if (st.d < cost) return { ok: false, msg: "Read " + ch.name + " · " + shortText(st, 0, cost, 0) };
  const first = !st.readEver; st.d -= cost; st.readEver = true; m.read.push(chapterId);
  const once = st.readOnce[fr.species.id] || (st.readOnce[fr.species.id] = []); if (!once.includes(chapterId)) once.push(chapterId);
  const newLooks = []; for (const [t, ls] of chapterLooks(fr, ch, m.genome)) { const had = guideLooks(st, fr.species.id, t); for (const l of ls) if (!had.includes(l)) newLooks.push(l); guideAdd(st, fr.species.id, t, ls); }
  logEv(st, "Read " + m.name + "'s " + ch.name + (first ? " · free (the first read ever)" : cost ? " · −" + cost + " Data" : " · free") + (newLooks.length ? " · new: " + newLooks.join(", ") : ""));
  return { ok: true, cost, first, chapter: ch, newLooks };
}
export const mibiFullyRead = (m, settings = DEFAULT_SETTINGS) => { const fr = frameFor(m); return !fr || fr.chapters.every((c) => m.read.includes(c.id) || (c.sealed && !settings.sealedOpen)); };
// --- her page (station step 2b): what the player has seen of her, per mibi -----------------------------------------------------------------------------------------------------------------
// m.page = { looked: [chapter ids she has had her first look in (free)], sights: { trait id: how many times she was seen doing it } }. A chapter about her body is read once looked at; a chapter about what
// she does (every trait a doing) is read once any of its traits has a sighting, and each trait stays a stretch of its scale until PAGE_SIGHTS sightings pin it down (tuning: the design leaves the number open).
// An older save holds none: a mibi that exists keeps what it had (every chapter it had read is looked, every doing trait of those fully sighted); only a mibi hatched from now on starts empty (hatchBud).
export const PAGE_SIGHTS = 4;
export const isDoingChapter = (ch) => ch.traits.length > 0 && ch.traits.every((t) => t.nature === "doing");
// Step 2c adds `carried: { trait id: true }`, the traits the lens has been pointed at. A mibi saved before it (an older save, a 2b page) starts with none: the copies and the hidden look were never a thing she had shown.
export function pageOf(m) {
  if (m.page && Array.isArray(m.page.looked) && m.page.sights && typeof m.page.sights === "object") { if (!m.page.carried || typeof m.page.carried !== "object") m.page.carried = {}; return m.page; }
  const fr = frameFor(m), looked = [], sights = {};
  for (const ch of fr ? fr.chapters : []) if ((m.read || []).includes(ch.id)) { looked.push(ch.id); for (const t of ch.traits) if (t.nature === "doing") sights[t.id] = PAGE_SIGHTS; }
  return (m.page = { looked, sights, carried: {} });
}
// The lens: has it been pointed at this trait of hers (what she carries there is shown), and the act (free, once per trait; a trait about what she does must be pinned down first, a chapter not looked at has nothing to sample).
export const pageLensed = (m, t) => !!pageOf(m).carried[t.id];
// ✓ can point the lens at a trait once: its chapter is read, it is known whole, and it has not been lensed yet
export const canLens = (mibi, chapter, trait) =>
  !pageOf(mibi).carried[trait.id] && pageRead(mibi).includes(chapter.id) && pageKnown(mibi, trait) >= 1;
// Care (S5): the first lens in each body chapter is free, and each doing has its own free one; any other lens uses up one care sample (m.samples).
// Which lens was the free one needs no saving: a chapter with a body trait already lensed has had it (an older save keeps what it showed).
export const lensIsFree = (m, ch, trait) => {
  const carried = pageOf(m).carried;
  return trait.nature === "doing" ? !carried[trait.id] : !ch.traits.some((one) => one.nature !== "doing" && carried[one.id]);
};
// Her care samples: the ones of a kind named in care.json. The count, the word and the spend all use this one list.
export const careSamples = (m) => (Array.isArray(m.samples) ? m.samples.filter((one) => CARE_KINDS.kinds[one.kind]) : []);
export const lensSamples = (m) => careSamples(m).length;
// Held: the lens could be pointed, but it asks for a sample she has none of.
export const lensHeld = (m, ch, t) => canLens(m, ch, t) && !lensIsFree(m, ch, t) && lensSamples(m) === 0;
export function pageLens(st, m, chapterId, traitId) {
  const fr = frameFor(m), ch = fr && chapterOf(fr, chapterId), t = ch && ch.traits.find((x) => x.id === traitId), pg = pageOf(m);
  if (!t || !canLens(m, ch, t)) return { ok: false };
  const free = lensIsFree(m, ch, t);
  if (!free && !lensSamples(m)) return { ok: false, held: true };
  if (!free) m.samples.splice(m.samples.indexOf(careSamples(m)[0]), 1);   // the oldest care sample goes: the newest line stays
  pg.carried[t.id] = true;
  logEv(st, "Lens on " + m.name + "'s " + t.name + (free ? " · free" : " · a find"));
  return { ok: true, trait: t, spent: !free };
}
const sightsOf = (m, t) => Math.max(0, Math.min(PAGE_SIGHTS, pageOf(m).sights[t.id] | 0));
// The chapters of her page that are read: the looked ones, and a doing chapter with a sighting on any trait.
export function pageRead(m) {
  const fr = frameFor(m), pg = pageOf(m); if (!fr) return [];
  return fr.chapters.filter((c) => (isDoingChapter(c) ? c.traits.some((t) => sightsOf(m, t) > 0) : pg.looked.includes(c.id))).map((c) => c.id);
}
// How well a doing trait is known: 0 (not seen) .. 1 (pinned down, a mark); a stretch of the scale in between (trait-shapes `rough`).
export const pageKnown = (m, t) => (t.nature === "doing" ? sightsOf(m, t) / PAGE_SIGHTS : 1);
// A trait about what she does that is not pinned down yet: only watching her (a Greet) makes it clearer.
export const toWatch = (mibi, trait) => pageKnown(mibi, trait) < 1;
// The first look at a chapter about her body: free, once, no wait. A chapter about what she does cannot be looked at (she is watched).
export function pageLook(st, m, chapterId) {
  const fr = frameFor(m), ch = fr && chapterOf(fr, chapterId), pg = pageOf(m);
  if (!ch || isDoingChapter(ch) || pg.looked.includes(ch.id)) return { ok: false };
  pg.looked.push(ch.id); diaryNote(st, m, { kind: "filled", chapter: ch.id });
  logEv(st, "Looked at " + m.name + "'s " + ch.name + " · free"); return { ok: true, chapter: ch };
}
// She was seen doing something (a Greet in her room, or a minute followed on your land): one sighting of each trait about what she does.
export function pageSight(st, m) {
  const fr = frameFor(m), pg = pageOf(m); if (!fr) return { ok: false };
  let any = false, count = 0; const filled = [];
  for (const ch of fr.chapters) {
    const pinned = () => isDoingChapter(ch) && ch.traits.every((trait) => sightsOf(m, trait) >= PAGE_SIGHTS), was = pinned();
    for (const t of ch.traits) {
      if (t.nature !== "doing" || sightsOf(m, t) >= PAGE_SIGHTS) continue;
      pg.sights[t.id] = sightsOf(m, t) + 1; any = true;
      count = Math.max(count, sightsOf(m, t));
    }
    if (!was && pinned()) { diaryNote(st, m, { kind: "filled", chapter: ch.id }); filled.push(ch.id); }   // a chapter filled: her page's stretch is pinned down
  }
  return { ok: any, filled, count };
}
// Developer: two siblings of two unrelated adults, born adult.
export function seedSiblings(st, species, seed, settings = DEFAULT_SETTINGS) {
  const r = seedAdults(st, species, seed, 2, settings); if (!r.ok || r.mibis.length < 2) return { ok: false, msg: r.msg };
  const [a, b] = r.mibis, fr = frameOf(species), made = [];
  const rng = seededRng(seed);
  for (let i = 0; i < 2 && !vivFull(st, settings); i++) {
    let genome = null; for (let t = 0; t < 8 && !genome; t++) { const g = crossGenomes(fr, a.genome, b.genome, { rng, kinship: 0 }); if (!genomeProblems(fr, g).length) genome = g; }
    if (!genome) break;
    const sha = genomeSha(genome), id = st.nextMibi++, name = drawName(st), read = childKnownChapters(fr, crossForecast(fr, a.genome, b.genome, { kinship: 0 }));   // the rule Pair them uses for B.read
    const snap = (m) => ({ id: m.id, name: m.name, code: m.code, sha: m.sha, genome: structuredClone(m.genome) });
    const m = { id, name, sp: a.sp, species, gs: null, born: st.turn - JUVENILE_TURNS, ...(Date.now() >= GOOD_CLOCK ? { since: Date.now() } : {}), from: { n: 0, g: a.from.g, how: "cross", podId: null, of: [a.name, b.name] }, mem: null, outings: 0, notches: 0, bonded: false, genome, sha, code: nameCode(sha), read, parents: [snap(a), snap(b)], ...placeOf(freePlace(st, settings, st.face?.room ?? 0)), paint: null, released: false, shaped: [] };
    st.mibis.push(m); made.push(m); for (const ch of fr.chapters) for (const [t, ls] of chapterLooks(fr, ch, genome)) guideAdd(st, fr.species.id, t, ls);
  }
  logEv(st, "Developer: siblings " + made.map((m) => m.name).join(" and ") + " of " + a.name + " and " + b.name);
  return { ok: made.length === 2, parents: [a, b], mibis: made, msg: made.length === 2 ? made.map((m) => m.name).join(" and ") + ", siblings of " + a.name + " and " + b.name : "no place free for both siblings" };
}

// --- Tucked away (your land): a mibi kept outside time, its place freed --------------------------------------
// A tucked-away mibi is still the player's and alive, but not at home: m.tucked = { turn, seq, at } while it is on the land (no room, no place: m.room and m.slot are null). Its clocks stop: its stage and
// its turns are read at m.tucked.turn. Bring back puts her in a free room at once: her born (and grownTurn) move on by the turns she was away, so her clocks restart where they stopped. The land has no
// limit (lead ruling 10-28 23:11, M1). Tuck away and Bring back cost nothing and happen at once (owner 2026-12-11, your land). Nothing is migrated: an older save has no m.tucked, and nothing reads one it does not hold.
export const inStore = (m) => !!m && !m.released && !!m.tucked;
// the turn a mibi's clocks read: the turn it was tucked away at while she is on the land, else the world's
export const stageTurn = (st, m) => (inStore(m) ? m.tucked.turn : st.turn);
// The land, in the order the mibis went in.
export const tuckedAway = (st) => st.mibis.filter(inStore).sort((a, b) => (a.tucked.seq ?? 0) - (b.tucked.seq ?? 0) || a.id - b.id);
// At home and present: in a room, not in the carried set as it will be (projectCarried: a request to go counts). The last such mibi stays (Return takes the same guard, audit m10).
export const presentAtHome = (st, sv, m) => !!m && !m.released && !inStore(m) && m.room != null && !projectCarried(st, sv).includes(m.id);
export const lastAtHome = (st, sv, m) => presentAtHome(st, sv, m) && st.mibis.filter((x) => presentAtHome(st, sv, x)).length === 1;
// What stops Tuck away, as a key: null when nothing does. { key: "released" | "tucked" | "carried" | "last" }
export function tuckBlock(st, sv, m) {
  if (!m || m.released || !mibiById(st, m.id)) return { key: "released" };
  if (inStore(m)) return { key: "tucked" };
  if (projectCarried(st, sv).includes(m.id)) return { key: "carried" };
  if (lastAtHome(st, sv, m)) return { key: "last" };
  return null;
}
// Tuck away: free and at once; the place frees, the clocks stop. A bond, the stage, everything the mibi is stays.
export function tuckAway(st, sv, m, now = Date.now()) {
  const b = tuckBlock(st, sv, m); if (b) return { ok: false, ...b };
  const room = m.room;
  st.tuckSeq = (st.tuckSeq | 0) + 1;
  m.tucked = { turn: st.turn | 0, seq: st.tuckSeq, ...(now >= GOOD_CLOCK ? { at: now } : {}), from: room };
  m.room = m.slot = null; m.bay = null;
  // a young sent from her capsule held no place: "Hatched on your land"
  if (room != null) diaryNote(st, m, { kind: "tucked", ...(landNameOf(st) ? { landName: landNameOf(st) } : {}) }, now);
  logEv(st, "Tucked " + m.name + " away" + (room == null ? "" : " · its place in the " + roomName(st, room) + " room is free"));   // a young sent to the land from her capsule held no place
  return { ok: true, room };
}
// What stops Bring back into room i (i null: any room), as a key: null when nothing does. { key: "notTucked" | "noPlace" }
export function bringOutBlock(st, sv, m, i = null, settings = DEFAULT_SETTINGS) {
  if (!inStore(m)) return { key: "notTucked" };
  const free = i == null ? freePlace(st, settings) : inRoomCount(st, i) < ROOM && i >= 0 && i < roomCount(st, settings) ? i : null;
  if (free == null) return { key: "noPlace" };
  return null;
}
const inRoomCount = (st, i) => inRoom(st, i).length;
// Bring back into room i: free and at once, in the lowest free slot of the room; her clocks start again where they stopped.
export function bringOut(st, sv, m, i, settings = DEFAULT_SETTINGS) {
  const b = bringOutBlock(st, sv, m, i, settings); if (b) return { ok: false, ...b };
  const taken = new Set(inRoom(st, i).map((x) => x.slot)); let slot = 0; while (taken.has(slot)) slot++;
  const shift = (st.turn | 0) - m.tucked.turn;
  m.born = (m.born | 0) + shift; if (m.grownTurn != null) m.grownTurn += shift;
  delete m.tucked; if (Date.now() >= GOOD_CLOCK) m.roomSince = Date.now();
  m.room = i; m.slot = slot; m.bay = i * ROOM + slot;
  diaryNote(st, m, { kind: "back", room: i });
  logEv(st, m.name + " is back in the " + roomName(st, i) + " room");
  return { ok: true, room: i, slot };
}
// Two mibis in two rooms change places (the manager's lift on a mibi): free and instant, a full room is never a dead end; never a traveller, never one coming back. Both rooms keep their counts.
export function swapBlock(st, sv, a, b) {
  if (!a || !b || a.released || b.released || a === b) return { key: "none" };
  if (inStore(a) || inStore(b)) return { key: "tucked" };
  if (isCarried(st, sv, a) || isCarried(st, sv, b)) return { key: "carried" };
  if (a.room === b.room) return { key: "own" };
  return null;
}
export function swapMibis(st, sv, a, b, now = Date.now()) {
  const k = swapBlock(st, sv, a, b); if (k) return { ok: false, ...k };
  for (const f of ["room", "slot", "bay"]) [a[f], b[f]] = [b[f], a[f]];
  if (now >= GOOD_CLOCK) a.roomSince = b.roomSince = now;
  logEv(st, a.name + " and " + b.name + " swap places · the " + roomName(st, a.room) + " and " + roomName(st, b.room) + " rooms");
  return { ok: true };
}
