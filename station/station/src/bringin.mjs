// Bringing a realm in from a file (Move your realm, build 3). No DOM and no game module: the host hands in the stores and the clock, so
// Node runs it as it is. The file was checked before (move.mjs readFile and prove): nothing here changes anything until then.
//
//   bringIn   FIRST today's realm is kept: the same realm (the same wid) as a kept copy (copies.mjs's keepRealm, as a copy brought
//             back), another realm asleep (sleeping.mjs putToSleep, the one function build 2 made). THEN the file's body goes in under
//             this page's Companion's save key with `companionId` set to this Companion, and is read back. A step that fails stops
//             there and the realm is as it was (what was put to sleep for it is gone again).
//
// What names the old Companion in a file's body, and what is done with it (the Companion moves with the page on the web):
//   body.companion.companionId   the id of the Companion that took the file out: set to this page's Companion (the save key is its id)
//   body.companion.save          the Companion's whole game as codec text: it carries no Companion id; it replaces this page's own
//                                Companion save (companion.set, as a woken realm does) and the page starts again from it
//   header.companion {id, name, pub}   stays in the file only: it is the proof's key; nothing of it is written to this device
//   body.station (st)            names no Companion: nothing to change
import { putToSleep, putIn, setCompanion, takeBack } from "./sleeping.mjs";

const up = (have, floor) => Math.max(have | 0, floor | 0);
// The numbers the Station gives its asks (a mibi to come along, a Probe mend, a dock) stay above what the Companion has taken in.
export function liftStNumbers(st, seen) {
  if (!seen || !st) return;
  st.carrySeq = up(st.carrySeq, seen.carrySeen); st.dockN = up(st.dockN, seen.dockSeen);
  if (st.probe) st.probe.seq = up(st.probe.seq, seen.probeSeen);
}

// The realm the file holds as the stored save: its Companion part and its Station part, this Companion's id on it; for the same realm
// lifted to what the realm in play had seen (as bringing a copy back does).
export function saveOf(body, companionId, seen = null) {
  const save = { ...body.companion, companionId, st: structuredClone(body.station) };
  if (seen) { liftStNumbers(save.st, seen); if ((save.retN | 0) < (seen.retN | 0)) save.retN = seen.retN; }
  return save;
}

const fail = (why) => ({ ok: false, why });

// host: { snap (keepRealm, sleepRealm, dropSleeping), store (getItem, setItem), now(), companion ({ get(), set(text) }) }.
// incoming: { text (the stored save as text), companion (its Companion's game as codec text), same (it is the realm in play) }.
// { ok: true } or { ok: false, why }, why one of "not kept" (today's realm could not be kept: nothing changed) or "not written" (the
// Companion's part or the realm would not read back: the realm in play is as it was).
export async function bringIn(host, key, incoming) {
  const before = host.store.getItem(key), was = { before, mine: host.companion.get() };
  let asleep = null;
  if (typeof before === "string" && before) {
    if (incoming.same) { if (!await host.snap.keepRealm(key, before, host.now())) return fail("not kept"); }
    else { asleep = await putToSleep(host, key); if (!asleep.ok) return fail("not kept"); }
  }
  const set = await setCompanion(host, incoming.companion) && host.companion.get() === incoming.companion;
  if (!set || !putIn(host, key, incoming.text, before)) {
    await takeBack(host, key, was, asleep);
    return fail("not written");
  }
  return { ok: true };
}
