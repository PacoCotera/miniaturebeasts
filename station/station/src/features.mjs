// Features of a room (features.json): a thing built on one of a room's five spots, with Energy, on the real clock (a growing pod's
// way: `start` in ms UTC and `minutes`, read from the clock each time; nothing is stored that a reload would lose). The first slice
// has one kind, the wading pool, in the Reeds room. The rules only: the pictures, the rings and the plate are the face's.
// `st.features` = [{ room (the room's index), spot (0..4), kind, start, minutes }]; `st.featBuilt` counts the features ever started
// (the first takes `firstMinutes`); `mibi.featSeen` = the kinds a mibi has been seen at (once each); a mibi's page writes its doing in
// `mibi.page.written`. All additive, no schema bump: an older save holds none of it.
import * as S from "./state.mjs";
import FEATURES from "../../ui/specs/station/features.json" with { type: "json" };
import { fill } from "./views/words.mjs";

export const SPEC = FEATURES;
export const KINDS = Object.keys(FEATURES.kinds);
export const kindOf = (kind) => FEATURES.kinds[kind] ?? null;
const themeOf = (st, room) => S.roomMeta(st, room).theme;
// The spots of a room (its theme's), in the spec's order: [] for a room with none.
export const spotsOf = (st, room) => FEATURES.rooms[themeOf(st, room)]?.spots ?? [];
export const roomHas = (st, room) => FEATURES.rooms[themeOf(st, room)]?.has ?? "";
export const featuresOf = (st) => (Array.isArray(st.features) ? st.features : []);
export const featureAt = (st, room, spot) => featuresOf(st).find((feat) => feat.room === room && feat.spot === spot) ?? null;
export const spotFree = (st, room, spot) => spot >= 0 && spot < spotsOf(st, room).length && !featureAt(st, room, spot);
// The minutes a feature of this kind takes now: the very first ever built takes `firstMinutes`.
export const minutesFor = (st, kind) => ((st.featBuilt | 0) === 0 ? FEATURES.firstMinutes : kindOf(kind).minutes);
export const priceOf = (st, settings, kind) => S.price(kindOf(kind).e, settings);
// What stops building `kind` on this spot, as a key: null when nothing does.
export function buildBlock(st, settings, room, spot, kind) {
  if (!kindOf(kind)) return { key: "kind" };
  if (!(spot >= 0 && spot < spotsOf(st, room).length)) return { key: "spot" };
  if (featureAt(st, room, spot)) return { key: "taken" };
  const price = priceOf(st, settings, kind);
  return S.canPay(st, price, 0, 0) ? null : { key: "short", short: ["e"] };
}
// The line the log gets when a feature starts.
function beganLine(st, where, price, minutes) {
  const place = S.roomName(st, where.room) + " spot " + (where.spot + 1);
  return "Began the " + kindOf(where.kind).name.toLowerCase() + " · " + place + " · " + S.spendText(price, 0, 0) + " · " + minutes + " min";
}
// Build: Energy is taken once, here; the feature starts its clock now. `where` = { room, spot, kind, now }.
// Returns { ok, feature } or { ok: false, key }.
export function buildFeature(st, settings, where) {
  const { room, spot, kind, now = Date.now() } = where;
  const block = buildBlock(st, settings, room, spot, kind);
  if (block) return { ok: false, ...block };
  const price = priceOf(st, settings, kind), minutes = minutesFor(st, kind);
  st.e -= price;
  if (!Array.isArray(st.features)) st.features = [];
  const feature = { room, spot, kind, start: now, minutes };
  st.features.push(feature);
  st.featBuilt = (st.featBuilt | 0) + 1;
  S.logEv(st, beganLine(st, where, price, minutes));
  return { ok: true, feature };
}
// The clock: milliseconds left (0 when done), whole minutes left (at least 1 until done) and whether it is done. A device clock
// before 2026 is unset: it reads as not done and writes nothing.
export const msLeft = (feat, now = Date.now()) =>
  (now < S.GOOD_CLOCK ? feat.minutes * 60000 : Math.max(0, feat.start + feat.minutes * 60000 - now));
export const minLeft = (feat, now = Date.now()) => Math.ceil(msLeft(feat, now) / 60000);
export const isDone = (feat, now = Date.now()) => msLeft(feat, now) === 0;
export const doneIn = (st, room, now = Date.now()) => featuresOf(st).filter((feat) => feat.room === room && isDone(feat, now));
// The panel's price line and the bottom line's words.
export function buildWords(st, settings, kind) {
  const strings = FEATURES.strings, spec = kindOf(kind), min = minutesFor(st, kind);
  return {
    name: spec.name,
    ok: fill(strings.build, { name: spec.name.toLowerCase() }),
    price: S.priceText(priceOf(st, settings, kind), 0, 0),
    time: fill(strings.price, { min }),
    rowTime: fill(strings.rowTime, { min }),
  };
}

// --- doing: a Loika at home at the pool ------------------------------------------------------------------------------------------
// A kind's mibi is at the feature when it is done, in the same room, and the kind has a doing there:
// features.json kinds.<k>.doing.<species id>, read here.
export const doingOf = (kind, mibi) => kindOf(kind)?.doing?.[S.speciesOf(mibi)] ?? null;
// The kinds of feature this mibi has a doing at (the pool for a Loika).
export const kindsFor = (mibi) => KINDS.filter((kind) => doingOf(kind, mibi));
// Whether this mibi may wade in a done feature of the room now: the face walks her there (props residents.<i>.wades).
// A kind with no doing there never does, whatever the clock says.
export const canWade = (st, mibi, room, now = Date.now()) =>
  featuresOf(st).some((feat) => feat.room === room && isDone(feat, now) && doingOf(feat.kind, mibi));
// The foot line while she stands in it: "<Name> · wading in the pool" ("" for a mibi that is not at a feature).
export function footOf(mibi, kind) {
  const doing = mibi && doingOf(kind, mibi);
  return doing ? fill(FEATURES.strings.foot, { Name: mibi.name, what: doing.foot }) : "";
}
// The chapter and trait of her page that a doing names, or null when her frame has none.
function traitOfDoing(mibi, doing) {
  const frame = S.frameFor(mibi), chapter = frame && frame.chapters.find((chap) => chap.id === doing.chapter);
  const trait = chapter && chapter.traits.find((one) => one.id === doing.trait);
  return trait ? { chapter, trait } : null;
}
// Writes the doing at its true place on her page: the sight pinned down, the written line set, a diary note when it was new.
function writeDoing(st, mibi, doing, found, now) {
  const page = S.pageOf(mibi), sightsBefore = page.sights[found.trait.id] | 0;
  page.sights[found.trait.id] = S.PAGE_SIGHTS;   // pinned down: at its true place
  if (!page.written || typeof page.written !== "object") page.written = {};
  page.written[found.trait.id] = doing.written;
  if (sightsBefore < S.PAGE_SIGHTS) S.diaryNote(st, mibi, { kind: "filled", chapter: found.chapter.id }, now);
}
// The first time a given mibi is SEEN at a feature (the player is in that room): her doing is written at its true place on her
// page, with what was seen, her page says so, and 1 Data is paid, as a first habit does (state.mjs HABIT_DATA). Once per mibi per
// kind. Returns { ok, msg, trait } or { ok: false, again }.
export function seeAtFeature(st, mibi, kind, now = Date.now()) {
  const doing = mibi && doingOf(kind, mibi);
  if (!doing || mibi.released) return { ok: false };
  if (!Array.isArray(mibi.featSeen)) mibi.featSeen = [];
  if (mibi.featSeen.includes(kind)) return { ok: false, again: true };
  const found = traitOfDoing(mibi, doing);
  if (!found) return { ok: false };
  mibi.featSeen.push(kind);
  writeDoing(st, mibi, doing, found, now);
  st.d += S.HABIT_DATA;
  const msg = fill(FEATURES.strings.newLine, { Name: mibi.name });
  S.logEv(st, mibi.name + " · " + doing.written + " · +" + S.HABIT_DATA + " Data");
  return { ok: true, msg, trait: found.trait };
}
// What a page says under a doing's scale when it was written by a feature ("" when not).
export function writtenOf(mibi, traitId) {
  const what = mibi?.page?.written?.[traitId];
  return what ? fill(FEATURES.strings.written, { what }) : "";
}

// --- what the room shows (props name what; the face places it from features.json, screens/room.c) --------------------------------
const piece = (kind) => kindOf(kind).piece ?? kind;
function pictureTpl(theme, kind, size) {
  const pic = FEATURES.sizes[size].picture;
  return `room-${theme}-${piece(kind)}-${size}-{light}-${pic.w}x${pic.h}`;
}
const withLight = (tpl, light) => tpl.replaceAll("{light}", light);
// Every picture id a room's features can put on the face in a light (the host drops them when the light changes): both sizes of
// each kind, for a room that has spots.
export function pictureIds(theme, light) {
  if (!FEATURES.rooms[theme]) return [];
  const sizes = [...new Set(FEATURES.rooms[theme].spots.map((spot) => spot.size))];
  return KINDS.flatMap((kind) => sizes.map((size) => withLight(pictureTpl(theme, kind, size), light)));
}
// One feature as an item of the room's props: a done one is its picture (requested through `slot`), one still being built is its
// plate. `at` = { theme, light, now }.
function itemOf(slot, feat, spot, at) {
  const base = { spot: feat.spot, size: spot.size, kind: feat.kind };
  if (isDone(feat, at.now)) {
    const pic = FEATURES.sizes[spot.size].picture;
    const id = withLight(pictureTpl(at.theme, feat.kind, spot.size), at.light);
    return { ...base, pic: slot(id, [pic.w, pic.h]), state: "built", plate: "" };
  }
  const plate = fill(FEATURES.strings.plate, { Name: kindOf(feat.kind).name, min: minLeft(feat, at.now) });
  return { ...base, pic: "", state: "building", plate };
}
// The room's features as props: a done one is its picture (requested through `slot`), one still being built is its plate
// "Wading pool · 28 min". { items: [{ spot, size, kind, pic, state: "built" | "building", plate }] }.
// The face puts each item where its spot is, from features.json.
export function regionOf(slot, st, room, light, now = Date.now()) {
  const at = { theme: themeOf(st, room), light, now }, items = [];
  for (const feat of featuresOf(st)) {
    if (feat.room !== room) continue;
    const spot = spotsOf(st, room)[feat.spot];
    if (spot) items.push(itemOf(slot, feat, spot, at));
  }
  return { items };
}
// The rings while a spot is picked: every spot of the room, free, taken or picked (the one the ring is on).
function ringState(st, room, spot, picked) {
  if (!spotFree(st, room, spot)) return "taken";
  return spot === picked ? "picked" : "free";
}
export const ringsOf = (st, room, picked) => ({
  items: spotsOf(st, room).map((spot, i) => ({ spot: i, size: spot.size, state: ringState(st, room, i, picked) })),
});
