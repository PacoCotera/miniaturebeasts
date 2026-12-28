// The Pods props: pure selectors from the state, the focus and the presentation progress to the props of the face's words. Props name *what*, never *where*: strings, states,
// counts, asset ids, flags, and the focus targets by id; no rectangle, no measure, no layout rule (the words place everything from the spec, the face wraps and fits the type), no canvas, no keys.
// The output is plain JSON: { props (the part sent to the face: state, regions, focus), line (the bottom line, for the frame), requests (the pictures the host makes ready before the props: plain requests the
// asset manifest registers), mode, cur }. Runs in Node, tested there. It is the only view of Pods.
// Pods is the nursery (the shelf, what the pods hold, a pod's page), the pairing screen and her page (a hatched mibi's chapters): each view has its own file; this one picks the view the Pods UI is on.
import * as S from "../state.mjs";
import { frameOf } from "../genome.mjs";
import { req as reqOf } from "./requests.mjs";
import { pageView } from "./page-props.mjs";
import { nurseryView, podView, cassetteView } from "./nursery-props.mjs";
import { holdsView } from "./holds-props.mjs";
import { landView } from "./yourland-props.mjs";
import { pairView } from "./pairing-props.mjs";

// An unidentified pod is the unknown pod: its own pictures, never a species' shell, even when the species is known.
const shellFrame = (st, p) => (p.idd && st.knownIds.includes(S.speciesOf(p)) ? frameOf(S.speciesOf(p)) : null);
// The species a pod's shell shows (an unidentified pod, and a species not yet known, show the unknown shell): the nursery and Cargo's rack draw the same pod.
export const shellSpecies = (st, p) => (shellFrame(st, p) ? S.speciesOf(p) : null);


// m: { st, sv, settings, ui: the Pods UI (see intents/pods.mjs), focus: id | null }
export function podsBuild(m, spec) {
  const { st, ui } = m, requests = [], req = reqOf(requests);
  const view = { mode: "page", requests };
  if (ui.page != null && S.mibiById(st, ui.page)) return pageView(view, m, spec, req);   // her page: its own screen (views/page-props.mjs)
  if (ui.view === "pair") { const v = pairView(view, m, spec, req); if (v) return v; }   // the pairing screen (views/pairing-props.mjs); a pick gone falls to the nursery below
  if (ui.view === "land") return landView(view, m, spec, req);   // your land (views/yourland-props.mjs): the Vivarium's "Your land" row
  if (ui.view === "holds") return holdsView(view, m, spec, req);   // what the pods hold (views/holds-props.mjs): the blue key in the nursery
  // the nursery and a pod's page (views/nursery-props.mjs): the shelf in rows, the capsules, Grow it
  return (ui.view === "cassette" ? cassetteView : ui.view === "pod" ? podView : nurseryView)(view, m, spec, req);
}

// ---- the props message body ----
// The view as the face takes it: { mode, cur, first, props: { state, regions, focus }, line, requests }. The shape is documented in pods.props.json.
export function podsProps(m, spec, frame) {
  const v = podsBuild({ ...m, frameSpec: frame }, spec);
  return { mode: "page", cur: v.cur ?? null, first: v.first ?? 0, props: { state: "page", regions: { page: v.page },
    focus: { cur: m.focus ?? null, targets: v.targets, resolve: v.resolve ?? {} } }, line: v.line, ...(v.top ? { top: v.top } : {}),
    ...(v.diaryMax != null ? { diaryMax: v.diaryMax } : {}), touch: footTouch(v, m.ui.page == null && !v.page?.wide, spec),
    requests: v.requests };
}

// What a finger can press on a Pods page, for the face (frame.touch): the way back, and the bands of the foot's words its picture
// carries (the blue key's word at the left in a 530 page, ✓'s word at the right). A wide page's foot is the rooms' own line, which hits its own words.
function footTouch(view, hasFoot, spec) {
  const bands = spec.regions.page.touch, hits = [];
  if (hasFoot && view.nursery?.blue) hits.push({ key: "research", left: bands.blue[0], width: bands.blue[1] });
  const ownButtons = !!view.nursery?.row;   // a pod's page names its two buttons itself (view.areas)
  if (hasFoot && view.line?.ok && !ownButtons) hits.push({ key: "confirm", left: bands.ok[0], width: bands.ok[1] });
  return { back: view.line?.back || "", hits, areas: view.areas ?? [] };
}
// The Nursery's plate stands above the capsules: it covers neither a capsule's label nor its cassette chip. The Vivarium's stands inside
// the room's picture, with the margin the room chips have, so it never lies over the card beside it.
export function nurseryPlate(plate, screen, ui, specs) {
  const { rooms, window: win } = specs.vivarium.regions, margin = rooms.rect[0];
  if (screen === "vivarium") plate.page = [margin, win.rect[2] - 2 * margin];
  if (screen === "pods" && ui.pods.view === "nursery") plate.bottom = specs.pods.regions.page.nursery.capsules.y - 8;
  return plate;
}
