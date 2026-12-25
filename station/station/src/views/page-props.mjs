// Her page as props (station-match-3 slice 1a, station-match-4 slice 1b; the accepted walk-3-page): a hatched mibi on a screen of her own. Pure selectors from the state and the Pods UI to the props of the face's `page`
// state (pods.json regions.page): her name and where she is from, the "All of her" tag, the stage as ONE picture (the room, her, the chips on her body, the ring on the chapter in hand, and the rail band of every chapter
// with its rings and the frame on the chapter in hand), the two hints, and the rail's cells (name, line, where each stands). Props name what is drawn; the cells' x is the spec's space-between rule (regions.page.rail.cell).
//   ui.pods: page (the mibi's id), lane (the chapter in hand)
import * as C from "../care.mjs";
import * as S from "../state.mjs";
import { frameOf } from "../genome.mjs";
import { pageSpotsOf, PAGE_BODY_BOX, closeOf, pagePod } from "../page.mjs";
import { coatOf, PAINTED_COAT } from "../stands.mjs";
import { ownLooks } from "../looks.mjs";
import { shapeOf, scalePlace, shapeModel, openPlace, hasReach, reachPlace } from "../trait-shapes.mjs";
import { roundOf, roundOfCoat, roundWindowOf, squareOf, kindCardOf, reachChipOf, lensCentreOf } from "../trait-crops.mjs";
import { lookName } from "../nursery.mjs";
import { fill, pluralOf } from "./words.mjs";
import { writtenOf } from "../features.mjs";
import { boardColumns } from "../nursery-board.mjs";
import { spreadPins } from "./pin-spread.mjs";
import { gaveOf } from "../cassette-shelf.mjs";
import { measureRole, wrapLines, clipTo } from "../../../ui/specs/measure.mjs";
import { youngBlocks } from "../copies-young.mjs";
import { gridRows, gridLines } from "../copies-grid.mjs";
import { chanceWords } from "../chance-words.mjs";
import { handOf } from "./page-head.mjs";
import { railSub, foundWords, foundWord } from "./rail-words.mjs";
import { mibiReq, figureOf } from "./home-props.mjs";
import { modulesOf } from "./habitat-props.mjs";
import { slotAt, slot as slotOf } from "./requests.mjs";
import HABITAT from "../../../ui/specs/station/habitat.json" with { type: "json" };   // her page says the older page's words: Greet's lines, the held plates, the portrait lines
import SITTING from "../../../ui/specs/station/sitting.json" with { type: "json" };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16).padStart(8, "0"); };
// A look on her board's "hers alone" by the name her card gives it, never a bare number: the trait's name stands before one ("signature count 2"); and its small picture, the page's square card or the kind's card ({ master, window, flip }) or none
const setLook = (look, trait) => (/^\d+$/.test(look) ? `${trait.name.toLowerCase()} ${look}` : look);
const cardOfLook = (sid, traitId, look) => squareOf(sid, traitId, look) ?? kindCardOf(sid, traitId, look);
const isDoings = (ch) => ch.traits.every((t) => t.nature === "doing");

// Her page (station step 2b): a trait about what she does is a stretch of its scale (the wide "roughly known") that narrows with each sighting, a mark once PAGE_SIGHTS pin it down; a set of a doing shows no look until then.
// The stretch holds where she is, placed by a hash of her and the trait so it is not centred on her; her mark and her two copies are left out while it shows.
export function pageModel(st, fr, t, p, others, blank) {
  if (blank) return shapeModel(fr, t, null, others);   // her page, a chapter not yet looked at: every possibility, nothing of hers
  const m = p.page ? S.mibiById(st, p.mibi) : null, f = m ? S.pageKnown(m, t) : 1;
  if (f >= 1) { const full = shapeModel(fr, t, p.genome, others); return !m || S.pageLensed(m, t) ? full : unlensed(full); }
  if (shapeOf(fr, t) !== "scale") return shapeModel(fr, t, null, others);
  const at = scalePlace(fr, t, p.genome)?.shows ?? 0.5, w = 0.7 * (1 - f), off = (parseInt(hash(m.id + ":" + t.id).slice(0, 4), 16) % 61) / 100 + 0.2, lo = clamp(at - off * w, 0, 1 - w);
  return { ...shapeModel(fr, t, p.genome, others, [lo, lo + w]), shows: null, copies: null };
}
// Until the lens has been pointed at a trait, what she carries there is not shown: a scale's two copies, a set's hidden look (its `none` stays as it was, so the card gives no hint).
const unlensed = (model) => (model.shape === "scale" ? { ...model, copies: null } : { ...model, looks: model.looks.map((l) => ({ ...l, hidden: false })) });

// The origin line under her name: her kind, and where she came from (`from.g`: the place she was found or her pod's, as the Vivarium and Let go say it) or, born at home, of whom (`from.of`).
export function originOf(m, Sg) {
  const kind = S.cap(S.spName(m)), parents = m.from?.of, where = S.PLACE_AT[m.from?.g];
  if (parents?.length === 2) return fill(Sg.originBred, { kind, first: S.cap(parents[0]), second: S.cap(parents[1]) });
  return kind + (where ? fill(Sg.originFrom, { where }) : "");
}

// One petal a trait: 1 seen, 0 not yet. A chapter about her body is seen once it is looked at (all its petals); a chapter about what she does fills a petal a trait by watching her.
const petalsOf = (m, ch) => { const looked = S.pageRead(m).includes(ch.id); return ch.traits.map((t) => ((t.nature === "doing" ? S.pageKnown(m, t) >= 1 : looked) ? "1" : "0")).join(","); };

// Her chapter (station-match-5; the accepted walk-4-scale and walk-4-copies): ✓ on a chapter of her page opens it (ui.pods.at "scale"), the trait in hand is ui.pods.trait. It is the same `page` state: the stage is the
// `pagescale` picture and `page.scale.texts` are the words over it, each placed from pods.json regions.page.herScale (the wide form, the only one; the Library shares regions.page.scale). The trait is read from pageModel (her page's own rule: a doing trait a stretch, a mark after the lens).
// Her chapter is the wide form: her close up at the left, the traits as buttons (touch areas trait.<n>), the scale or the cards, and the key in the right column; "Lens" and the way back are the rooms' foot line.
const NUM = ["no looks", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const hexRGB =(h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
// her own coat and marking ("<tint>-<shade>+<lay picture>"), from the chapters she has read, as the room picks it; {} for a kind with no coat traits or an unread coat (the base picture)
export const coatProp = (sp, mb, fr) => { const c = fr ? coatOf(sp, ownLooks(fr, mb)) : null; return c ? { coat: c } : {}; };
export const faceOf =(sp, mb, fr) => `mibi-face-${sp}-${(coatOf(sp, ownLooks(fr, mb)) ?? "").split("+")[0] || PAINTED_COAT[sp] || "between-dark"}-64x64`;
export const gapSay = (pts, barW, words, say, measure) => {   // where "none of yours here yet" goes: the middle of the widest empty stretch of the bar (pins are 0.14 wide), whole on one line if the stretch holds it, else on two lines if it holds the longer half, else nowhere; { mid, lines } or null
  const a = [...pts].sort((p, q) => p - q); let g = { mid: 0.5, w: 1 };
  if (a.length) { const gaps = [{ mid: (a[0] - 0.07) / 2, w: a[0] - 0.07 }]; for (let i = 1; i < a.length; i++) gaps.push({ mid: (a[i - 1] + a[i]) / 2, w: a[i] - a[i - 1] - 0.14 }); gaps.push({ mid: (a.at(-1) + 0.07 + 1) / 2, w: 1 - a.at(-1) - 0.07 }); g = gaps.reduce((b, x) => (x.w > b.w ? x : b)); }
  const room = g.w * barW, wide = (t) => measure(t) + 2 * say.pad; if (room >= wide(words)) return { mid: g.mid, lines: [words] };
  const sp = [...words.matchAll(/ /g)].map((m) => m.index).sort((p, q) => Math.abs(p - words.length / 2) - Math.abs(q - words.length / 2))[0];
  if (sp == null) return null; const lines = [words.slice(0, sp), words.slice(sp + 1)];
  return room >= wide(lines.reduce((longest, line) => (measure(line) > measure(longest) ? line : longest))) ? { mid: g.mid, lines } : null;
};
function scaleScreen(view, m, spec, req, mibi, fr, ch) {
  const { st, ui } = m, R = spec.regions.page, W_ = R.herScale, Z = { ...R.scale, ...W_, sc: { ...R.scale.sc, ...W_.sc }, set: { ...R.scale.set, ...W_.set }, legend: { ...R.scale.legend, ...W_.legend } }, Sg = spec.strings.read, sid = S.speciesOf(mibi), [W, H] = W_.rect.slice(2), ti = clamp(ui.trait ?? 0, 0, ch.traits.length - 1), t = ch.traits[ti];
  const others = st.mibis.filter((x) => !x.released && x.id !== mibi.id && S.speciesOf(x) === sid && x.genome && S.pageRead(x).includes(ch.id));
  const model0 = pageModel(st, fr, t, pagePod(st, mibi.id), others.map((x) => x.genome), false), isScale = model0.shape === "scale";
  // a mibi with a copy past the kind's range (the rare cassette's): her bar is a quarter longer, a notch where "big" ends,
  // her marks where her copies put her
  const far = isScale && mibi.genome && hasReach(fr, t, mibi.genome) ? reachPlace(fr, t) : null;
  const own = far ? openPlace(fr, t, mibi.genome) : null, shows = own && model0.shows != null;
  const model = shows ? { ...model0, shows: own.shows, copies: model0.copies ? own.copies : model0.copies } : model0;
  const copies = isScale && !!model.copies, reach = spec.regions.page.cassettepage.blocks.reach;
  const along = (place) => (far ? place / far : place);   // a place on the kind's range (1 = its high end) along this bar   // a place on the kind's range (1 = its high end) as a place along this page's bar
  const hid = !isScale ? model.looks.find((l) => l.hidden) : null, shown = !isScale ? model.looks.find((l) => l.shows) : null, dusk = copies || !!hid;   // a set after the lens: the look she carries in one blue lens
  const Hd = Z.head, Bt = Z.button, Lg = Z.legend, texts = [], areas = [];
  const gave = gaveOf(mibi),
    gaveHere = gave?.looks.find((look) => look.trait.id === t.id) ?? null,
    cassIcon = spec.regions.page.nursery.shelf.cassettes.icon;
  // what a cassette gave her on this trait (picture 8b): her own record
  const text = textsInto(texts);
  // the traits as buttons, left to right from the column's edge, three to a row (five are three and two), and wrapped sooner where one would pass Bt.right; the rows under them move down by what the buttons need, lens or not (nothing jumps when the lens is pressed)
  const chipW = (tr) => Math.round(Bt.pad + tr.name.length * Bt.perChar), cells = []; let cx = Bt.x, row = 0;
  ch.traits.forEach((tr, i) => { const width = chipW(tr); if (i > 0 && (i % Bt.perRow === 0 || cx + width > Bt.right)) { row++; cx = Bt.x; } cells.push({ i, tr, x: cx, y: Bt.y + row * (Bt.h + Bt.gap), w: width }); cx += width + Bt.gap; });
  const T = Z.top + row * (Bt.h + Bt.gap), top = T + Z.sc.top;
  const X = (s) => Math.round(Z.x0 + s * (Z.x1 - Z.x0));
  // the head: the chapter's ring (one petal a trait: the one in hand orange, the one the lens has been pointed at blue) and its name
  const read = S.pageRead(mibi).includes(ch.id), petals = ch.traits.map((tr, i) => (S.pageLensed(mibi, tr) ? "g" : i === ti ? "c" : (tr.nature === "doing" ? S.pageKnown(mibi, tr) >= 1 : read) ? "1" : "0")).join(",");
  text(S.cap(mibi.name), R.name.x, R.name.baseline, R.name.role, "l");
  text(copies ? fill(Sg.scaleCopiesHead, { traits: pluralOf(t.name.toLowerCase()) }) : hid ? fill(Sg.setHead, { look: (/s$/.test(hid.look) ? "" : "a ") + hid.look }) : ch.name, Hd.nameX, Hd.nameBase, Hd.nameRole, "l");
  const chips = [];
  if (!dusk) cells.forEach((cell) => { chips.push({ x: cell.x, y: cell.y, w: cell.w, h: Bt.h, on: cell.i === ti, scale: shapeOf(fr, cell.tr) === "scale" }); areas.push({ id: "trait." + cell.i, rect: [cell.x, cell.y, cell.w, Bt.h] });
    text(cell.tr.name, cell.x + Bt.textX, cell.y + Bt.base, cell.i === ti ? Bt.onRole : Bt.role, "l"); });
  else if (hid && shown) text(fill(Sg.setUnder, { look: shown.look }), Z.set.under.x, Bt.y + Bt.base, Z.set.under.role, "l");   // "under her amber coat" stands where the buttons were
  // the one line
  const kindLine = !isScale ? fill(Sg.setKind, { Trait: t.name, Art: S.art(S.spName(mibi), true), n: NUM[model.looks.length] ?? String(model.looks.length), kind: S.cap(S.spName(mibi)) }) : copies ? fill(Sg.scaleCopiesKind, { Trait: t.name }) : fill(far ? Sg.scaleKindReach : Sg.scaleKind, { Trait: t.name, Art: S.art(S.spName(mibi), true), kind: S.cap(S.spName(mibi)), low: model.ends[0], high: model.ends[1] });
  // a line the column is too narrow for goes on to a second line, broken at a space (the face says one line a text)
  const lines = []; kindLine.split(" ").forEach((word) => { const last = lines.length - 1; if (last >= 0 && lines[last].length + 1 + word.length <= Z.kind.maxChars) lines[last] += " " + word; else lines.push(word); });
  lines.forEach((ln, i) => (copies ? text(ln, Bt.x, Bt.y + Bt.base + i * Z.kind.pitch, Z.kind.role, "l") : text(ln, Z.kind.x, T + Z.kind.base + i * Z.kind.pitch, Z.kind.role, "l")));   // a scale after the lens: the sentence stands where the buttons were
  // what a feature wrote on this trait (features.json), under the sentence
  const written = copies ? "" : writtenOf(mibi, t.id);
  if (written) text(written, Z.kind.x, T + Z.kind.base + lines.length * Z.kind.pitch, Z.kind.role, "l");
  // the scale: the kind's pictured ends and middle, the bar, her mark, the others' faces
  const sc = {
    ends: [], bar: null, rough: null, she: null, cop: null, link: null, pins: [], cass: null, legend: { dot: null, bar: null, cass: null }
  };
  // the right key: the dashed stretch's ("roughly known"), or, on a trait
  // the cassette wrote, the blue copy's: a small cassette, the blue bar and whose
  const blueKey = (words, up = 0) => { const width = Math.round(words.length * Lg.perChar), base = Lg.base - up; sc.legend.bar = [
    Lg.right - width - Lg.barGap - Lg.barW, base - 15, Lg.barW, Lg.barH
  ]; text(words, Lg.right, base, Lg.blueRole, "r");
    if (gaveHere) {
      const cass = Z.sc.cass;
      sc.legend.cass = [sc.legend.bar[0] - cass.keyGap - cass.d, base - 15 + Math.round((Lg.barH - cass.d) / 2), cass.d, cass.radius];
    } };   // up: a line above the key's own (after the lens the left key is long)
  if (isScale) {
    const mast = roundOf(sid, t.id) ?? [null, null, null], A = Z.sc.anchor, B = Z.sc.bar;
    [0, 0.5, 1].forEach((s, i) => { sc.ends.push({ cx: X(along(s)), cy: top + A.d / 2, d: A.d, master: mast[i], ...roundWindowOf(sid, t.id, i) }); if (i !== 1) text(model.ends[i / 2], clamp(X(along(s)) - Z.end.w / 2, Bt.x, Bt.right - Z.end.w), top + A.wordBase, A.role, "c", Z.end.w); });
    const chip = { master: reachChipOf(sid, t.id), ...roundWindowOf(sid, t.id, 2) };   // the far end: the signed reach chip
    if (far) sc.ends.push({ ...sc.ends[0], cx: X(1), ...chip });
    const farLeft = clamp(X(1) - Z.end.w / 2, Bt.x, Bt.right - Z.end.w);
    if (far) text(spec.strings.cassette.pastBig, farLeft, top + A.wordBase, reach.farRole, "c", Z.end.w);
    sc.bar = { x0: Z.x0, x1: Z.x1, y: top + B.y, h: B.h, over: B.over, grad: (Z.grads[t.id] ?? Z.grads.default).map(hexRGB), ticks: [0, 0.5, 1].map((s) => X(along(s))), reach: far ? X(along(1)) : null, tick: [top + B.tick[0], top + B.tick[1]] };
    if (model.rough) sc.rough = [X(along(model.rough[0])), X(along(model.rough[1])), top + Z.sc.rough.y, Z.sc.rough.h];
    const P = Z.sc.pin, pinTop = top + (copies ? P.topCopies : P.top), pts = [];
    if (model.shows != null) { sc.she = { x: X(along(model.shows)), y: top + Z.sc.she.cy, d: Z.sc.she.d }; sc.pins.push({ x: X(along(model.shows)), top: pinTop, face: faceOf(sid, mibi, fr), her: true }); pts.push(along(model.shows)); text(S.cap(mibi.name), X(along(model.shows)) - P.w / 2, pinTop + P.name, P.herRole, "c", P.w); }
    // every other of yours has a pin, the same on Tint as on Shade
    const near = others.map((o) => ({ mibi: o, at: (far ? openPlace(fr, t, o.genome) : scalePlace(fr, t, o.genome))?.shows })).filter((x) => x.at != null);
    spreadPins(near.map((x) => along(x.at)), pts).forEach((at, i) => {
      const o = near[i].mibi; sc.pins.push({ x: X(at), top: pinTop, face: faceOf(sid, o, fr), her: false }); pts.push(at); text(S.cap(o.name), X(at) - P.w / 2, pinTop + P.name, P.role, "c", P.w); });
    // the small cassette stands above its mark; where that is over the word of a bar's end (the end's words are above the bar) it stands under the mark
    const endBoxes = [0, 1].map((i) => { const left = clamp(X(along(i)) - Z.end.w / 2, Bt.x, Bt.right - Z.end.w); return [left, left + Z.end.w]; });
    if (far) endBoxes.push([farLeft, farLeft + Z.end.w]);   // the "past big" word is over the far end too
    const cassAt = (x) => {
      const cass = Z.sc.cass, y = top + Z.sc.cop.cy, high = Z.sc.cop.h;
      const overWord = endBoxes.some(([from, to]) => x + cass.d / 2 > from && x - cass.d / 2 < to);
      return { x, y, h: high, icon: [x - cass.d / 2, overWord ? y + high / 2 + cass.gap : y - high / 2 - cass.gap - cass.d, cass.d, cass.radius] };
    };
    // the copy the cassette wrote: a blue mark with the small cassette above it (the mark is her own
    // copy's place; the two copies show only after the lens, this one always), the key at the foot says whose
    if (gaveHere && !copies) {
      const place = (far ? own : scalePlace(fr, t, mibi.genome))?.copies?.[gave.at];
      if (place != null) sc.cass = cassAt(X(along(place)));
    }
    if (gaveHere && copies) sc.cass = { ...cassAt(X(along(model.copies[gave.at]))), marked: true };
    if (copies) { sc.cop = { xs: model.copies.map((copy) => X(along(copy))), y: top + Z.sc.cop.cy, h: Z.sc.cop.h }; const [a, b] = model.copies.map((copy) => X(along(copy))).sort((p, q) => p - q); sc.link = { x0: a, x1: b, y: top + Z.sc.link.y, h: Z.sc.link.h }; }
    else { const say = gapSay(pts, Z.x1 - Z.x0, Sg.scaleNone, Z.sc.say, measureRole(m.metrics, m.frameSpec, Z.sc.say.role)); say?.lines.forEach((l, i) => text(l, X(say.mid) - Z.sc.say.w / 2, top + Z.sc.say.base + i * Z.sc.say.pitch, Z.sc.say.role, "c", Z.sc.say.w)); }
    // the key at the column's foot: what the gold mark and the blue marks are (the lens has said the blue ones); after the lens, what the two copies mean for a young
    if (copies) {
      text(Sg.scaleYoung, Lg.x, Lg.base, Lg.blueRole, "l");
      if (gaveHere) blueKey(fill(Sg.cassetteKey, { Name: gave.name }), Z.sc.cass.keyUp);
    }
    else { if (model.shows != null) { sc.legend.dot = [Lg.dotX, Lg.base + Lg.dotDy]; text(Sg.scaleHere, Lg.x + 20, Lg.base, Lg.role, "l"); }
      blueKey(gaveHere ? fill(Sg.cassetteKey, { Name: gave.name }) : Sg.scaleUnknown); }
  }
  // a set: one card a look (gold what she shows, a dashed blue rim the look she carries once the lens showed it, a dashed pale rim a look none of yours has), its word, and the small faces of yours that show or carry it
  const set = { cards: [], kin: [], pill: { w: Z.set.pill.w, h: Z.set.pill.h, dy: Z.set.pill.dy } };
  if (!isScale) {
    const Q = Z.set, n = model.looks.length, cardTop = T + Q.top, theirs = others.map((o) => ({ o, looks: shapeModel(fr, t, o.genome).looks }));
    let marked = false;
    model.looks.forEach((l, i) => {
      const x = Q.x0 + (n > 1 ? Math.round((i * (Q.x1 - Q.x0 - Q.card)) / (n - 1)) : 0), rim = l.shows ? "gold" : l.hidden ? "blue" : l.none ? "dash" : "solid", sq = squareOf(sid, t.id, l.look), kin = [];
      // a look with no picture draws no square: its word keeps the rim and the small cassette
      const bare = sq ? null : [x - 7, cardTop + Q.label.base - 17, Q.card + 14, 23];
      const given = gaveHere && l.look === gaveHere.word && (l.shows || l.hidden) ? [
        x + Q.card - 8, bare ? bare[1] - 10 : cardTop - 14, Z.sc.cass.d, Z.sc.cass.radius
      ] : null;
      // the card of the look the cassette gave her
      if (given) marked = true;
      // a blend lights two cards (bands and patches): one "she shows", on the first, the pills would meet
      const pillHere = !l.shows || i === model.looks.findIndex((x) => x.shows);
      set.cards.push({
        x, y: cardTop, s: Q.card, rim, ...(given ? { cass: given } : {}), master: sq?.master ?? null, window: sq?.window ?? null,
        ...(bare ? { bare } : {}),
        bright: l.hidden ? 1.25 : 1, pill: l.shows && pillHere ? "gold" : l.hidden ? "blue" : ""
      });
      if ((l.shows && pillHere) || l.hidden) text(
        l.shows ? Sg.setShows : Sg.setCarries, x + Q.card / 2 - Q.pill.w / 2, cardTop + Q.pill.dy + Q.pill.base, Q.pill.role, "c", Q.pill.w
      );
      text(l.look, x - 7, cardTop + Q.label.base, Q.label[l.shows ? "shows" : l.hidden ? "carries" : l.none ? "none" : "role"] ?? Q.label.role, "c", Q.card + 14);
      if (l.shows) kin.push({ face: faceOf(sid, mibi, fr), her: true });
      for (const q of theirs) if (q.looks[i]?.shows) kin.push({ face: faceOf(sid, q.o, fr), her: false });
      const K = Q.kin, w = kin.length * K.d + Math.max(0, kin.length - 1) * K.gap; kin.forEach((k, j) => set.kin.push({ ...k, x: Math.round(x + Q.card / 2 - w / 2 + j * (K.d + K.gap)), y: cardTop + K.dy - K.d / 2, d: K.d }));
    });
    // the key at the column's foot says what a dashed rim is, only where one is drawn (a look with no picture draws no dashed rim: bareRim)
    if (set.cards.some((card) => card.rim === "dash" && !card.bare)) text(Sg.setNote, Q.say.x, Q.say.base, Q.say.role, "l");
    if (marked) blueKey(fill(Sg.cassetteKey, { Name: gave.name }));
  }
  // the picture: her close up with the ring on the chapter's place; after the lens, dimmed, with the two copies (a set: the look she carries) in one blue lens
  let body, lens, halves = null;
  if (dusk) { const C = Z.dusk, sq = hid ? squareOf(sid, t.id, hid.look) : null, mast = copies ? roundOfCoat(sid, t.id) : null;
    body = Z.close.body; lens = { cx: C.cx, cy: C.cy, d: C.d, zoomW: C.zoomW, ...(hid ? { ox: Z.set.lens.ox, oy: Z.set.lens.oy } : {}) };
    // a kind after the Loika looks at the middle of its own coat window
    const at = lensCentreOf(sid, t.id, hid?.look), zoom = (hid ? Z.set.lens : C).zoomW / 304;
    if (at) lens = { ...lens, ox: Math.round(lens.d / 2 - at[0] * zoom), oy: Math.round(lens.d / 2 - at[1] * zoom) };
    halves = hid ? (sq ? [sq.master] : null) : mast ? model.copies.map((c) => mast[c < 0.5 ? 0 : 2]) : null; }
  else { const C = Z.close, bh = Math.round((C.body.w * 312) / 304), [fx, fy] = closeOf(sid, ch.id, null, coatProp(sid, mibi, fr).coat);
    body = C.body; lens = { cx: C.body.left + Math.round(fx * C.body.w), cy: C.body.top + Math.round(fy * bh), d: C.d, zoomW: C.zoomW, fx, fy }; }
  const pic = {
    species: sid, ...coatProp(sid, mibi, fr), size: [W, H], dusk, copies, body, lens, halves, panel: { x: Z.panel.x },
    ring: { cx: Hd.cx, cy: Hd.cy, s: Hd.ring, chapter: ch.id, petals }, chips, sc, set,
    ...(gaveHere ? { cassIcon: { id: gave.rare ? cassIcon.rareId : cassIcon.id, window: cassIcon.window } } : {})
  };
  const stage = req({ kind: "pagescale", id: `pagescale:${sid}:${hash(JSON.stringify(pic))}`, ...pic });
  return { page: { name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] }, scale: { texts } }, areas, trait: t, lens: S.canLens(mibi, ch, t), held: S.lensHeld(mibi, ch, t) };
}

// The face's words over a page picture: `text(words, left, base, role, align, width)` puts one into the page's `texts` list
const textsInto = (texts) => (tx, x, base, role, align, w) => {
  if (tx) texts.push({ text: tx, x: Math.round(x), ...(w ? { w } : {}), base: Math.round(base), role, align });
};
// Her board (station-match-7; the accepted walk-5-glance): "All of her" and the blue key open it (ui.pods.at "board"). The stage is the `pageboard` picture and `page.scale.texts` the words over it (the same list her chapters use),
// each placed from pods.json regions.page.board. Every trait of her kind is one small row in its own shape, a chapter a head; what a row shows comes from pageModel (an unlooked body chapter is shut, a doing a stretch, what she carries only after the lens).
function boardScreen(view, m, spec, req, mibi, fr) {
  const { st } = m, R = spec.regions.page, Bd = { ...R.board, ...R.herBoard }, Sg = spec.strings.read, sid = S.speciesOf(mibi);
  const [W, H] = Bd.rect.slice(2), texts = [], pod = pagePod(st, mibi.id), groups = [], areas = [], colY = [Bd.top, Bd.top];
  const text = textsInto(texts);
  const colOf = boardColumns(fr.chapters);   // the columns: the first half of the chapters about her body left, the rest right; those about what she does alternate, left first (nursery-board.mjs, shared with the shelf's board)
  const rows = Math.max(...[0, 1].map((c) => fr.chapters.filter((x) => colOf.get(x.id) === c).reduce((n, ch) => n + ch.traits.length, 0))), groupsIn = Math.max(...[0, 1].map((c) => fr.chapters.filter((x) => colOf.get(x.id) === c).length));
  const rowH = clamp(Math.floor((Bd.foot - Bd.top - groupsIn * (Bd.head + 3 + Bd.gap)) / Math.max(1, rows)), Bd.rowMin, Bd.row);   // a kind with more traits than fit gets slimmer rows, never a second page
  text(S.cap(mibi.name), Bd.who.x, Bd.who.nameBase, Bd.who.nameRole, "l");
  text(S.cap(S.spName(mibi)), Bd.who.x, Bd.who.kindBase, Bd.who.kindRole, "l");
  const label = [0, 1].map((c) => Math.max(Bd.label, ...fr.chapters.filter((x) => colOf.get(x.id) === c).flatMap((x) => x.traits.map((t) => Math.ceil(t.name.length * Bd.namePerChar) + Bd.nameGap))));   // a column's label width: no name clipped or touching its row's shape (the longest name sets it)
  const alone = [];   // what only she has among your mibis (the accepted "HERS ALONE"): a scale she stands at an end of with none of yours near, a look she shows or carries that none of yours has
  fr.chapters.forEach((ch) => {
    const col = colOf.get(ch.id), C = Bd.cols[col], barW = C.w - label[col] - Bd.barGap, y0 = colY[col], looked = S.pageRead(mibi).includes(ch.id), doing = isDoings(ch), shutChapter = !looked && !doing;
    const others = st.mibis.filter((x) => !x.released && x.id !== mibi.id && S.speciesOf(x) === sid && x.genome && S.pageRead(x).includes(ch.id)).map((x) => x.genome);
    const sights = doing ? Math.min(...ch.traits.map((t) => Math.round(S.pageKnown(mibi, t) * S.PAGE_SIGHTS))) : S.PAGE_SIGHTS;
    const note = shutChapter ? Sg.boardToLook : doing ? (sights <= 0 ? Sg.boardNotSeen : sights === 1 ? Sg.boardSeenOnce : sights < S.PAGE_SIGHTS ? Sg.boardWatch : "") : "";
    const quiet = shutChapter || (doing && sights <= 0);
    text(ch.name, C.x + 31, y0 + Bd.headBase, Bd.headRole, "l"); text(note, C.x + C.w - 2, y0 + Bd.headBase, Bd.noteRole, "r");
    const g = { chapter: ch.id, x: C.x, y: y0, dim: quiet, rows: [] }; let y = y0 + Bd.head + 3;
    const T = Bd.touch;   // the chapter's name is what a finger taps (the rows are too close); a tap between rows does nothing
    areas.push({ id: "chapter." + fr.chapters.indexOf(ch), rect: [C.x - T.pad, y0 + T.dy, C.w + 2 * T.pad, T.h] });
    for (const t of ch.traits) {
      const model = pageModel(st, fr, t, pod, others, shutChapter), cy = y + rowH / 2, bx = C.x + label[col], row = { cy, bx, shut: false, scale: null, set: null };
      if (model.shape === "scale") { row.scale = { w: barW, at: model.shows, rough: model.rough, copies: model.copies, others: model.others }; row.shut = model.shows == null && !model.rough; }
      else { const ls = model.looks, sh = ls.findIndex((l) => l.shows), cr = ls.findIndex((l) => l.hidden); row.set = { n: ls.length, step: Bd.step, found: ls.flatMap((l, k) => (l.others > 0 && !l.shows ? [k] : [])), shows: sh >= 0 ? sh : null, carries: cr >= 0 ? cr : null }; row.shut = sh < 0 && !ls.some((l) => l.others > 0); }
      if (others.length && !shutChapter) {
        if (model.shape === "scale" && model.shows != null && !model.rough) { const a = model.shows, end = a <= 0.25 ? model.ends[0] : a >= 0.75 ? model.ends[1] : ""; if (end && model.others.every((o) => Math.abs(o - a) > 0.2)) alone.push({ kind: "scale", text: S.cap(lookName(true, end, t.name)), master: roundOfCoat(sid, t.id)?.[a <= 0.25 ? 0 : 2] ?? null }); }   // the signed round portrait of that coat end where one maps, else the code mark
        else if (model.shape === "set") { const sh = model.looks.find((l) => l.shows && l.others === 0), cr = model.looks.find((l) => l.hidden && l.others === 0);
          if (sh) alone.push({ kind: "shows", text: S.cap(setLook(sh.look, t)), card: cardOfLook(sid, t.id, sh.look) }); if (cr) alone.push({ kind: "carries", text: fill(Sg.boardAloneCarries, { look: (/^\d+$|s$/.test(cr.look) ? "" : "a ") + setLook(cr.look, t) }), card: cardOfLook(sid, t.id, cr.look) }); } }
      text(t.name, C.x, cy + Bd.rowBase - 14, row.shut ? Bd.shutRole : Bd.nameRole, "l");
      g.rows.push(row); y += rowH;
    }
    groups.push(g); colY[col] = y + Bd.gap;
  });
  const Al = Bd.alone, aloneItems = alone.slice(0, Al.max).map((it, k) => ({ kind: it.kind, x: Al.x, y: Al.top + k * Al.pitch, d: Al.d, master: it.master ?? it.card?.master ?? null, window: it.card?.window ?? null, flip: !!it.card?.flip }));
  if (aloneItems.length) { text(Sg.boardAlone, Al.x, Al.headBase, Al.headRole, "l"); aloneItems.forEach((it, k) => text(alone[k].text, Al.x + (it.master ? Al.d + Al.gap : 0), it.y + Al.base, Al.role, "l")); }   // a look with no picture is its name alone
  const Lg = Bd.legend, items = []; let lx = Lg.x;
  for (const [kind, word] of [["scale", Sg.boardLgScale], ["set", Sg.boardLgSet], ["shows", Sg.boardLgShows], ["carries", Sg.boardLgCarries], ["others", Sg.boardLgOthers]]) {
    items.push({ x: lx, kind }); const tx = lx + Lg.glyph[kind] + Lg.glyphGap; text(word, tx, Lg.y + 5, Lg.role, "l"); lx = tx + Math.round(word.length * Lg.perChar) + Lg.gap; }
  const pill = Bd.pill;   // the door to her Both copies view
  text(Sg.copies, pill.x, pill.base, pill.role, "c", pill.w); areas.push({ id: "copies", rect: [pill.x, pill.y, pill.w, pill.h] });
  const legend = { y: Lg.y, items };
  const pic = { species: sid, ...coatProp(sid, mibi, fr), size: [W, H], body: Bd.body, alone: aloneItems, groups, legend, pill };
  const stage = req({ kind: "pageboard", id: `pageboard:${sid}:${hash(JSON.stringify(pic))}`, ...pic });
  const hints = { chapters: "", look: "" };
  return { page: { name: "", origin: "", tag: "", stage, wide: true, hints, rail: { cells: [] }, scale: { texts } }, areas };
}

// Her Both copies view (owner 2026-12-18 19:2x; pods.json regions.page.herCopies): a level under her board (ui.pods.at "copies").
// Her small portrait and her name, then "Her young" (copies-young.mjs): one pairing at a time, the partner in the head, what the pairing
// said beside what the young show. The trait grid under it is the next build; its space stays empty.
const sayChance = (words, pairing, row) => (row.said <= 0 ? (row.pin ? words.copiesNeverWear : words.copiesNever)
  : fill(row.pin ? words.copiesWear : words.copiesGet, { chance: chanceWords(pairing, row.said) }));
const sayShown = (words, row, hatched) => (row.of === 0 ? words.copiesUnlooked
  : fill(row.shown === 1 ? words.copiesShowsOne : words.copiesShows, { shown: row.shown, total: row.of })
    + (hatched > row.of ? fill(words.copiesMissing, { n: hatched - row.of }) : ""));
// One look of the young block: what it is, what the pairing said, what the young show, and how the two relate
function youngRow(text, spec, block, row, top, hatched) {
  const words = spec.strings.read, base = top + 22;
  text(row.label, block.x, base, block.rowRole, "l");
  text(sayChance(words, spec.strings.pairing, row), block.saidX, base, block.saidRole, "l");
  text(sayShown(words, row, hatched), block.showX, base, row.of === 0 ? block.relRole : block.showRole, "l");
  text(row.kind === "scale" ? words.copiesBlend : words.copiesHides, block.relX, base + block.relBase, block.relRole, "l");
}
// The arrows and the count, only from two pairings: ◀ pairing i of n ▶ at the right, each arrow a finger's area
function pairingArrows(model, words, arrows, at, total) {
  const count = fill(words.copiesPairing, { at: at + 1, total }), width = measureRole(model.metrics, model.frameSpec, arrows.role)(count);
  const next = arrows.right - arrows.w, prev = next - 2 * arrows.gap - width - arrows.w;
  const rect = (left) => [left, arrows.base + arrows.dy, arrows.w, arrows.h];
  const glyph = (mark, left) => [mark, left, arrows.base, arrows.role, "c", arrows.w];
  return {
    words: [glyph("\u25b6", next), glyph("\u25c0", prev), [count, next - arrows.gap - width, arrows.base, arrows.role, "l"]],
    areas: [{ id: "partner.next", rect: rect(next) }, { id: "partner.prev", rect: rect(prev) }]
  };
}
// Which lines of the grid are on the stage: the lines that fit above `layout.bottom` at this pitch; when there are more, the grid scrolls
// with the ring (the ringed row's last line is the last one shown at most), as the Station's long lists do.
function gridWindow(layout, top, pitch, lines, ringLine) {
  const visible = Math.floor((layout.bottom - top - layout.first) / pitch) + 1;
  const off = clamp(ringLine - visible + 1, 0, Math.max(0, lines - visible));
  return { baseOf: (line) => top + layout.first + (line - off) * pitch, shown: (line) => line >= off && line < off + visible };
}
// The column heads of both halves
function gridHeads(text, words, layout, top, carriesAt) {
  for (const [half, left] of layout.halves.entries()) {
    text(words.gridTrait, left + layout.trait, top + layout.headBase, layout.headRole, "l");
    text(words.gridShows, left + layout.shows, top + layout.headBase, layout.headRole, "l");
    text(words.gridCarries, left + carriesAt[half], top + layout.headBase, layout.headRole, "l");
  }
}
// The right end of the words in a half: the ring's own padding stays clear of them
const gridRight = (layout) => layout.w - 2 * layout.ring.pad;
// Where each half's CARRIES column starts: the specced place, moved right just enough for the longest SHOWS word of that half
// to stand whole, and no further than the half's longest CARRIES word allows (when that cannot stand on one line, it wraps)
function gridCarriesAt(layout, rows, measure, words) {
  return layout.halves.map((_, half) => {
    const mine = rows.filter((one) => one.col === half);
    const wide = (pick, role) => Math.max(0, ...mine.map((one) => measure(role(one))(pick(one))));
    const showsW = wide((one) => one.shows.text, (one) => (one.shows.known ? layout.showsRole : layout.unknownRole));
    const carriesW = Math.max(measure(layout.headRole)(words.gridCarries),
      wide((one) => one.carries.text ?? words.gridUnknown, (one) => (one.carries.text != null ? layout.knownRole : layout.unknownRole)));
    const most = Math.max(layout.carries, gridRight(layout) - Math.ceil(carriesW));
    return clamp(layout.shows + Math.ceil(showsW) + layout.gap, layout.carries, most);
  });
}
// What she shows at one row, as the lines it takes in the SHOWS column: one, or two when the word is wider than the column
// (every line of it; the row grows with them)
function showsLines(layout, one, room, measureOf) {
  return wrapLines(measureOf(one.shows.known ? layout.showsRole : layout.unknownRole), one.shows.text, room);
}
// The same for what she carries, in the room from its column to the half's right end
function carriesLines(layout, one, carriesAt, words, measureOf) {
  const known = one.carries.text != null, role = known ? layout.knownRole : layout.unknownRole;
  return wrapLines(measureOf(role), one.carries.text ?? words.gridUnknown, gridRight(layout) - carriesAt);
}
const rowLines = (layout, one, carriesAt, words, measureOf) => Math.max(
  showsLines(layout, one, carriesAt - layout.shows - layout.gap, measureOf).length,
  carriesLines(layout, one, carriesAt, words, measureOf).length);
// One row's three words: its trait, what she shows, what she carries (known in blue, not known dim);
// a SHOWS or CARRIES word wider than its column wraps onto more lines (nothing is cut)
function gridRowTexts(text, words, layout, one, place) {
  const { base, carriesAt, pitch, showsRoom, measureOf } = place, left = layout.halves[one.col], known = one.carries.text != null;
  const showsRole = one.shows.known ? layout.showsRole : layout.unknownRole, carriesRole = known ? layout.knownRole : layout.unknownRole;
  text(one.trait.name, left + layout.trait, base, layout.traitRole, "l");
  const lines = showsLines(layout, one, showsRoom, measureOf);
  lines.forEach((line, at) => text(line, left + layout.shows, base + at * pitch, showsRole, "l"));
  const said = carriesLines(layout, one, carriesAt, words, measureOf);
  said.forEach((line, at) => text(line, left + carriesAt, base + at * pitch, carriesRole, "l"));
}
// The trait grid under her young (copies-grid.mjs): TRAIT / SHOWS / CARRIES in two halves, the ring on one row (ui.pods.row),
// a finger on a row an area. Returns the ring's rectangle for the picture and the foot's middle line for the ringed row.
function gridBlock(model, spec, text, mibi, place) {
  const { frame, top, areas } = place, cp = spec.regions.page.herCopies, layout = cp.grid, ring = layout.ring;
  const words = spec.strings.read, { st, ui } = model;
  const modelOf = (trait, others, shut) => pageModel(st, frame, trait, pagePod(st, mibi.id), others, shut);
  const measureOf = (role) => measureRole(model.metrics, model.frameSpec, role);
  const { rows, heads } = gridRows(st, spec, mibi, frame, modelOf);
  const carriesAt = gridCarriesAt(layout, rows, measureOf, words), roomOf = (one) => carriesAt[one.col] - layout.shows - layout.gap;
  const lines = gridLines(rows, heads, (one) => rowLines(layout, one, carriesAt[one.col], words, measureOf));
  const pitch = clamp(Math.floor((layout.bottom - top - layout.first) / Math.max(1, lines - 1)), layout.pitchMin, layout.pitch);
  const at = clamp(ui.row ?? 0, 0, Math.max(0, rows.length - 1)), row = rows[at];
  const { baseOf, shown } = gridWindow(layout, top, pitch, lines, row ? row.line + row.span - 1 : 0);
  // a row's touch area is never taller than the step, so no two overlap (the ring keeps its size: a shorter one cuts the words' feet)
  const height = Math.min(ring.h, pitch), dy = ring.dy + Math.floor((ring.h - height) / 2);
  gridHeads(text, words, layout, top, carriesAt);
  for (const head of heads.filter((one) => shown(one.line))) {
    text(head.chapter.name, layout.halves[head.col], baseOf(head.line), layout.chapterRole, "l");
  }
  rows.forEach((one, index) => {
    if (!shown(one.line) || !shown(one.line + one.span - 1)) return;
    const place = { base: baseOf(one.line), carriesAt: carriesAt[one.col], pitch, measureOf, showsRoom: roomOf(one) };
    gridRowTexts(text, words, layout, one, place);
    areas.push({ id: "row." + index, rect: [layout.halves[one.col], baseOf(one.line) + dy, layout.w, height + (one.span - 1) * pitch] });
  });
  const box = row && {
    x: layout.halves[row.col] - ring.pad, y: baseOf(row.line) + ring.dy, w: layout.w,
    h: ring.h + (row.span - 1) * pitch, radius: ring.radius
  };
  return { foot: row ? row.foot : "", ring: box || null };
}
// The young block of one pairing: head, column titles, a row per look; the pairing printed no number (no aim to set): one line
// in the rows' colour in place of the titles and the empty rows
function youngBlock(model, spec, text, pairing, { at, total }) {
  const cp = spec.regions.page.herCopies, words = spec.strings.read, block = cp.young, areas = [];
  text(fill(words.copiesHead, { name: pairing.partner.toUpperCase(), count: pairing.hatched }), block.x, block.headBase, block.headRole, "l");
  if (pairing.rows.length) {
    text(words.copiesSaid, block.saidX, block.headBase, block.colRole, "l");
    text(words.copiesShow, block.showX, block.headBase, block.colRole, "l");
  } else {
    text(words.copiesNoNumbersShort, block.x, block.line.base, block.rowRole, "l");
  }
  if (total > 1) {
    const arrows = pairingArrows(model, words, cp.arrows, at, total);
    arrows.words.forEach((word) => text(...word)); areas.push(...arrows.areas);
  }
  pairing.rows.forEach((row, index) => youngRow(text, spec, block, row, block.top + index * block.pitch, pairing.hatched));
  return areas;
}
function copiesScreen(model, spec, req, mibi, frame) {
  const { st, ui } = model, cp = spec.regions.page.herCopies, words = spec.strings.read, block = cp.young, texts = [], areas = [];
  const text = textsInto(texts);
  text(words.copies, cp.title.x, cp.title.base, cp.title.role, "l");
  text(`${S.cap(mibi.name)} \u00b7 ${originOf(mibi, words)}`, cp.who.x, cp.who.base, cp.who.role, "l");
  const blocks = youngBlocks(st, spec, mibi), total = blocks.length;
  const at = clamp(ui.partner ?? 0, 0, Math.max(0, total - 1)), pairing = blocks[at];
  if (!pairing) text(words.copiesNone, block.none.x, block.none.base, block.none.role, "l");
  else areas.push(...youngBlock(model, spec, text, pairing, { at, total }));
  const top = !pairing ? cp.gridTopNone : pairing.rows.length ? cp.gridTop : cp.gridTopLine;
  const grid = gridBlock(model, spec, text, mibi, { frame, top, areas });
  const species = S.speciesOf(mibi), body = cp.body, size = cp.rect.slice(2);
  const pic = { species, ...coatProp(species, mibi, frame), size, body, alone: [], groups: [], legend: { items: [] }, rowRing: grid.ring };
  const stage = req({ kind: "pageboard", id: `pageboard:${species}:${hash(JSON.stringify(pic))}`, ...pic });
  const hints = { chapters: "", look: "" };
  const page = { name: "", origin: "", tag: "", stage, wide: true, hints, rail: { cells: [] }, scale: { texts } };
  return { page, areas, foot: grid.foot };
}
// Her chapter marks, kept in the old window's coordinates (page.mjs PAGE_SPOTS), stand on her body at the wide form's size: the body box maps one to the other
function markSpots(sid, chs, ch, mibi, body) {
  const k = body.w / PAGE_BODY_BOX.w, mapX = (x) => Math.round(body.x + (x - PAGE_BODY_BOX.x) * k), mapY = (y) => Math.round(body.y + (y - PAGE_BODY_BOX.y) * k);
  return pageSpotsOf(sid).filter((s) => chs.some((c) => c.id === s.chapter)).map((s) => ({
    chapter: s.chapter, at: [mapX(s.at[0]), mapY(s.at[1])], line: [mapX(s.line[0]), mapY(s.line[1]), mapX(s.line[2]), mapY(s.line[3])],
    ring: ch && s.chapter === ch.id ? petalsOf(mibi, ch) : "" }));
}
// A row a chapter: its petals, the line at the right, where it stands (rows fill from `top`, higher for a kind with more chapters than fit:
// the face places the words by the same rule). Still to see: "to see" (a look costs nothing); seen: what was found, cut to the room, or "seen".
function railCells(model, mibi, chs, Sg, Wd) {
  const Rw = Wd.rows, top = Math.min(Rw.top, Wd.rect[3] - 11 - (chs.length * (Rw.h + Rw.gap) - Rw.gap) - (Wd.buttons.gap + Wd.buttons.h)), fr = frameOf(S.speciesOf(mibi));
  const care = C.pageSample(mibi);   // a care sample beside the look it showed (care.json): "· a tuft" on that row
  const nameOf = measureRole(model.metrics, model.frameSpec, Rw.nameRole), subOf = measureRole(model.metrics, model.frameSpec, Rw.subRole);
  return chs.map((c, i) => {
    const p = petalsOf(mibi, c), left = p.split(",").filter((x) => x === "0").length;
    const shownOf = (trait) => pageModel(model.st, fr, trait, pagePod(model.st, mibi.id), [], false);
    const found = isDoings(c) || left ? "" : foundWords(c, shownOf, foundWord(S.speciesOf(mibi)));
    const tail = care && care.chapter === c.id ? ` \u00b7 ${care.noun}` : "";
    const room = Rw.subRight - (Rw.nameX + nameOf(c.name) + Rw.nameGap);
    const sub = railSub(subOf, Sg, { doings: isDoings(c), left, found, tail, room, gap: Rw.subGap });
    return { id: c.id, name: c.name, sub, petals: p, y: top + i * (Rw.h + Rw.gap) };
  });
}
// The line under her name shares the head with the chip: the whole line when it fits, else her kind alone (never a place cut short)
const shownOrigin = (model, Wd, mibi, Sg, chipLeft) => {
  const whole = originOf(mibi, Sg), measure = measureRole(model.metrics, model.frameSpec, Wd.origin.role);
  const room = chipLeft - Wd.hand.between - Wd.origin.x;
  return measure(whole) <= room ? whole : clipTo(measure, S.cap(S.spName(mibi)), room);
};
// Her page's rows and its stage picture: the one `pagestage` picture (pods.json regions.page.wide)
function railStage(model, spec, req, mibi, lane, o = {}) {
  const Wd = spec.regions.page.wide, Rw = Wd.rows, sid = S.speciesOf(mibi), fr = frameOf(sid), chs = fr ? fr.chapters : [];
  const hand = clamp(lane ?? 0, 0, Math.max(0, chs.length - 1)), ch = chs[hand] ?? null, spots = o.bare ? [] : markSpots(sid, chs, ch, mibi, Wd.body);
  const onRail = (o.ring ?? "rail") === "rail";
  const cells = railCells(model, mibi, chs, spec.strings.read, Wd).map((cell, i) => ({ ...cell, hand: onRail && i === hand }));
  const cp = coatProp(sid, mibi, fr), marks = spots.map((s) => `${s.chapter}:${s.ring}`).join("|"), onHand = handOf(model, Wd.hand, mibi);
  const rowKey = cells.map((cell) => `${cell.id}:${cell.petals}:${cell.hand ? 1 : 0}`).join("|");
  const B = Wd.buttons, rowsEnd = cells.length ? cells[cells.length - 1].y + Rw.h : Rw.top, bw = Math.floor((Rw.w - B.gap) / 2);
  const buttons = o.bare ? [] : ["portrait", "rename"].map((id, i) => ({ id, x: Rw.x + i * (bw + B.gap), y: rowsEnd + B.gap, w: i ? Rw.w - bw - B.gap : bw, h: B.h, ring: o.ring === "btn." + id }));
  const ringPic = !o.bare && o.ring === "pic" ? { rect: Wd.left, ...Wd.ringPic } : null;
  const key = hash(`${cp.coat ?? ""}|${marks}|${rowKey}|${ch ? ch.id : "-"}${JSON.stringify(onHand.picture)}|${o.bare ? "bare" : ""}|${buttons.map((b) => b.ring ? 1 : 0).join("")}|${ringPic ? 1 : 0}`);
  const rows = { x: Rw.x, w: Rw.w, h: Rw.h, radius: Rw.radius, fill: Rw.fill, ring: Rw.ring, ringX: Rw.ringX, frame: Rw.frame, cells: o.bare ? [] : cells.map((c) => ({ chapter: c.id, y: c.y, petals: c.petals, hand: c.hand })) };
  const stage = req({ kind: "pagestage", id: `pagestage:${sid}:${key}`, species: sid, ...cp, size: Wd.rect.slice(2), left: Wd.left, panel: Wd.panel, body: Wd.body, spots, hand: ch ? ch.id : "", bare: !!o.bare,
    tag: Wd.tag.rect, radius: Wd.tag.radius, tagKey: Wd.tag.key, onHand: onHand.picture, rows, buttons, buttonFill: Rw.fill, buttonRadius: Rw.radius, frame: Rw.frame, ringPic });
  const origin = shownOrigin(model, Wd, mibi, spec.strings.read, onHand.picture.rect[0]);
  return { cells, stage, Wd, Rw, hand, ch, onHand: onHand.words, origin, buttons };
}

// The foot of her chapter: ✓ Lens (free, or "uses a tuft" past the chapter's first), or the held row and why it is held (care.json).
const lensLine = (mibi, ch, sc, Sg) => ({
  ok: sc.lens && !sc.held ? C.lensWord(mibi, ch, sc.trait, Sg.hintLens) : null,
  back: S.cap(mibi.name), subject: sc.held ? C.SPEC.strings.lensHeld : "", need: "",
});
// The page's view: { mode: "page", page: {...}, line, targets, cur, requests }
export function pageView(view, m, spec, req) {
  const { st, ui } = m, Sg = spec.strings.read, mibi = S.mibiById(st, ui.page);
  if (!mibi || mibi.released) return { ...view, mode: "inventory", broken: true };
  { const fr0 = frameOf(S.speciesOf(mibi)), chs0 = fr0 ? fr0.chapters : [], ch0 = chs0[clamp(ui.lane ?? 0, 0, Math.max(0, chs0.length - 1))];
    if (ui.at === "copies" && fr0) {
      const c = copiesScreen(m, spec, req, mibi, fr0); view.page = c.page; view.areas = c.areas;
      view.line = { ok: Sg.pageHintLook, back: Sg.board, subject: c.foot, need: "" };
      view.targets = [{ id: "copies", group: "copies" }]; view.cur = "copies"; view.resolve = {}; return view; }
    if (ui.at === "board" && fr0) {
      const b = boardScreen(view, m, spec, req, mibi, fr0); view.page = b.page; view.areas = b.areas;
      view.line = { ok: Sg.copies, back: S.cap(mibi.name), subject: "", need: "" };
      view.targets = [{ id: "trait", group: "trait" }]; view.cur = "trait"; view.resolve = {}; return view; }
    if (ui.at === "scale" && ch0) {
      const sc = scaleScreen(view, m, spec, req, mibi, fr0, ch0), hand = chs0.indexOf(ch0);
      view.page = sc.page; view.areas = sc.areas; view.line = lensLine(mibi, ch0, sc, Sg);
      view.targets = chs0.map((c, i) => ({ id: "rail." + i, group: "rail", index: i }));
      view.cur = "rail." + hand; view.resolve = {}; return view; } }
  const Sg0 = HABITAT.strings, carried = S.isCarried(st, m.sv, mibi), named = { name: S.cap(mibi.name) };
  const careK = !carried && m.care && C.hasCare(mibi) && String(m.care.id) === String(mibi.id) ? C.kindOf(mibi) : null;
  const ring = careK ? "pic" : ui.ring ?? "rail";
  const { cells, stage, Wd, Rw, hand, ch, onHand, origin, buttons } = railStage(m, spec, req, mibi, ui.lane, { ring, bare: !!careK });
  const name = S.cap(mibi.name);
  const sample = C.pageSample(mibi), Ws = spec.strings.read;
  view.page = { name, origin, tag: Sg.board, stage, wide: true,
    ...C.sampleProp(sample), hand: onHand, rail: { cells: careK ? [] : cells.map((c) => ({ id: c.id, name: c.name, sub: c.sub, hand: c.hand })) },
    buttons: buttons.map((b) => ({ id: b.id, text: Ws[b.id === "portrait" ? "buttonPortrait" : "buttonRename"], dim: carried })) };
  if (careK) {   // her care moment on her page (care.json): her care pose where her picture stands, the care words where the chapters stand, the ring over her head
    const words = C.wordsOf(mibi), Cr = Wd.care, figure = figureOf(st, mibi, Cr.figure.rect.slice(2), m.settings, "habitat", careK.pose), step = C.stepOf(m.care.fill), kept = m.care.done ? C.pageSample(mibi) : null;
    view.page.buttons = []; view.page.sample = ""; view.page.sampleGlyph = "";
    view.page.care = { on: true, title: words.title, stay: words.stay, letGo: words.letGo, up: kept ? kept.line : words.up, glyph: kept ? kept.glyph : "", ring: kept ? "" : C.SPEC.ring.fill[step], ringDx: C.ringDx(mibi, "close"),
      picture: mibiReq(req, st, mibi, Cr.figure.rect.slice(2), m.settings, m.light, "habitat", careK.pose), ...(figure ? { figure } : {}) };
  } else if (m.greet && !carried) view.page.heart = slotOf(req, "the Greet heart (events.moment.heart.asset): the art desk's fx-greet-heart-16x16")(HABITAT.events.moment.heart.asset, [16, 16]);
  // ← from her page goes to the room she was opened from, or to the nursery
  const leavesTo = m.ui.pageBack ? m.frameSpec.strings.answer.rooms.habitat : spec.strings.nursery.crumb;
  // the foot line as a room's: ✓'s word at the left, what the pad does in the middle (with the pad's sign), ← and its place at the right
  view.line = { ok: ch ? Sg.pageHintLook : null, back: leavesTo, subject: C.footNote(sample, ch, "\u25c0\u25b6 " + Sg.pageHintChapters), need: "",
  };
  const where = m.docked ? "docked" : "away", travel = Sg0.travellerContext[where];
  if (careK) { const words = C.wordsOf(mibi); view.line = { ok: m.care.done ? "" : words.holdLine, subject: words.context, back: leavesTo, need: "" }; }
  else if (ring === "pic") {   // ✓ on her picture is Greet (held while she is carried, as the older page held it); the answer's line stands in the foot's middle for greetShowMs
    view.line = { ok: fill(Sg.footGreet, named), ...(carried ? { dim: true } : {}), subject: carried ? travel : m.greet ? fill(m.greet.asleep ? Sg0.greetedAsleep : Sg0.greeted, named) : "\u25c0\u25b6 " + Sg.pageHintChapters, back: leavesTo, need: "" };
  } else if (ring === "btn.rename") view.line = { ok: Sg.footRename, ...(carried ? { dim: true } : {}), subject: carried ? travel : "\u25c0\u25b6 " + Sg.pageHintChapters, back: leavesTo, need: "" };
  else if (ring === "btn.portrait") {
    const mods = modulesOf(m, mibi, Sg0, SITTING), hr = mods.rows.portrait;
    view.line = hr ? { ok: Sg.footPortray, dim: true, subject: hr.subject } : mods.open ? { ok: Sg0.seePortrait, subject: fill(Sg0.portraitCameLine, named) } : mods.look ? { ok: SITTING.strings.lookPortrait, subject: Sg0.portrayed } : { ok: Sg.footPortray, subject: "\u25c0\u25b6 " + Sg.pageHintChapters };
    view.line = { ...view.line, back: leavesTo, need: "" };
  }
  view.targets = careK ? [{ id: "pic", group: "pic" }] : [{ id: "pic", group: "pic" }, ...cells.map((c, i) => ({ id: "rail." + i, group: "rail", index: i })), { id: "btn.portrait", group: "btn" }, { id: "btn.rename", group: "btn" }];   // the rows, then the two buttons; the ring is the frame on the one in hand
  // a finger on a row: the lane goes there, then ✓; a finger on the pill opens her board (the blue key); a finger on her picture or a button is ✓ there
  view.areas = careK ? [{ id: "pic", rect: Wd.left }] : [{ id: "pic", rect: Wd.left }, ...cells.map((c, i) => ({ id: "rail." + i, rect: [Rw.x, c.y, Rw.w, Rw.h] })), ...buttons.map((b) => ({ id: "btn." + b.id, rect: [b.x, b.y - 2, b.w, b.h + 4] }))   /* a finger needs 48 */, { id: "tag", rect: Wd.tag.rect }];
  view.cur = ring === "rail" ? (hand < cells.length ? "rail." + hand : null) : ring; view.resolve = {};
  return view;
}
