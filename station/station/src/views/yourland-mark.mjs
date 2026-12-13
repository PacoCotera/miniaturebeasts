// The landmark of a joined patch on your land (land-landmark-1): where the picture draws it, and the ask that picks it
// (pods.landmark = { patch, at }).
import { fill } from "./words.mjs";
import { landLight } from "../light-grade.mjs";
import { wordsAt } from "./land-words.mjs";
import { landPatch, landMark } from "../land-files.mjs";
import { patchesOf, LANDMARKS, landmarkOf, landmarkWaiting, withLandmark } from "../land.mjs";

// A landmark as the picture draws it: { file, footX, footY (the middle of its foot on the stage, the tile's middle as a mibi stands
// on hers), scale (the piece's pixels to the patch's: tile / 48 px of the ground's painting), across and down (its size on the stage) }.
const PIECE_TILE = 48;
export function markFigure(patchId, spec, mark) {
  const patch = landPatch(patchId), [ox, oy] = spec.at, scale = patch.tile / PIECE_TILE, piece = landMark(mark.file);
  const feet = (offset, from, tile) => Math.round(offset + from + (tile + 0.5) * patch.tile);
  const [footX, footY] = [feet(ox, patch.at[0], mark.tile[0]), feet(oy, patch.at[1], mark.tile[1])];
  return { file: mark.file, footX, footY, scale, across: piece.width * scale, down: piece.height * scale };
}
// The landmark picked on each patch of the land, as the picture draws it.
export const marksOf = (st, spec) => patchesOf(st).flatMap((one) => {
  const mark = landmarkOf(st, one.id);
  return mark ? [{ patch: one.id, ...markFigure(one.id, spec, mark) }] : [];
});

// The card's lines (the offer's three, the landmark's two), left-aligned as in the pictures.
export function cardTexts(zone, lines, bases = [zone.offer.text.headBase, zone.offer.text.bodyBase, zone.offer.text.pickBase]) {
  const words = zone.offer.text;
  const say = (text, base, role) => ({ ...wordsAt(text, words.x, words.w, base, role), align: "l" });
  return lines.map((text, at) => say(text, bases[at], at ? words.bodyRole : words.headRole));
}

// The whole view of the joined patch with the ringed landmark drawn in place and the card's two lines; the others are not drawn, but a
// finger on the place where one would stand rings it (areas mark.N). The patch is shown as it would be with the ringed one picked, so no
// mibi stands inside it. `by`: figures(land) the mibis' figures on the patch, Sg (the strings), ground (its words) and hash.
export const asking = (st, ui) => (ui?.landmark && landmarkWaiting(st) === ui.landmark.patch ? ui.landmark : null);
// The offer's cream frame round the ringed landmark's piece, with a little room, kept inside the picture.
function markFrame(zone, one) {
  const { colour, width } = zone.offer.frame, room = zone.offer.landmarkRoom, [full, tall] = zone.rect.slice(2);
  const left = Math.max(0, Math.round(one.footX - one.across / 2) - room), top = Math.max(0, Math.round(one.footY - one.down) - room);
  const right = Math.min(full, Math.round(one.footX + one.across / 2) + room), bottom = Math.min(tall, Math.round(one.footY) + room);
  return { rect: [left, top, right - left, bottom - top], colour, width };
}
function landmarkAsk(model, zone, ask, req, by) {
  const Sg = by.Sg;
  const choices = LANDMARKS[ask.patch], at = Math.min(ask.at ?? 0, choices.length - 1), ringed = choices[at];
  const marks = choices.map((one) => markFigure(ask.patch, zone, one)), tag = zone.offer, words = Sg.landmark, count = choices.length;
  const shown = ({ file, footX, footY, scale }) => ({ file, footX, footY, scale });
  const pic = {
    size: zone.rect.slice(2), at: zone.at, ground: zone.ground, patch: ask.patch,
    figures: by.figures(withLandmark(model.st, ask.patch, ringed)),
    badges: [], ring: null, label: null, plate: tag.landmarkPlate, marks: [shown(marks[at])], frame: markFrame(zone, marks[at]),
  };
  const texts = cardTexts(zone, [
    fill(words.head, { ground: by.ground }), fill(words.body, { count: Sg.offer.counts[count] ?? String(count) }),
  ], tag.landmarkBases);
  const where = fill(words.where, { name: words.names[ringed.id], place: at + 1, count });
  // a finger's box on each place a landmark would stand: the piece's own, at least a mibi's touch box, round it. Pieces that share one
  // tile are one spot: one box, the ringed piece's, and a tap there rings the next of them.
  const least = tag.landmarkTouch, box = (one) => {
    const wide = Math.max(Math.round(one.across), least), high = Math.max(Math.round(one.down), least);
    return [Math.round(one.footX - wide / 2), Math.round(one.footY - one.down / 2 - high / 2), wide, high];
  };
  const oneSpot = choices.every((one) => one.tile.join() === ringed.tile.join());
  const areas = oneSpot ? [{ id: "mark." + ((at + 1) % count), rect: box(marks[at]) }]
    : marks.map((one, index) => ({ id: "mark." + index, rect: box(one) }));
  // the spots not ringed show the offer's dashed outline, sized to their touch box (none where the pieces share one spot)
  if (!oneSpot) { pic.outlines = areas.filter((one) => one.id !== "mark." + at).map((one) => one.rect); pic.dash = tag.dash; }
  pic.light = landLight(model.light);
  const stage = req({ kind: "landview", id: `landview:${ask.patch}:${by.hash(JSON.stringify(pic))}`, ...pic });
  return { stage, texts, line: { ok: words.ok, back: words.notYet, subject: where, need: "" }, areas };
}

// The landmark picked on the patch `id`, as the picture is asked for it ([] when none).
export const shownMarks = (st, id, zone) => {
  const mark = landmarkOf(st, id);
  return mark ? [(({ file, footX, footY, scale }) => ({ file, footX, footY, scale }))(markFigure(id, zone, mark))] : [];
};
// The picked landmarks in the offer's drawn-back view: each at its patch's place (`places`: { id, x, y }) and the view's `scale`.
export function offerMarks(st, zone, places, scale) {
  return marksOf(st, zone).map((one) => {
    const place = places.find((at) => at.id === one.patch), to = (pixel, from, left) => left + Math.round((pixel - from) * scale);
    const footX = to(one.footX, zone.at[0], place.x), footY = to(one.footY, zone.at[1], place.y);
    return { file: one.file, scale: one.scale * scale, footX, footY };
  });
}

// The ask's view: the page, the foot, the readout and the touch boxes. `by`: req, head (the readout's words), and what landmarkAsk takes.
export function askView(view, model, spec, ask, by) {
  const asked = landmarkAsk(model, spec.regions.page.land, ask, by.req, by);
  const page = { name: "", origin: "", tag: "", stage: asked.stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] } };
  view.page = { ...page, scale: { texts: asked.texts } };
  view.line = asked.line;
  view.top = { readout: { text: by.head, mark: null } };
  view.areas = asked.areas;
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = 0;
  return view;
}
