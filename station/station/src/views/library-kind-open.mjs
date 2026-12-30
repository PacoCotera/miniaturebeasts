// A chapter opened for the kind (the accepted pictures 2 and 3): her chapter's set or scale screen for the Library's page, with the kind's adult master and no her. A set shows one card for each look,
// found cards solid and not found ones dashed and dimmed, your mibis' faces under the cards that show them and "seen from afar" in words under one the Companion saw; a scale shows the kind's pictured ends, the bar,
// your mibis' faces where each stands and the stretch the Companion saw as the board's dashed white. The `pagescale` picture is the whole page; the words are regions.page.texts. ui.open: { chapter, trait }.
import * as S from "../state.mjs";
import * as N from "../nursery.mjs";
import { shapeOf, scalePlace, scaleEnds, shapeModel } from "../trait-shapes.mjs";
import { roundOf, roundWindowOf, kindCardOf } from "../trait-crops.mjs";
import { closeOf, lensZoomOf, libraryHolds } from "../page.mjs";
import { keyToken } from "../looks.mjs";
import { faceOf, gapSay } from "./page-props.mjs";
import { measureRole } from "../../../ui/specs/measure.mjs";
import { spreadPins } from "./pin-spread.mjs";
import { fill, spell } from "./words.mjs";
import { req as collector, slot as slotOf } from "./requests.mjs";
import { pageWriter, viewProps } from "./library-page.mjs";
import { ladder } from "./library-props.mjs";

// A trait's line in the middle slot: the full words, or its Short form when the trait's name makes them too wide for it.
export const traitLine = (fit, Sg, word, values) => ladder(fit, [Sg[word], Sg[word + "Short"]], values);

const hexRGB = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// The chapter and trait opened, kept within the kind's chapters (a save that lost a trait opens the first).
function openedOf(kind) {
  const open = kind.ctx.ui.open, chapter = kind.shown.find((c) => c.id === open.chapter) ?? kind.shown[0];
  return { chapter, trait: chapter.traits.find((t) => t.id === open.trait) ?? chapter.traits[0] };
}
// The chapter's chips on the head, right to left from the right edge (as her page's), the opened trait lit.
// A chip is a finger's button (library.json l2.open.chip); each is a touch area `trait.<id>`, in face px.
function chips(kind, { chapter, trait }, tray, writer) {
  const H = kind.pods.regions.page.scale.head, button = kind.spec.l2.open.chip, [ox, oy] = kind.spec.l2.page.rect;
  const right = kind.spec.l2.open.chipRight, out = [], areas = [];
  let edge = right;
  for (let i = chapter.traits.length - 1; i >= 0; i--) {
    const t = chapter.traits[i], width = Math.round(H.chip.pad + t.name.length * H.chip.perChar), x = edge - width, top = tray + H.cy - button.h / 2, on = t.id === trait.id;
    out.unshift({ x, y: top, w: width, h: button.h, on, scale: shapeOf(kind.fr, t) === "scale" });
    areas.unshift({ id: `trait.${t.id}`, rect: [x + ox, top + oy, width, button.h] });
    writer.text(t.name, x + 34, top + button.base, on ? H.chip.onRole : H.chip.role); edge = x - button.gap;
  }
  return { chips: out, areas };
}
// The Companion's sight of a look or a stretch: the shelf row that names it (a found pod's words), for the place under a card and in the line.
const sightOf = (kind, trait, look) => N.shelfRows(kind.ctx.st).find((row) => row.kind !== "pair" && row.species === kind.sid && row.words.some((w) => w.trait === trait.id && (look == null || w.word === look)));
const placeOf = (row) => row.title.split(" · ")[1];

// The small faces of yours that show one look, centred under its card.
function kinUnder(kind, trait, index, centre, y) {
  const { fr, sid, mine, spec } = kind, K = spec.l2.open.set.kin, shown = mine.filter((mibi) => shapeModel(fr, trait, mibi.genome).looks[index]?.shows);
  const width = shown.length * K.d + Math.max(0, shown.length - 1) * K.gap;
  return shown.map((mibi, j) => ({ face: faceOf(sid, mibi, fr), her: false, x: Math.round(centre - width / 2 + j * (K.d + K.gap)), y: y + K.dy, d: K.d }));
}
// "seen from afar" and the place, in words under a look the Companion saw and none of yours shows.
function farWords(kind, trait, look, at, writer) {
  const far = sightOf(kind, trait, look); if (!far) return;
  const { O, centre, y, words } = at, width = O.card + 14;
  writer.centred(words, centre, y, "glass.quiet", width); writer.centred(placeOf(far), centre, y + O.far.lineDy, "glass.quiet", width);
}
// One card of a set: its picture (found: solid, not found: dashed and dimmed), its word, the faces under it and the words for a look seen from afar.
function cardOf(kind, set, { trait, look, index, found, top }, writer) {
  const { sid, spec, pods } = kind, O = spec.l2.open.set, x = O.x0 + Math.round((index * (O.x1 - O.x0 - O.card)) / Math.max(1, set.n - 1)), art = kindCardOf(sid, trait.id, look), centre = x + O.card / 2;
  // No picture, no frame.
  if (art?.master) set.cards.push({ x, y: top, s: O.card, rim: found ? "solid" : "dash", master: art.master, window: art.window, flip: !!art.flip, bright: found ? 1 : 0.62, pill: "" });
  writer.centred(look, centre, top + O.card + O.labelDy, found ? pods.regions.page.scale.set.label.role : pods.regions.page.scale.set.label.none, O.card + 14);
  const kin = kinUnder(kind, trait, index, centre, top + O.card); set.kin.push(...kin);
  if (!found && set.seen.includes(index)) farWords(kind, trait, look, { O, centre, y: top + O.card + (kin.length ? O.far.dyKin : O.far.dy), words: spec.l2.strings.open_.far }, writer);
}
// A set: one card a look.
function setScreen(kind, opened, tray, writer) {
  const { spec, pods } = kind, { chapter, trait } = opened, O = spec.l2.open.set, Z = pods.regions.page.scale, row = kind.board.flat.find((r) => r.id === trait.id) ?? null;
  const guided = kind.guide.chapters.find((c) => c.id === chapter.id).traits.find((t) => t.id === trait.id), looks = guided.possible;
  writer.text(fill(pods.strings.read.setKind, { Trait: trait.name, Art: S.art(kind.fr.species.name, true), n: spell(looks.length), kind: kind.fr.species.name }), Z.kind.x, tray + Z.kind.base, Z.kind.role);
  writer.text(fill(spec.l2.strings.open_.found, { n: guided.found.length, m: looks.length }), spec.l2.open.chipRight, tray + Z.kind.base, "glass.quiet", "r");
  const set = { cards: [], kin: [], pill: Z.set.pill, n: looks.length, seen: row?.seen ?? [] };
  looks.forEach((look, index) => cardOf(kind, set, { trait, look, index, found: guided.found.includes(look) || (row?.yours ?? []).includes(index), top: tray + O.top }, writer));
  return { set: { cards: set.cards, kin: set.kin, pill: set.pill }, sc: null, found: guided.found.length, of: looks.length };
}

// Where each of yours stands on the bar (a doing counts once it is known): every one has a pin,
// spread by a pin's width where two share a place (the same spreader as her page).
function pinsOf(kind, trait, geometry, writer) {
  const { fr, sid, mine, pods } = kind, { at, top } = geometry, P = pods.regions.page.scale.sc.pin;
  const unknown = (mibi) => trait.nature === "doing" && S.pageKnown(mibi, trait) < 1;
  const placed = mine.filter((mibi) => !unknown(mibi)).map((mibi) => ({ mibi, place: scalePlace(fr, trait, mibi.genome)?.shows }));
  const known = placed.filter((one) => one.place != null);
  const stands = spreadPins(known.map((one) => one.place));
  const pins = known.map(({ mibi }, i) => {
    writer.centred(S.cap(mibi.name ?? ""), at(stands[i]), top + P.top + P.name, P.role, P.w);
    return { x: at(stands[i]), top: top + P.top, face: faceOf(sid, mibi, fr), her: false };
  });
  return { stands, pins };
}
// The pictured ends (their words under the two outer ones) and the bar.
// An end with no picture draws no disc.
function barOf(kind, trait, geometry, writer) {
  const { sid, spec, pods } = kind, { at, top } = geometry, Z = pods.regions.page.scale, O = spec.l2.open.scale, ends = scaleEnds(trait).ends, round = roundOf(sid, trait.id) ?? [null, null, null];
  const ends3 = [0, 0.5, 1].map((place, i) => ({ cx: at(place), cy: top + Z.sc.anchor.d / 2, d: Z.sc.anchor.d, master: round[i], ...roundWindowOf(sid, trait.id, i) }));
  const picked = ends3.filter((end) => end.master);
  [0, 1].forEach((side) => writer.centred(ends[side], at(side), top + Z.sc.anchor.wordBase, Z.sc.anchor.role, 90));
  const B = Z.sc.bar, bar = { x0: O.x0, x1: O.x1, y: top + B.y, h: B.h, over: B.over, grad: (Z.grads[trait.id] ?? Z.grads.default).map(hexRGB), ticks: [0, 0.5, 1].map(at), tick: [top + B.tick[0], top + B.tick[1]] };
  return { ends: picked, bar };
}
// What the Companion saw of the scale from afar, said at the head's right edge.
function farLine(kind, trait, tray, writer) {
  const { spec, pods } = kind, far = sightOf(kind, trait, null), word = far?.words.find((w) => w.trait === trait.id)?.word; if (!word) return;
  writer.text(fill(spec.l2.strings.open_.scaleFar, { word, place: placeOf(far) }), spec.l2.open.chipRight, tray + pods.regions.page.scale.kind.base, "glass.quiet", "r");
}
// A scale: the pictured ends, the bar, your mibis where each stands, the seen stretch.
function scaleScreen(kind, opened, tray, writer) {
  const { spec, pods } = kind, { trait } = opened, O = spec.l2.open.scale, Z = pods.regions.page.scale, row = kind.board.flat.find((r) => r.id === trait.id) ?? null;
  const geometry = { at: (value) => Math.round(O.x0 + value * (O.x1 - O.x0)), top: tray + Z.sc.top };
  const kn = kind.fr.species.name, sp = scaleEnds(trait).ends;
  writer.text(fill(pods.strings.read.scaleKind, { Trait: trait.name, Art: S.art(kn, true), kind: kn, low: sp[0], high: sp[1] }), Z.kind.x, tray + Z.kind.base, Z.kind.role);
  const { ends, bar } = barOf(kind, trait, geometry, writer), { stands, pins } = pinsOf(kind, trait, geometry, writer), seen = row?.seen ?? [];
  const say = gapSay(stands, O.x1 - O.x0, pods.strings.read.scaleNone, Z.sc.say, measureRole(kind.metrics, kind.frame, Z.sc.say.role)); say?.lines.forEach((l, i) => writer.centred(l, geometry.at(say.mid), geometry.top + Z.sc.say.base + i * Z.sc.say.pitch, Z.sc.say.role, Z.sc.say.w));
  if (seen.length) farLine(kind, trait, tray, writer);
  return { set: null, sc: { ends, bar, rough: null, she: null, cop: null, link: null, pins, seen, legend: { dot: null, bar: null } }, found: stands.length, of: kind.mine.length };
}

// The opened chapter as props: the picture (the kind's close up with the ring on the chapter's place, the tray, the head, the cards or the bar) and its words; the one target is the chapter, a stepper.
export function openView(kind) {
  const { spec, pods, sid, fr } = kind, opened = openedOf(kind), { chapter, trait } = opened, O = spec.l2.open, Z = pods.regions.page.scale, H = Z.head;
  const writer = pageWriter(), requests = [], req = collector(requests, true), slot = slotOf(req, "its master (library.json)");
  const isSet = shapeOf(fr, trait) === "set", tray = isSet ? O.tray.set : O.tray.scale, [width, height] = spec.l2.page.rect.slice(2);
  writer.text(chapter.name, H.nameX, tray + H.nameBase, H.nameRole);
  const { chips: head, areas } = chips(kind, opened, tray, writer), screen = isSet ? setScreen(kind, opened, tray, writer) : scaleScreen(kind, opened, tray, writer);
  const [fx, fy] = closeOf(sid, chapter.id, trait.id), bodyH = Math.round((O.body.w * 312) / 304), left = Math.round(O.body.cx - fx * O.body.w), bodyTop = Math.max(tray - bodyH, Math.round(O.body.cy - fy * bodyH));
  const lensAt = { cx: left + Math.round(fx * O.body.w), cy: bodyTop + Math.round(fy * bodyH), d: O.lens.d, fx, fy };
  lensAt.zoomW = lensZoomOf(sid, trait.id, O.lens.zoomW);
  const lens = libraryHolds(sid, chapter.id, trait.id) ? lensAt : null;   // the tail is not in the Library's picture: no ring
  const petals = chapter.traits.map((t) => (t.id === trait.id ? "c" : "1")).join(",");
  const picture = { species: sid, size: [width, height], dusk: false, copies: false, body: { left, top: bodyTop, w: O.body.w }, lens, halves: null, tray: { top: tray, h: height - tray, fade: Z.tray.fade },
    ring: { cx: H.cx, cy: tray + H.cy, s: H.ring, chapter: chapter.id, petals }, chips: head, sc: screen.sc ?? { ends: [], bar: null, rough: null, she: null, cop: null, link: null, pins: [], legend: { dot: null, bar: null } }, set: screen.set ?? { cards: [], kin: [], pill: Z.set.pill } };
  const id = req({ kind: "pagescale", page: true, id: `pagescale:${sid}:${keyToken(JSON.stringify(picture))}`, ...picture });
  writer.box("open", "open", [0, 0, 0, 0]);
  const Sg = spec.l2.strings, subject = traitLine(kind.fit, Sg, isSet ? "found" : "scale", { Trait: trait.name, n: screen.found, m: screen.of });
  return { props: viewProps(spec, { id, writer, cur: "open", state: "open" }, slot), touch: { areas }, line: { ok: null, subject, back: fr.species.name, need: null },
    top: { readout: { text: fr.species.name, mark: slot(spec.l1.cell.mark.slice.replace("{SNN}", sid), spec.l1.cell.mark.rect.slice(2)) } }, requests, later: [] };
}
