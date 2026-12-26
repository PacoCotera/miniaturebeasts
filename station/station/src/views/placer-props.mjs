// The placer as an overlay's props (placer.json; picture 12 of the Station walk): where a hatched young will live. The rail of the
// rooms and the land, the room in the ring
// shown with its residents and her at the place she would take, and in the pick the residents of a full room. Props name *what*,
// never where: ids, words, picture ids and flags
// (the face places everything from placer.json). Pure; runs in Node, tested there (tests/placer-props.test.mjs); the shape is
// placer.props.json.
//   model: { st, settings, mibi (the young, in her capsule), light, ui: UI.hab.placer { ring, pick } }
import { landWord } from "../land.mjs";
import * as S from "../state.mjs";
import { fill } from "./words.mjs";
import { req as requestsOf, slot as slotOf } from "./requests.mjs";
import { mibiReq } from "./home-props.mjs";
import { roomData, roomName, roomRegion, withLight } from "./room-props.mjs";
import { factorPlace } from "../layered-stand.mjs";
import { mibisOf, hash } from "./yourland-props.mjs";
import { landPatch } from "../land-files.mjs";
import { patchFor, spotOf } from "../land.mjs";

export const LAND = "room.land";
const PLACE_SIZE = [1024, 512];   // the painted places (ui/assets/land/place-*.png)
const CHIP_SIZE = [128, 32], STAND_SIZE = [96, 99];
// The rooms of the rail in order, then the land: the ring's card ids.
export const railIds = (st, settings) => [...Array.from({ length: S.roomCount(st, settings) }, (_, room) => "room." + room), LAND];
// The room the ring is on, or null on the land.
export const roomOf = (ring) => (ring === LAND ? null : +ring.slice(5));
// What ✓ does on the rail card the ring is on: the room has a free place (she is placed), is full (Make
// room) or it is the land.
export function doorOf(st, ring) {
  if (ring === LAND) return "land";
  const room = roomOf(ring);
  return S.freeSlot(st, room) >= 0 ? "free" : "full";
}

// A sort of places (anything with a slot) by the x of their feet in the room's spots; no spots (a room without them): as they come.
export const leftToRight = (spots) => (first, next) => (spots ? spots[first.slot].foot[0] - spots[next.slot].foot[0] : 0);

// A mibi's picture for a place: at the spot's size in a room with spots (placer.json regions.room.spots), else the Vivarium's stand.
function placePicture(model, request, spots, who, slot) {
  const view = spots ? spots[slot].view : "vivarium";
  return mibiReq(request, model.st, who, spots ? factorPlace(view) : STAND_SIZE, model.settings, model.light ?? "day", view);
}
// The room in the ring: its painting, its residents at their places, her at the one she would take (none on a full room).
function roomView(model, request, room, spec) {
  const { st, mibi } = model, spots = spec.regions.room.spots[roomName(room)], freeAt = S.freeSlot(st, room);
  const places = S.inRoom(st, room).map((resident) => (
    { id: String(resident.id), slot: resident.slot, picture: placePicture(model, request, spots, resident, resident.slot) }));
  if (model.ui.pick) places.sort(leftToRight(spots));   // ◀ ▶ go as they stand
  const her = freeAt >= 0 ? { slot: freeAt, picture: placePicture(model, request, spots, mibi, freeAt), name: S.cap(mibi.name) } : null;
  return { id: roomName(room), picture: roomRegion(request, room, model.light ?? "day").base, places, her, land: false };
}
// The land: the painted place she would take there, as painted. It is the room's stage when the ring is on the land and, cut to a band by
// the face, the land's card always. Her place is the close view's own rule: after everyone there, the tile spotOf gives her.
function landPicture({ st, mibi }, request) {
  const species = S.speciesOf(mibi), patchId = patchFor(st, species), patch = landPatch(patchId, st);
  const there = mibisOf(st, patchId, { at: [0, 0], rect: [0, 0, 0, 0] }).map((one) => one.tile);
  const ground = spotOf(patch, species, mibi.gs >>> 0, new Set(there))?.c ?? "g";
  return request({
    kind: "landview", id: `landview:${patchId}:${hash("placer-place-" + ground)}`, size: PLACE_SIZE, at: [0, 0], ground: "void",
    patch: patchId, place: ground, figures: [], badges: [], cam: 0,
  });
}
const landView = (model, request, picture) => {
  const her = { slot: -1, picture: placePicture(model, request, null, model.mibi, 0), name: S.cap(model.mibi.name) };
  return { id: "", picture, places: [], her, land: true };
};
// The rail: a card for every room, then the land.
function railCards(model, slot, words, landPic) {
  const { st, settings } = model, light = model.light ?? "day";
  return railIds(st, settings).map((id) => {
    if (id === LAND) {
      return { id, kind: "land", picture: landPic, name: landWord(st, words.land), count: words.landCount, dots: 0, line: words.landLine };
    }
    const room = roomOf(id), residents = S.inRoom(st, room).length, chip = roomData(room).chip;
    const line = S.freeSlot(st, room) >= 0 ? words.free : words.full;
    const picture = chip?.includes("128x32") ? slot(withLight(chip, light), CHIP_SIZE) : "";
    return { id, kind: "room", picture, name: S.cap(roomName(room)), count: fill(words.count, { count: residents, max: S.ROOM }),
      dots: residents, line };
  });
}
// The bottom line: what ✓ does on the card (or the resident in the pick) the ring is on, and the way back.
function bottomLine(model, words, ring, current) {
  const { st, mibi, ui } = model, name = S.cap(mibi.name), back = ui.pick ? words.backPick : words.stays;
  if (ui.pick) {
    const resident = S.mibiById(st, +current.slice(4));
    const ok = resident ? fill(words.sends, { name: S.cap(resident.name) }) : null;
    return { ok, subject: fill(words.pickCtx, { name }), back, need: null };
  }
  const door = doorOf(st, ring);
  if (door === "land") return { ok: words.toLand, subject: words.landCtx, back, need: null };
  const ok = door === "free" ? words.lives : words.makeRoom;
  return { ok, subject: fill(words.roomCtx, { room: S.cap(roomName(roomOf(ring))) }), back, need: null };
}

// The room on show: in the pick the ring is on a resident, so it is the room he chose; else the card the ring is on (null: the land).
const shownRoom = (ui, ring) => (ui.pick ? ui.room : roomOf(ring));

export function placerBuild(model, spec) {
  const { st, settings, mibi, ui } = model, words = spec.strings, ids = railIds(st, settings);
  const ring = ids.includes(ui.ring) ? ui.ring : ids[0];
  const requests = [], request = requestsOf(requests), slot = slotOf(request, "the signed room master (rooms.json)");
  const landPic = landPicture(model, request);
  const shown = shownRoom(ui, ring);
  const room = shown === null ? landView(model, request, landPic) : roomView(model, request, shown, spec);
  const regions = {
    title: fill(ui.pick ? words.titlePick : words.title, { name: S.cap(mibi.name) }), sub: ui.pick ? words.subPick : words.sub,
    room, rail: { cards: railCards(model, slot, words, landPic) }, pick: !!ui.pick,
  };
  // the ring's targets: the cards, or in the pick the residents
  const targets = (ui.pick ? room.places.map((place) => "res." + place.id) : ids).map((id) => ({ id, enabled: true }));
  const current = ui.pick ? (targets.some((target) => target.id === ui.ring) ? ui.ring : targets[0]?.id ?? "") : ring;
  const overlay = { id: "placer", state: ui.pick ? "pick" : "rooms", regions, focus: { cur: current, targets } };
  return { overlay, line: bottomLine(model, words, ring, current), requests };
}
