// The hatch card as an overlay's props (hatchcard.json; picture 11 of the Station walk): she is in her capsule, whose she is, and where
// she landed on each scale against her parents. Props name *what*, never where: the signed capsule layers and her picture, the words,
// the places on each bar in ten- thousandths, the parents' faces; the face places everything from hatchcard.json. What is said comes
// from hatch-landing.mjs (the engine's own forecast and steps); the words are the spec's. Pure; runs in Node, tested there
// (tests/hatchcard-props.test.mjs); the shape is hatchcard.props.json.   model: { st, settings, mibi (the young, in her capsule) }
import * as S from "../state.mjs";
import { fill } from "./words.mjs";
import { req as requestsOf } from "./requests.mjs";
import { layers } from "./capsule-props.mjs";
import { relitJuvenile } from "./hatch-props.mjs";
import { roundFaceReq } from "./library-props.mjs";
import { landing } from "../hatch-landing.mjs";
import { coatColours } from "../coat-colours.mjs";
import { goalHatch } from "../goal-hatch.mjs";
import { gaveOf } from "../cassette-shelf.mjs";

const F4 = (value) => Math.round(value * 10000);
const join = (names) => names.join(" and ");

// Whose she is, in the words of the head's second line: both parents, one, or none.
export function ofWords(words, kind, parents) {
  if (parents.length >= 2) return fill(words.ofTwo, { kind, first: S.cap(parents[0]), second: S.cap(parents[1]) });
  return parents.length ? fill(words.ofOne, { kind, first: S.cap(parents[0]) }) : fill(words.ofNone, { kind });
}
// How she stands against her parents on one scale, in words (sideOf's answer): "like Tita", "redder than Tita", "between the two".
export function sideWords(words, side, ends) {
  if (!side) return "";
  if (side.kind === "like") return side.names.length > 1 ? words.likeBoth : fill(words.like, { names: S.cap(side.names[0]) });
  if (side.kind === "beyond") return fill(words.beyond, { end: words.compare[ends[side.end]] ?? ends[side.end], name: S.cap(side.name) });
  return words.between;
}
// Her markings against her parents': the look, and who shows the same or that no one does; nothing for a kind without markings.
export function markingsWords(words, markings, hasParents) {
  if (!markings.look) return "";
  if (markings.like.length) return fill(words.markingsLike, { look: markings.look, names: join(markings.like.map(S.cap)) });
  return fill(hasParents ? words.markingsNew : words.markings, { look: markings.look });
}

// The two colours a scale's track runs between, the trait's own (the coat colour of each end's look, coat-colours.mjs): the Tint's
// end looks at the cell's middle shade, the Shade's dark and light at the middle tint; null for a kind or a trait the table does
// not know (the bar then has a flat track).
export function trackColours(species, row) {
  const [low, high] = row.ends, tint = row.id === "body-hue", shade = row.id === "body-value";
  if (!tint && !shade) return null;
  const pair = tint ? [coatColours(species, low), coatColours(species, high)]
    : [coatColours(species, "between", low), coatColours(species, "between", high)];
  return pair.every(Boolean) ? pair.map((colours) => colours[0]) : null;
}

// The goal's line on the card (pictures 5 and 5b): her mark and words when she wears it, else the miss (and that she carries
// it); nothing with no goal. lookWords: strings.goal.look of pods.json ("the {look}"), the one place the look's article lives.
export function goalLine(words, hatch, lookWords, kind) {
  if (!hatch) return { text: "", mark: "" };
  const look = fill(lookWords, { look: hatch.look }), goal = words.goal;
  if (hatch.worn) return { text: fill(hatch.first ? goal.wearsFirst : goal.wears, { look, kind }), mark: GOAL_MARK };
  return { text: fill(hatch.carries ? goal.missCarries : goal.miss, { look }), mark: "" };
}
const GOAL_MARK = "goal-mark-20";
// The goal region of the card's props: the line, and the mark's picture asked for when she wears the look.
function goalOn(model, spec, kind, request) {
  const goal = goalLine(spec.strings, goalHatch(model.st, model.mibi), model.goalLook, kind);
  if (!goal.mark) return goal;
  const size = spec.regions.goal.markRect.slice(2);
  request({ kind: "slot", id: goal.mark, master: goal.mark, size, until: "the breeding goal's signed mark" });
  return goal;
}

// The cassette's line (picture 8a): what the cassette gave her, from her own record; "" for a young grown without one.
export function cassetteLine(words, mibi) {
  const gave = gaveOf(mibi); if (!gave) return "";
  const list = gave.looks.map((look, i) => fill(i ? words.cassette.next : words.cassette.first, { look: look.name })).join(", ");
  return fill(words.cassette.line, { Name: gave.name, words: list });
}

export function hatchcardBuild(model, spec) {
  const { st, settings, mibi } = model, words = spec.strings, LAY = spec.regions, requests = [], request = requestsOf(requests);
  const card = landing(st, mibi), size = LAY.capsule.rect.slice(2);
  const layer = layers(request, size, ["interior-day", "shell", "door-open"]);
  const interior = { id: layer["interior-day"], size, at: LAY.capsule.rect.slice(0, 2) };
  // the face the Library draws for a mibi, at the card's size
  const faceOfParent = (parent) => request(roundFaceReq(st, settings, parent, S.speciesOf(parent), LAY.rows.face.d));
  const bar = LAY.rows.bar, species = S.speciesOf(mibi);
  const trackOf = (row) => {
    const colours = trackColours(species, row); if (!colours) return "";
    const [from, to] = colours, dim = bar.track.dim;
    const id = `scalebar:${from.slice(1)}-${to.slice(1)}:${Math.round(dim * 100)}:r${bar.radius}:${bar.w}x${bar.h}`;
    return request({ kind: "scalebar", id, size: [bar.w, bar.h], radius: bar.radius, from, to, dim, ground: bar.track.ground });
  };
  const rows = card.rows.map((row) => ({
    name: row.name, ends: row.ends, steps: row.steps.map(F4), her: F4(row.her), track: trackOf(row),
    band: row.band ? row.band.map(F4) : null,
    parents: row.parents.map((parent, i) => ({ face: faceOfParent(card.known[i]), name: S.cap(parent.name), at: F4(parent.at) })),
    side: sideWords(words, row.side, row.ends),
  }));
  const regions = {
    capsule: { interior: layer["interior-day"], shell: layer.shell, door: layer["door-open"],
      juvenile: relitJuvenile(request, st, mibi, settings,
      { height: LAY.capsule.juvenileHeight, foot: LAY.capsule.foot, light: "day", interior }) },
    head: words.head, sub: ofWords(words, card.kind, card.parents), landHead: words.landHead, rows,
    markings: markingsWords(
      words, card.markings, card.parents.length > 0
    ), cassette: cassetteLine(words, mibi), foot: words.foot, goal: goalOn(model, spec, card.kind, request),
  };
  const overlay = { id: "hatchcard", state: "card", regions, focus: { cur: "card.name", targets: [{ id: "card.name", enabled: true }] } };
  return { overlay, line: { ok: words.name, subject: fill(words.subject, { kind: card.kind }), back: words.stays, need: null }, requests };
}
