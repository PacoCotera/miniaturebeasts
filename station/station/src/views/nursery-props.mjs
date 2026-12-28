// The nursery and a pod's page as props (station step 5; the accepted walk-4 pictures 9a, 9b and 10). Pure selectors from the save and the Pods UI to the props of the face's `page` state (pods.json regions.page.nursery and
// regions.page.podpage): the stage as ONE picture (nursery-pictures.mjs) and the words over it (`page.scale.texts`, the list her chapters use), placed from the spec. Props name what is drawn, never where the face draws it.
//   ui.pods: view "nursery" | "pod"; ring { z: "caps" | "shelf", i }; order ("newest" | "parents"); first (the first row on screen); podKey (the row a pod's page is opened on); act ("grow" | "letgo"); askGo; from (the screen the nursery was entered from)
import * as S from "../state.mjs";
import * as N from "../nursery.mjs";
import { shelfRowsBy, goalReach } from "../goal-rows.mjs";
import { goalRowOf, orderWord } from "./goal-row-view.mjs";
import { frameOf } from "../genome.mjs";
import { faceOf } from "./page-props.mjs";
import { fill } from "./words.mjs";
import { markingChoices } from "../pairing-model.mjs";
import { landView, looksOf } from "./land-props.mjs";
import { coatOf, coatMaster, placedAt } from "../stands.mjs";
import { arrivalView } from "./arrival-props.mjs";
import { newTagOf } from "./new-tag.mjs";
import { wordText, byShelfOrder } from "../look-words.mjs";
import { measureRole } from "../../../ui/specs/measure.mjs";
import { dims, slots, firstFor } from "../shelf-layout.mjs";
import { cassetteRows, leanModel } from "../cassette-shelf.mjs";
import { podOfRow, rowRefusal, essenceOf } from "../cassette-use.mjs";
import { lineWidth, carryWords, costWords, slotWords, slotPic, caseIcon, carriedBlocks, ownWords } from "./cassette-props.mjs";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16).padStart(8, "0"); };
export const podId = (req, sp) => req({ kind: "pod", id: `pod:${sp}:s:144x176`, species: sp, state: "sealed", size: [144, 176] });
const placeOf = (g) => S.PLACE_WORD[g] ?? "wild";
// The width of words in a role: the face's own metrics when the host has them, else seven px and a half a letter.
export const measurer = (model, role) => (model?.metrics && model?.frameSpec
  ? measureRole(model.metrics, model.frameSpec, role) : (line) => line.length * 7.6);
// A row's looks as the screens say them; a look whose part has no plain noun yet says nothing and is left out.
const named = (row) => row.words.map((look) => ({ ...look, word: wordText(row.species, look) })).filter((look) => look.word);
// The looks a row's line says before the pod picture: whole looks only, in the shelf's order (eyes, signature, coat, then the kind's own).
// A pair's line takes all of its new looks; a look that does not fit whole is skipped and the next is tried (a look is never cut).
function fitLooks(row, lead, fits) {
  const kept = [];
  for (const look of byShelfOrder(row.kind === "pair" ? named({ species: row.species, words: row.news ?? [] }) : named(row))) {
    if (fits(fill(lead, { words: words([...kept, look]) }))) kept.push(look);
  }
  return kept;
}
export const words = (ws) => ws.map((w) => w.word).join(", ");

// where the ring stands: on the shelf's first row when there is a shelf (n rows:
// the pods, then the cassettes), else on the first capsule; kept inside what exists
// A line of words to set: where it stands, its role and alignment, and the width it wraps in (none: one line).
const textIn = (texts) => (words, x, base, role, align, width) => {
  if (words) texts.push({ text: words, x: Math.round(x), ...(width ? { w: width } : {}), base: Math.round(base), role, align });
};
const ringAt = (zone, index) => ({ z: zone, i: index });
// `ready`: the first capsule ready to hatch (S.readyCapsule, -1 for none); with no ring kept the ring starts on it
// `rowsN`: the pod rows; the order chip is a stop only with two or more of them.
export function ringOf(st, ui, n, ready = -1, rowsN = n) {
  const at = ui.ring ?? (ready >= 0 ? ringAt("caps", ready) : ringAt(n ? "shelf" : "caps", 0));
  if (at.z === "chip") return rowsN > 1 ? ringAt("chip", 0) : ringAt("shelf", 0);
  if (at.z === "shelf" && !n) return ringAt("caps", 0);
  return at.z === "shelf" ? ringAt("shelf", clamp(at.i, 0, n - 1)) : ringAt("caps", clamp(at.i, 0, S.CAPSULES - 1));
}
// what ✓ does under the ring: "shelve" (the arrival), "look" (a shelf row opens its pod), "hatch" (a ready capsule), "" (nothing)
export function okOf(st, ring, caps, arrival = null, pods = false) {
  if (arrival) return "shelve";
  if (ring.z === "chip") return "";
  const state = caps[ring.i]?.state;
  return ring.z === "shelf" ? "look" : state === "ready" ? "hatch" : state === "free" && pods ? "choose" : "";
}

// The pill over a row that brings a look new to you names the first of them (new-to-you.mjs nameFirst) when it fits whole in the
// pill's room ("saddle coat +3"); else it counts them ("4 new looks"); a look with no plain word yet is not counted (new-tag.mjs).
function newLooksOf(row) {
  const said = (row.news ?? []).map((look) => wordText(row.species, look)).filter(Boolean);
  return { first: said[0] ?? "", count: said.length };
}
export const newTag = (Sg, Sh, row, measure) => {
  const { first, count } = newLooksOf(row);
  return newTagOf(Sg, Sh.tag, first, count, measure);
};
export function rowGeometry(req, spec, Z, row, k, y, ring, fr, measure) {
  const Sh = Z.shelf, P = Sh.pods, pods = [];
  const tag = row.isNew
    ? ((t) => [Sh.tag.right - t.width, y + Sh.tag.dy, t.width, Sh.tag.h])(newTag(spec.strings.nursery, Sh, row, measure))
    : null;
  // A row with its pill draws only the pods that end left of the pill, a pod gap clear of it (at least one pod).
  const room = tag ? Math.max(1, Math.floor((tag[0] - P.x) / P.pitch)) : P.max;
  const n = Math.min(P.max, row.count, room);
  for (let j = 0; j < n; j++) pods.push({ id: podId(req, row.species), x: P.x + j * P.pitch, w: P.w, foot: y + P.foot });
  const faces = row.parents.map((q, j) => { const m = S.mibiById(fr.st, q.id); return m ? { id: faceOf(S.speciesOf(m), m, frameOf(S.speciesOf(m))), x: Sh.faces.x + j * (Sh.faces.d + Sh.faces.gap), y: y + 4, d: Sh.faces.d } : null; }).filter(Boolean);
  return { x: Sh.x, y, w: Sh.w, h: Sh.h, radius: Sh.radius, ringBorder: Sh.ring.border, ring: ring.z === "shelf" && ring.i === k, wood: [Sh.wood.x, y + Sh.wood.y, Sh.wood.w], pods, faces, tag };
}

const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const placesWord = (places) => {
  const words = places.map((place) => "the " + placeOf(place));
  return words.length > 1 ? words.slice(0, -1).join(", ") + " and " + words.at(-1) : words[0] ?? "the wild";
};
// The arrival's head, picture 8: "from the pond edge, with two pods"; what else came is the strip at the top right (arrival-props.mjs).
const arrivalHead = (Sg, arrival) => {
  const pods = arrival.count === 1 ? Sg.homeOne : Sg.podN.replace("{n}", NUMBER_WORDS[arrival.count] ?? arrival.count);
  return fill(Sg.homeFrom, { where: placesWord(arrival.places), pods });
};

// The pill: what is on the shelf and what grows. It is as wide as its words and ends at the page's right edge: with all three counts the
// long words would run into the title, so the pods are then counted in the short words.
function shelfPill(st, sum, Z, Sg) {
  const pillOf = (short) => {
    const words = short ? { none: Sg.podsNoneShort, one: Sg.podsOneShort, many: Sg.podsShort } : { none: Sg.podsNone, one: Sg.podsOne, many: Sg.pods };
    const shelf = st.tray.length, onShelf = [words.none, words.one][shelf] ?? fill(words.many, { count: shelf });
    const text = [onShelf, sum.growing && fill(Sg.growing, { n: sum.growing }), sum.ready && fill(Sg.ready, { n: sum.ready })].filter(Boolean).join(" · ");
    return { text, w: Math.round(text.length * Z.chars.M18) + 2 * Z.chars.padX };
  };
  const long = pillOf(false);
  return long.w <= Z.pill.rect[2] ? long : pillOf(true);
}

// The shelf's count: its words over the page, plain (it is a reading, not a button).
function shelfCount(st, sum, Z, Sg, text) {
  const { text: words, w } = shelfPill(st, sum, Z, Sg);
  text(words, Z.pill.rect[0] + Z.pill.rect[2] - w, Z.pill.baseline, Z.pill.role, "c", w);
}

// The young who waits in her capsule: her kind's signed young stand in her own coat, on the floor where a pod would stand,
// or her face when the kind has no such stand.
function youngStand(st, id, capsules) {
  const mb = S.mibiById(st, id); if (!mb) return null;
  const sp = S.speciesOf(mb), fr = frameOf(sp);
  const coat = coatMaster(`mibi-juvenile-${sp}-96x88`, sp, coatOf(sp, looksOf(fr, mb))), disc = !placedAt(coat, 96, 88);
  return { id: disc ? faceOf(sp, mb, fr) : coat, disc, x: capsules.pod.cx - 48, y: capsules.pod.foot - 88, w: 96, h: 88 };
}

// What a finger presses on the shelf page (props frame.touch.areas, pods-props.mjs): the order chip, the capsules, the rows in view
// and the shelf as a whole (a drag on it scrolls, down to the foot line).
function nurseryAreas(zone, rowPics, chip, bottom) {
  const shelf = zone.shelf, capsules = zone.capsules, areas = [];
  if (chip) areas.push({ id: "order", rect: chip });
  const capsuleHeight = capsules.badge.dy + capsules.badge.h;   // the capsule and the label under it
  capsules.xs.forEach((left, index) => areas.push({ id: `cap.${index}`, rect: [left, capsules.y, capsules.w, capsuleHeight] }));
  rowPics.forEach((row) => areas.push({ id: `row.${row.k}`, rect: [row.x, row.y, row.w, row.h], scroll: true }));
  areas.push({ id: "shelf", rect: [shelf.x, shelf.top, shelf.w, bottom - 8 - shelf.top], scroll: true });
  return areas;
}

// What a finger presses on the arrival: each pod in the row, at least a finger high; the card's bars and cards are readings.
function arrivalAreas(arrival, stands, zone) {
  const width = zone.arrival.pods.w, height = Math.max(48, Math.round((width * 176) / 144));
  return stands.map((stand, at) => ({ id: `pod.${arrival.first + at}`, rect: [stand.left, stand.foot - height, stand.width, height] }));
}

// The mark under a capsule's minutes (picture 7): the small cassette and whose it was; and the small cassette in the glass.
function capsuleMark(held, x, Z, text) {
  const cap = Z.capsules, mk = cap.mark, ci = Z.shelf.cassettes.icon, name = S.cap(held.name);
  const wide = Math.max(mk.minW, 2 * mk.padX + mk.icon.d + mk.gap + Math.round(lineWidth(name)));
  const left = x + Math.round((cap.w - wide) / 2), top = cap.y + mk.dy;
  text(name, left + mk.padX + mk.icon.d + mk.gap, top + mk.baseline, mk.role, "l");
  return {
    rect: [left, top, wide, mk.h], icon: caseIcon(ci, held.rare === true),
    iconAt: [left + mk.padX, top + Math.round((mk.h - mk.icon.d) / 2), mk.icon.d, mk.icon.radius],
    glass: [x + mk.glass.dx, cap.y + mk.glass.dy, mk.glass.d, mk.glass.radius]
  };
}
// The title of a pod row: the pair's parents, the line it comes from, the name it carries, or where it was found.
function rowTitle(row, Sg) {
  const kind = frameOf(row.species)?.species.name ?? "";
  return row.kind === "pair" ? row.parents.map((q) => S.cap(q.name)).join(" + ") : row.kind === "line" ? fill(Sg.lineOf, { name: S.cap(row.of ?? "a returned mibi") }) : row.nm ? fill(Sg.namedPod, { name: S.cap(row.nm) }) : fill(Sg.fromWild, { Kind: S.cap(kind), place: S.placeAt(row.place) });
}
// What a row knows, in a line that ends before the pod picture (`room` wide; station step 8-5; the "seen from afar" rows too).
function knownLine(row, Sg, room, measure) {
  const pair = row.kind === "pair", fits = (line) => measure(line) <= room;
  const ws = words(fitLooks(row, pair ? Sg.canLand : Sg.seen, fits));
  if (!pair) return ws ? fill(Sg.seen, { words: ws }) : row.words.length ? "" : Sg.seenNone;
  if (ws) return fill(Sg.canLand, { words: ws });
  return !row.land ? "" : [Sg.canLandNear, Sg.canLandNearShort].find(fits) ?? "";
}
// With a cassette in hand a row is marked: dimmed when it cannot take it, lit when it can.
const handState = (hand, dimmed, Hd) => ({ mark: hand ? (dimmed ? "dim" : "take") : null, dim: dimmed ? Hd.dim : 0 });
// One pod row of the shelf: its frame, faces and pods (rowGeometry) and the words it says. scene: what the nursery view holds.
function shelfRowPic(slot, row, scene) {
  const { st, spec, req, Z, Sg, Sh, ring, hand, Hd, text, measure } = scene;
  const k = slot.index,
    g = rowGeometry(req, spec, Z, row, k, slot.y, ring, { st }, measure.tag),
    y = g.y,
    fx = g.faces.length ? Sh.faces.x + g.faces.length * (Sh.faces.d + Sh.faces.gap) + 2 : Sh.title.x;
  const title = rowTitle(row, Sg);
  // "dimmed": this pod cannot take the cassette in hand
  const dimmed = hand && rowRefusal(st, row, hand.row);
  Object.assign(g, handState(hand, dimmed, Hd));
  text(title, fx, y + Sh.title.baseline, dimmed ? Hd.dimRole : Sh.title.role, "l");
  const line = knownLine(row, Sg, Sh.pods.x - fx - 2, measure.known);
  const role = dimmed ? Hd.dimRole : row.kind === "pair" ? Sh.known.greenRole : Sh.known.role;
  text(line, g.faces.length ? fx : Sh.known.x, y + Sh.known.baseline, role, "l");
  const goal = goalRowOf(st, spec, row, y, row.count === 1 ? Sg.pod1 : fill(Sg.podN, { n: row.count }));
  g.goal = goal.mark; text(goal.count, Sh.count.right, y + Sh.count.baseline, Sh.count.role, "r");
  if (g.tag) text(newTag(Sg, Sh, row, measure.tag).text, g.tag[0], y + Sh.tag.baseline + Sh.tag.dy, Sh.tag.role, "c", g.tag[2]);
  return { k, ...g };
}
// One row of the Cassettes block: its heading when it is the first, the owner, what it carries, where it lay.
function cassetteRowPic(slot, row, scene) {
  const { Sh, ring, hand, Hd, text } = scene, Cs = Sh.cassettes, Sc = scene.spec.strings.cassette;
  const y = slot.y;
  if (slot.head) {
    text(Sc.shelfHead, Cs.head.x, y - Cs.head.h + Cs.head.baseline, Cs.head.role, "l");
    text(Sc.shelfNote, Cs.head.noteX, y - Cs.head.h + Cs.head.baseline, Cs.head.noteRole, "l");
  }
  const held = hand?.id === row.id;
  text(fill(Sc.rowName, { Name: row.owner }), Cs.title.x, y + Cs.title.baseline, hand ? Hd.dimRole : Cs.title.role, "l");
  text(fill(Sc.carries, { words: row.carries }), Cs.carries.x, y + Cs.carries.baseline, hand ? Hd.dimRole : Cs.carries.role, "l");
  if (held) text(Sc.hand.inHand, Cs.from.right, y + Cs.from.baseline, Hd.inHandRole, "r");
  else text(fill(Sc.rowKind, { Kind: row.kind_name, from: row.place ? fill(Sc.rowFrom, { place: row.place }) : "" }), Cs.from.right, y + Cs.from.baseline, Cs.from.role, "r");
  return {
    k: slot.index, x: Sh.x, y, w: Sh.w, h: Sh.h, radius: Sh.radius, ringBorder: Sh.ring.border, ring: ring.z === "shelf" && ring.i === slot.index,
    dim: hand ? Hd.dim : 0,
    icon: { ...caseIcon(Cs.icon, row.rare), d: Cs.icon.d, radius: Cs.icon.radius, x: Cs.icon.x, y: y + Cs.icon.dy }
  };
}
// The words on a capsule's badge.
function capsuleWord(capsule, st, Sg) {
  if (capsule.state === "ready") return Sg.readyToHatch;
  if (capsule.state === "growing") return fill(Sg.minLeft, { n: Math.max(1, capsule.left) });
  if (capsule.state === "young") return fill(Sg.toMove, { name: S.cap(S.mibiById(st, capsule.mibi)?.name ?? "") });
  return Sg.free;
}
// The badge of a capsule: where it stands, its words' width, and the role they are set in.
function capsuleBadge(capsule, word, x, zone) {
  const cfg = zone.capsules, ready = capsule.state === "ready";
  const bw = Math.max(cfg.badge.minW, Math.round(word.length * (ready ? zone.chars.M18 : zone.chars.R15)) + 2 * cfg.badge.padX);
  const role = ready ? cfg.badge.readyRole : cfg.badge.role;
  return { bw, bx: x + Math.round((cfg.w - bw) / 2), by: cfg.y + cfg.badge.dy, role, tag: ready ? "ready" : "" };
}
// What stands in a capsule: the pod it grows (not a young one) or the young one waiting.
function capsuleStand(capsule, pod, st, cfg) {
  const young = capsule.state === "young";
  return {
    pod: pod && !young ? { id: pod, w: cfg.pod.w, cx: cfg.pod.cx, foot: cfg.pod.foot } : null,
    young: young ? youngStand(st, capsule.mibi, cfg) : null
  };
}
// One capsule: its state (ready to hatch, growing with its time left, a young waiting), its badge,
// and the cassette mark when it grew with one.
function capsulePic(capsule, i, scene) {
  const { st, req, Sg, ring, arrival, text } = scene, zone = scene.Z, cfg = zone.capsules, pad = cfg.ring.pad;
  const x = cfg.xs[i], word = capsuleWord(capsule, st, Sg), pod = capsule.species ? podId(req, capsule.species) : null;
  const badge = capsuleBadge(capsule, word, x, zone);
  text(word, badge.bx, badge.by + cfg.badge.baseline, badge.role, "c", badge.bw);
  // a capsule grown with a cassette (picture 7): the mark under the minutes (the small
  // cassette and whose it was) and the small cassette in the glass; readings, nothing presses
  const held = !arrival && (capsule.state === "growing" || capsule.state === "ready") ? capsule.cassette : null;
  const mark = held ? capsuleMark(held, x, zone, text) : null, on = !arrival && ring.z === "caps" && ring.i === i;
  return {
    x, y: cfg.y, w: cfg.w, h: cfg.h, layers: cfg.layers, state: capsule.state, ...(mark ? { mark } : {}),
    progress: Math.round(capsule.progress * 1000) / 1000, bar: [cfg.bar.x0, cfg.bar.x1], ...capsuleStand(capsule, pod, st, cfg),
    ring: on ? [x - pad, cfg.y - pad, cfg.w + 2 * pad, cfg.h + 2 * pad, cfg.ring.radius] : null,
    badge: [badge.bx, badge.by, badge.bw, cfg.badge.h, badge.tag]
  };
}
// The foot of the nursery: ✓'s word (with a cassette in hand it puts it in a pod), the way back, and the blue key's cue.
function nurseryLine(foot, Sg, spec) {
  const { hand, ok, from, blue } = foot, Sc = spec.strings.cassette;
  return {
    ok: hand ? Sc.hand.ok : ({ choose: Sc.choose, hatch: Sg.hatch, shelve: Sg.toShelf, look: Sg.lookCloser })[ok] ?? null,
    back: hand ? Sc.hand.back : from, subject: hand ? fill(Sc.hand.subject, { Name: hand.owner }) : "", need: "",
    ...(blue && !hand ? { keys: [{ room: "research", word: Sg.holds.title }] } : {})
  };
}
// The nursery. view: the pods view being built; m: { st, settings, ui, now, frameSpec }; spec: pods.json; req: the request collector.
export function nurseryView(view, m, spec, req) {
  const { st, settings, ui } = m, now = m.now || Date.now(), Z = spec.regions.page.nursery, Sg = spec.strings.nursery, texts = [], order = ui.order ?? "newest";
  const arrival = ui.arrival,
    rows = arrival ? [] : shelfRowsBy(st, order, N.shownKeys(ui)),
    cass = arrival || ui.only ? [] : cassetteRows(st),
    caps = N.capsulesOf(st, settings, now),
    sum = N.summary(st, settings, now);
  // the arrival shows its pods and a card, not the shelf's rows
  // the cassette in hand (picture 4b): the pods that take it are marked, the rest dimmed
  const hand = ui.hand && !arrival ? cass.find((each) => each.id === ui.hand) ?? null : null, Hd = Z.shelf.cassettes.hand;
  const ring = ringOf(st, ui, rows.length + cass.length, S.readyCapsule(st, settings, now), rows.length), D = dims(Z.shelf, rows.length, cass.length);
  const first = firstFor(D, ring, ui.first), inView = slots(D, first);
  const text = textIn(texts), Sh = Z.shelf;
  const measure = { tag: measurer(m, Sh.tag.role), known: measurer(m, Sh.known.role) };
  const scene = { st, spec, req, Z, Sg, Sh, ring, hand, Hd, text, arrival, measure };
  const from = ui.only ? Sg.holds.crumb : ui.from && m.frameSpec?.strings?.titles?.[ui.from === "home" ? "vivarium" : ui.from] ? m.frameSpec.strings.titles[ui.from === "home" ? "vivarium" : ui.from] : Sg.crumbHome;   // after "Show the pods" ← returns to the board
  text(arrival ? Sg.homeAgain : Sg.title, Z.title.x, Z.title.baseline, Z.title.role, "l");
  // where from, and with how many pods; the way back is the foot's
  if (arrival) text(arrivalHead(Sg, arrival), Z.crumb.x, Z.crumb.baseline, Z.crumb.role, "l");
  const arriving = arrival && arrivalView(st, arrival, Z, Sg, { text, podId: (sp) => podId(req, sp), also: spec.strings.podpage.also });
  if (!arrival) shelfCount(st, sum, Z, Sg, text);
  // the capsules and their three states: ready to hatch, growing with its time left, a young waiting
  const C = Z.capsules, capPics = caps.map((c, i) => capsulePic(c, i, scene));
  // the shelf: a head line (or the one line that says three young wait), then the rows in view
  if (sum.allYoung && !arrival) text(Sg.allYoung, Sh.line.x, Sh.line.baseline, Sh.line.role, "l");
  else if (!arrival) { text(Sg.onShelf, Sh.head.x, Sh.head.baseline, Sh.head.role, "l"); text(ui.only ? fill(Sg.holds.only, { trait: ui.only.name.toLowerCase() }) : Sg.keep, Sh.head.noteX, Sh.head.baseline, Sh.head.noteRole, "l"); }
  if (!rows.length && !cass.length && !arrival) text(Sg.empty, Sh.empty.x, Sh.empty.baseline, Sh.empty.role, "l");
  const shown = inView.filter((slot) => slot.index < rows.length);
  const rowPics = shown.map((slot) => shelfRowPic(slot, rows[slot.index], scene));
  // the Cassettes block under the pod rows: its heading, then a row a cassette (one list with the pods: the ring's index walks on)
  const below = inView.filter((slot) => slot.index >= rows.length);
  const cassPics = below.map((slot) => cassetteRowPic(slot, cass[slot.index - rows.length], scene));
  // the order: a chip 48 tall, the pad's sign and its word, at the head's right (the pad moves it)
  const headOrder = Sh.head.order, ordered = rows.length > 1, word = orderWord(st, Sg, order);
  const chipW = headOrder.padX + headOrder.pad + headOrder.gap + Math.round(word.length * Z.chars.M18) + headOrder.endPad, chip = ordered ? [headOrder.right - chipW, headOrder.y, chipW, headOrder.h] : null;
  if (chip) text(word, chip[0] + headOrder.padX + headOrder.pad + headOrder.gap, Sh.head.baseline, Sh.head.orderRole, "l");
  const orderPad = chip ? [chip[0] + headOrder.padX, chip[1] + (headOrder.h - headOrder.pad) / 2, headOrder.pad, headOrder.pad] : null, pad = arrival ? arriving.pad : orderPad;
  // the foot is the rooms' own: ✓'s word, the blue key's cue (whenever the shelf has a row), the way back
  const ok = okOf(st, ring, caps, arrival, rows.length > 0), blue = rows.length || arrival, wide = spec.regions.page.wide;
  const arrivalPic = arriving && { strip: arriving.strip, pods: arriving.pods, ring: arriving.ring, scale: arriving.scale, fresh: arriving.fresh, goal: arriving.goal, cards: arriving.cards };
  const pic = {
    size: wide.rect.slice(2), left: Z.left, panel: Z.panel, caps: capPics, rows: rowPics, cassettes: cassPics, arrival: arrivalPic || null,
    chip, chipRing: !!chip && ring.z === "chip", keys: { pad }, ringBorder: C.ring.border
  };
  const stage = req({ kind: "nursery", id: `nursery:${hash(JSON.stringify(pic))}`, ...pic });
  view.page = { name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] }, scale: { texts } };
  view.line = nurseryLine({ hand, ok, from, blue }, Sg, spec);
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = first;
  view.nursery = { rows, cassettes: cass, caps, ring, first, ok, blue: !!blue, hand };
  view.areas = arrival ? arrivalAreas(arrival, arriving.pods, Z) : nurseryAreas(Z, [...rowPics, ...cassPics], chip, wide.rect[3]);
  return view;
}

// The page's look words for one stretch, broken into lines that fit the column at its right (the first stretch says
// "near what their parents show" when the green brings nothing new to say).
function wordLines(spec, column, row, stretch, first) {
  const mine = row.words.filter((look) => look.trait === S.COAT_TRAITS[stretch]).map((look) => look.word).join(", ");
  const said = mine || (first && !row.words.length ? spec.strings.podpage.landNear : "");
  const lines = [];
  for (const word of said.split(" ").filter(Boolean)) {
    const last = lines.at(-1);
    const joined = last === undefined ? word : last + " " + word;
    if (last !== undefined && joined.length * column.perChar <= column.w) lines[lines.length - 1] = joined; else lines.push(word);
  }
  return lines;
}
// The new looks the stretches and cards do not show (leg length, iris), by the board strip's names and in the row's order, as many as fit the line whole.
const COAT_LOOKS = [...Object.values(S.COAT_TRAITS), "markings"];
function alsoLine(spec, page, row) {
  const names = named(row).filter((look) => !COAT_LOOKS.includes(look.trait)).map((look) => look.word);
  let said = names.length;
  const line = (n) => fill(spec.strings.podpage.also, { words: names.slice(0, n).join(", ") });
  while (said > 0 && line(said).length * page.also.perChar > page.also.w) said--;
  return said ? line(said) : "";
}
// A pair pod's page says what its parents say: the head, then the green when the pod kept two parents to read.
// `lean` (a cassette in the pod, leanModel): the green of the looks it carries is where her young land with its copy in place of one parent's.
function pairKnown(st, spec, row, { page, text, lean = null }) {
  text(spec.strings.podpage.landHead, page.head.x, page.head.baseline, page.head.role, "l");
  const alsoAt = lean ? page.own.also + lean.lines.length * page.own.lineGap : page.also.baseline;
  text(alsoLine(spec, page, row), page.also.x, alsoAt, page.also.role, "l");
  return row.land && row.kept ? podGreen(st, spec, row, { page, text, lean }) : { bars: [], cards: [] };
}
// A pair pod's green on its page: the pairing screen's own drawer (views/land-props.mjs) over the two parents the pod kept, the
// page's look words at the right of each stretch and the ends of the stretch under it. -> { bars, cards }
function podGreen(st, spec, row, { page, text, lean }) {
  const parents = row.kept, bar = page.land.bar, column = page.words, Sg = spec.strings.pairing;
  const ends = (stretch) => {
    const [from, to] = Sg[stretch.label + "Ends"].split(" to "), base = stretch.cy + page.ends.dy;
    text(from, bar.x, base, page.ends.role, "l"); text(to, bar.x + bar.w, base, page.ends.role, "r");
    const lines = wordLines(spec, column, row, stretch.label, stretch === bar.rows[0]);
    const top = stretch.cy + column.dy - ((lines.length - 1) * column.pitch) / 2;
    lines.forEach((tx, i) => text(tx, column.x, top + i * column.pitch, column.role, "l"));
  };
  const land = S.coatLand(row.land), markings = markingChoices(st, parents[0], parents[1]);
  const cassette = Object.fromEntries((lean?.looks ?? []).filter((look) => look.scale).map((look) => [
    Object.keys(S.COAT_TRAITS).find((name) => S.COAT_TRAITS[name] === look.trait.id), { blue: look.blue, green: look.green }
  ]).filter(([name]) => name));
  return landView({ Ld: page.land, Sg, text, parents, sp: S.speciesOf(parents[0]), land, markings, ends, cassette });
}

// The names of a pair pod's parents, plain (a reading, not a button): a face at each end (a parent with no living mibi has none).
function pairPill(st, Z, Sg, row, text) {
  const faces = [], pr = Z.pill.rect;
  const label = fill(Sg.pill, { a: S.cap(row.parents[0]?.name ?? ""), b: S.cap(row.parents[1]?.name ?? "") }), fd = Z.pill.face, edge = (pr[3] - fd) / 2, pw = Math.round(label.length * 9.2) + 2 * fd + 5 * edge, pill = [pr[0] + pr[2] - pw, pr[1], pw, pr[3], Z.pill.radius];
  row.parents.forEach((q, j) => { const mb = S.mibiById(st, q.id); if (mb) faces.push({ id: faceOf(S.speciesOf(mb), mb, frameOf(S.speciesOf(mb))), x: j ? pill[0] + pw - fd - edge : pill[0] + edge, y: pill[1] + edge, d: fd, parent: q.id }); });
  text(label, pill[0] + edge + fd, Z.pill.baseline, Z.pill.role, "c", pw - 2 * fd - 2 * edge);
  return { faces };
}

// A found pod's page: what the Companion saw of its parent, and that the pod keeps the rest until it hatches. -> no stretches
function foundKnown(text, Z, Sg, ws) {
  text(Sg.knownHead, Z.head.x, Z.head.baseline, Z.head.quietRole, "l");
  text(ws.length ? fill(Sg.seen, { words: words(ws) }) : Sg.seenNone, Z.lines.x, Z.lines.top, Z.lines.role, "l");
  text(Sg.hidden, Z.lines.x, Z.lines.top + Z.lines.pitch, Z.head.quietRole, "l");
  return { bars: [], cards: [] };
}

// Minutes as the page says them: "a minute", "15 minutes", "about an hour".
const whenWords = (Sg, mins) => (mins >= 60 ? Sg.hour : mins <= 1 ? Sg.minOne : fill(Sg.min, { n: mins }));
// The line that says where a pod's page comes from: a pair, a returned mibi's line, or where it was found.
function originOf(row, Sg, kind) {
  if (row.kind === "pair") return fill(Sg.ofPair, { kind });
  if (row.kind === "line") return fill(Sg.ofLine, { kind, name: S.cap(row.of ?? "a returned mibi") });
  return fill(Sg.ofWild, { kind, where: S.placeAt(row.place) });
}
// Which button is lit on a pod's page and what the foot's ✓ says (picture 5b: the first ✓ turns it into the ask, with the price).
function actOf(ui, held, free, Sg, Sw) {
  const act = ui.act === "letgo" ? "letgo" : ui.act === "slot" && held ? "slot" : "grow";
  const asking = act === "grow" && !!held && free && !!ui.armGrow;
  // the foot's ✓ word says what ✓ does on the lit button (Let it go needs no capsule)
  const word = { slot: Sw.takeOut, letgo: Sg.letGo, grow: asking ? Sw.again : free ? Sg.grow : null };
  return { act, asking, okWord: word[act] };
}
// The foot of a pod's page: the ✓ word (with the price when it asks), the way back.
const footLine = (okWord, asking, spec, held) => ({
  ok: okWord, ...(asking ? { price: S.priceText(0, 0, essenceOf(held)) } : {}), back: spec.strings.nursery.crumb, subject: "", need: ""
});
// The lean's parts of the page's picture (6a, 6b): the blue ring on the face of the parent whose copy gives way, and the two small arrows.
const leanPic = (faces, lean, arrows, Gown) => {
  const face = faces.find((each) => each.parent === lean.ids[lean.at]);
  return { ring: face ? [face.x - 3, face.y - 3, face.d + 6, face.d + 6, (face.d + 6) / 2] : null, arrows, mark: Gown.mark, green: Gown.ring, border: Gown.leanBorder };
};
// The page's two buttons (Let it go, the cassette's slot) `dy` lower: the zone and its cassette block with the two rects moved.
const buttonsDown = (zone, dy) => {
  const down = (rect) => [rect[0], rect[1] + dy, rect[2], rect[3]];
  const letgo = { ...zone.letgo, rect: down(zone.letgo.rect), baseline: zone.letgo.baseline + dy }, slot = zone.cassette.slot;
  return { zone: { ...zone, letgo }, Cz: { ...zone.cassette, slot: { ...slot, rect: down(slot.rect) } } };
};
// A pod's page: the pod, whose it is, what is known of it, one act (Grow it). Never read: no sample, no price, nothing revealed.
export function podView(view, m, spec, req) {
  const { st, settings, ui } = m, Z = spec.regions.page.podpage, Sg = spec.strings.podpage, texts = [], rows = shelfRowsBy(st, ui.order ?? "newest"), row = rows.find((r) => r.key === ui.podKey) ?? null;
  if (!row) return nurseryView(view, { ...m, ui: { ...ui, view: "nursery" } }, spec, req);   // the row is gone (its pods grew or went): back to the shelf
  const text = textIn(texts);
  const pair = row.kind === "pair", G = pair ? { ...Z, ...Z.pair } : Z;   // a pair's page adds its green (podpage.pair)
  const fr = frameOf(row.species), kind = S.cap(fr?.species.name ?? ""), free = S.capsuleFree(st) >= 0, mins = S.budMinutes(st, 0, settings), when = whenWords(Sg, mins);
  text(row.nm ? row.title : Sg.title, Z.title.x, Z.title.baseline, Z.title.role, "l");
  text(originOf(row, Sg, kind), Z.origin.x, Z.origin.baseline, Z.origin.role, "l");
  const { faces } = pair ? pairPill(st, Z, Sg, row, text) : { faces: [] };
  const alike = row.count > 1 ? Z.alike.rect : null; if (alike) text(fill(Sg.alike, { n: row.count }), alike[0], alike[1] + Z.alike.baseline, Z.alike.role, "c", alike[2]);
  // what is known: a pod says what its parents say (the pairing's green, one source with the shelf row and the board, for a pod of your own pair; the Companion's sight for a found one)
  const pod = podOfRow(st, row), held = pod?.cassette ?? null, Sw = spec.strings.cassette.with;
  // a cassette in a pod of your own pair (pictures 6a and 6b): the lean, with its green on the bars
  const lean = pair && held ? leanModel(st, pod) : null;
  // the lines the lean adds (a look with no bar) push the page's two buttons down by as much
  const { zone: Zb, Cz } = buttonsDown(Z, lean ? lean.lines.length * G.own.lineGap : 0);
  const land = pair ? pairKnown(st, spec, row, { page: G, text, lean }) : foundKnown(text, Z, Sg, named(row));
  // a cassette in the slot (a found pod's; picture 5): what it makes certain, and the slot that takes it out
  const put = { text, Cz, page: G, Sg, Sw, free, when, cname: held ? S.cap(held.name) : "" };
  let arrows = null;
  if (lean) arrows = ownWords(put, held, lean, spec.strings.cassette.own);
  else if (held) carryWords(put, held);
  if (!lean) costWords(put, held);
  const { act, asking, okWord } = actOf(ui, held, free, Sg, Sw);
  text(Sg.letGo, Zb.letgo.rect[0], Zb.letgo.baseline, Zb.letgo.role, "c", Zb.letgo.rect[2]);   // the button's word, centred on it
  if (held) slotWords(put);
  return podPage(view, { st, ui, spec, req, texts, row, zone: Zb, pair: G, Cz, faces, land, lean, arrows, held, free, when, act, asking, okWord });
}
// The pod page's picture, foot, targets and areas (what podView laid out as words is in `texts`).
function podPage(view, parts) {
  const { st, ui, spec, req, texts, row, zone, pair, Cz, faces, land, lean, arrows, held, free, when, act, asking, okWord } = parts;
  const flag = goalReach(st, row) ? zone.title.mark : null, wide = spec.regions.page.wide,
    pic = { size: wide.rect.slice(2), left: zone.left, panel: zone.panel, shelfTop: zone.shelfTop,
    goal: flag ? { id: flag.id, x: flag.x, y: flag.y } : null, pod: { id: podId(req, row.species), w: zone.pod.w, cx: zone.pod.cx,
    foot: zone.pod.foot }, faces, bars: land.bars, cards: land.cards, ring: null,
    letgo: [...zone.letgo.rect, zone.letgo.radius], letgoRing: act === "letgo",
    cassette: held ? slotPic(spec, Cz, act, held.cassette?.reach === true) : null,
    lean: lean ? leanPic(faces, lean, arrows, pair.own) : null };
  const stage = req({ kind: "podpage", id: `podpage:${hash(JSON.stringify(pic))}`, ...pic });
  view.page = { name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] }, scale: { texts } };
  view.line = footLine(okWord, asking, spec, held);
  // the foot is the rooms' own: ✓ says Grow it or Let it go, Back says where it goes
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = ui.first ?? 0;
  view.nursery = { row, free, act, when, held, lean: lean ? lean.at : null };
  // Grow it is the foot's ✓ word, which the rooms' line hits itself
  view.areas = [{ id: "letgo", rect: zone.letgo.rect }, ...(held ? [{ id: "slot", rect: Cz.slot.rect }] : []),
    ...(lean ? faces.map((face, at) => ({ id: "lean." + at, rect: [face.x + (face.d - 48) / 2, face.y + (face.d - 48) / 2, 48, 48] })) : [])];
  return view;
}

// A cassette's page (cassettes-shelf-1; the accepted cassettes picture 4): laid out like a pod's page. The
// painting of the case on the left; on the right where it was found, what it carries in the kind's own bars and cards
// (a reading: nothing on them presses), whose bed it is and where it goes. The foot's ✓ "Choose a pod"
// is the page's one act (the in-hand step is the next slice); ← goes back to the shelf, the ring on its row.
// The words over a cassette's page: its title (the rare one says so), where it was found, and what it carries.
// Where the cassette lay, in the editor's words for its kind: by her bed, by her bush, and where she naps when she has no bush.
const placeWord = (Sg, row) => {
  const kind = Sg.kinds[row.species] ?? Sg.kinds.S01;
  return row.spot === 1 && kind.placeStops ? kind.placeStops : kind.place;
};
function cassetteHead(text, zone, Sg, row, Kind) {
  const where = row.placeKey ? ", " + S.placeAt(row.placeKey) : "";
  text(row.rare ? Sg.rareTitle : Sg.title, zone.title.x, zone.title.baseline, zone.title.role, "l");
  text(fill(Sg.sub, { Kind, place: fill(placeWord(Sg, row), { Name: row.owner }), where }), zone.origin.x, zone.origin.baseline, zone.origin.role, "l");
  text(Sg.head, zone.head.x, zone.head.baseline, zone.head.role, "l");
  text(row.rare ? Sg.rareNote : Sg.note, zone.head.noteX, zone.head.baseline, zone.head.noteRole, "l");
}
export function cassetteView(view, ctx, spec, req) {
  const { st, ui } = ctx, zone = spec.regions.page.cassettepage, Sg = spec.strings.cassette, texts = [];
  const row = cassetteRows(st).find((each) => each.key === ui.cassetteKey) ?? null;
  if (!row) return nurseryView(view, { ...ctx, ui: { ...ui, view: "nursery" } }, spec, req);   // it left the shelf: back to the shelf
  const text = textIn(texts), Kind = S.cap(frameOf(row.species)?.species.name ?? ""), name = row.owner;
  cassetteHead(text, zone, Sg, row, Kind);
  const { bars, cards, y } = carriedBlocks(row, { text, blocks: zone.blocks, species: row.species }), lines = zone.lines;
  // the rare one's page: its two sentences, then where it goes; Rowan's bed line gives way to them (the room is the page's)
  const goes = fill(Sg.goes, { Kind }), kind = Sg.kinds[row.species] ?? Sg.kinds.S01, stops = row.spot === 1 && kind.doesStops;
  const story = fill(Sg.story, { Name: name, Kind, does: fill(stops ? kind.doesStops : kind.does, { there: row.place ? Sg.there : "" }) });
  const said = row.rare ? [...Sg.rareGoes.map((line) => fill(line, { part: kind.part })), goes] : [story, goes];
  said.forEach((line, at) => text(line, lines.x, y + lines.dy + at * lines.pitch, lines.role, "l"));
  const icon = spec.regions.page.nursery.shelf.cassettes.icon, wide = spec.regions.page.wide;
  const art = row.rare ? { ...zone.art, id: zone.art.rareId } : zone.art;
  const pic = { size: wide.rect.slice(2), left: zone.left, panel: zone.panel, art, icon: caseIcon(icon, row.rare), bars, cards };
  const stage = req({ kind: "cassettepage", id: `cassettepage:${hash(JSON.stringify(pic))}`, ...pic });
  view.page = { name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] }, scale: { texts } };
  view.line = { ok: Sg.choose, back: Sg.back, subject: row.rare ? Sg.rareSubject : Sg.subject, need: "" };
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = ui.first ?? 0;
  view.nursery = { cassette: row };
  view.areas = [];
  return view;
}
