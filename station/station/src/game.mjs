// The live game: the save as loaded (SV, the Companion's part, read only) and the Station's part (ST),
// the developer settings, the focus state per screen (UI, never saved) and the presentation events
// the renderer reads (FX). Screens import this; the rules live in state.mjs.
import * as S from "./state.mjs";
import * as T from "./sitting.mjs";
import * as Lib from "./library.mjs";
import { clock } from "./pixels.mjs";
import { doorOpen } from "./nav.mjs";
import { createTimeline } from "../../ui/timeline.mjs";
import { createFramePresenter } from "./present.mjs";
import { createFocus } from "../../ui/focus.mjs";
import * as C from "./companions.mjs";
import { resetPlan, keepPre10 } from "../../play/src/realm/reset.mjs";
import { playtestOn, withPlaytest } from "../../play/src/playtest.mjs";
import { makeSnapshots, idbAdapter, dayOf } from "./snapshots.mjs";
import { makeMirror, mirrorAdapter } from "./mirror.mjs";
import { restoredLine, wokeLine, hereLine, dayWords } from "./views/words.mjs";
import { listCopies, bringBack } from "./copies.mjs";
import { listSleeping, putToSleep, wake } from "./sleeping.mjs";
import { makeMove } from "./move.mjs";
import { bringIn, saveOf, liftStNumbers } from "./bringin.mjs";
import { MAX_BYTES } from "../../play/src/realm/sleepfile.mjs";
import { makeShellAsk } from "./sleep.mjs";

export const G = { sv: null, st: null, settings: { ...S.DEFAULT_SETTINGS }, ready: false, resetting: false, saveFailed: false };
export const FX = { msg: "", msgAt: -1e9, arr: null, id: null, read: null, mend: null, moment: null, crateIn: -1e9, wake: 0, transAt: -1e9, restAt: 0, stamp: null, hatch: null, meetId: null };
export const UI = { screen: "home", bar: null, prev: [], home: { f: "room" }, pods: { view: null, cur: null, ci: 0, cmp: null, sort: "use", chips: [], word: null, first: 0, recent: [], focus: createFocus({}, null), get f() { return this.focus.cur; }, set f(id) { this.focus.set(id); } },
  carry: null, flight: null, teach: null, answer: false, answerAt: 0, panel: null, arrival: null, inc: {}, lib: { l1: null, pending: null, l2: {}, species: null, state: "board", open: null, cur: null, l3: {}, l3last: null }, sit: null, hab: { id: null, f: "resident", namer: null, placer: null, hatchcard: null, prev: null, prevRoom: null }, viv: { f: null, prev: null, view: "wall", page: 0, last: null, pin: null, sort: "room", filter: "all", pick: null, row0: 0, first: 0, nudge: null, move: null, moveFirst: 0 }, bench: { f: null, install: false }, settings: { f: null }, map: { cursor: -1, whole: false, col: -1, row: -1, asked: "", pane: null },
  cargo: { arrival: null }, pendingArrival: null, homeSaid: null, arrived: [], meet: null, takeover: null, lastInput: 0, touchWall: 0, idleAt: 0, idle: false, landRest: null };
// The timeline: presentation events on its own clock and the input holds of the screens on the layer.
export const TL = createTimeline();
// What the screen layer needs from the page's boot: the spec files, the components' context and the frame's presenter.
export const SPECS = {}, LAYER = { ctx: null, presenter: createFramePresenter() };
export const IDLE_MS = 60000, READ_MS = 2000, ID_MS = 2000;

const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
const changed = () => { for (const fn of listeners) fn(); };
// the screens on the layer read the plate's time from the timeline
export function msg(t, ms = 4000) { FX.msg = t; FX.msgAt = clock.now; FX.msgMs = ms; TL.play({ kind: "plate", target: "msg", ms }); }
export const now = () => clock.now;
export const st = () => G.st;
export const sv = () => G.sv;

// --- the shared save, keyed by the Companion (companions.mjs): the Station shows the save of the last Companion docked ---
let KEY = null, KEY_STORE = null;
const store = () => globalThis.localStorage;
// The snapshots (snapshots.mjs): daily and weekly copies of the save's bytes in the page's own IndexedDB.
// None where IndexedDB is not there (private mode), and nothing is said.
const snapDb = () => { try { return idbAdapter(); } catch { return null; } };
const snapStore = { getItem: (key) => localStorage.getItem(key), setItem: (key, text) => localStorage.setItem(key, text) };
// What a copy keeps of its Companion, to rebuild the Station's map.
const whoOf = (key) => {
  const known = key.startsWith(C.SAVE_PREFIX) ? C.knownCompanion(store(), key.slice(C.SAVE_PREFIX.length)) : null;
  return known && { id: known.id, name: known.name ?? null, pub: known.pub ?? null, at: known.at, slot: C.slotOfId(store(), known.id) };
};
// The Caddy's mirror (mirror.mjs): its own database, written at every dock, read back when the save key is gone and no snapshot is newer.
const mirrorDb = () => { try { return mirrorAdapter(); } catch { return null; } };
export const Mirror = makeMirror({ db: mirrorDb(), who: whoOf });
export const Snap = makeSnapshots({ db: snapDb(), mirror: Mirror, store: snapStore, now: () => Date.now(), saveVs: S.SAVE_VS, who: whoOf });
// At a dock, after its save was written: the mirror takes the bytes now under the key (the copy is read back and hashed in mirror.mjs).
export function mirrorDock() {
  if (G.saveFailed || G.lockedKey === saveKey()) return Promise.resolve(false);
  try {
    const raw = localStorage.getItem(saveKey());
    return raw ? Mirror.put(saveKey(), raw, Date.now()) : Promise.resolve(false);
  } catch { return Promise.resolve(false); }
}
// The copies of this realm for Settings (copies.mjs): listed again whenever Settings opens and after a bring-back;
// the screen reads the last list.
export const Copies = { list: [] };
let listing = 0;
export async function refreshCopies() {
  const ticket = ++listing, key = saveKey();
  try {
    const list = await listCopies({ snap: Snap, mirror: Mirror, saveVs: S.SAVE_VS }, key, G.sv?.wid ?? null);
    if (ticket === listing) { Copies.list = list; changed(); }
  } catch { /* the list stays as it was */ }
}
// One copy brought back by hand: the realm as it stands is written first (the save, then a copy that reads back, copies.mjs),
// then the copy goes under the save key and the game reads it as the realm. { ok, day } or { ok: false, why }.
// No save is written while the swap runs (G.resetting), so nothing puts the old realm back over it.
export async function bringCopyBack(copy) {
  if (G.saveFailed || G.lockedKey === saveKey()) return { ok: false, why: "not written" };
  save();   // the realm as it is now is in the store before it is kept
  const host = { snap: Snap, store: localStorage, now: () => Date.now() };
  const seen = readStored();   // what the Companion has taken in of the realm as it stands: no copy may put the numbers below it
  G.resetting = true; let res;
  try { res = await bringBack(host, saveKey(), copy); } catch { res = { ok: false, why: "not written" }; }
  G.resetting = false;
  if (!res.ok) return res;
  load(); liftNumbers(seen); UI.lib.pending = null; refreshCopies();
  const pad = (num) => String(num).padStart(2, "0"), at = new Date(res.at), isToday = at.toDateString() === new Date().toDateString();
  return { ok: true, day: dayOf(res.at), time: isToday ? pad(at.getHours()) + ":" + pad(at.getMinutes()) : null };
}
// The sleeping realms for Settings (sleeping.mjs): listed again whenever Settings opens and after a wake; the screen reads the last list.
export const Sleeping = { list: [] };
let sleepListing = 0;
export async function refreshSleeping() {
  const ticket = ++sleepListing;
  try {
    const list = await listSleeping({ snap: Snap, saveVs: S.SAVE_VS }, saveKey());
    if (ticket === sleepListing) { Sleeping.list = list; changed(); }
  } catch { /* the list stays as it was */ }
}
// The one function that puts the realm in play to sleep (waking another realm calls it; bringing one in, build 3, calls it too):
// the realm as it
// stands is saved, then written as a sleeping realm that reads back whole. { ok, id } or { ok: false, why }.
export async function sleepRealmInPlay() {
  if (G.saveFailed || G.lockedKey === saveKey()) return { ok: false, why: "not kept" };
  save();
  const res = await putToSleep({ snap: Snap, store: localStorage, now: () => Date.now() }, saveKey());
  refreshSleeping();
  return res;
}
// The Companion tab's own save (src/main.mjs STORE_KEY): the Companion's game lives in the page, not in the shared save, so a
// realm that wakes brings its
// Companion's save text with it (the shared save's `save`) and the page starts again from it.
export const COMPANION_SAVE_KEY = "mbrw-companion-save-1", WOKE_KEY = "mbrw-woke-line";
// Inside the play page the page that holds the Companion writes it (src/main-page.mjs station_wake: it also stops handing the old
// realm to the Station
// until it starts again); a Station on its own page writes it itself.
const inPage = () => { try { return parent !== window && parent.location.origin === location.origin; } catch { return false; } };
// the words the Station says to the page (src/platform/station-frame.mjs): { t: word, ...more }
const toPage = (word, more = {}) => parent.postMessage(Object.fromEntries([["t", word], ...Object.entries(more)]), location.origin);
const companionSave = {
  get: () => localStorage.getItem(COMPANION_SAVE_KEY),
  set: (text) => (inPage() ? new Promise((ok, no) => {
    const timer = setTimeout(() => { removeEventListener("message", heard); no(new Error("the page did not answer")); }, 2000);
    const heard = (event) => {
      if (event.source !== parent || event.data?.t !== "mb-wake-answer") return;
      clearTimeout(timer); removeEventListener("message", heard); ok();
    };
    addEventListener("message", heard); toPage("mb-wake", { key: COMPANION_SAVE_KEY, text });
  }) : localStorage.setItem(COMPANION_SAVE_KEY, text)),
};
// The page (the Companion tab and the Station frame) starts again from the saves: nothing writes between the wake and this.
const startAgain = () => { if (inPage()) toPage("mb-wake-done"); else location.reload(); };
// One sleeping realm woken: the realm in play goes to sleep first, then this one goes in under the save key, then it leaves the
// list; the page
// starts again from it and its line is said once it is up. No save is written while the swap runs (G.resetting).
// { ok, day } or { ok: false, why }.
export async function wakeRealm(entry) {
  if (G.saveFailed || G.lockedKey === saveKey()) return { ok: false, why: "not written" };
  save();   // the realm as it is now is in the store before it goes to sleep
  G.resetting = true; let res;
  const host = { snap: Snap, store: localStorage, now: () => Date.now(), companion: companionSave };
  try { res = await wake(host, saveKey(), entry); } catch { res = { ok: false, why: "not written" }; }
  if (!res.ok) { G.resetting = false; if (inPage()) toPage("mb-wake-cancel"); refreshSleeping(); return res; }
  const day = dayWords(res.saved);   // the realm stays shut from writes until the page starts again
  try { localStorage.setItem(WOKE_KEY, String(res.saved)); } catch { /* the page starts again without its line */ }
  setTimeout(startAgain, 400);
  return { ok: true, day };
}
// The realm of the file chosen comes in (bringin.mjs): today's realm is kept first, then the file's body goes in under this page's
// Companion's save key, and the page starts again from it. Home says its line once it is up. { ok, day } or { ok: false, why }.
export async function bringRealmIn() {
  const file = Move.incoming, who = activeCompanion();
  if (!file || !who || G.saveFailed || G.lockedKey === saveKey()) return { ok: false, why: "not written" };
  save();   // the realm as it is now is in the store before it is kept
  const seen = readStored(), same = seen?.wid === file.body.companion.wid;
  const incoming = { text: JSON.stringify(saveOf(file.body, who.id, same ? seen : null)), companion: file.body.companion.save, same };
  G.resetting = true; let res;
  const host = { snap: Snap, store: localStorage, now: () => Date.now(), companion: companionSave };
  try { res = await bringIn(host, saveKey(), incoming); } catch { res = { ok: false, why: "not written" }; }
  if (!res.ok) { G.resetting = false; if (inPage()) toPage("mb-wake-cancel"); refreshSleeping(); return res; }
  Move.keepKey(); Move.drop();
  try { localStorage.setItem(WOKE_KEY, "in:" + file.slept); } catch { /* the page starts again without its line */ }
  setTimeout(startAgain, 400);
  return { ok: true, day: dayWords(file.slept) };
}
// The numbers the Station gives its asks (a mibi to come along, a Probe mend, a dock, a returned pod) must stay above what the Companion
// has taken in; an older copy carries lower ones, so the new asks would be dropped.
// Lifted to what the realm just kept had seen, then saved.
function liftNumbers(seen) {
  if (!seen || !G.st) return;
  liftStNumbers(G.st, seen);
  save();
  // the returned pods' number lives in the Companion's part of the document, which save() keeps as stored
  const cur = readStored();
  if (!cur || (cur.retN | 0) >= (seen.retN | 0)) return;
  cur.retN = seen.retN; cur.st = G.st;
  try { localStorage.setItem(saveKey(), JSON.stringify(cur)); G.sv = cur; } catch { /* as saved */ }
}
// No save of any key, and no Station map but the bare one the Station makes by itself (one Companion, no key seen):
// localStorage was cleared (a page left open makes that bare map again within a second). Taken when this module loads,
// before anything (the masters' room) reads saveKey().
const bareMap = () => { const map = C.readMap(store()); return !map || (map.known.length === 1 && map.known[0].pub == null); };
const storeEmpty = () => {
  try {
    const keys = Array.from({ length: store().length }, (_, at) => store().key(at));
    return !keys.some((key) => key.startsWith(C.LEGACY_KEY)) && bareMap();
  } catch { return false; }
};
const EMPTY_AT_START = storeEmpty();
// At boot, before load(): a save key with no bytes at all and a copy in the snapshots gets the newest whole copy back;
// with the whole localStorage gone, the newest copy of any key comes back under its own key and the Station's map points at it again.
// The plate says so once the page is up. Never touches a save that is there.
export async function restoreSnapshot() {
  try {
    const back = await (EMPTY_AT_START ? Snap.restoreFromEmpty() : Snap.restoreIfAbsent(saveKey()));
    // the map the boot made is replaced, and the key is read again
    if (back && EMPTY_AT_START && C.restoreStationMap(store(), back.key, back.comp)) KEY = null;
    if (back) G.restoredLine = restoredLine(back.day, back.from);
    const woke = localStorage.getItem(WOKE_KEY);   // a realm was woken just before this page started again
    if (woke) {
      localStorage.removeItem(WOKE_KEY);
      G.restoredLine = woke.startsWith("in:") ? hereLine(Number(woke.slice(3))) : wokeLine(Number(woke));
    }
  } catch { /* the game opens without it */ }
}
// The plate for a realm brought back: handed out once, and only when the first screen is up
// (a plate set before it is lost to the first screen's own change).
export function takeRestoredLine(firstScreenUp) {
  if (!firstScreenUp || !G.restoredLine) return null;
  const line = G.restoredLine; G.restoredLine = null; return line;
}
// The active Companion's save key; the first call makes the Station's map (and moves the shared save of earlier builds under Companion A's id).
export function saveKey() { if (KEY == null || KEY_STORE !== store()) { KEY_STORE = store(); try { KEY = C.activeSaveKey(store(), { rand: cryptoRand }); } catch { KEY = C.LEGACY_KEY; } } return KEY; }
const cryptoRand = () => { try { const b = new Uint32Array(1); globalThis.crypto.getRandomValues(b); return b[0] / 4294967296; } catch { return 0.5; } };   // never Math.random: a seeded session keeps its own dice
export const activeCompanion = () => { try { const m = C.stationMap(store(), { rand: cryptoRand }); return m.known.find((k) => k.id === m.active) ?? null; } catch { return null; } };
// A Companion docked: if it is not the one the Station shows, its save becomes the Station's (made fresh for a new Companion's world); returns whether it switched.
export function switchCompanion(who) {
  if (!who || !who.id) return false;
  let r; try { r = C.companionDocked(store(), who); } catch { return false; }
  if (!r.switched) return false;
  KEY = null; load(); UI.lib.pending = null; goScreen("home"); save(); return true;
}
// A Companion docked that the household is not for (companions.mjs meetCompanion): the Station asks first, on the Settings step "takeover"
// (views/takeover-props.mjs), and changes nothing until its ✓ is held. Returns true when it asked; the dock is then not taken.
export function meetCompanion(who) {
  if (!G.ready) return false;
  const kind = C.meetCompanion(store(), who, { kept: holds(G.st), wid: G.st.wid ?? null });
  if (!kind) return false;
  UI.takeover = { kind, who, aside: kind === "old" ? C.asideOf(store(), who.id) : null };
  goScreen("settings"); Object.assign(UI.settings, { mode: "takeover", f: "bring", pick: null });
  changed(); return true;
}
// The hold on that step: the household goes to the Companion that docked and the Companion it had is set aside. In order, each step stopping
// the whole where it fails: the realm it holds now goes to sleep (when it was played), the Companion's own save becomes the last dock's
// (the page writes it, as a woken realm's), the loss is said when it was not (its carried mibis are home), the household's document and
// its copies move to the new id, the map says who is active and who is set aside; the page then starts again from it.
// { ok } or { ok: false, why }.
export async function takeOver() {
  const take = UI.takeover, text = G.sv?.save;
  if (!take || typeof text !== "string" || !text || G.saveFailed || G.lockedKey === saveKey()) return { ok: false, why: "not written" };
  const who = take.who, key = C.saveKeyOf(who.id), mine = companionSave.get(), own = take.kind === "new" && who.played ? realmOf(who, mine) : null;
  save();
  const asleep = own ? await Snap.sleepRealm(key, own, Date.now()) : "";
  if (asleep === null) return { ok: false, why: "not kept" };
  const carried = S.carriedBeforeLost(G.st, G.sv), told = !!G.st.lost, from = saveKey();
  G.resetting = true;
  const undo = async () => { G.resetting = false; if (inPage()) toPage("mb-wake-cancel"); if (asleep) await Snap.dropSleeping([asleep]); refreshSleeping(); return { ok: false, why: "not written" }; };
  try { await companionSave.set(text); } catch { return undo(); }
  G.resetting = false;
  if (take.kind === "new" && !told) S.markLost(G.st, G.sv);
  save(); G.resetting = true;
  const moved = C.replaceCompanion(store(), who, { carried });
  if (!moved.ok) { if (typeof mine === "string") { try { await companionSave.set(mine); } catch { /* the page keeps what it has */ } } if (take.kind === "new" && !told) { delete G.st.lost; delete G.st.lostWith; } return undo(); }
  if (moved.to !== from) await Snap.moveKey(from, moved.to);
  UI.takeover = null; KEY = null;
  setTimeout(startAgain, 400);
  return { ok: true };
}
// A Companion's own realm as a sleeping realm's bytes: its save as it stands under the world it plays, with a Station part of its own.
const realmOf = (who, text) => (typeof text === "string" && text && who.wid ? JSON.stringify({ v: S.SAVE_V, wid: who.wid, companionId: who.id, save: text, st: S.freshSt(who.wid, 0) }) : null);
// The release's reset (the Companion does the same for its own page; whichever opens first does it): a v8 or v9 save is copied once, byte for byte, to <key>.pre10, then this key holds
// { v: 10, wid: a new world, resetFrom: 9 (or 8), st: a fresh Station part }; the Companion then finds a save with no world and starts one under that world id. If the copy cannot be made
// the key is kept as it is, read-only: nothing is written under it (G.lockedKey).
// A save with a new world id and an empty Station.
function freshSave(extra = {}) {
  const wid = "w" + Date.now().toString(36);
  return { v: S.SAVE_V, wid, ...extra, st: S.freshSt(wid, 0) };
}
function resetFound() {
  let raw = null; try { raw = localStorage.getItem(saveKey()); } catch { return; }
  const plan = resetPlan(raw, S.SAVE_V);
  if (plan.action === "broken") { G.lockedKey = saveKey(); return; }   // bytes it cannot read are kept untouched, as the Companion keeps them (audit A6)
  if (plan.action !== "reset") return;
  if (!keepPre10(localStorage, saveKey(), raw)) { G.lockedKey = saveKey(); return; }
  const sv = freshSave({ resetFrom: plan.from });
  try {
    localStorage.setItem(saveKey(), JSON.stringify(sv));
    // a reset stays a reset: the old realm's snapshots go with it; a sleeping realm is the player's kept realm and stays
    Snap.clearKey(saveKey(), true);
  } catch { G.lockedKey = saveKey(); }
}
export function readStored() {
  try {
    resetFound();
    if (G.lockedKey === saveKey()) return null;
    const raw = localStorage.getItem(saveKey());
    if (raw) { const o = JSON.parse(raw); if (o && S.SAVE_VS.includes(o.v)) return o; }
  } catch { /* unreadable: a fresh Station */ }
  return null;
}
// A save from a newer page (its v is above what this Station knows) is read as no save and never written over: the bytes stay as they are. So is a save the reset could not copy (G.lockedKey).
function storedNewer() {
  if (G.lockedKey === saveKey()) return true;
  try { const raw = localStorage.getItem(saveKey()); if (!raw) return false; const o = JSON.parse(raw); return !!o && typeof o.v === "number" && o.v > S.SAVE_V; } catch { return false; }
}
// A Station made before any Companion had a world (wid null) belongs to the world the Companion starts first:
// it takes the id and keeps its household and its one first pod.
function claimWorld(st, wid) { if (st && st.wid == null && wid != null) st.wid = wid; return st; }
// A household of another world than the document's is never replaced by a fresh Station: the Station keeps showing the household it has,
// and the document takes its world (a Companion with another world plays by itself; its mibis stay here).
// A reset is the one way to begin again.
// a household: a Station part of a realm that is more than brand new (mibis, pods, a bud, rooms, Energy)
const holds = (st) => !!st && st.wid != null && S.kept(st);
function keepRealm(sv, st) { sv.wid = st.wid; sv.st = st; }
// The Station's part of a document: as stored when of its world; of another, the household it holds,
// else (a new world on the Companion) a fresh one.
function partFor(sv) {
  if (claimWorld(sv.st, sv.wid) && sv.st.wid === sv.wid) return sv.st;
  if (holds(sv.st) && sv.st.wid != null) { keepRealm(sv, sv.st); return sv.st; }
  return S.freshSt(sv.wid, sv.turn || 0);
}
function adopt(sv) {
  sv.st = partFor(sv);
  const migrated = sv.st.schema !== S.ST_SCHEMA;
  sv.st = S.normalize(S.migrate(sv.st, Date.now(), sv));
  G.sv = sv; G.st = sv.st;
  const mh = S.docked(G.st) ? T.mergeHome(G.st, G.sv) : null, home = mh ? mh.home : [];   // docked: the care the Companion earned since, and the welcome
  if (mh) noteArrived(mh.back);
  tendSitting();   // in memory only: the door's opening is written with the next save (a load that changes nothing else writes nothing)
  if (migrated || home.length) save();
}
// The sitting's door (X21) is the screen: once nav.mjs BUILT lists "sitting" the door is open in play. The first read opens it (every moment earned before is owed, given one at a time);
// after that each read pays the moments newly earned. True when something changed.
function tendSitting() {
  if (!doorOpen("sitting") || !G.st || G.settings.sittingDoor === "shut") return false;   // settings.sittingDoor "shut" is the layer tools' own (a scene's ledger is what it sets; nothing is paid behind its back)
  if (!G.st.doorAt) { T.openSittingDoor(G.st, G.settings); return true; }
  return T.collectMoments(G.st, G.settings).length > 0;
}
// R4b: the travellers that came home (state.noteCarried) walk in from their room's rest edge: the views mark them (props `enter`) for the face, which honours it only while a walk is running.
export function noteArrived(back = []) { UI.arrived = [...new Set([...(UI.arrived ?? []), ...back.map(String)])]; }
export function load() {
  const o = readStored();
  if (!o) { G.sv = { v: S.SAVE_V, wid: null, st: S.freshSt(null, 0) }; G.st = G.sv.st; return; }
  adopt(o);
  if (S.resetNotice(G.st, G.sv)) { UI.panel = { screen: "home", id: "reset", focus: "card.begin" }; G.st.resetSeen = true; save(); }   // the one-time notice over Home, shown once on this device
}
// Whether a save can be written at all, asked once at boot: a blocked or full store sets G.saveFailed (the notice line) before the first dock; a working one leaves it as it is.
export function probeStorage() { try { const k = saveKey() + ":probe"; localStorage.setItem(k, "1"); localStorage.removeItem(k); } catch { G.saveFailed = true; changed(); } }
// The stored save is the document we write into: of our world, as it is; of another, the part it has (a fresh Station when it has none),
// unless it has none and ours holds a household (a reset's own save starts fresh).
function meetStored(cur) {
  claimWorld(G.st, cur.wid);
  G.sv = cur;
  if (cur.wid === G.st.wid) return;
  // a document with its own Station part is a real realm: take it
  if (holds(G.st) && !cur.resetFrom && !cur.st) keepRealm(G.sv, G.st); else G.st = S.normalize(partFor(cur));
}
// Re-read before writing and keep the Companion's part as stored; only `st` is ours.
export function save() {
  if (G.resetting) return;
  if (storedNewer()) { changed(); return; }
  tendSitting();   // a moment earned by this change is paid before it is written
  try {
    const cur = readStored();
    if (cur) meetStored(cur);
    G.sv.st = G.st; S.normalize(G.st); S.trimCarryReqs(G.st, G.sv); G.st.at = Date.now();
    const before = localStorage.getItem(saveKey());
    localStorage.setItem(saveKey(), JSON.stringify(G.sv)); G.saveFailed = false;
    Snap.noteWrite(saveKey(), before);   // the day's first save keeps the bytes as they stood before it
  } catch { G.saveFailed = true; /* storage full, blocked or private: keep playing in memory; the page says so until a save works again (views/words.mjs NOTICE_WORDS.saveFailed) */ }
  changed();
}
// The Companion's world is not ours and the document has no Station part of its own: ours stays (a reset's save is no such thing).
const companionElsewhere = (cur) => cur.wid !== G.st.wid && holds(G.st) && !cur.st && !cur.resetFrom;
// The other page wrote the save: take its part, keep ours. A new world or a reset starts a fresh Station.
export function storageChanged() {
  const cur = readStored();
  if (!cur) { G.sv = { v: S.SAVE_V, wid: null, st: S.freshSt(null, 0) }; G.st = G.sv.st; UI.lib.pending = null; goScreen("home"); changed(); return; }   // a new world drops the Library's visit note unrecorded
  claimWorld(G.st, cur.wid);
  if (companionElsewhere(cur)) { keepRealm(cur, G.st); G.sv = cur; save(); return; }   // the household stays
  if (cur.wid !== G.st.wid) { adopt(cur); UI.lib.pending = null; goScreen("home"); save(); return; }
  const mine = G.st; G.sv = cur; G.sv.st = mine;
  const mh = S.docked(mine) ? T.mergeHome(mine, cur) : null; if (mh) noteArrived(mh.back);
  if (mh && mh.home.length) { save(); return; }   // docked: the care and the welcome; save() calls changed()
  changed();
}
// The deliberate reset: the save, its copies and the key's snapshots go; resolves when they are gone.
// When the copies could not be cleared the key gets a fresh empty save, so no copy comes back at the reload.
export async function resetSave() {
  G.resetting = true;
  try { for (const k of [saveKey(), S.SAVE_KEY, saveKey() + ".pre9", saveKey() + ".pre10"].concat(S.OLD_SAVE_KEYS)) localStorage.removeItem(k); } catch { /* nothing to erase */ }
  if (await Snap.clearKey(saveKey())) return;
  try { localStorage.setItem(saveKey(), JSON.stringify(freshSave())); } catch { /* storage is blocked: nothing comes back either */ }
}
// --- developer settings, under their own key ---
export function loadSettings() {
  try { const o = JSON.parse(localStorage.getItem(S.DEV_KEY) || "null"); if (o && typeof o === "object") { if (o.economy === "loose" && !o.economyChosen) delete o.economy; Object.assign(G.settings, o); } delete G.settings.trickleCap; } catch { /* defaults */ }
  if (playtestOn()) Object.assign(G.settings, withPlaytest({}, true));   // ?playtest: the playtest preset (play/src/playtest.mjs) laid over the settings, in memory only
  return G.settings;
}
export function saveSettings(patch) { Object.assign(G.settings, patch || {}); if (G.settings.playtest) { changed(); return; }   /* the preset lasts the visit: never written to the settings key */ try { localStorage.setItem(S.DEV_KEY, JSON.stringify(G.settings)); } catch { /* in memory */ } changed(); }

// Move your realm (move.mjs): taking the realm out as a file. The Companion's side (the page that frames the Station) signs it:
// one ask of the page, op "file".
let shellAsk = null;
const asked = (op, fields) => {
  if (globalThis.parent === globalThis) return Promise.resolve({ ok: false, why: "lifted" });   // not framed: nobody to sign
  const hear = (fn) => addEventListener("message", (event) => {
    if (event.origin === location.origin && event.source === parent) fn(event.data);
  });
  shellAsk ??= makeShellAsk({ post: (word) => parent.postMessage(word, location.origin), listen: hear });
  return shellAsk.ask(op, fields);
};
// The browser saves the bytes as a file of this name (a link the page clicks); false when it cannot.
function downloaded(name, bytes) {
  try {
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" })), link = document.createElement("a");
    link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000); return true;
  } catch { return false; }
}
// The browser's file picker for a realm file: the press or tap that asked clicks the input at once (no await or timer before it, or the
// browser refuses it). onBytes gets the file's bytes, or null for one over 8 MB (never read). A picker closed with no file does nothing.
let picker = null;
function picked(onBytes) {
  try {
    const input = document.createElement("input"); input.type = "file"; picker = input;
    input.addEventListener("change", async () => {
      const file = input.files && input.files[0]; picker = null;
      if (file) onBytes(file.size > MAX_BYTES ? null : new Uint8Array(await file.arrayBuffer()));
    });
    input.click(); return true;
  } catch { return false; }
}
export const Move = makeMove({
  store: { getItem: (key) => localStorage.getItem(key), setItem: (key, text) => localStorage.setItem(key, text) },
  saveKey: () => saveKey(), companion: () => activeCompanion(), pubOf: (id) => C.trustedPub(store(), id), ask: asked, now: () => Date.now(),
  seed: () => globalThis.crypto.getRandomValues(new Uint8Array(32)), download: downloaded, pick: picked,
  docked: () => S.docked(G.st), flush: () => save(),
});

// --- screens ---
const SCREENS = {};
const screenListeners = new Set();
export const onScreenChange = (fn) => screenListeners.add(fn);
// A screen is a binding table on the face, never a drawing: registering one with a draw, nodes or faceNodes throws (the import guard checks the same).
export const registerScreen = (name, screen) => { for (const k of ["draw", "nodes", "faceNodes"]) if (screen && k in screen) throw new Error(`registerScreen(${name}): ${k} is the removed JavaScript drawing layer; the face draws the screen`); SCREENS[name] = screen; };
export const screenOf = (name) => SCREENS[name];
// The Library is the screen `library` and its levels `library.*`: entering it from outside takes the visit note, leaving it records the note as seen (library.json seen).
export const inLibrary = (name) => name === "library" || (typeof name === "string" && name.startsWith("library."));
// The room is home (station step 4, station-walk-4 pictures 1 and 2): Home as a screen of doors is gone, and every way that named it lands here: the Vivarium's room view with the ring on the first one who lives in the room shown.
// A place holds a mibi (inRoom is mibis only); with nobody in the room the ring is on its chip;
// with no mibi at all it is left unset, so the room's own rule puts it on the nursery (vivarium-props.mjs).
function roomPick() {
  const v = UI.viv, room = G.st.face?.room ?? 0, first = S.inRoom(G.st, room)[0];
  const none = !G.st.mibis.some((x) => !x.released);
  Object.assign(v, { view: "room", pick: null, pair: null, move: null, nudge: null, page: 0, pin: first ? first.id : null, f: first ? "resident." + first.id : none ? null : "room." + room, fromWall: false });
  if (first) { v.last = first.id; UI.hab.id = first.id; }
}
export function goScreen(name) {
  const toRoom = name === "home"; if (toRoom) name = "vivarium";
  const fresh = UI.screen !== name, was = UI.screen; if (fresh) FX.transAt = clock.now;
  UI.screen = name; if (fresh) UI.bar = null;   // the ring on the top bar's cog ends with the screen it came from
  if (fresh && was === "habitat" && name !== "habitat") UI.hab.care = null;   // a care moment up close ends with its screen
  if (fresh && inLibrary(name) && !inLibrary(was)) UI.lib.pending = {};   // entering the Library notes nothing: only a species whose sheet is shown is seen
  if (fresh && name === "library.species" && UI.lib.species) UI.lib.pending = { ...(UI.lib.pending ?? {}), ...Lib.seenNote(G.st, G.settings, UI.lib.species) };   // entering Level 2 of a species (from Level 1, from Level 3 by ←, by "Open the guide"): its looks as of this entry, noted, unsaved; a later entry replaces them
  if (fresh && !inLibrary(name) && inLibrary(was) && UI.lib.pending) { S.libRecord(G.st, UI.lib.pending); UI.lib.pending = null; save(); }   // leaving: the note is seen
  if (fresh && name !== "incubator" && G.st) S.setWorking(G.st, null);   // the capsule the nursery chose for the hatch is the Incubator's only while it is on screen
  if (fresh) for (const fn of screenListeners) { try { fn(name); } catch { /* a listener never breaks a press */ } } UI.pods.cmp = null; if (name !== "habitat") FX.meetId = null;
  if (SCREENS[name]?.enter) SCREENS[name].enter();
  if (name === "habitat" && UI.hab.id != null) S.seeRoom(G.st, S.mibiById(G.st, UI.hab.id));   // one mibi up close: the room the whole last showed is its room
  if (fresh && name === "vivarium") UI.viv.f = null;
  if (fresh && name === "settings") {
    Object.assign(UI.settings, { mode: "rows", what: "copies", row0: 0, win: 0, pick: null, ret: null, from: null, typed: "", mark: null });
    UI.settings.f = null;
    refreshCopies(); refreshSleeping();
  }
  if (fresh && name === "vivarium" && was !== "habitat") { Object.assign(UI.viv, { view: "wall", page: 0, pin: null, last: null, sort: "room", filter: "all", pick: null, row0: 0, first: 0, nudge: null, move: null, moveFirst: 0, pair: null }); }   // from anywhere the room view (the collection v2 design §1); back from up close or the pair screen, the view it left   // the way in reads only st.face.room; the ring on the mibi last seen up close if it is in that room, else the room's first resident, else its chip (vivarium.json focus.entry)
  if (toRoom) roomPick();
  if (fresh) UI.viv.prev = null;   // a swap's old room leaves with the screen
  if (fresh) { UI.panel = null; UI.arrival = null; UI.answer = false; }   // Call's answer lasts only on the screen it was asked on   // a panel closes with its screen, nothing spent; the arrival's ← lasts only on the screen it landed on
  if (fresh && name !== "habitat") { UI.hab.namer = null; UI.hab.placer = null; UI.hab.hatchcard = null; UI.hab.prev = null; UI.hab.prevRoom = null; }   // the namer, the placer and the hatch card close with the level (writing nothing)
  if (fresh && name !== "sitting") UI.sit = null;   // leaving the sitting drops every choice, nothing spent (sitting.json notes.visit)
}
export const need = () => S.need(G.st, G.sv, G.settings, UI, T.readyPortraitName(G.st, G.settings, Date.now()));
export const lineFor = () => (UI.idle ? {} : SCREENS[UI.screen].line());
// Convenience views over the state for the screens.
export const docked = () => S.docked(G.st);
export const hasWorld = () => S.hasWorld(G.sv) || !!G.st.devWorld;
export const bayCrates = () => S.bayCrates(G.st, G.sv);
export const aboardCrates = () => S.aboardCrates(G.st, G.sv);   // still in the Companion's hold: the dock control's count (the crossed ones wait at the Bay)
export const carriedIds = () => S.carriedIds(G.st, G.sv);
export const projectCarried = () => S.projectCarried(G.st, G.sv);
export const homeMibis = () => S.homeMibis(G.st, G.sv);
export const mibiById = (id) => S.mibiById(G.st, id);
export const podById = (id) => S.podById(G.st, id);

// --- the Station time: the developer's "Station time" (hh:mm, or a scene's running clock) or the clock, in seconds of the day; it drives both the light and the rest ---
export const stationClock = { scene: null };   // a scene's clock: { from: seconds of the day, at: page ms, rate: Station seconds per page second }
export function stationSeconds() {
  const sc = stationClock.scene; if (sc) return Math.floor(sc.from + (performance.now() - sc.at) / 1000 * sc.rate) % 86400;
  const t = G.settings.stationTime; if (t && /^\d{2}:\d{2}$/.test(t)) { const [hh, mm] = t.split(":").map(Number); return hh * 3600 + mm * 60; }
  const d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
}
// The Station's date, for Home's top bar: the developer's "Station date" (yyyy-mm-dd) or the device's calendar day.
export function stationDate() {
  const t = G.settings.stationDate; if (t && /^\d{4}-\d{2}-\d{2}$/.test(t)) { const [y, m, d] = t.split("-").map(Number); return { y, m: m - 1, d }; }
  const n = new Date(); return { y: n.getFullYear(), m: n.getMonth(), d: n.getDate() };
}
