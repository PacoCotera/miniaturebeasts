// Features of a room (S5 step 2, features.json): a thing built on one of a room's five spots, with Energy, on the real clock (a growing pod's way: `start` in ms UTC and `minutes`, read from the clock each
// time; nothing is stored that a reload would lose). The first slice has one kind, the wading pool, in the Reeds room. The rules only: the pictures, the rings and the plate are the face's.
// `st.features` = [{ room (the room's index), spot (0..4), kind, start, minutes }]; `st.featBuilt` counts the features ever started (the first takes `firstMinutes`); `m.featSeen` = the kinds a mibi has been seen
// at (once each); a mibi's page writes its doing in `m.page.written`. All additive, no schema bump: an older save holds none of it.
import * as S from "./state.mjs";
import FEATURES from "../../ui/specs/station/features.json" with { type: "json" };
import { fill } from "./views/words.mjs";

export const SPEC = FEATURES;
export const KINDS = Object.keys(FEATURES.kinds);
export const kindOf = (k) => FEATURES.kinds[k] ?? null;
const themeOf = (st, room) => S.roomMeta(st, room).theme;
// The spots of a room (its theme's), in the spec's order: [] for a room with none.
export const spotsOf = (st, room) => FEATURES.rooms[themeOf(st, room)]?.spots ?? [];
export const roomHas = (st, room) => FEATURES.rooms[themeOf(st, room)]?.has ?? "";
export const featuresOf = (st) => (Array.isArray(st.features) ? st.features : []);
export const featureAt = (st, room, spot) => featuresOf(st).find((f) => f.room === room && f.spot === spot) ?? null;
export const spotFree = (st, room, spot) => spot >= 0 && spot < spotsOf(st, room).length && !featureAt(st, room, spot);
// The minutes a feature of this kind takes now: the very first ever built takes `firstMinutes`.
export const minutesFor = (st, kind) => ((st.featBuilt | 0) === 0 ? FEATURES.firstMinutes : kindOf(kind).minutes);
export const priceOf = (st, settings, kind) => S.price(kindOf(kind).e, settings);
// What stops building `kind` on this spot, as a key: null when nothing does.
export function buildBlock(st, settings, room, spot, kind) {
  if (!kindOf(kind)) return { key: "kind" };
  if (!(spot >= 0 && spot < spotsOf(st, room).length)) return { key: "spot" };
  if (featureAt(st, room, spot)) return { key: "taken" };
  const p = priceOf(st, settings, kind);
  return S.canPay(st, p, 0, 0) ? null : { key: "short", short: ["e"] };
}
// Build: Energy is taken once, here; the feature starts its clock now. Returns { ok, feature } or { ok: false, key }.
export function buildFeature(st, settings, room, spot, kind, now = Date.now()) {
  const b = buildBlock(st, settings, room, spot, kind); if (b) return { ok: false, ...b };
  const p = priceOf(st, settings, kind), minutes = minutesFor(st, kind), k = kindOf(kind);
  st.e -= p;
  if (!Array.isArray(st.features)) st.features = [];
  const f = { room, spot, kind, start: now, minutes }; st.features.push(f); st.featBuilt = (st.featBuilt | 0) + 1;
  S.logEv(st, "Began the " + k.name.toLowerCase() + " · " + S.roomName(st, room) + " spot " + (spot + 1) + " · " + S.spendText(p, 0, 0) + " · " + minutes + " min");
  return { ok: true, feature: f };
}
// The clock: milliseconds left (0 when done), whole minutes left (at least 1 until done) and whether it is done. A device clock before 2026 is unset: it reads as not done and writes nothing.
export const msLeft = (f, now = Date.now()) => (now < S.GOOD_CLOCK ? f.minutes * 60000 : Math.max(0, f.start + f.minutes * 60000 - now));
export const minLeft = (f, now = Date.now()) => Math.ceil(msLeft(f, now) / 60000);
export const isDone = (f, now = Date.now()) => msLeft(f, now) === 0;
export const doneIn = (st, room, now = Date.now()) => featuresOf(st).filter((f) => f.room === room && isDone(f, now));
// The panel's price line and the bottom line's words.
export const buildWords = (st, settings, kind) => { const S_ = FEATURES.strings, k = kindOf(kind); return { name: k.name, ok: fill(S_.build, { name: k.name.toLowerCase() }), price: S.priceText(priceOf(st, settings, kind), 0, 0), time: fill(S_.price, { min: minutesFor(st, kind) }), rowTime: fill(S_.rowTime, { min: minutesFor(st, kind) }) }; };

// --- doing: a Loika at home at the pool ---------------------------------------------------------------------------------------------------------------
// A kind's mibi is at the feature when it is done, in the same room, and the kind has a doing there (features.json kinds.<k>.doing.<species id>).
export const doingOf = (kind, m) => kindOf(kind)?.doing?.[S.speciesOf(m)] ?? null;
// The kinds of feature this mibi has a doing at (the pool for a Loika).
export const kindsFor = (m) => KINDS.filter((k) => doingOf(k, m));
// Whether this mibi may wade in a done feature of the room now: the face walks her there (props residents.<i>.wades); a kind with no doing there never does.
export const canWade = (st, m, room, now = Date.now()) => featuresOf(st).some((f) => f.room === room && isDone(f, now) && doingOf(f.kind, m));
// The foot line while she stands in it: "<Name> · wading in the pool" ("" for a mibi that is not at a feature).
export const footOf = (m, kind) => { const d = m && doingOf(kind, m); return d ? fill(FEATURES.strings.foot, { Name: m.name, what: d.foot }) : ""; };
// The first time a given mibi is SEEN at a feature (the player is in that room): her doing is written at its true place on her page, with what was seen, her page says so, and 1 Data is paid, as a first habit does
// (state.mjs HABIT_DATA). Once per mibi per kind. Returns { ok, msg, trait } or { ok: false, again }.
export function seeAtFeature(st, m, kind, now = Date.now()) {
  const d = m && doingOf(kind, m); if (!d || m.released) return { ok: false };
  if (!Array.isArray(m.featSeen)) m.featSeen = []; if (m.featSeen.includes(kind)) return { ok: false, again: true };
  const fr = S.frameFor(m), ch = fr && fr.chapters.find((c) => c.id === d.chapter), t = ch && ch.traits.find((x) => x.id === d.trait); if (!t) return { ok: false };
  m.featSeen.push(kind);
  const pg = S.pageOf(m), was = pg.sights[t.id] | 0; pg.sights[t.id] = S.PAGE_SIGHTS;   // pinned down: at its true place
  if (!pg.written || typeof pg.written !== "object") pg.written = {}; pg.written[t.id] = d.written;
  if (was < S.PAGE_SIGHTS) S.diaryNote(st, m, { kind: "filled", chapter: ch.id }, now);
  st.d += S.HABIT_DATA;
  const msg = fill(FEATURES.strings.newLine, { Name: m.name });
  S.logEv(st, m.name + " · " + d.written + " · +" + S.HABIT_DATA + " Data");
  return { ok: true, msg, trait: t };
}
// What a page says under a doing's scale when it was written by a feature ("" when not).
export const writtenOf = (m, traitId) => { const w = m?.page?.written?.[traitId]; return w ? fill(FEATURES.strings.written, { what: w }) : ""; };

// --- what the room shows (props name what; the face places it from features.json, screens/room.c) -------------------------------------------------------
const piece = (kind) => kindOf(kind).piece ?? kind;
const pictureTpl = (theme, kind, size) => { const p = FEATURES.sizes[size].picture; return `room-${theme}-${piece(kind)}-${size}-{light}-${p.w}x${p.h}`; };
const withLight = (tpl, light) => tpl.replaceAll("{light}", light);
// Every picture id a room's features can put on the face in a light (the host drops them when the light changes): both sizes of each kind, for a room that has spots.
export function pictureIds(theme, light) {
  if (!FEATURES.rooms[theme]) return [];
  const sizes = [...new Set(FEATURES.rooms[theme].spots.map((s) => s.size))];
  return KINDS.flatMap((k) => sizes.map((s) => withLight(pictureTpl(theme, k, s), light)));
}
// The room's features as props: a done one is its picture (requested through `slot`), one still being built is its plate "Wading pool · 28 min". { items: [{ spot, size, kind, pic, state: "built" | "building", plate }] }; the face puts each where the spot is.
export function regionOf(slot, st, room, light, now = Date.now()) {
  const theme = themeOf(st, room), items = [];
  for (const f of featuresOf(st)) {
    if (f.room !== room) continue;
    const sp = spotsOf(st, room)[f.spot]; if (!sp) continue;
    const k = kindOf(f.kind), p = FEATURES.sizes[sp.size].picture;
    if (isDone(f, now)) items.push({ spot: f.spot, size: sp.size, kind: f.kind, pic: slot(withLight(pictureTpl(theme, f.kind, sp.size), light), [p.w, p.h]), state: "built", plate: "" });
    else items.push({ spot: f.spot, size: sp.size, kind: f.kind, pic: "", state: "building", plate: fill(FEATURES.strings.plate, { Name: k.name, min: minLeft(f, now) }) });
  }
  return { items };
}
// The rings while a spot is picked: every spot of the room, free, taken or picked (the one the ring is on).
export const ringsOf = (st, room, picked) => ({ items: spotsOf(st, room).map((s, i) => ({ spot: i, size: s.size, state: !spotFree(st, room, i) ? "taken" : i === picked ? "picked" : "free" })) });
