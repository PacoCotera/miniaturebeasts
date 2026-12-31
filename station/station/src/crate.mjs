// The crate the dock opened, as the crate screen shows it (crate.json): what one sealed crate held, in the order it comes out.
// Pure. The stores changed at the dock (state.mjs openCrates); this only reads the play that call returned, so unpacking is show only.
//   met: the kinds he met on the walk (species ids), for the receipt.
//   things: the pods in the order they came, the supplies in one press (only when the crate brought any), each cassette sealed
//   with it, then each find.
//   A trip an old Companion ended carries days 0: that is "not known" (the screen says no days and places), never "0 days".
import * as S from "./state.mjs";
import { speciesId, frameOf } from "./genome.mjs";
import { SP_N } from "../../../src/data/species.mjs";
import { HAB_N, habit_row } from "../../../src/data/habit.mjs";
import { WORD_NAME } from "../../../src/data/habit-words.mjs";

const NOT_NAMED = null;
const metId = (sp) => (typeof sp === "string" ? sp : speciesId(sp));
const STORES = [["e", "energy"], ["d", "data"], ["s", "essence"]];
export const findOf = (sample) => ({
  name: sample.name ?? NOT_NAMED, item: sample.item, habit: sample.habit, species: sample.sp == null ? null : speciesId(sample.sp),
});
const thingsOf = (play) => [
  ...play.ids.map((id) => ({ kind: "pod", id })), ...(play.gained.e || play.gained.d || play.gained.s ? [{ kind: "supplies" }] : []),
  ...(play.cass || []).map((held) => ({ kind: "cassette", cassette: held })),
  ...(play.c.samples || []).map((sample) => ({ kind: "find", find: findOf(sample) })),
];
// -> { num, days, walked, met (the species met), habits (the habit rows noted), landmarks (the names found) and landmarkKinds (the kind of each: the Companion's number; all none when the record has none), gained: { energy, data, essence }, things: [pod { id } | supplies | cassette { cassette: { key, name, species, rare } } | find { find }] }
export function crateOf(play) {
  const crate = play.c, got = play.gained, things = thingsOf(play);
  const met = [...new Set((crate.met || []).map(metId).filter(Boolean))];
  const gained = { energy: got.e, data: got.d, essence: got.s };
  return { num: crate.n, days: crate.days | 0, walked: crate.walked | 0, met, fresh: play.fresh ?? [], habits: crate.habits ?? [], landmarks: crate.landmarks ?? [], landmarkKinds: crate.landmarkKinds ?? [], gained, things };
}

// The crate that opens last, with the cassettes that came home outside a crate (keys, the dock's `loose`) among its things: each is named
// with her name as a sealed one is, before the finds.
export function withLoose(crate, held) {
  if (!held.length) return crate;
  const at = crate.things.findIndex((thing) => thing.kind === "find");
  const rows = held.map((cassette) => ({ kind: "cassette", cassette }));
  return { ...crate, things: at < 0 ? [...crate.things, ...rows] : [...crate.things.slice(0, at), ...rows, ...crate.things.slice(at)] };
}

// The crate with what its expedition did to the pairing time (the trip record's `pair`, state.mjs turnPairTime): the receipt says it.
export const withPair = (crate, rec) => ({ ...crate, pair: rec?.pair ?? null });

// The empty crate of a trip that carried nothing home (state.mjs emptyTrips), as crateOf gives a crate: nothing in it.
export const emptyCrateOf = (rec) => ({
  num: rec.num, days: rec.days | 0, walked: rec.walked | 0, pair: rec.pair ?? null, met: [], fresh: [], gained: { energy: 0, data: 0,
    essence: 0 }, things: [],
  habits: rec.habits ?? [], landmarks: rec.landmarks ?? [], landmarkKinds: rec.landmarkKinds ?? [],
});

// What the receipt keeps of a pod: its kind and its ground.
export const podRecord = (pod) => ({ species: S.speciesOf(pod), ground: pod.g });

// The last receipt (Home's Last trip, st.lastTrip): the newest crate with something in it, kept until the next replaces it.
export function keepLastTrip(st, crates) {
  const last = crates.filter((crate) => crate.things.length).pop();
  if (!last) return;
  st.lastTrip = structuredClone(last);
  // a pod is kept as what it was when it came (its kind and ground), so growing it or letting it go does not change the record
  for (const thing of st.lastTrip.things) {
    const pod = thing.kind === "pod" ? S.podById(st, thing.id) : null;
    if (pod) thing.pod = podRecord(pod);
  }
}

// The crate screen's state while it shows: { crate, at (the thing lifted now, -1 while none), opened,
// learned (the What you learned page), receipt (the Home again page of this crate, with all of it), back (where the last receipt's ✓ goes),
// queue (the crates that open after this one, oldest first) }. A crate is what crateOf gives.
export const startCrate = (crate, back, queue = []) => ({ crate, at: -1, opened: false, learned: false, receipt: false, back, queue });

// ← at any step of a full crate: everything has arrived, the crate is empty, and its receipt shows.
export function toReceipt(state) { state.opened = true; state.at = state.crate.things.length - 1; state.receipt = true; }

// What ✓ does next: open the crate, lift the next thing, show what he learned (the last thing is lifted; a trip that taught nothing goes on),
// show the receipt, or leave it (on the receipt). A crate with nothing in it is not opened and has no receipt: ✓ leaves.
export function stepOf(state) {
  if (state.receipt || !state.crate.things.length) return "leave";
  if (state.learned) return "receipt";
  if (!state.opened) return "open";
  if (state.at + 1 < state.crate.things.length) return "lift";
  return hasLearned(learnedOf(state.crate)) ? "learned" : "receipt";
}

// ---- What you learned: the kinds met, the habits noted, the landmarks found, each only when the trip has any ----
// A habit row belongs to one kind (the Loika's rows are her codes 1 to 3, the others have rows of their own: data/habit.mjs habit_row).
const ROW_KIND = new Map();
for (let sp = 0; sp < SP_N; sp++) for (let hab = 1; hab < HAB_N; hab++) { const row = habit_row(sp, hab); if (row > 0 && !ROW_KIND.has(row)) ROW_KIND.set(row, sp); }
// The painted landmark of each kind the Companion sends with its name (hollow tree, windstep, split stone, reedpool, watch stone, great root): a signed piece of ui/assets/land/landmarks.
// The Windstep is a lone tree on a ledge: the great pine stands for it, until art paints its own.
export const LANDMARK_FILES = ["hollow-tree", "pine-great", "split-stone", "reed-bank", "standing-stone-tall", "great-root"];
export const LEARNED_MAX = { kinds: 8, habits: 4, landmarks: 4 };
// -> { kinds: [species id], fresh: [kinds the crate made known], habits: [{ species, word }], landmarks: [{ name, file (null: no picture) }] }, in the order met, noted and found
export function learnedOf(crate) {
  const kinds = crate.met.filter((id) => frameOf(id)).slice(0, LEARNED_MAX.kinds);
  const habits = [];
  for (const row of crate.habits) {
    const sp = ROW_KIND.get(row), id = sp == null ? null : speciesId(sp);
    if (id && frameOf(id) && WORD_NAME[row] && !habits.some((one) => one.row === row)) habits.push({ species: id, row, word: WORD_NAME[row] });
  }
  const landmarks = [];
  crate.landmarks.forEach((name, at) => { if (!landmarks.some((one) => one.name === name)) landmarks.push({ name, file: LANDMARK_FILES[crate.landmarkKinds[at]] ?? null }); });
  const fresh = (crate.fresh ?? []).filter((id) => frameOf(id)).slice(0, LEARNED_MAX.habits);
  return { kinds, fresh, habits: habits.slice(0, LEARNED_MAX.habits), landmarks: landmarks.slice(0, LEARNED_MAX.landmarks) };
}
// The landmark row's size (What you learned): `pieces` are { width (the picture's own), name }; `measure`: text => width.
// A row that fits its box at its own size keeps it; else one step at 5/6 of every piece, else the exact step that fills the box.
// In a row drawn smaller a name wider than its piece breaks onto two lines at a word break (the break with the narrower widest line).
// -> { scale (1: own size), widths (each piece's width), lines ([line, second line or ""] for each), slots, total }
export function landmarkRow(pieces, box, gap, measure) {
  const lay = (scale) => layRow(pieces, scale, gap, measure);
  let row = lay(1);
  if (row.total <= box || !pieces.length) return row;
  row = lay(5 / 6);
  // below 5/6: the largest step that fits, to the thousandth
  for (let step = 832; row.total > box && step > 100; step--) row = lay(step / 1000);
  return row;
}
// a name broken at the word break that leaves the narrower widest line ([name, ""] where it has none)
function twoLines(name, measure) {
  const words = name.split(" "), lines = words.map((_, k) => [words.slice(0, k).join(" "), words.slice(k).join(" ")]).slice(1);
  const wide = (pair) => Math.max(measure(pair[0]), measure(pair[1]));
  return lines.reduce((best, pair) => (wide(pair) < wide(best) ? pair : best), lines[0] ?? [name, ""]);
}
function layRow(pieces, scale, gap, measure) {
  const widths = pieces.map((one) => Math.round(one.width * scale));
  const lines = pieces.map((one, at) => (scale === 1 || measure(one.name) <= widths[at] ? [one.name, ""] : twoLines(one.name, measure)));
  const slots = pieces.map((one, at) => Math.max(widths[at], ...lines[at].map((text) => (text ? measure(text) : 0))));
  return { scale, widths, lines, slots, total: slots.reduce((sum, width) => sum + width, 0) + gap * (pieces.length - 1) };
}
export const hasLearned = (learned) => learned.kinds.length + learned.fresh.length + learned.habits.length + learned.landmarks.length > 0;

// The things still in the crate (not lifted yet).
export const unpacked = (state) => state.crate.things.slice(state.at + 1);
// The things that came to the table with their lift: the pods only, in order.
export const podsOf = (state) => state.crate.things.filter((thing) => thing.kind === "pod");

// The counters the top bar shows until the supplies are lifted: what the stores held before this crate's supplies and those of the crates
// that open after it (the stores took them all at the dock; the face counts the figures up when they change). null: the stores'.
export function counters(st, state) {
  const at = state.crate.things.findIndex((thing) => thing.kind === "supplies");
  const unlifted = [...(at >= 0 && state.at < at ? [state.crate.gained] : []), ...state.queue.map((later) => later.gained)];
  if (!unlifted.some((got) => STORES.some(([, name]) => got[name]))) return null;
  const held = { turn: st.turn };   // the top bar's own shape: the store's letters (host.mjs topValues)
  for (const [store, name] of STORES) held[store] = st[store] - unlifted.reduce((sum, got) => sum + got[name], 0);
  return held;
}

export const kindName = (species) => S.cap(S.spName({ species }));

// What he brought home from the walk that the kind's Library page keeps (st.samples, newest first): the finds of this kind that the crate's words know.
export const walkFinds = (st, sid, known) => (st.samples || []).filter((sample) => sample.sp != null && speciesId(sample.sp) === sid && known[sample.item]).map(findOf).reverse();
