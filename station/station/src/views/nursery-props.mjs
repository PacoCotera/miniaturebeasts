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

// where the ring stands: on the shelf's first row when there is a shelf, else on the first capsule; kept inside what exists
export function ringOf(st, ui, rows) {
  const r = ui.ring ?? { z: rows.length ? "shelf" : "caps", i: 0 };
  if (r.z === "shelf" && !rows.length) return { z: "caps", i: 0 };
  return r.z === "shelf" ? { z: "shelf", i: clamp(r.i, 0, rows.length - 1) } : { z: "caps", i: clamp(r.i, 0, S.CAPSULES - 1) };
}
// the first row on screen, moved only as far as keeps the ring's row in view
export const firstFor = (ring, first, visible, n) => (ring.z !== "shelf" ? clamp(first ?? 0, 0, Math.max(0, n - visible)) : clamp(first ?? 0, Math.max(0, ring.i - visible + 1), Math.min(ring.i, Math.max(0, n - visible))));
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
function rowGeometry(req, spec, Z, row, k, first, ring, fr) {
  const Sh = Z.shelf, y = Sh.top + (k - first) * Sh.pitch, P = Sh.pods, n = Math.min(P.max, row.count), pods = [];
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

// The shelf pill: its words over the page, and its box.
function shelfPillBox(st, sum, Z, Sg, text) {
  const { text: pillText, w: pw } = shelfPill(st, sum, Z, Sg);
  text(pillText, Z.pill.rect[0] + Z.pill.rect[2] - pw, Z.pill.baseline, Z.pill.role, "c", pw);
  return [Z.pill.rect[0] + Z.pill.rect[2] - pw, Z.pill.rect[1], pw, Z.pill.rect[3], Z.pill.radius];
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
// and the shelf as a whole (a drag on it scrolls). The first listed wins where two meet: the chip stands over the third capsule's label.
function nurseryAreas(zone, rowPics, first, chip) {
  const shelf = zone.shelf, capsules = zone.capsules, order = shelf.head.order, areas = [];
  if (chip) {
    const left = chip[0] - order.hitPad;
    areas.push({ id: "order", rect: [left, shelf.top - order.hitH, shelf.head.right - left, order.hitH] });
  }
  const capsuleHeight = capsules.badge.dy + capsules.badge.h;   // the capsule and the label under it
  capsules.xs.forEach((left, index) => areas.push({ id: `cap.${index}`, rect: [left, capsules.y, capsules.w, capsuleHeight] }));
  rowPics.forEach((row, index) => areas.push({ id: `row.${first + index}`, rect: [row.x, row.y, row.w, row.h], scroll: true }));
  areas.push({ id: "shelf", rect: [shelf.x, shelf.top, shelf.w, zone.foot.y - 8 - shelf.top], scroll: true });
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
  const arrival = ui.arrival, rows = arrival ? [] : shelfRowsBy(st, order, N.shownKeys(ui)), caps = N.capsulesOf(st, settings, now), sum = N.summary(st, settings, now);   // the arrival shows its pods and a card, not the shelf's rows
  const ring = ringOf(st, ui, rows);
  const first = firstFor(ring, ui.first, Z.shelf.visible, rows.length);
  const text = (tx, x, base, role, align, w) => { if (tx) texts.push({ text: tx, x: Math.round(x), ...(w ? { w } : {}), base: Math.round(base), role, align }); };
  const from = ui.only ? Sg.holds.crumb : ui.from && m.frameSpec?.strings?.titles?.[ui.from === "home" ? "vivarium" : ui.from] ? m.frameSpec.strings.titles[ui.from === "home" ? "vivarium" : ui.from] : Sg.crumbHome;   // after "Show the pods" ← returns to the board
  text(arrival ? Sg.homeAgain : Sg.title, Z.title.x, Z.title.baseline, Z.title.role, "l");
  text(arrival ? arrivalHead(Sg, arrival) : fill(Sg.sub, { from }), Z.crumb.x, Z.crumb.baseline, Z.crumb.role, "l");   // where she is and how she came: ← goes back the way she came
  const arriving = arrival && arrivalView(st, arrival, Z, Sg, { text, podId: (sp) => podId(req, sp), also: spec.strings.podpage.also });
  const pill = arrival ? arriving.strip?.pill ?? null : shelfPillBox(st, sum, Z, Sg, text);
  // the capsules and their three states: ready to hatch, growing with its time left, a young waiting
  const C = Z.capsules, capPics = caps.map((c, i) => {
    const x = C.xs[i], on = !arrival && ring.z === "caps" && ring.i === i, spPod = c.species ? podId(req, c.species) : null;
    const word = c.state === "ready" ? Sg.readyToHatch : c.state === "growing" ? fill(Sg.minLeft, { n: Math.max(1, c.left) }) : c.state === "young" ? fill(Sg.toMove, { name: S.cap(S.mibiById(st, c.mibi)?.name ?? "") }) : Sg.free;
    const bw = Math.max(C.badge.minW, Math.round(word.length * (c.state === "ready" ? Z.chars.M18 : Z.chars.R15)) + 2 * C.badge.padX), bx = x + Math.round((C.w - bw) / 2), by = C.y + C.badge.dy;
    text(word, bx, by + C.badge.baseline, c.state === "ready" ? C.badge.readyRole : C.badge.role, "c", bw);
    return { x, y: C.y, w: C.w, h: C.h, layers: C.layers, state: c.state, progress: Math.round(c.progress * 1000) / 1000, bar: [C.bar.x0, C.bar.x1], pod: spPod && c.state !== "young" ? { id: spPod, w: C.pod.w, cx: C.pod.cx, foot: C.pod.foot } : null, young: c.state === "young" ? youngStand(st, c.mibi, C) : null,
      ring: on ? [x - C.ring.pad, C.y - C.ring.pad, C.w + 2 * C.ring.pad, C.h + 2 * C.ring.pad, C.ring.radius] : null, badge: [bx, by, bw, C.badge.h, c.state === "ready" ? "ready" : ""] };
  });
  // the shelf: a head line (or the one line that says three young wait), then the rows in view
  const Sh = Z.shelf;
  if (sum.allYoung && !arrival) text(Sg.allYoung, Sh.line.x, Sh.line.baseline, Sh.line.role, "l");
  else if (!arrival) { text(Sg.onShelf, Sh.head.x, Sh.head.baseline, Sh.head.role, "l"); text(ui.only ? fill(Sg.holds.only, { trait: ui.only.name.toLowerCase() }) : Sg.keep, Sh.head.noteX, Sh.head.baseline, Sh.head.noteRole, "l"); }
  if (!rows.length && !arrival) text(Sg.empty, Sh.empty.x, Sh.empty.baseline, Sh.empty.role, "l");
  const shown = rows.slice(first, first + Sh.visible), rowPics = shown.map((row, j) => {
    const k = first + j, g = rowGeometry(req, spec, Z, row, k, first, ring, { st }), y = g.y, kind = frameOf(row.species)?.species.name ?? "", fx = g.faces.length ? Sh.faces.x + g.faces.length * (Sh.faces.d + Sh.faces.gap) + 2 : Sh.title.x;
    const title = row.kind === "pair" ? row.parents.map((q) => S.cap(q.name)).join(" + ") : row.kind === "line" ? fill(Sg.lineOf, { name: S.cap(row.of ?? "a returned mibi") }) : row.nm ? fill(Sg.namedPod, { name: S.cap(row.nm) }) : fill(Sg.fromWild, { Kind: S.cap(kind), place: placeOf(row.place) });
    text(title, fx, y + Sh.title.baseline, Sh.title.role, "l");
    const pair = row.kind === "pair", lead = pair ? Sg.canLand : Sg.seen, room = Sh.pods.x - fx - 6, fits = (line) => line.length * 7.6 <= room;   // the words end before the pod picture (station step 8-5; the "seen from afar" rows too)
    const ws = words(fitLooks(row, lead, fits));
    const line = pair ? (row.words.length ? fill(Sg.canLand, { words: ws }) : !row.land ? "" : fits(Sg.canLandNear) ? Sg.canLandNear : Sg.canLandNearShort) : ws ? fill(Sg.seen, { words: ws }) : Sg.seenNone;
    text(line, g.faces.length ? fx : Sh.known.x, y + Sh.known.baseline, pair ? Sh.known.greenRole : Sh.known.role, "l");
    const goal = goalRowOf(st, spec, row, y, row.count === 1 ? Sg.pod1 : fill(Sg.podN, { n: row.count }));
    g.goal = goal.mark; text(goal.count, Sh.count.right, y + Sh.count.baseline, Sh.count.role, "r");
    if (g.tag) text(newTag(Sg, Sh, row).text, g.tag[0], y + Sh.tag.baseline + Sh.tag.dy, Sh.tag.role, "c", g.tag[2]);
    return g;
  });
  const O = Sh.head.order, ordered = ring.z === "shelf" && rows.length > 1;   // the order: the pad's chip and its word, on the head's right
  const word = orderWord(st, Sg, order), wx = Sh.head.right - Math.round(word.length * Z.chars.R15);
  const pad = arrival ? arriving.pad : ordered ? [wx - O.gap - O.chip, Sh.head.baseline + O.dy, O.chip, O.chip] : null;
  if (ordered) text(word, Sh.head.right, Sh.head.baseline, Sh.head.orderRole, "r");
  const ok = okOf(st, ring, caps, arrival), F = Z.foot, blue = rows.length || arrival;   // the foot: the blue key and what it opens (whenever the shelf has a row), and ✓'s word
  if (blue) text(Sg.holds.title, F.blue.x, F.blue.baseline, F.blue.role, "l");
  if (ok) text(ok === "hatch" ? Sg.hatch : ok === "shelve" ? Sg.toShelf : Sg.lookCloser, F.ok.right, F.ok.baseline, F.ok.role, "r");
  const pic = { size: [spec.regions.page.rect[2], spec.regions.page.rect[3]], shelfTop: Sh.top - 14, head: { pill }, caps: capPics, rows: rowPics, arrival: arriving ? { strip: arriving.strip, pods: arriving.pods, ring: arriving.ring, scale: arriving.scale, fresh: arriving.fresh, goal: arriving.goal, cards: arriving.cards } : null, keys: { blue: blue ? F.keys.blue : null, pad, ok: ok ? F.keys.ok : null }, ringBorder: C.ring.border };
  const stage = req({ kind: "nursery", id: `nursery:${hash(JSON.stringify(pic))}`, ...pic });
  view.page = { name: "", origin: "", tag: "", stage, hints: { chapters: "", look: "" }, rail: { cells: [] }, scale: { texts } };
  view.line = { ok: ok === "hatch" ? Sg.hatch : ok === "shelve" ? Sg.toShelf : ok ? Sg.lookCloser : null, back: from, subject: "", need: "" };
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = first;
  view.nursery = { rows, caps, ring, first, ok, blue: !!blue };
  view.areas = arrival ? arrivalAreas(arrival, arriving.pods, Z) : nurseryAreas(Z, rowPics, first, pad && ordered ? pad : null);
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

// The pill of a pair pod's page: both parents' names, a face at each end (a parent with no living mibi has none).
function pairPill(st, Z, Sg, row, text) {
  const faces = [], pr = Z.pill.rect;
  const label = fill(Sg.pill, { a: S.cap(row.parents[0]?.name ?? ""), b: S.cap(row.parents[1]?.name ?? "") }), fd = 26, pw = Math.round(label.length * 9.2) + 2 * fd + 40, pill = [pr[0] + pr[2] - pw, pr[1], pw, pr[3], Z.pill.radius];
  row.parents.forEach((q, j) => { const mb = S.mibiById(st, q.id); if (mb) faces.push({ id: faceOf(S.speciesOf(mb), mb, frameOf(S.speciesOf(mb))), x: j ? pill[0] + pw - fd - 10 : pill[0] + 8, y: pill[1] + 2, d: fd }); });
  text(label, pill[0] + 8 + fd, Z.pill.baseline, Z.pill.role, "c", pw - 2 * fd - 16);
  return { pill, faces };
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
// A pod's page: the pod, whose it is, what is known of it, one act (Grow it). Never read: no sample, no price, nothing revealed.
export function podView(view, m, spec, req) {
  const { st, settings, ui } = m, Z = spec.regions.page.podpage, Sg = spec.strings.podpage, texts = [], rows = shelfRowsBy(st, ui.order ?? "newest"), row = rows.find((r) => r.key === ui.podKey) ?? null;
  if (!row) return nurseryView(view, { ...m, ui: { ...ui, view: "nursery" } }, spec, req);   // the row is gone (its pods grew or went): back to the shelf
  const text = (tx, x, base, role, align, w) => { if (tx) texts.push({ text: tx, x: Math.round(x), ...(w ? { w } : {}), base: Math.round(base), role, align }); };
  const pair = row.kind === "pair", G = pair ? { ...Z, ...Z.pair } : Z;   // a pair's page makes room for its green (podpage.pair)
  const fr = frameOf(row.species), kind = S.cap(fr?.species.name ?? ""), free = S.capsuleFree(st) >= 0, mins = S.budMinutes(st, 0, settings), when = whenWords(Sg, mins);
  text(Sg.title, Z.title.x, Z.title.baseline, Z.title.role, "l");
  text(row.kind === "pair" ? fill(Sg.ofPair, { kind }) : row.kind === "line" ? fill(Sg.ofLine, { kind, name: S.cap(row.of ?? "a returned mibi") }) : fill(Sg.ofWild, { kind, where: "at the " + placeOf(row.place) }), Z.origin.x, Z.origin.baseline, Z.origin.role, "l");
  text(fill(spec.strings.nursery.sub, { from: spec.strings.nursery.crumb }), Z.crumb.x, Z.crumb.baseline, Z.crumb.role, "l");   // how she came: ← goes back to the shelf
  const { pill, faces } = pair ? pairPill(st, Z, Sg, row, text) : { pill: null, faces: [] };
  const alike = row.count > 1 ? G.alike.rect : null; if (alike) text(fill(Sg.alike, { n: row.count }), alike[0], alike[1] + G.alike.baseline, G.alike.role, "c", alike[2]);
  // what is known: a pod says what its parents say (the pairing's green, one source with the shelf row and the board, for a pod of your own pair; the Companion's sight for a found one)
  const land = pair ? pairKnown(st, spec, G, text, row) : foundKnown(text, Z, Sg, row.words);
  // the one act, and what it costs: a capsule and time, nothing else
  text(free ? Sg.capsule : Sg.noCapsule, G.say.x, G.say.baseline, G.say.role, "l"); if (free) text(fill(Sg.ready, { when }), G.say.x, G.say.baseline + G.say.pitch, G.say.role, "l");
  const act = ui.act === "letgo" ? "letgo" : "grow";
  const okWord = act === "letgo" ? Sg.letGo : free ? Sg.grow : null;   // the foot's ✓ word says what ✓ does on the lit button (Let it go needs no capsule)
  text(okWord, Z.ok.right, Z.ok.baseline, Z.ok.role, "r");
  text(Sg.letGo, Z.letgo.x + 8, Z.letgo.baseline, Z.letgo.role, "l");
  const flag = goalReach(st, row) ? Z.title.mark : null, pic = { size: [spec.regions.page.rect[2], spec.regions.page.rect[3]], shelfTop: G.shelfTop, goal: flag ? { id: flag.id, x: flag.x, y: flag.y } : null, pod: { id: podId(req, row.species), w: G.pod.w, cx: G.pod.cx, foot: G.pod.foot }, alike: alike ? [...alike, G.alike.radius] : null, pill: pill ?? [0, 0, 0, 0, 0], faces, bars: land.bars, cards: land.cards, ring: null, ok: okWord ? Z.ok.key : null,
    letgo: [...Z.letgo.rect, Z.letgo.radius], letgoRing: act === "letgo", back: null };
  const stage = req({ kind: "podpage", id: `podpage:${hash(JSON.stringify(pic))}`, ...pic });
  view.page = { name: "", origin: "", tag: "", stage, hints: { chapters: "", look: "" }, rail: { cells: [] }, scale: { texts } };
  view.line = { ok: okWord, back: spec.strings.nursery.crumb, subject: "", need: "" };
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = ui.first ?? 0;
  view.nursery = { row, free, act, when };
  const [growLeft, growWidth] = spec.regions.page.touch.ok, [, buttonTop, , buttonHeight] = Z.letgo.rect;
  view.areas = [{ id: "letgo", rect: Z.letgo.rect }];
  if (free) view.areas.push({ id: "grow", rect: [growLeft, buttonTop, growWidth, buttonHeight] });
  return view;
}
