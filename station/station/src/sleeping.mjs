// The sleeping realms the Station keeps (GDD 11.3; owner 2026-11-03 "you close it and it is put to sleep, we back it up. maybe we
// can restore them."):
// each is the whole save's bytes with their hash, a record of its own kind in the snapshot database (snapshots.mjs SLEEP_KIND), so
// the 7/4/2/3
// limits never cut it and a restore at boot never reads it. No DOM and no game module: the host hands in the stores and the clock.
//
//   listSleeping   every sleeping realm of this save key, newest first, with the facts it was put to sleep with. One that fails its hash is
//                  listed as damaged ("damaged": "hash" or "unreadable"): it is shown, and it cannot wake.
//   putToSleep     the realm under the save key is written as a sleeping realm that reads back whole (the one function the wake below and
//                  bringing a realm in (build 3) both call).
// wake           the realm in play is put to sleep FIRST (written, read back, hash checked), THEN the chosen one goes in under the
// save key and is
//                  read back, THEN it leaves the sleeping list. A step that fails stops there and the realm is as it was.
import { hashOf, headOf, SLEEP_KIND } from "./snapshots.mjs";
import { factsOf } from "./copies.mjs";
import { idOfKey } from "./companions.mjs";

const fail = (why) => ({ ok: false, why });
// When the realm began (ms) or null: the shared save's own `began`, else the one in the Companion's save it carries (the web
// page's shared save has none of its own).
const stamp = (at) => (Number.isFinite(at) && at > 0 ? at : null);
const beganOf = (bytes) => {
  try { const doc = JSON.parse(bytes); return stamp(doc?.began) ?? stamp(JSON.parse(companionText(bytes))?.began); } catch { return null; }
};

// The Companion's own game as the realm carries it: the shared save keeps the Companion's whole save as codec text (`save`,
// written at each dock),
// which is what the Companion tab starts from when this realm wakes. null when the realm has none (it could not be woken whole).
export const companionText = (bytes) => {
  try { const text = JSON.parse(bytes)?.save; return typeof text === "string" && text ? text : null; } catch { return null; }
};

// Why a record cannot wake, or null: "hash" (its bytes fail their hash) or "unreadable" (this page cannot read them whole).
async function damageOf(host, rec, bytes) {
  if (!bytes || rec.sha !== await hashOf(bytes)) return "hash";
  const hd = headOf(bytes);
  const reads = !!factsOf(bytes) && !!hd && hd.ver != null && host.saveVs.includes(hd.ver);
  return reads && companionText(bytes) != null ? null : "unreadable";
}
// One record as { id, kind: "asleep", at (when it fell asleep), saved, began, rec, facts, damaged }.
async function entryOf(host, rec) {
  const bytes = typeof rec.bytes === "string" ? rec.bytes : "", damaged = await damageOf(host, rec, bytes), hd = headOf(bytes);
  const saved = hd?.at > 1e12 ? hd.at : rec.at;   // when the realm was last saved in it
  const began = damaged ? null : beganOf(bytes), facts = damaged ? null : factsOf(bytes);
  return { id: "s:" + rec.id, kind: "asleep", at: rec.at, saved, began, rec, facts, damaged };
}
// host: { snap (list(key)), saveVs }.
export async function listSleeping(host, key) {
  let recs = []; try { recs = await host.snap.list(key); } catch { /* a store that does not answer lists nothing */ }
  const out = [];
  for (const rec of recs.filter((one) => one.kind === SLEEP_KIND)) {
    try { out.push(await entryOf(host, rec)); } catch { /* not listed */ }
  }
  return out.sort((one, two) => (two.at - one.at) || (one.id < two.id ? 1 : -1));
}

// The realm under `key` is put to sleep: { ok: true, id } or { ok: false, why: "no realm" | "not kept" }.
// host: { snap (sleepRealm), store (getItem), now() }. The caller saves the realm first (game.mjs sleepRealmInPlay).
export async function putToSleep(host, key) {
  const bytes = host.store.getItem(key);
  if (typeof bytes !== "string" || !bytes) return fail("no realm");
  const id = await host.snap.sleepRealm(key, bytes, host.now());
  return id ? { ok: true, id } : fail("not kept");
}

// The chosen one goes under the key and is read back; when it does not read back the key gets what it held.
export function putIn(host, key, bytes, before) {
  try { host.store.setItem(key, bytes); } catch { return false; }
  if (host.store.getItem(key) === bytes) return true;
  try { if (typeof before === "string") host.store.setItem(key, before); } catch { /* as it was */ }
  return false;
}
// Puts the Companion's save `text` where the Companion tab reads it; false when it would not take it.
export const setCompanion = async (host, text) => { try { await host.companion.set(text); return true; } catch { return false; } };
const whole = async (entry) => typeof entry.rec.bytes === "string" && entry.rec.sha === await hashOf(entry.rec.bytes);

// The realm's bytes under this key's Companion: one put to sleep under another (set aside since) carries that one's id, and a Companion
// reads only a document with its own.
function bytesFor(key, bytes) {
  const id = idOfKey(key), doc = JSON.parse(bytes);
  return !id || doc.companionId == null || doc.companionId === id ? bytes : JSON.stringify({ ...doc, companionId: id });
}
// The chosen realm goes in: the Companion's part, the save key (read back), then it leaves the sleeping list. False at a failing step.
async function swapIn(host, key, entry, theirs, before) {
  if (!await setCompanion(host, theirs) || host.companion.get() !== theirs) return false;
  if (!putIn(host, key, bytesFor(key, entry.rec.bytes), before)) return false;
  return host.snap.dropSleeping([entry.rec.id]);   // still listed: the swap is taken back
}
// A failed swap: the key and the Companion's part as they were, and the realm made asleep for it gone again.
export async function takeBack(host, key, was, asleep) {
  if (typeof was.before === "string" && was.before) putIn(host, key, was.before, was.before);
  if (typeof was.mine === "string") await setCompanion(host, was.mine);
  if (asleep) await host.snap.dropSleeping([asleep.id]);
}

// Wakes `entry` (an entry of listSleeping). host: { snap (sleepRealm, dropSleeping), store (getItem, setItem), now(),
// companion ({ get(), set(text) (may be async): the Companion tab's own save, which the woken realm brings with it) }.
// { ok: true, began, saved } or { ok: false, why }, why one of:
//   "damaged"     the hash fails or the realm has no Companion's part: it stays asleep
//   "not kept"    the realm in play could not be put to sleep: nothing changed
//   "not written" the Companion's part or the chosen realm would not read back, or it would not leave the list: the realm in play
//                 is as it was and the one it made asleep is gone again
export async function wake(host, key, entry) {
  const theirs = typeof entry.rec.bytes === "string" ? companionText(entry.rec.bytes) : null;
  if (entry.damaged || theirs == null || !await whole(entry)) return fail("damaged");
  const was = { before: host.store.getItem(key), mine: host.companion.get() };
  const asleep = was.before ? await putToSleep(host, key) : null;
  if (asleep && !asleep.ok) return fail("not kept");
  if (!await whole(entry)) return fail("damaged");   // read again just before it is put in
  if (await swapIn(host, key, entry, theirs, was.before)) return { ok: true, began: entry.began, saved: entry.saved };
  await takeBack(host, key, was, asleep);
  return fail("not written");
}
