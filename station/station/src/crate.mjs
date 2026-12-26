// The crate the dock opened, as the crate screen shows it (crate.json): what one sealed crate held, in the order it comes out.
// Pure. The stores changed at the dock (state.mjs openCrates); this only reads the play that call returned, so unpacking is show only.
//   met: the kinds he met on the walk (species ids), for the receipt.
//   things: the pods in the order they came, the supplies in one press (only when the crate brought any), then each find.
//   A trip an old Companion ended carries days 0: that is "not known" (the screen says no days and places), never "0 days".
import * as S from "./state.mjs";
import { speciesId } from "./genome.mjs";

const NOT_NAMED = null;
const metId = (sp) => (typeof sp === "string" ? sp : speciesId(sp));
const STORES = [["e", "energy"], ["d", "data"], ["s", "essence"]];
export const findOf = (sample) => ({
  name: sample.name ?? NOT_NAMED, item: sample.item, habit: sample.habit, species: sample.sp == null ? null : speciesId(sample.sp),
});
// -> { num, days, walked, met (the species met), habits (the habit rows noted), landmarks (the names found; both none when the record has none), gained: { energy, data, essence }, things: [pod { id } | supplies | find { find }] }
export function crateOf(play) {
  const crate = play.c, got = play.gained, things = play.ids.map((id) => ({ kind: "pod", id }));
  if (got.e || got.d || got.s) things.push({ kind: "supplies" });
  for (const sample of crate.samples || []) things.push({ kind: "find", find: findOf(sample) });
  const met = [...new Set((crate.met || []).map(metId).filter(Boolean))];
  const gained = { energy: got.e, data: got.d, essence: got.s };
  return { num: crate.n, days: crate.days | 0, walked: crate.walked | 0, met, habits: crate.habits ?? [], landmarks: crate.landmarks ?? [], gained, things };
}

// The crate screen's state while it shows: { crate, at (the thing lifted now, -1 while none), opened,
// receipt (the Home again page, with all of it), back (where the receipt's ✓ goes) }.
export const startCrate = (play, back) => ({ crate: crateOf(play), at: -1, opened: false, receipt: false, back });

// ← at any step: everything has arrived, the crate is empty, and the receipt shows.
export function toReceipt(state) { state.opened = true; state.at = state.crate.things.length - 1; state.receipt = true; }

// What ✓ does next: open the crate, lift the next thing, show the receipt (the last thing is lifted), or leave it (on the receipt).
export function stepOf(state) {
  if (state.receipt) return "leave";   // the receipt's ✓ is the next step
  if (!state.opened) return "open";
  return state.at + 1 < state.crate.things.length ? "lift" : "receipt";
}

// The things still in the crate (not lifted yet).
export const unpacked = (state) => state.crate.things.slice(state.at + 1);
// The things that came to the table with their lift: the pods only, in order.
export const podsOf = (state) => state.crate.things.filter((thing) => thing.kind === "pod");

// The counters the top bar shows until the supplies are lifted: what the stores held before this crate's supplies came (null: the stores';
// the face counts the figures up when they change to them). A crate with no supplies changes no counter.
export function counters(st, state) {
  const at = state.crate.things.findIndex((thing) => thing.kind === "supplies");
  if (at < 0 || state.at >= at) return null;
  const got = state.crate.gained;
  const held = { turn: st.turn };   // the top bar's own shape: the store's letters (host.mjs topValues)
  for (const [store, name] of STORES) held[store] = st[store] - got[name];
  return held;
}

export const kindName = (species) => S.cap(S.spName({ species }));

// What he brought home from the walk that the kind's Library page keeps (st.samples, newest first): the finds of this kind that the crate's words know.
export const walkFinds = (st, sid, known) => (st.samples || []).filter((sample) => sample.sp != null && speciesId(sample.sp) === sid && known[sample.item]).map(findOf).reverse();
