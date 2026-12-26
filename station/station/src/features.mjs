// Features of a room (features.json): a thing built on one of a room's five spots, with Energy, on the real clock (a growing pod's
// way: `start` in ms UTC and `minutes`, read from the clock each time; nothing is stored that a reload would lose). Four
// kinds (the wading pool and the reed bed in Reeds; turf, rock shelf and shingle bank in Boulders); a room lists only its own.
// The rules only: the pictures, the rings and the plate are the face's.
// `st.features` = [{ room (the room's index), spot (0..4), kind, start, minutes }]; `st.featBuilt` counts the features ever started
// (the first takes `firstMinutes`); `mibi.featSeen` = the behaviours a mibi has been seen at (seenKey, once each);
// a mibi's page writes its doing in
// `mibi.page.written`. All additive, no schema bump: an older save holds none of it.
import * as S from "./state.mjs";
import FEATURES from "../../ui/specs/station/features.json" with { type: "json" };
import { fill } from "./views/words.mjs";
import { LIKES } from "./land.mjs";

export const SPEC = FEATURES;
export const KINDS = Object.keys(FEATURES.kinds);
export const kindOf = (kind) => FEATURES.kinds[kind] ?? null;
const kindsOfTheme = (theme) => FEATURES.rooms[theme]?.kinds ?? [];
const themeOf = (st, room) => S.roomMeta(st, room).theme;
// The spots of a room (its theme's), in the spec's order: [] for a room with none.
export const spotsOf = (st, room) => FEATURES.rooms[themeOf(st, room)]?.spots ?? [];
export const roomHas = (st, room) => FEATURES.rooms[themeOf(st, room)]?.has ?? "";
export const featuresOf = (st) => (Array.isArray(st.features) ? st.features : []);
export const featureAt = (st, room, spot) => featuresOf(st).find((feat) => feat.room === room && feat.spot === spot) ?? null;
// A room holds `maxPerRoom` features (features.json); a save with more keeps them all, only a new one is refused.
export const roomFull = (st, room) => featuresOf(st).filter((feat) => feat.room === room).length >= FEATURES.maxPerRoom;
// A kind already built or building in the room.
export const hasKind = (st, room, kind) => featuresOf(st).some((feat) => feat.room === room && feat.kind === kind);
// No kind is left to add: every kind the room offers is already built or building (a feature is built once in a room).
export const roomAllKinds = (st, room) => kindsOfTheme(themeOf(st, room)).every((kind) => hasKind(st, room, kind));
// Why the room's tab offers nothing: "full" (three features) first, then "all" (every kind is in); null when a feature can be added.
export const roomClosed = (st, room) => (roomFull(st, room) ? "full" : roomAllKinds(st, room) ? "all" : null);
export const spotFree = (st, room, spot) => spot >= 0 && spot < spotsOf(st, room).length && !featureAt(st, room, spot);
// The minutes a feature of this kind takes now: the very first ever built takes `firstMinutes`.
export const minutesFor = (st, kind) => ((st.featBuilt | 0) === 0 ? FEATURES.firstMinutes : kindOf(kind).minutes);
export const priceOf = (st, settings, kind) => S.price(kindOf(kind).e, settings);
// What stops building `kind` on this spot, as a key: null when nothing does.
export function buildBlock(st, settings, room, spot, kind) {
  if (!kindOf(kind) || !kindsOf(st, room).includes(kind)) return { key: "kind" };
  if (!(spot >= 0 && spot < spotsOf(st, room).length)) return { key: "spot" };
  if (featureAt(st, room, spot)) return { key: "taken" };
  if (roomFull(st, room)) return { key: "full" };
  if (hasKind(st, room, kind)) return { key: "once" };   // a feature is built once in a room; a save with doubles keeps them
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

// --- a room's ground, what a kind likes, and at home ---------------------------------------------------------------------------
// The land's ground letters, in the words a card and a feature's `likes` use (features.json kinds.<k>.likes).
const GROUND_WORDS = new Map([["e", "reeds"], ["s", "shallow water"], ["h", "shore"], ["g", "grass"], ["p", "path"], ["r", "rock"]]);
// The ground kinds a room has: its painting's own (rooms.<theme>.has, the words of the Add a feature header, "rock and grass") plus
// the ground of each feature built there and done (one still being built adds none): a set of words.
export function roomGround(st, room, now = Date.now()) {
  const own = roomHas(st, room).split(" and ").map((word) => word.replace(/^(a|an|the) /, "")).filter(Boolean);
  return new Set([...own, ...doneIn(st, room, now).map((feat) => kindOf(feat.kind).likes)]);
}
// On a card "shallow water" is "water", so an Azkon's five likes fit one line (the walkthrough's picture 4).
export const CARD_WORD = { "shallow water": "water" };
// What her kind likes, most liked first: [{ word, has }] for the room she stands in (the card's own list, the land's LIKES order).
export function likesOf(st, mibi, now = Date.now()) {
  const have = roomGround(st, mibi.room, now);
  return (LIKES[S.speciesOf(mibi)] ?? LIKES.S01).map((letter) => {
    const word = GROUND_WORDS.get(letter);
    return { word, has: have.has(word) };
  });
}
// At home: the room has her kind's first two likes. Changes nothing in play yet (the care moments will use it).
export const atHome = (st, mibi, now = Date.now()) => likesOf(st, mibi, now).slice(0, 2).every((like) => like.has);

// --- doing: a mibi at home at a feature ------------------------------------------------------------------------------------------
// A kind's mibi is at the feature when it is done, in the same room, and her species has a behaviour there:
// features.json kinds.<k>.doing.<species id> = a list of behaviours { trait, chapter, written, foot, mode: in | on | along | turn }.
export const doingsOf = (kind, mibi) => kindOf(kind)?.doing?.[S.speciesOf(mibi)] ?? [];
export const doingOf = (kind, mibi, idx = 0) => doingsOf(kind, mibi)[idx] ?? null;
// The kinds of feature a room can have built (its panel lists only these).
export const kindsOf = (st, room) => kindsOfTheme(themeOf(st, room));
// What she may do in this room now: one entry { kind, idx, mode } per behaviour at a done feature of the room
// (the face's walk takes her there).
// A species with no behaviour at a feature never does, whatever the clock says.
export function doesAt(st, mibi, room, now = Date.now()) {
  const kinds = [...new Set(doneIn(st, room, now).map((feat) => feat.kind))];
  return kinds.flatMap((kind) => doingsOf(kind, mibi).map((one, idx) => ({ kind, idx, mode: one.mode })));
}
export const canWade = (st, mibi, room, now = Date.now()) => doesAt(st, mibi, room, now).length > 0;
// The foot line while she does it: "<Name> · wading in the pool" ("" for a mibi that is not at a feature).
export function footOf(mibi, kind, idx = 0) {
  const doing = mibi && doingOf(kind, mibi, idx);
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
// The key a behaviour is remembered by in `mibi.featSeen`: the kind for its first (as saved before), kind#n for the next.
export const seenKey = (kind, idx) => (idx ? `${kind}#${idx}` : kind);
// The first time a given mibi is SEEN doing a behaviour (the player is in that room): her doing is written at its true place on her
// page, with what was seen, her page says so, and 1 Data is paid, as a first habit does (state.mjs HABIT_DATA). Once per mibi per
// behaviour. Returns { ok, msg, trait } or { ok: false, again }.
export function seeAtFeature(st, mibi, kind, idx = 0, now = Date.now()) {
  const doing = mibi && !mibi.released && doingOf(kind, mibi, idx), found = doing && traitOfDoing(mibi, doing);
  if (!found) return { ok: false };
  if (!Array.isArray(mibi.featSeen)) mibi.featSeen = [];
  const key = seenKey(kind, idx);
  if (mibi.featSeen.includes(key)) return { ok: false, again: true };
  mibi.featSeen.push(key);
  writeDoing(st, mibi, doing, found, now);
  st.d += S.HABIT_DATA;
  S.logEv(st, mibi.name + " \u00b7 " + doing.written + " \u00b7 +" + S.HABIT_DATA + " Data");
  return { ok: true, msg: fill(FEATURES.strings.newLine, { Name: mibi.name }), trait: found.trait };
}
// The first done feature of a room that a mibi of the room could use and none of them has yet (no `featSeen` holds its key): the
// kind, or null. Read from the save as it is; once one has used it, or nobody of the room uses that kind, it is null.
export function readyUnused(st, room, now = Date.now()) {
  const mibis = st.mibis.filter((one) => !one.released && one.room === room);
  const kinds = [...new Set(doneIn(st, room, now).map((feat) => feat.kind))];
  const used = (kind, one) => doingsOf(kind, one).some((doing, idx) => one.featSeen?.includes(seenKey(kind, idx)));
  return kinds.find((kind) => mibis.some((one) => doingsOf(kind, one).length > 0) && !mibis.some((one) => used(kind, one))) ?? null;
}
// The foot's words for it: "The reed bed is ready" (features.json strings.done without its full stop).
export const readyWords = (kind) => fill(FEATURES.strings.done, { name: kindOf(kind).name.toLowerCase() }).replace(/\.$/, "");
// What a page says under a doing's scale when it was written by a feature ("" when not).
export function writtenOf(mibi, traitId) {
  const what = mibi?.page?.written?.[traitId];
  return what ? fill(FEATURES.strings.written, { what }) : "";
}

// --- what the room shows (props name what; the face places it from features.json, screens/room.c) --------------------------------
const piece = (kind) => kindOf(kind).piece ?? kind;
export const pieceOf = (kind, size) => FEATURES.pieces[piece(kind)][size];
function pictureTpl(theme, kind, size) {
  const pic = pieceOf(kind, size).picture;
  return `room-${theme}-${piece(kind)}-${size}-{light}-${pic.w}x${pic.h}`;
}
const withLight = (tpl, light) => tpl.replaceAll("{light}", light);
// Every picture id a room's features can put on the face in a light (the host drops them when the light changes): both sizes of
// each kind, for a room that has spots.
export function pictureIds(theme, light) {
  if (!FEATURES.rooms[theme]) return [];
  const sizes = [...new Set(FEATURES.rooms[theme].spots.map((spot) => spot.size))];
  return kindsOfTheme(theme).flatMap((kind) => sizes.map((size) => withLight(pictureTpl(theme, kind, size), light)));
}
// One feature as an item of the room's props: a done one is its picture (requested through `slot`), one still being built is its
// plate. `at` = { theme, light, now }.
function itemOf(slot, feat, spot, at) {
  const base = { spot: feat.spot, size: spot.size, kind: feat.kind };
  if (isDone(feat, at.now)) {
    const pic = pieceOf(feat.kind, spot.size).picture;
    const id = withLight(pictureTpl(at.theme, feat.kind, spot.size), at.light);
    const name = kindOf(feat.kind).name;
    return { ...base, pic: slot(id, [pic.w, pic.h]), state: "built", plate: "", name };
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
  if (!spotFree(st, room, spot) || roomFull(st, room)) return "taken";
  return spot === picked ? "picked" : "free";
}
export const ringsOf = (st, room, picked) => ({
  items: spotsOf(st, room).map((spot, i) => ({ spot: i, size: spot.size, state: ringState(st, room, i, picked) })),
});
