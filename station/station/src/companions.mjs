// The Companion is the player's identity: every save is keyed by its Companion's id, and the Station keeps the map from the player to the Companion.
//
//   the Companion's id   made once per Companion, a stable random id, kept under `mb-companion-<slot>` as { id, name, slot, at } (the sandbox's second Companion is slot B)
//   its save             the v8 save, unchanged in shape, under `mb-save-v8@<id>`; the save carries the id as its top-level `companionId` (the Companion's field)
//   the Station's map    `mb-station-companions`: { v: 1, active, known: [{ id, name, at, pub?, pubMismatch? }], pubLog? } in the Station's own storage; the active id is the last Companion
//                        docked, and the Station (and the Caddy beside it) show that player's world until another Companion docks
//   its public key       `pub`, the Companion's Ed25519 key as 32 bytes in base64url, kept beside its id in `mb-companion-<slot>` and passed at the dock. The Station keeps it in
//                        `known[].pub` the first time it sees one (trust on first use). A different `pub` for a known id is refused: the stored one stays, the entry is marked
//                        `pubMismatch` (a sleep stays dimmed) and the refusal is logged in `pubLog`; docking itself goes on
//
// The single shared save of earlier builds (`mb-save-v8`) moves under Companion A's id at the first load of either page, byte for byte, so nothing is lost; bytes that
// are not a v8 save a Companion can load stay where they are (the Companion page shows them read-only, as before). In the sandbox both devices share one origin's
// storage, so either page may run the move; on devices the Companion moves its own save and the Station learns its id at the first dock.
//
// A Companion that is not the one the Station holds the household for is never taken as the truth: `meetCompanion` says "new" (an id it has
// not met, or the same id with another world: emptied) or "old" (one set aside, `aside` on its entry); the player holds ✓ and
// `replaceCompanion`
// moves the household to it and sets the one it had aside. Nothing is read from a Companion set aside.
export const LEGACY_KEY = "mbrw-save-v8", SAVE_PREFIX = "mbrw-save-v8@", ID_PREFIX = "mbrw-companion-", MAP_KEY = "mbrw-station-companions";
export const SLOTS = ["A", "B"];
export const saveKeyOf = (id) => SAVE_PREFIX + id;
export const slotName = (slot) => "Companion " + slot;
const ID_RE = /^c[0-9a-z]{12}$/;
const PUB_RE = /^[A-Za-z0-9_-]{43}$/;   // 32 bytes in base64url, no padding
export const newCompanionId = (rand = Math.random) => "c" + Array.from({ length: 12 }, () => "0123456789abcdefghijklmnopqrstuvwxyz"[Math.floor(rand() * 36)]).join("");
const read = (store, key) => { try { const v = store.getItem(key); return v == null ? null : JSON.parse(v); } catch { return null; } };
// A legacy save that a Companion can load: a v8 object with its world's seed, creatures and mibis. The shared key never holds a v9 save: the Companion writes v9 under its own key, so the move below stays v8 only.
export const loadableV8 = (o) => !!o && typeof o === "object" && !Array.isArray(o) && o.v === 8 && typeof o.seed === "number" && Array.isArray(o.cr) && Array.isArray(o.mibis);

// The Companion's own identity in a slot: made once and kept. Slot A, made while the legacy save is still there, takes the id that save already carries, if any.
export function companionOf(store, slot = "A", { rand = Math.random, now = Date.now } = {}) {
  if (!SLOTS.includes(slot)) slot = "A";
  const key = ID_PREFIX + slot, had = read(store, key);
  if (had && ID_RE.test(had.id)) return had;
  const legacy = slot === "A" ? read(store, LEGACY_KEY) : null;
  const me = { id: legacy && ID_RE.test(legacy.companionId) ? legacy.companionId : newCompanionId(rand), name: slotName(slot), slot, at: now() };
  try { store.setItem(key, JSON.stringify(me)); } catch { /* no storage: this visit only */ }
  return me;
}
// The move, once: the single shared save goes under Companion A's key, byte for byte, and the old key is removed. Returns what it did.
export function migrateLegacy(store, opts) {
  let raw = null; try { raw = store.getItem(LEGACY_KEY); } catch { return { moved: false }; }
  if (raw == null) return { moved: false };
  let o = null; try { o = JSON.parse(raw); } catch { /* not a save: stays */ }
  if (!loadableV8(o)) return { moved: false, kept: true };   // bytes no page can load stay where they are
  const me = companionOf(store, "A", opts), key = saveKeyOf(me.id);
  try { if (store.getItem(key) != null) return { moved: false, kept: true, id: me.id }; store.setItem(key, raw); if (store.getItem(key) !== raw) return { moved: false, kept: true }; store.removeItem(LEGACY_KEY); }
  catch { return { moved: false, kept: true }; }
  return { moved: true, id: me.id, key };
}

// ---- the Station's side ----
// The map, made at the Station's first load: the Companion the old shared save belonged to (Companion A) is the active one.
export function stationMap(store, opts) {
  migrateLegacy(store, opts);
  const m = read(store, MAP_KEY);
  if (m && m.v === 1 && ID_RE.test(m.active) && Array.isArray(m.known) && m.known.some((k) => k.id === m.active)) return m;
  const a = companionOf(store, "A", opts), map = mapOf({ id: a.id, name: a.name, at: a.at });
  writeMap(store, map); return map;
}
// The Station's map after the whole storage was lost and a snapshot came back under a Companion's own save key: that Companion is
// the active one again. `comp` is what the copy kept of it ({ id, name, pub, at, slot }); without it the id is read from the key.
// Only called when the storage was empty at the start of the page, so any map there is the one this boot made and is replaced.
const mapOf = (entry) => ({ v: 1, active: entry.id, known: [entry] });
const idOfKey = (key) => (key.startsWith(SAVE_PREFIX) ? key.slice(SAVE_PREFIX.length) : null);
export const slotOfId = (store, id) => SLOTS.find((slot) => read(store, ID_PREFIX + slot)?.id === id) ?? null;
export function restoreStationMap(store, key, comp) {
  const id = comp?.id ?? idOfKey(key);
  if (!ID_RE.test(id ?? "")) return false;
  const entry = { id, name: typeof comp?.name === "string" ? comp.name : null, at: Number.isFinite(comp?.at) ? comp.at : 0 };
  if (PUB_RE.test(comp?.pub ?? "")) entry.pub = comp.pub;
  writeMap(store, mapOf(entry));
  if (!SLOTS.includes(comp?.slot)) return true;
  const own = { id, name: slotName(comp.slot), slot: comp.slot, at: entry.at };
  try { store.setItem(ID_PREFIX + comp.slot, JSON.stringify(own)); } catch { /* in memory */ }
  return true;
}
export const readMap = (store) => { const map = read(store, MAP_KEY); return map && map.v === 1 && Array.isArray(map.known) ? map : null; };
function writeMap(store, map) { try { store.setItem(MAP_KEY, JSON.stringify(map)); } catch { /* in memory */ } }
export const activeId = (store, opts) => stationMap(store, opts).active;
export const activeSaveKey = (store, opts) => saveKeyOf(activeId(store, opts));
// A Companion docked: it becomes the active one, and joins the known list the first time. Returns { map, switched }.
export function companionDocked(store, who, { now = Date.now } = {}) {
  const map = stationMap(store);
  if (!who || !ID_RE.test(who.id)) return { map, switched: false, pub: "none" };
  const keptHousehold = givePlaceholderHousehold(store, map, who, now);
  const known = map.known.find((one) => one.id === who.id);
  if (!known) map.known.push({ id: who.id, name: typeof who.name === "string" ? who.name.slice(0, 24) : null, at: now() });
  else if (typeof who.name === "string" && who.name && known.name !== who.name) known.name = who.name.slice(0, 24);
  const entry = known || map.known[map.known.length - 1], pub = trustPub(map, entry, who.pub, now);
  const switched = keptHousehold || map.active !== who.id; map.active = who.id;
  writeMap(store, map); return { map, switched, pub };
}
// One player, one household: what he did in the Station before any Companion docked sits under the placeholder Companion the map made
// (a save with no world yet, no key seen). The first Companion to dock takes that household over, so the dock does not start another:
// it becomes the Station's part (`st`) of the Companion's save, which has none yet (one that has not played holds no save at all).
// Returns whether it moved.
function givePlaceholderHousehold(store, map, who, now) {
  const [first] = map.known;
  if (map.known.length !== 1 || first.id === who.id || first.pub != null) return false;
  const from = saveKeyOf(first.id), to = saveKeyOf(who.id), saved = read(store, from);
  if (!worldlessStation(saved) || !takesStation(store, to)) return false;
  const target = read(store, to);
  try { store.setItem(to, JSON.stringify(target ? { ...target, st: saved.st } : saved)); store.removeItem(from); } catch { return false; }
  map.known[0] = { id: who.id, name: typeof who.name === "string" ? who.name.slice(0, 24) : null, at: now() }; map.active = who.id;
  return true;
}
const worldlessStation = (save) => !!save && save.wid == null && !!save.st;
// A save of his own that cannot be read, or that already holds a Station, is never written over.
function takesStation(store, key) {
  if (store.getItem(key) == null) return true;
  const own = read(store, key);
  return !!own && own.st == null;
}
// Trust on first use. Returns "new" (first sight: kept), "same", "mismatch" (refused, logged) or "none" (the Companion gave no usable key; what is kept stays).
function trustPub(map, entry, pub, now) {
  if (typeof pub !== "string" || !PUB_RE.test(pub)) return "none";
  if (entry.pub == null) { entry.pub = pub; delete entry.pubMismatch; return "new"; }
  if (entry.pub === pub) { delete entry.pubMismatch; return "same"; }
  entry.pubMismatch = true;
  map.pubLog = [...(map.pubLog || []), { id: entry.id, pub, at: now() }].slice(-8);
  try { console.warn("Companion " + entry.id + " docked with a key that is not the one first seen: refused"); } catch { /* no console */ }
  return "mismatch";
}
// The key the Station trusts for a Companion, or null: none seen yet, or the last dock offered a different one (a sleep stays dimmed).
export const trustedPub = (store, id) => { const k = knownCompanion(store, id); return k && k.pub && !k.pubMismatch ? k.pub : null; };
export const knownCompanion = (store, id) => stationMap(store).known.find((k) => k.id === id) ?? null;
// A Companion docked that the household does not belong to, or null when it does. `kept`: the Station holds a household (state.mjs kept);
// `wid`: the household's world. who.wid: the world the Companion plays now. A Station with no household yet gives itself to the first.
export function meetCompanion(store, who, { kept, wid }) {
  if (!kept || !who || !ID_RE.test(who.id)) return null;
  const map = stationMap(store), known = map.known.find((one) => one.id === who.id);
  if (known?.aside) return "old";
  if (!known) return "new";
  return who.id === map.active && who.wid && wid && who.wid !== wid ? "new" : null;
}
// The entry of a Companion set aside (when, and who it carried then), or null.
export const asideOf = (store, id) => knownCompanion(store, id)?.aside ?? null;
// The household moves to `who`: its document goes under the new id's key (read back), the old key is cleared, the Companion it
// had is set aside
// (`aside: { at, carried }`, who carried what then) and `who` is the active one. The same id (an emptied Companion) changes nothing here.
// Returns { ok, from, to } or { ok: false }.
export function replaceCompanion(store, who, { now = Date.now, carried = [] } = {}) {
  const map = stationMap(store), from = map.active;
  if (!who || !ID_RE.test(who.id)) return { ok: false };
  if (who.id === from) return { ok: true, from, to: from };
  const raw = store.getItem(saveKeyOf(from));
  let doc = null; try { doc = JSON.parse(raw); } catch { /* not a save */ }
  if (!doc || typeof doc !== "object") return { ok: false };
  const text = JSON.stringify({ ...doc, companionId: who.id });
  try {
    store.setItem(saveKeyOf(who.id), text);
    if (store.getItem(saveKeyOf(who.id)) !== text) return { ok: false };
    store.removeItem(saveKeyOf(from));
  } catch { return { ok: false }; }
  const was = map.known.find((one) => one.id === from);
  if (was) was.aside = { at: now(), carried: carried.slice() };
  let entry = map.known.find((one) => one.id === who.id);
  if (!entry) {
    entry = { id: who.id, name: typeof who.name === "string" ? who.name.slice(0, 24) : null, at: now() };
    map.known.push(entry);
  }
  delete entry.aside; trustPub(map, entry, who.pub, now);
  map.active = who.id; writeMap(store, map);
  return { ok: true, from, to: who.id };
}
