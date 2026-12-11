// The Map room as props (map.json): pure selectors from the room's state and the pane the Station has drawn to the props of the face's
// Map room, beside the frame's. Props name *what*: the pane's picture id, the card's words and, while ✓ has opened it, the row of what he
// can put on the place; no rectangle, no colour, no layout rule. The card is the Companion's own (map-pane.mjs map_pane_card) for the
// place the picture's cursor is on, headed by the place's name; before the cursor has moved it counts the trip; while the row is open it
// lists his marks.
// The output is plain JSON: { props (state, regions, focus), line (the bottom line, for the frame), requests (the pictures) }; the shape
// is map.props.json.
//   view: { ui (UI.map: the room's state), pane (the request map_pane_now has made, or null) }
import { map_pane_card, map_pane_title, map_pane_place, map_pane_trip, map_pane_markrow } from "../map-pane.mjs";
import { row_items, row_shape } from "../map-room.mjs";
import { MAPPANE_LEVEL_WHOLE } from "../../../../src/render/mappane.mjs";
import { MAPCARD_LINES_ROOM, MARKS_MAX } from "../../../../src/data/map.mjs";
import { target_place } from "../../../../src/state/map-target.mjs";
import { fill } from "./words.mjs";

// The card of the trip: what the docked save walked, and how much of it was new land when the Station kept a record to tell by.
function tripCard(view, Sg) {
  const { walked, fresh } = map_pane_trip(view.pane.input.made, view.pane.input.doc);
  const words = fresh > 0 ? (walked === 1 ? Sg.tripOneNew : Sg.tripNew) : walked === 1 ? Sg.tripOne : Sg.tripWalked;
  return { kicker: Sg.tripKicker, title: Sg.tripTitle, lines: [fill(words, { walked, fresh })] };
}

// The card of the place under the picture's cursor: headed by its name, the Companion's lines under it. The Companion's first line names
// the place too, so under the name it says only the rest ("seen before"). A place not known has no name and no title.
function placeCard(view, Sg) {
  const { files, made, room } = view.pane.input;
  const title = map_pane_title(files, made, room.cursor);
  const [first = "", ...rest] = map_pane_card(files, made, room.cursor, MAPCARD_LINES_ROOM);
  const state = first.startsWith(title + " · ") ? first.slice(title.length + 3) : first === title ? "" : first;
  // The place that is the target says so in its kicker, in the word the row's target says.
  const kicker = target_place(made.game) === room.cursor ? Sg.rowTarget : Sg.placeKicker;
  const marks = made.game.own_marks, here = [];   // a place that carries one of his marks names it
  for (let i = 0; i < marks.count; i++) {
    if (marks.cell[i] === room.cursor) here.push(fill(Sg.markHere, { shape: Sg.shapes[marks.shape[i]] }));
  }
  return { kicker, title, lines: [...(state === "" ? [] : [state]), ...here, ...rest] };
}

// The card while the row is open: his marks, the list of eight shared with the Companion, each with the place it stands in.
// Each line has its mark's own shape in front of it (glyphs: the shape of each line, cut from the row's picture, `picture`).
function marksCard(view, Sg, picture) {
  const { files, made } = view.pane.input;
  const marks = made.game.own_marks;
  const lines = [];
  const glyphs = [];
  for (let i = 0; i < marks.count; i++) {
    lines.push(fill(Sg.markLine, { shape: Sg.shapes[marks.shape[i]], place: map_pane_place(files, made, marks.cell[i]) }));
    glyphs.push(marks.shape[i]);
  }
  return { kicker: fill(Sg.marksKicker, { count: marks.count, max: MARKS_MAX }), title: "", lines, picture, glyphs };
}

// The row: its items in order, each with the word it shows and, for a mark, its shape (the piece in the row's picture).
function rowOf(pick, target, Sg) {
  return row_items(pick.cell, target).map((id) => {
    const shape = row_shape(id);
    return { id, label: shape < 0 ? Sg[id === "clear" ? "rowClear" : "rowTarget"] : Sg.shapes[shape], shape };
  });
}

// The bottom line: what ✓ will do, in the row by the item the ring is on.
function lineOf(view, Sg, whole) {
  const pick = view.ui.pick;
  if (pick === null) {
    // no place under the cursor yet, on the close view: the line says what the pad does (the centre slot holds no more words)
    if (view.ui.cursor < 0 && !whole) return { ok: null, subject: Sg.padMoves, back: Sg.back, need: null };
    return { ok: view.ui.cursor >= 0 ? Sg.okOpen : null, subject: whole ? Sg.moveWhole : Sg.move, back: Sg.back, need: null };
  }
  const shape = row_shape(pick.item);
  const ok = shape >= 0 ? fill(Sg.okMark, { shape: Sg.shapes[shape] }) : pick.item === "clear" ? Sg.okClear : Sg.okTarget;
  return { ok, subject: Sg.rowSubject, back: Sg.rowBack, need: null };
}

// The card: the trip's before the cursor is shown, the place's under it, his marks' while the row is open.
function cardOf(view, Sg, markrow) {
  if (!view.pane) return { kicker: Sg.tripKicker, title: "", lines: [] };
  if (view.ui.pick !== null) return marksCard(view, Sg, markrow.id);
  return view.pane.input.room.cursor < 0 ? tripCard(view, Sg) : placeCard(view, Sg);
}

// A finger drags the land's window across the pane (intents/map.mjs); not while the row is open, and not on the whole land, which has no window.
const paneTouch = (view, pick, whole, spec) => (view.pane && pick === null && !whole
  ? { touch: { areas: [{ id: "pane", rect: spec.regions.pane.rect, scroll: true, noTap: true }] } } : {});

export function mapBuild(view, spec) {
  const Sg = spec.strings, pick = view.ui.pick;
  const markrow = view.pane ? map_pane_markrow(view.pane.input.files) : null;
  const card = cardOf(view, Sg, markrow);
  const whole = view.pane ? view.pane.input.room.level === MAPPANE_LEVEL_WHOLE : view.ui.whole;
  const regions = { pane: { picture: view.pane ? view.pane.id : "" }, card };
  const requests = view.pane ? [view.pane] : [];
  let focus = { cur: "pane", targets: [{ id: "pane", group: "pane" }] };
  if (pick !== null && view.pane) {
    const items = rowOf(pick, target_place(view.pane.input.made.game), Sg);
    regions.row = { picture: markrow.id, items };
    requests.push(markrow);
    focus = { cur: pick.item, targets: items.map((item) => ({ id: item.id, group: "row" })) };
  }
  return { props: { state: "map", regions, focus }, line: lineOf(view, Sg, whole), requests, ...paneTouch(view, pick, whole, spec) };
}
