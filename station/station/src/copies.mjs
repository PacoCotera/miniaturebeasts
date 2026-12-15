// The copies of the realm the Station keeps by itself (snapshots.mjs: a day and a week copy; mirror.mjs: the Caddy's copy at each dock;
// the realm as it stood before a copy was brought back), listed for Settings and brought back by hand. No DOM and no game module: the
// host hands in the stores, the clock and the save's store, so Node runs it as it is.
//
//   list      every copy of this realm whose bytes still match their hash and that this page reads, newest first: the Caddy's docks and the
//             realm kept before a bring-back, then the days, then the weeks. A copy that fails its hash is not listed, so it can never come back.
//   bringBack the order is the walkthrough's: today's realm is written as a copy that reads back whole, the chosen copy is read again and its hash checked,
//             and only then it is put under the save key and read back. A step that fails stops there; the realm stays as it was.
import { hashOf, headOf } from "./snapshots.mjs";

// What the realm's bytes say of themselves, read without loading them as the realm: { turn, regions, mibis, pods } (turn as the top bar counts it, n + 1).
export function factsOf(bytes) {
  let o; try { o = JSON.parse(bytes); } catch { return null; }
  if (!o || typeof o !== "object") return null;
  const st = o.st && typeof o.st === "object" ? o.st : {};
  return {
    turn: (Number.isFinite(st.turn) ? st.turn : 0) + 1,
    regions: Array.isArray(o.regions) ? o.regions.length : 1,
    mibis: (Array.isArray(st.mibis) ? st.mibis : []).filter((x) => !x.released).length,
    pods: (Array.isArray(st.tray) ? st.tray.length : 0) + (Array.isArray(st.waiting) ? st.waiting.length : 0),
  };
}

// The time a copy stands for: a dock's and a kept copy's own time; a day's and a week's, the time the realm was last saved in it.
const lastSaved = (rec) => { const at = headOf(rec.bytes)?.at; return at > 1e12 ? at : rec.at; };
const ORDER = { dock: 0, kept: 0, day: 1, week: 2 };
const kindOf = (rec, mirror) => (mirror ? "dock" : rec.kind === "b" ? "kept" : rec.kind === "w" ? "week" : "day");

// { id, kind, at, rec } for every whole copy of `wid` under `key`, newest first within the groups above. `host`: { snap (list(key)), mirror (list(key)), saveVs }.
export async function listCopies(host, key, wid) {
  const out = [];
  for (const [store, isMirror] of [[host.snap, false], [host.mirror, true]]) {
    if (!store) continue;
    let recs = []; try { recs = await store.list(key); } catch { /* a store that does not answer lists nothing */ }
    for (const rec of recs) {
      try {
        if (typeof rec.bytes !== "string" || rec.sha !== await hashOf(rec.bytes)) continue;   // a copy that fails its hash is not listed
        const hd = headOf(rec.bytes);
        if (!hd || hd.ver == null || !host.saveVs.includes(hd.ver) || (wid != null && hd.wid !== wid)) continue;
        const kind = kindOf(rec, isMirror), facts = factsOf(rec.bytes);
        if (facts) out.push({ id: (isMirror ? "m:" : "s:") + rec.id, kind, at: kind === "dock" || kind === "kept" ? rec.at : lastSaved(rec), rec, facts });
      } catch { /* not listed */ }
    }
  }
  return out.sort((a, b) => (ORDER[a.kind] - ORDER[b.kind]) || (b.at - a.at) || (a.id < b.id ? 1 : -1));
}

// Brings the copy `copy` (an entry of listCopies) back as the realm under the save key. host: { snap (keepRealm), store (getItem, setItem), now(), saveVs }.
// { ok: true, at (when the realm was last saved in it) } or { ok: false, why } with why: "not whole" (the copy fails its hash), "not kept" (today's realm could
// not be kept first), "not written" (the copy would not read back under the key).
export async function bringBack(host, key, copy) {
  const bytes = copy.rec.bytes;
  if (typeof bytes !== "string" || copy.rec.sha !== await hashOf(bytes)) return { ok: false, why: "not whole" };
  const now = host.store.getItem(key);
  if (typeof now === "string" && now) {
    if (!await host.snap.keepRealm(key, now, host.now())) return { ok: false, why: "not kept" };   // today's realm first, read back
  }
  if (copy.rec.sha !== await hashOf(bytes)) return { ok: false, why: "not whole" };   // read again just before it is put in
  try { host.store.setItem(key, bytes); } catch { return { ok: false, why: "not written" }; }
  if (host.store.getItem(key) !== bytes) { try { if (typeof now === "string") host.store.setItem(key, now); } catch { /* as it was */ } return { ok: false, why: "not written" }; }
  return { ok: true, at: lastSaved(copy.rec) };
}
