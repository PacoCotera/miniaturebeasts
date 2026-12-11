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
import { dims, slots, firstFor } from "../shelf-layout.mjs";
import { cassetteRows, carriesOf } from "../cassette-shelf.mjs";
import { podOfRow, rowRefusal, CASSETTE_ESSENCE } from "../cassette-use.mjs";
import { shapeOf, scaleEnds } from "../trait-shapes.mjs";
import { squareOf } from "../trait-crops.mjs";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16).padStart(8, "0"); };
export const podId = (req, sp) => req({ kind: "pod", id: `pod:${sp}:s:144x176`, species: sp, state: "sealed", size: [144, 176] });
const placeOf = (g) => S.PLACE_WORD[g] ?? "wild";
const traitName = (species, id) =>
  (frameOf(species)?.chapters.flatMap((chapter) => chapter.traits).find((trait) => trait.id === id)?.name ?? "");
// A pair's looks are whole strip names: those that fit, in order; when none fits, the first alone (a look is never cut).
const named = (row) => row.words.map((look) => (
  { ...look, word: N.lookName(look.kind === "scale", look.word, traitName(row.species, look.trait)) }));
// The looks a row's line can say before the pod picture. A pair's are whole strip names: those that fit, in order, else the first alone (a look is never cut);
// a found row's words are trimmed from the end until the line fits.
function fitLooks(row, lead, fits) {
  const said = (list) => fits(fill(lead, { words: words(list) }));
  if (row.kind !== "pair") { let list = row.words; while (list.length > 1 && !said(list)) list = list.slice(0, -1); return list; }
  const kept = named(row).reduce((got, look) => (said([...got, look]) ? [...got, look] : got), []);
  return kept.length ? kept : named(row).slice(0, 1);
}
export const words = (ws) => ws.map((w) => w.word).join(", ");

// where the ring stands: on the shelf's first row when there is a shelf (n rows:
// the pods, then the cassettes), else on the first capsule; kept inside what exists
export function ringOf(st, ui, n) {
  const at = ui.ring ?? { z: n ? "shelf" : "caps", i: 0 };
  if (at.z === "shelf" && !n) return { z: "caps", i: 0 };
  return at.z === "shelf" ? { z: "shelf", i: clamp(at.i, 0, n - 1) } : { z: "caps", i: clamp(at.i, 0, S.CAPSULES - 1) };
}
// what ✓ does under the ring: "shelve" (the arrival), "look" (a shelf row opens its pod), "hatch" (a ready capsule), "" (nothing)
export function okOf(st, ring, caps, arrival = null) {
  if (arrival) return "shelve";
  return ring.z === "shelf" ? "look" : caps[ring.i]?.state === "ready" ? "hatch" : "";
}

// The tag over a row that brings a look new to you names the first of them (new-to-you.mjs nameFirst) when the name fits left of the pods
// ("new: copper"); when the pair brings more, the count of the others follows ("new: saddle +1"); else it says "new to you" as before.
function newLookName(row) {
  const [first, ...others] = row.news ?? []; if (!first) return "";
  const look = N.lookName(first.kind === "scale", first.word, traitName(row.species, first.trait));
  return others.length ? `${look} +${others.length}` : look;
}
export const newTag = (Sg, Sh, row) => newTagOf(Sg, Sh.tag, newLookName(row));
function rowGeometry(req, spec, Z, row, k, y, ring, fr) {
  const Sh = Z.shelf, P = Sh.pods, n = Math.min(P.max, row.count), pods = [];
  for (let j = 0; j < n; j++) pods.push({ id: podId(req, row.species), x: P.x + j * P.pitch, w: P.w, foot: y + P.foot });
  const faces = row.parents.map((q, j) => { const m = S.mibiById(fr.st, q.id); return m ? { id: faceOf(S.speciesOf(m), m, frameOf(S.speciesOf(m))), x: Sh.faces.x + j * (Sh.faces.d + Sh.faces.gap), y: y + 4, d: Sh.faces.d } : null; }).filter(Boolean);
  return { x: Sh.x, y, w: Sh.w, h: Sh.h, radius: Sh.radius, ringBorder: Sh.ring.border, ring: ring.z === "shelf" && ring.i === k, wood: [Sh.wood.x, y + Sh.wood.y, Sh.wood.w], pods, faces, tag: row.isNew ? ((t) => [Sh.tag.right - t.width, y + Sh.tag.dy, t.width, Sh.tag.h])(newTag(spec.strings.nursery, Sh, row)) : null };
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
  const ring = ringOf(st, ui, rows.length + cass.length), D = dims(Z.shelf, rows.length, cass.length);
  const first = firstFor(D, ring, ui.first), inView = slots(D, first);
  const text = (tx, x, base, role, align, w) => { if (tx) texts.push({ text: tx, x: Math.round(x), ...(w ? { w } : {}), base: Math.round(base), role, align }); };
  const from = ui.only ? Sg.holds.crumb : ui.from && m.frameSpec?.strings?.titles?.[ui.from === "home" ? "vivarium" : ui.from] ? m.frameSpec.strings.titles[ui.from === "home" ? "vivarium" : ui.from] : Sg.crumbHome;   // after "Show the pods" ← returns to the board
  text(arrival ? Sg.homeAgain : Sg.title, Z.title.x, Z.title.baseline, Z.title.role, "l");
  // where from, and with how many pods; the way back is the foot's
  if (arrival) text(arrivalHead(Sg, arrival), Z.crumb.x, Z.crumb.baseline, Z.crumb.role, "l");
  const arriving = arrival && arrivalView(st, arrival, Z, Sg, { text, podId: (sp) => podId(req, sp), also: spec.strings.podpage.also });
  if (!arrival) shelfCount(st, sum, Z, Sg, text);
  // the capsules and their three states: ready to hatch, growing with its time left, a young waiting
  const C = Z.capsules, capPics = caps.map((c, i) => {
    const x = C.xs[i], on = !arrival && ring.z === "caps" && ring.i === i, spPod = c.species ? podId(req, c.species) : null;
    const word = c.state === "ready" ? Sg.readyToHatch : c.state === "growing" ? fill(Sg.minLeft, { n: Math.max(1, c.left) }) : c.state === "young" ? fill(Sg.toMove, { name: S.cap(S.mibiById(st, c.mibi)?.name ?? "") }) : Sg.free;
    const bw = Math.max(C.badge.minW, Math.round(word.length * (c.state === "ready" ? Z.chars.M18 : Z.chars.R15)) + 2 * C.badge.padX), bx = x + Math.round((C.w - bw) / 2), by = C.y + C.badge.dy;
    text(word, bx, by + C.badge.baseline, c.state === "ready" ? C.badge.readyRole : C.badge.role, "c", bw);
    // a capsule grown with a cassette (picture 7): the mark under the minutes (the small
    // cassette and whose it was) and the small cassette in the glass; readings, nothing presses
    const M = C.mark, ci = Z.shelf.cassettes.icon, held = !arrival && (c.state === "growing" || c.state === "ready") ? c.cassette : null;
    let mark = null;
    if (held) {
      const nm = S.cap(held.name),
        mw = Math.max(M.minW, 2 * M.padX + M.icon.d + M.gap + Math.round(lineWidth(nm))),
        mx = x + Math.round((C.w - mw) / 2),
        my = C.y + M.dy;
      text(nm, mx + M.padX + M.icon.d + M.gap, my + M.baseline, M.role, "l");
      mark = {
        rect: [mx, my, mw, M.h], icon: { id: ci.id, window: ci.window },
        iconAt: [mx + M.padX, my + Math.round((M.h - M.icon.d) / 2), M.icon.d, M.icon.radius],
        glass: [x + M.glass.dx, C.y + M.glass.dy, M.glass.d, M.glass.radius]
      };
    }
    return { x, y: C.y, w: C.w, h: C.h, layers: C.layers, state: c.state, ...(mark ? { mark } : {}),
      progress: Math.round(c.progress * 1000) / 1000, bar: [C.bar.x0, C.bar.x1], pod: spPod && c.state !== "young" ? {
      id: spPod, w: C.pod.w, cx: C.pod.cx, foot: C.pod.foot
    } : null, young: c.state === "young" ? youngStand(st, c.mibi, C) : null,
      ring: on ? [x - C.ring.pad, C.y - C.ring.pad, C.w + 2 * C.ring.pad, C.h + 2 * C.ring.pad, C.ring.radius] : null, badge: [bx, by, bw, C.badge.h, c.state === "ready" ? "ready" : ""] };
  });
  // the shelf: a head line (or the one line that says three young wait), then the rows in view
  const Sh = Z.shelf;
  if (sum.allYoung && !arrival) text(Sg.allYoung, Sh.line.x, Sh.line.baseline, Sh.line.role, "l");
  else if (!arrival) { text(Sg.onShelf, Sh.head.x, Sh.head.baseline, Sh.head.role, "l"); text(ui.only ? fill(Sg.holds.only, { trait: ui.only.name.toLowerCase() }) : Sg.keep, Sh.head.noteX, Sh.head.baseline, Sh.head.noteRole, "l"); }
  if (!rows.length && !cass.length && !arrival) text(Sg.empty, Sh.empty.x, Sh.empty.baseline, Sh.empty.role, "l");
  const shown = inView.filter((slot) => slot.i < rows.length), rowPics = shown.map((slot) => {
    const k = slot.i,
      row = rows[k],
      g = rowGeometry(req, spec, Z, row, k, slot.y, ring, { st }),
      y = g.y,
      kind = frameOf(row.species)?.species.name ?? "",
      fx = g.faces.length ? Sh.faces.x + g.faces.length * (Sh.faces.d + Sh.faces.gap) + 2 : Sh.title.x;
    const title = row.kind === "pair" ? row.parents.map((q) => S.cap(q.name)).join(" + ") : row.kind === "line" ? fill(Sg.lineOf, { name: S.cap(row.of ?? "a returned mibi") }) : row.nm ? fill(Sg.namedPod, { name: S.cap(row.nm) }) : fill(Sg.fromWild, { Kind: S.cap(kind), place: placeOf(row.place) });
    // "dimmed": this pod cannot take the cassette in hand
    const dimmed = hand && rowRefusal(st, row, hand.row), TR = dimmed ? Hd.dimRole : Sh.title.role;
    g.mark = hand ? (dimmed ? "dim" : "take") : null; g.dim = dimmed ? Hd.dim : 0;
    text(title, fx, y + Sh.title.baseline, TR, "l");
    const pair = row.kind === "pair", lead = pair ? Sg.canLand : Sg.seen, room = Sh.pods.x - fx - 6, fits = (line) => line.length * 7.6 <= room;   // the words end before the pod picture (station step 8-5; the "seen from afar" rows too)
    const ws = words(fitLooks(row, lead, fits));
    const line = pair ? (row.words.length ? fill(Sg.canLand, { words: ws }) : !row.land ? "" : fits(Sg.canLandNear) ? Sg.canLandNear : Sg.canLandNearShort) : ws ? fill(Sg.seen, { words: ws }) : Sg.seenNone;
    text(
      line, g.faces.length ? fx : Sh.known.x, y + Sh.known.baseline, dimmed ? Hd.dimRole : pair ? Sh.known.greenRole : Sh.known.role, "l"
    );
    const goal = goalRowOf(st, spec, row, y, row.count === 1 ? Sg.pod1 : fill(Sg.podN, { n: row.count }));
    g.goal = goal.mark; text(goal.count, Sh.count.right, y + Sh.count.baseline, Sh.count.role, "r");
    if (g.tag) text(newTag(Sg, Sh, row).text, g.tag[0], y + Sh.tag.baseline + Sh.tag.dy, Sh.tag.role, "c", g.tag[2]);
    return { k, ...g };
  });
  // the Cassettes block under the pod rows: its heading, then a row a cassette (one list with the pods: the ring's index walks on)
  const Cs = Sh.cassettes, Sc = spec.strings.cassette, cassPics = inView.filter((slot) => slot.i >= rows.length).map((slot) => {
    const row = cass[slot.i - rows.length], y = slot.y;
    if (slot.head) {
      text(Sc.shelfHead, Cs.head.x, y - Cs.head.h + Cs.head.baseline, Cs.head.role, "l");
      text(Sc.shelfNote, Cs.head.noteX, y - Cs.head.h + Cs.head.baseline, Cs.head.noteRole, "l");
    }
    const held = hand?.id === row.id;
    text(fill(Sc.rowName, { Name: row.owner }), Cs.title.x, y + Cs.title.baseline, hand ? Hd.dimRole : Cs.title.role, "l");
    text(fill(Sc.carries, { words: row.carries }), Cs.carries.x, y + Cs.carries.baseline, hand ? Hd.dimRole : Cs.carries.role, "l");
    if (held) text(Sc.hand.inHand, Cs.from.right, y + Cs.from.baseline, Hd.inHandRole, "r");
    else if (row.place) text(fill(Sc.from, { place: row.place }), Cs.from.right, y + Cs.from.baseline, Cs.from.role, "r");
    return {
      k: slot.i, x: Sh.x, y, w: Sh.w, h: Sh.h, radius: Sh.radius, ringBorder: Sh.ring.border, ring: ring.z === "shelf" && ring.i === slot.i,
      dim: hand ? Hd.dim : 0,
      icon: { id: Cs.icon.id, window: Cs.icon.window, d: Cs.icon.d, radius: Cs.icon.radius, x: Cs.icon.x, y: y + Cs.icon.dy }
    };
  });
  // the order: a chip 48 tall, the pad's sign and its word, at the head's right (the pad moves it)
  const headOrder = Sh.head.order, ordered = ring.z === "shelf" && ring.i < rows.length && rows.length > 1, word = orderWord(st, Sg, order);
  const chipW = headOrder.padX + headOrder.pad + headOrder.gap + Math.round(word.length * Z.chars.M18) + headOrder.endPad, chip = ordered ? [headOrder.right - chipW, headOrder.y, chipW, headOrder.h] : null;
  if (chip) text(word, chip[0] + headOrder.padX + headOrder.pad + headOrder.gap, Sh.head.baseline, Sh.head.orderRole, "l");
  const orderPad = chip ? [chip[0] + headOrder.padX, chip[1] + (headOrder.h - headOrder.pad) / 2, headOrder.pad, headOrder.pad] : null, pad = arrival ? arriving.pad : orderPad;
  // the foot is the rooms' own: ✓'s word, the blue key's cue (whenever the shelf has a row), the way back
  const ok = okOf(st, ring, caps, arrival), blue = rows.length || arrival, wide = spec.regions.page.wide;
  const arrivalPic = arriving && { strip: arriving.strip, pods: arriving.pods, ring: arriving.ring, scale: arriving.scale, fresh: arriving.fresh, goal: arriving.goal, cards: arriving.cards };
  const pic = {
    size: wide.rect.slice(2), left: Z.left, panel: Z.panel, caps: capPics, rows: rowPics, cassettes: cassPics, arrival: arrivalPic || null,
    chip, keys: { pad }, ringBorder: C.ring.border
  };
  const stage = req({ kind: "nursery", id: `nursery:${hash(JSON.stringify(pic))}`, ...pic });
  view.page = { name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] }, scale: { texts } };
  const Sc2 = spec.strings.cassette,
    okWord = hand ? Sc2.hand.ok : ok === "hatch" ? Sg.hatch : ok === "shelve" ? Sg.toShelf : ok ? Sg.lookCloser : null;
  view.line = {
    ok: okWord, back: hand ? Sc2.hand.back : from, subject: hand ? fill(Sc2.hand.subject, { Name: hand.owner }) : "", need: "",
    ...(blue && !hand ? { keys: [{ room: "research", word: Sg.holds.title }] } : {})
  };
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
function pairKnown(st, spec, page, text, row) {
  text(spec.strings.podpage.landHead, page.head.x, page.head.baseline, page.head.role, "l");
  text(alsoLine(spec, page, row), page.also.x, page.also.baseline, page.also.role, "l");
  return row.land && row.kept ? podGreen(st, spec, page, text, row) : { bars: [], cards: [] };
}
// A pair pod's green on its page: the pairing screen's own drawer (views/land-props.mjs) over the two parents the pod kept, the
// page's look words at the right of each stretch and the ends of the stretch under it. -> { bars, cards }
function podGreen(st, spec, page, text, row) {
  const parents = row.kept, bar = page.land.bar, column = page.words, Sg = spec.strings.pairing;
  const ends = (stretch) => {
    const [from, to] = Sg[stretch.label + "Ends"].split(" to "), base = stretch.cy + page.ends.dy;
    text(from, bar.x, base, page.ends.role, "l"); text(to, bar.x + bar.w, base, page.ends.role, "r");
    const lines = wordLines(spec, column, row, stretch.label, stretch === bar.rows[0]);
    const top = stretch.cy + column.dy - ((lines.length - 1) * column.pitch) / 2;
    lines.forEach((tx, i) => text(tx, column.x, top + i * column.pitch, column.role, "l"));
  };
  const land = S.coatLand(row.land), markings = markingChoices(st, parents[0], parents[1]);
  return landView({ Ld: page.land, Sg, text, parents, sp: S.speciesOf(parents[0]), land, markings, ends });
}

// The names of a pair pod's parents, plain (a reading, not a button): a face at each end (a parent with no living mibi has none).
function pairPill(st, Z, Sg, row, text) {
  const faces = [], pr = Z.pill.rect;
  const label = fill(Sg.pill, { a: S.cap(row.parents[0]?.name ?? ""), b: S.cap(row.parents[1]?.name ?? "") }), fd = Z.pill.face, edge = (pr[3] - fd) / 2, pw = Math.round(label.length * 9.2) + 2 * fd + 5 * edge, pill = [pr[0] + pr[2] - pw, pr[1], pw, pr[3], Z.pill.radius];
  row.parents.forEach((q, j) => { const mb = S.mibiById(st, q.id); if (mb) faces.push({ id: faceOf(S.speciesOf(mb), mb, frameOf(S.speciesOf(mb))), x: j ? pill[0] + pw - fd - edge : pill[0] + edge, y: pill[1] + edge, d: fd }); });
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

// The width of a short line in the 16 px words (Inter): narrow letters and marks, wide ones, the rest; enough to set a note right after it.
const NARROW = new Set("ijlt:;,.'!| fr"), WIDE = new Set("mwMW");
const lineWidth = (line, rest = 11) => [...line].reduce(
  (sum, ch) => sum + (NARROW.has(ch) ? 5 : WIDE.has(ch) ? 14.5 : /[A-Z]/.test(ch) ? 11.5 : rest), 0
);
// Minutes as the page says them: "a minute", "15 minutes", "about an hour".
const whenWords = (Sg, mins) => (mins >= 60 ? Sg.hour : mins <= 1 ? Sg.minOne : fill(Sg.min, { n: mins }));
// A pod's page: the pod, whose it is, what is known of it, one act (Grow it). Never read: no sample, no price, nothing revealed.
export function podView(view, m, spec, req) {
  const { st, settings, ui } = m, Z = spec.regions.page.podpage, Sg = spec.strings.podpage, texts = [], rows = shelfRowsBy(st, ui.order ?? "newest"), row = rows.find((r) => r.key === ui.podKey) ?? null;
  if (!row) return nurseryView(view, { ...m, ui: { ...ui, view: "nursery" } }, spec, req);   // the row is gone (its pods grew or went): back to the shelf
  const text = (tx, x, base, role, align, w) => { if (tx) texts.push({ text: tx, x: Math.round(x), ...(w ? { w } : {}), base: Math.round(base), role, align }); };
  const pair = row.kind === "pair", G = pair ? { ...Z, ...Z.pair } : Z;   // a pair's page adds its green (podpage.pair)
  const fr = frameOf(row.species), kind = S.cap(fr?.species.name ?? ""), free = S.capsuleFree(st) >= 0, mins = S.budMinutes(st, 0, settings), when = whenWords(Sg, mins);
  text(Sg.title, Z.title.x, Z.title.baseline, Z.title.role, "l");
  text(
    row.kind === "pair" ? fill(Sg.ofPair, { kind }) : row.kind === "line" ? fill(
      Sg.ofLine, { kind, name: S.cap(row.of ?? "a returned mibi") }
    ) : fill(Sg.ofWild, { kind, where: S.placeAt(row.place) }),
    Z.origin.x, Z.origin.baseline, Z.origin.role, "l"
  );
  const { faces } = pair ? pairPill(st, Z, Sg, row, text) : { faces: [] };
  const alike = row.count > 1 ? Z.alike.rect : null; if (alike) text(fill(Sg.alike, { n: row.count }), alike[0], alike[1] + Z.alike.baseline, Z.alike.role, "c", alike[2]);
  // what is known: a pod says what its parents say (the pairing's green, one source with the shelf row and the board, for a pod of your own pair; the Companion's sight for a found one)
  const land = pair ? pairKnown(st, spec, G, text, row) : foundKnown(text, Z, Sg, row.words);
  // a cassette in the slot (a found pod's; picture 5): what it makes certain, and the slot that takes it out
  const podHere = podOfRow(st, row),
    held = !pair && podHere?.cassette ? podHere.cassette : null,
    Cz = Z.cassette,
    Sw = spec.strings.cassette.with,
    cname = held ? S.cap(held.name) : "";
  if (held) {
    text(fill(Sw.head, { NAME: cname.toUpperCase() }), Cz.head.x, Cz.head.baseline, Cz.head.role, "l");
    carriesOf(held).forEach((look, i) => {
      const line = fill(Sw.look, { Trait: look.trait.name, word: look.word }), base = Cz.lines.top + i * Cz.lines.pitch;
      text(line, Cz.lines.x, base, Cz.lines.role, "l");
      text(Sw.certain, Cz.lines.x + Math.round(lineWidth(line)) + Cz.lines.gap, base, Cz.lines.noteRole, "l");
    });
    text(Sw.takes, Cz.says.x, Cz.says.top, Cz.says.role, "l"); text(Sw.stays, Cz.says.x, Cz.says.top + Cz.says.pitch, Cz.says.role, "l");
  }
  // the one act, and what it costs: a capsule and time, nothing else (with a cassette: the 2 Essence its copies use)
  if (held) {
    text(free ? fill(Sw.ready, { when }) : Sg.noCapsule, G.say.x, G.say.baseline, G.say.role, "l");
    text(fill(Sw.essence, { n: CASSETTE_ESSENCE }), G.say.x, G.say.baseline + G.say.pitch, G.say.role, "l");
  }
  else {
    text(free ? Sg.capsule : Sg.noCapsule, G.say.x, G.say.baseline, G.say.role, "l");
    if (free) text(fill(Sg.ready, { when }), G.say.x, G.say.baseline + G.say.pitch, G.say.role, "l");
  }
  const act = ui.act === "letgo" ? "letgo" : ui.act === "slot" && held ? "slot" : "grow";
  // picture 5b: the first ✓ turned the foot's words into the ask, with the price beside them
  const asking = act === "grow" && !!held && free && !!ui.armGrow;
  // the foot's ✓ word says what ✓ does on the lit button (Let it go needs no capsule)
  const okWord = act === "slot" ? Sw.takeOut : act === "letgo" ? Sg.letGo : asking ? Sw.again : free ? Sg.grow : null;
  text(Sg.letGo, Z.letgo.rect[0], Z.letgo.baseline, Z.letgo.role, "c", Z.letgo.rect[2]);   // the button's word, centred on it
  if (held) {
    const sl = Cz.slot;
    text(fill(Sw.slotName, { Name: cname }), sl.nameX, sl.rect[1] + sl.nameBase, sl.nameRole, "l");
    text(Sw.inSlot, sl.nameX, sl.rect[1] + sl.subBase, sl.subRole, "l");
  }
  const flag = goalReach(st, row) ? Z.title.mark : null, wide = spec.regions.page.wide, pic = { size: wide.rect.slice(2), left: Z.left, panel: Z.panel, shelfTop: Z.shelfTop, goal: flag ? { id: flag.id, x: flag.x, y: flag.y } : null, pod: { id: podId(req, row.species), w: Z.pod.w, cx: Z.pod.cx, foot: Z.pod.foot }, faces, bars: land.bars, cards: land.cards, ring: null,
    letgo: [...Z.letgo.rect, Z.letgo.radius], letgoRing: act === "letgo",
    cassette: held ? { icon: {
      id: spec.regions.page.nursery.shelf.cassettes.icon.id, window: spec.regions.page.nursery.shelf.cassettes.icon.window
    }, beside: { ...Cz.beside },
      slot: {
        rect: Cz.slot.rect, radius: Cz.slot.radius, border: Cz.slot.border,
        iconAt: [Cz.slot.icon.x, Cz.slot.rect[1] + Cz.slot.icon.dy, Cz.slot.icon.d, Cz.slot.icon.radius], ring: act === "slot"
      } } : null };
  const stage = req({ kind: "podpage", id: `podpage:${hash(JSON.stringify(pic))}`, ...pic });
  view.page = { name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] }, scale: { texts } };
  view.line = {
    ok: okWord, ...(asking ? { price: S.priceText(0, 0, CASSETTE_ESSENCE) } : {}), back: spec.strings.nursery.crumb, subject: "", need: ""
  };
  // the foot is the rooms' own: ✓ says Grow it or Let it go, Back says where it goes
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = ui.first ?? 0;
  view.nursery = { row, free, act, when, held };
  // Grow it is the foot's ✓ word, which the rooms' line hits itself
  view.areas = [{ id: "letgo", rect: Z.letgo.rect }, ...(held ? [{ id: "slot", rect: Cz.slot.rect }] : [])];
  return view;
}

// A cassette's page (cassettes-shelf-1; the accepted cassettes picture 4): laid out like a pod's page. The
// painting of the case on the left; on the right where it was found, what it carries in the kind's own bars and cards
// (a reading: nothing on them presses), whose bed it is and where it goes. The foot's ✓ "Choose a pod"
// is the page's one act (the in-hand step is the next slice); ← goes back to the shelf, the ring on its row.
export function cassetteView(view, ctx, spec, req) {
  const { st, ui } = ctx, zone = spec.regions.page.cassettepage, Sg = spec.strings.cassette, texts = [], blocks = zone.blocks;
  const row = cassetteRows(st).find((each) => each.key === ui.cassetteKey) ?? null;
  if (!row) return nurseryView(view, { ...m, ui: { ...ui, view: "nursery" } }, spec, req);   // it left the shelf: back to the shelf
  const text = (tx, x, base, role, align, wid) => { if (tx) texts.push({ text: tx, x: Math.round(x), ...(wid ? { w: wid } : {}), base: Math.round(base), role, align }); };
  const fr = frameOf(row.species), Kind = S.cap(fr?.species.name ?? ""), name = row.owner, bars = [], cards = [];
  text(Sg.title, zone.title.x, zone.title.baseline, zone.title.role, "l");
  text(
    fill(Sg.sub, { Kind, Name: name, where: row.placeKey ? ", " + S.placeAt(row.placeKey) : "" }), zone.origin.x, zone.origin.baseline,
    zone.origin.role, "l"
  );
  text(Sg.head, zone.head.x, zone.head.baseline, zone.head.role, "l"); text(Sg.note, zone.head.noteX, zone.head.baseline, zone.head.noteRole, "l");
  let y = blocks.top;
  for (const look of carriesOf(row.row).sort((first, second) => first.index - second.index)) {
    if (look.shape === "scale") {
      const cy = y + blocks.bar.cy,
        [low, high] = scaleEnds(look.trait).ends,
        cx = Math.round(blocks.bar.x + clamp(look.at ?? 0, 0, 1) * blocks.bar.w),
        markSpec = blocks.bar.mark;
      text(look.trait.name, blocks.labelX, cy + 6, blocks.labelRole, "l");
      text(low, blocks.bar.x, cy + blocks.ends.dy, blocks.ends.role, "l"); text(high, blocks.bar.x + blocks.bar.w, cy + blocks.ends.dy, blocks.ends.role, "each");
      bars.push({
        x: blocks.bar.x, y: cy - blocks.bar.h / 2, w: blocks.bar.w, h: blocks.bar.h,
        mark: { cx, w: markSpec.w, h: markSpec.h, y: cy - markSpec.h / 2, icon: [cx - markSpec.icon.d / 2, cy + markSpec.iconDy, markSpec.icon.d, markSpec.icon.radius] }
      });
      y += blocks.scale;
    } else {
      const cardSpec = blocks.cards, top = y + cardSpec.dy;
      text(look.trait.name, blocks.labelX, top + cardSpec.labelBase, blocks.labelRole, "l");
      (look.trait.looks ?? []).forEach((word, at) => {
        const x = cardSpec.x0 + at * cardSpec.pitch, art = squareOf(row.species, look.trait.id, word), carried = word === look.word;
        text(word, x - 6, top + cardSpec.nameBase, carried ? blocks.nameRole : "glass.quiet", "c", cardSpec.d + 12);
        cards.push({
          id: art?.master ?? null, crop: art?.window ?? null, x, y: top, d: cardSpec.d, carried,
          icon: [x + cardSpec.d - 8, top - 14, cardSpec.icon.d, cardSpec.icon.radius]
        });
      });
      y += blocks.set;
    }
  }
  const lineSpec = zone.lines;
  text(fill(Sg.story, { Name: name, Kind, there: row.place ? Sg.there : "" }), lineSpec.x, y + lineSpec.dy, lineSpec.role, "l");
  text(fill(Sg.goes, { Kind }), lineSpec.x, y + lineSpec.dy + lineSpec.pitch, lineSpec.role, "l");
  const wide = spec.regions.page.wide,
    pic = {
      size: wide.rect.slice(2), left: zone.left, panel: zone.panel, art: zone.art,
      icon: { id: spec.regions.page.nursery.shelf.cassettes.icon.id, window: spec.regions.page.nursery.shelf.cassettes.icon.window }, bars,
      cards
    };
  const stage = req({ kind: "cassettepage", id: `cassettepage:${hash(JSON.stringify(pic))}`, ...pic });
  view.page = { name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] }, scale: { texts } };
  view.line = { ok: Sg.choose, back: Sg.back, subject: Sg.subject, need: "" };
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = ui.first ?? 0;
  view.nursery = { cassette: row };
  view.areas = [];
  return view;
}
