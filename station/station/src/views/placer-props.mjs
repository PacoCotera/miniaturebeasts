// The placer as an overlay's props (placer.json; picture 12 of the Station walk): where a hatched young will live. The rail of the rooms and the land, the room in the ring shown with its residents and her at the
// place she would take, and in the pick the residents of a full room. Props name *what*, never where: ids, words, picture ids and flags (the face places everything from placer.json). Pure; runs in Node, tested there
// (tests/placer-props.test.mjs); the shape is placer.props.json.
//   m: { st, settings, mibi (the young, in her capsule), light, ui: UI.hab.placer { id, f, pick } }
import * as S from "../state.mjs";
import { fill } from "./words.mjs";
import { req as reqOf, slot as slotOf } from "./requests.mjs";
import { mibiReq } from "./home-props.mjs";
import { roomData, roomName, roomRegion, withLight } from "./room-props.mjs";

export const LAND = "room.land";
const CHIP = [128, 32], STAND = [96, 99];
// The rooms of the rail in order, then the land: the ring's card ids.
export const railIds = (st, settings) => [...Array.from({ length: S.roomCount(st, settings) }, (_, i) => "room." + i), LAND];
// The room the ring is on, or null on the land.
export const roomOf = (ring) => (ring === LAND ? null : +ring.slice(5));
// What ✓ does on the rail card the ring is on: the room has a free place (she is placed), is settling in (no one yet), is full (Make room) or it is the land.
export const doorOf = (st, ring) => (ring === LAND ? "land" : S.freeSlot(st, roomOf(ring)) >= 0 ? "free" : S.inRoom(st, roomOf(ring)).length < S.ROOM ? "settling" : "full");

export function placerBuild(m, spec) {
  const { st, settings, mibi, ui } = m, Sg = spec.strings, light = m.light ?? "day", ids = railIds(st, settings), ring = ids.includes(ui.f) ? ui.f : ids[0], room = roomOf(ring);
  const requests = [], req = reqOf(requests), slot = slotOf(req, "the signed room master (rooms.json)"), pic = (mb) => mibiReq(req, st, mb, STAND, settings, light, "vivarium");
  const door = doorOf(st, ring), pick = !!ui.pick, name = S.cap(mibi.name);

  // ---- the room in the ring: its painting, its residents at their places, her at the one she would take ----
  const residents = room == null ? [] : S.inRoom(st, room), freeAt = room == null ? -1 : S.freeSlot(st, room);
  const places = residents.map((x) => ({ id: String(x.id), slot: x.slot, picture: pic(x) }));
  const her = room == null || freeAt >= 0 ? { slot: room == null ? -1 : freeAt, picture: pic(mibi), name } : null;
  const view = { picture: room == null ? "" : roomRegion(req, room, light).base, places, her, land: room == null };

  // ---- the rail: a card for every room, then the land ----
  const cards = ids.map((id) => {
    if (id === LAND) return { id, kind: "land", picture: "", name: Sg.land, count: Sg.landCount, dots: 0, line: Sg.landLine };
    const i = roomOf(id), n = S.inRoom(st, i).length, free = S.freeSlot(st, i) >= 0, c = roomData(i).chip;
    return { id, kind: "room", picture: c && c.includes("128x32") ? slot(withLight(c, light), CHIP) : "", name: S.cap(roomName(i)), count: fill(Sg.count, { n, max: S.ROOM }), dots: n, line: free ? Sg.free : n < S.ROOM ? Sg.settling : Sg.full };
  });
  const regions = { title: fill(pick ? Sg.titlePick : Sg.title, { name }), sub: pick ? Sg.subPick : Sg.sub, room: view, rail: { cards }, pick };

  // ---- the ring's targets: the cards, or in the pick the residents ----
  const targets = pick ? places.map((p) => ({ id: "res." + p.id, enabled: true })) : ids.map((id) => ({ id, enabled: true }));
  const cur = pick ? (targets.some((t) => t.id === ui.f) ? ui.f : targets[0]?.id ?? "") : ring;

  // ---- the bottom line ----
  const roomWord = room == null ? "" : S.cap(roomName(room)), back = pick ? Sg.backPick : Sg.stays;
  let line;
  if (pick) { const who = S.mibiById(st, +cur.slice(4)); line = { ok: who ? fill(Sg.sends, { name: S.cap(who.name) }) : null, subject: fill(Sg.pickCtx, { name, room: roomWord }), back, need: null }; }
  else if (door === "land") line = { ok: Sg.toLand, subject: Sg.landCtx, back, need: null };
  else line = { ok: door === "settling" ? null : door === "free" ? Sg.lives : Sg.makeRoom, subject: fill(Sg.roomCtx, { room: roomWord }), back, need: null };
  return { overlay: { id: "placer", state: pick ? "pick" : "rooms", regions, focus: { cur, targets } }, line, requests };
}
