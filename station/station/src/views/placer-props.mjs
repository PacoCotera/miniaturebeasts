// The placer as an overlay's props (placer.json; picture 12 of the Station walk): where a hatched young will live. The rail of the
// rooms and the land, the room in the ring
// shown with its residents and her at the place she would take, and in the pick the residents of a full room. Props name *what*,
// never where: ids, words, picture ids and flags
// (the face places everything from placer.json). Pure; runs in Node, tested there (tests/placer-props.test.mjs); the shape is
// placer.props.json.
//   model: { st, settings, mibi (the young, in her capsule), light, ui: UI.hab.placer { ring, pick } }
import * as S from "../state.mjs";
import { fill } from "./words.mjs";
import { req as requestsOf, slot as slotOf } from "./requests.mjs";
import { mibiReq } from "./home-props.mjs";
import { roomData, roomName, roomRegion, withLight } from "./room-props.mjs";
import { factorPlace } from "../layered-stand.mjs";

export const LAND = "room.land";
const CHIP_SIZE = [128, 32], STAND_SIZE = [96, 99];
// The rooms of the rail in order, then the land: the ring's card ids.
export const railIds = (st, settings) => [...Array.from({ length: S.roomCount(st, settings) }, (_, room) => "room." + room), LAND];
// The room the ring is on, or null on the land.
export const roomOf = (ring) => (ring === LAND ? null : +ring.slice(5));
// What ✓ does on the rail card the ring is on: the room has a free place (she is placed), is settling in (no one yet), is full (Make
// room) or it is the land.
export function doorOf(st, ring) {
  if (ring === LAND) return "land";
  const room = roomOf(ring);
  return S.freeSlot(st, room) >= 0 ? "free" : S.inRoom(st, room).length < S.ROOM ? "settling" : "full";
}

// The room in the ring: its painting, its residents at their places, her at the one she would take
// (none on a full room; on the land she stands in the land's slot).
function roomView(model, request, room, spec) {
  const { st, settings, mibi } = model, light = model.light ?? "day", spots = room == null ? null : spec.regions.room.spots[roomName(room)];
  // a room with spots draws each mibi at its spot's size (placer.json regions.room.spots), else every place is the Vivarium's stand
  const picture = (who, slot) => {
    const view = spots ? spots[slot].view : "vivarium";
    return mibiReq(request, st, who, spots ? factorPlace(view) : STAND_SIZE, settings, light, view);
  };
  const residents = room == null ? [] : S.inRoom(st, room);
  const places = residents.map((resident) => ({ id: String(resident.id), slot: resident.slot, picture: picture(resident, resident.slot) }));
  const freeAt = room == null ? -1 : S.freeSlot(st, room);
  const her = room == null || freeAt >= 0 ? { slot: freeAt, picture: picture(mibi, Math.max(freeAt, 0)), name: S.cap(mibi.name) } : null;
  const painting = room == null ? "" : roomRegion(request, room, light).base;
  return { id: room == null ? "" : roomName(room), picture: painting, places, her, land: room == null };
}
// The rail: a card for every room, then the land.
function railCards(model, slot, words) {
  const { st, settings } = model, light = model.light ?? "day";
  return railIds(st, settings).map((id) => {
    if (id === LAND) return { id, kind: "land", picture: "", name: words.land, count: words.landCount, dots: 0, line: words.landLine };
    const room = roomOf(id), residents = S.inRoom(st, room).length, chip = roomData(room).chip;
    const line = S.freeSlot(st, room) >= 0 ? words.free : residents < S.ROOM ? words.settling : words.full;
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
  const ok = door === "settling" ? null : door === "free" ? words.lives : words.makeRoom;
  return { ok, subject: fill(words.roomCtx, { room: S.cap(roomName(roomOf(ring))) }), back, need: null };
}

export function placerBuild(model, spec) {
  const { st, settings, mibi, ui } = model, words = spec.strings, ids = railIds(st, settings);
  const ring = ids.includes(ui.ring) ? ui.ring : ids[0];
  const requests = [], request = requestsOf(requests), slot = slotOf(request, "the signed room master (rooms.json)");
  const room = roomView(model, request, roomOf(ring), spec);
  const regions = {
    title: fill(ui.pick ? words.titlePick : words.title, { name: S.cap(mibi.name) }), sub: ui.pick ? words.subPick : words.sub,
    room, rail: { cards: railCards(model, slot, words) }, pick: !!ui.pick,
  };
  // the ring's targets: the cards, or in the pick the residents
  const targets = (ui.pick ? room.places.map((place) => "res." + place.id) : ids).map((id) => ({ id, enabled: true }));
  const current = ui.pick ? (targets.some((target) => target.id === ui.ring) ? ui.ring : targets[0]?.id ?? "") : ring;
  const overlay = { id: "placer", state: ui.pick ? "pick" : "rooms", regions, focus: { cur: current, targets } };
  return { overlay, line: bottomLine(model, words, ring, current), requests };
}
