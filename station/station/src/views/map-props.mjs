// The Map room as props (map.json): pure selectors from the room's state and the pane the Station has drawn to the props of the face's
// Map room,
// beside the frame's. Props name *what*: the pane's picture id and the card's words; no rectangle, no colour, no layout rule. The card
// is the
// Companion's own (map-pane.mjs map_pane_card) for the place the picture's cursor is on, and before the cursor has moved it counts the
// trip.
// The output is plain JSON: { props (state, regions, focus), line (the bottom line, for the frame), requests (the pane's picture) };
// the shape
// is map.props.json.
//   view: { ui (UI.map: the room's state), pane (the request map_pane_now has made, or null) }
import { map_pane_card, map_pane_trip } from "../map-pane.mjs";
import { MAPPANE_LEVEL_WHOLE } from "../../../../src/render/mappane.mjs";
import { MAPCARD_LINES_ROOM } from "../../../../src/data/map.mjs";
import { fill } from "./words.mjs";

// The card of the trip: what the docked save walked, and how much of it was new land when the Station kept a record to tell by.
function tripCard(view, Sg) {
  const { walked, fresh } = map_pane_trip(view.pane.input.made, view.pane.input.doc);
  const count = fresh < 0 ? fill(Sg.tripWalked, { walked }) : fill(Sg.tripNew, { walked, fresh });
  return { kicker: Sg.tripKicker, title: Sg.tripTitle, lines: [count] };
}

// The card of the place under the picture's cursor: its first line is the title, the rest flow under it.
function placeCard(view, Sg) {
  const { files, made, room } = view.pane.input;
  const [title = "", ...lines] = map_pane_card(files, made, room.cursor, MAPCARD_LINES_ROOM);
  return { kicker: Sg.placeKicker, title, lines };
}

export function mapBuild(view, spec) {
  const Sg = spec.strings, requests = view.pane ? [view.pane] : [];
  const cursor = view.pane ? view.pane.input.room.cursor : -1;
  const card = !view.pane ? { kicker: Sg.tripKicker, title: "", lines: [] }
    : cursor < 0 ? tripCard(view, Sg) : placeCard(view, Sg);
  const whole = view.pane ? view.pane.input.room.level === MAPPANE_LEVEL_WHOLE : view.ui.whole;
  const line = { ok: null, subject: whole ? Sg.moveWhole : Sg.move, back: Sg.back, need: null };
  return {
    props: {
      state: "map", regions: { pane: { picture: view.pane ? view.pane.id : "" }, card },
      focus: { cur: "pane", targets: [{ id: "pane", group: "pane" }] },
    },
    line, requests,
  };
}
