// What the pods hold as props (station step 9-1; the accepted walk-4 picture 13): the blue key in the nursery opens it. Pure selectors from the save and the Pods UI to the props of the face's `page` state, as her board
// (page-props.mjs boardScreen) does: the stage is the `pageboard` picture and `page.scale.texts` the words over it, each placed from pods.json regions.page.holds (and her board's rows, regions.page.board).
//   ui.pods: view "holds"; hold (where the ring is: holds-ring.mjs); only (the trait whose pods the shelf shows after "Show the pods")
import * as S from "../state.mjs";
import { frameOf } from "../genome.mjs";
import { boardOf, boardKind, stripRim } from "../nursery-board.mjs";
import { goalBlockOf } from "../goal-block.mjs";
import { ringPlace } from "../holds-ring.mjs";
import { goalBlockView } from "./goal-block-view.mjs";
import { ringLine, stripRing } from "./holds-line.mjs";
import * as N from "../nursery.mjs";
import { stripName } from "../look-words.mjs";
import { ringOf, podId } from "./nursery-props.mjs";
import { fill } from "./words.mjs";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16).padStart(8, "0"); };

// The board of the kind the ring is on: the kind (the ring's row on the shelf, else the first row, else your first mibi), or null.
const boardFor = (st, ui) => {
  const rows = N.shelfRows(st, ui.order ?? "newest");
  const kind = ui.holdKind ?? boardKind(st, rows, ringOf(st, ui, rows.length));
  return kind == null ? null : boardOf(st, kind, ui.order ?? "newest");
};
// The board, the goal's block when the kind has a goal (it stands in the strip's place) and where the ring is (holds-ring.mjs;
// `max` is how many looks the strip shows). `row` is the board's row the ring is on, null while it is on the strip or the block.
export function holdsOf(st, ui, max) {
  const board = boardFor(st, ui);
  if (!board) return { board: null, block: null, place: null, row: null };
  const block = goalBlockOf(st, board.species);
  const place = ringPlace(board, block, ui.hold, max);
  return { board, block, place, row: place.zone === "rows" ? board.flat[place.row] ?? null : null };
}
// "2 pods, from the reeds" / "6 pods of Tita + Kenya" / "3 pods, 2 origins": which pods bring one look
export function whichPods(Sg, s) {
  const n = s.pods, o = s.one;
  if (!o) return fill(Sg.podsIn, { n, k: s.origins });
  if (o.kind === "pair") return fill(n === 1 ? Sg.pods1Of : Sg.podsOf, { n, names: o.words });
  if (o.kind === "line") return fill(n === 1 ? Sg.pods1Line : Sg.podsLine, { n, name: o.words });
  return fill(n === 1 ? Sg.pods1From : Sg.podsFrom, { n, place: o.words });
}

// The strip: the looks only the pods can bring, each with its picture and which pods, one card a line; with a goal set, the goal's block stands in its place.
function stripPart({ board, block, pic, text }, spec, kindName) {
  const Sw = spec.strings.nursery.holds, strip = spec.regions.page.holds.strip;
  const head = fill(Sw.stripHead, { kind: kindName.toLowerCase() }).toUpperCase();
  if (block) {
    const goal = goalBlockView(block, spec, kindName, whichPods);
    pic.alone.push(goal.card); pic.marks = goal.marks;
    for (const words of goal.texts) text(words.text, words.x, words.base, words.role, "l");
  } else if (!board.pods) text(Sw.none, strip.none.x, strip.none.baseline, strip.none.role, "l");
  else if (!board.strip.length) {
    text(head, strip.x, strip.headBase, strip.headRole, "l");
    text(Sw.stripNone, strip.none.x, strip.none.baseline, strip.none.role, "l");
  }
  else {
    text(head, strip.x, strip.headBase, strip.headRole, "l");
    board.strip.slice(0, strip.max).forEach((look, at) => {
      const top = strip.top + at * strip.pitch, master = look.card?.master ?? look.round ?? null, textX = strip.x + strip.d + strip.gap;
      const kind = look.shape === "scale" ? "scale" : "shows";
      pic.alone.push({ kind, x: strip.x, y: top, d: strip.d, master, window: look.card?.window ?? null, rim: stripRim(look) });
      text(stripName(look), textX, top + strip.nameBase, strip.nameRole, "l");
      text(whichPods(Sw, look), textX, top + strip.podsBase, strip.podsRole, "l");
    });
    const more = board.strip.length - strip.max;
    const moreY = strip.top + strip.max * strip.pitch + strip.moreBase;
    if (more > 0) text(fill(Sw.stripMore, { n: more }), strip.x + 6, moreY, strip.headRole, "l");
  }
}

// The rows: her board's, for the whole shelf, from `top` to `foot`; a chapter's name is a touch area. -> { ringBox (the ring's row), colY (where each column ends) }
function rowsPart({ board, place, pic, text, areas }, Z, Bd) {
  const colY = [Bd.top, Bd.top], inCol = (c) => board.chapters.filter((chap) => chap.col === c);
  const rowsN = Math.max(...[0, 1].map((c) => inCol(c).reduce((n, chap) => n + chap.traits.length, 0)), 1), groupsIn = Math.max(...[0, 1].map((c) => inCol(c).length), 1);
  const rowH = clamp(Math.floor((Z.foot - Bd.top - groupsIn * (Bd.head + 3 + Bd.gap)) / rowsN), Bd.rowMin, Bd.row);
  const label = [0, 1].map((c) => Math.max(Bd.label, ...inCol(c).flatMap((chap) => chap.traits.map((trait) => Math.ceil(trait.name.length * Bd.namePerChar) + Bd.nameGap))));
  let ringBox = null;
  board.chapters.forEach((chap, gi) => {
    const col = chap.col, side = Bd.cols[col], top = colY[col], barW = side.w - label[col] - Bd.barGap - 14, grp = { chapter: chap.id, x: side.x, y: top, dim: false, rows: [] }; let y = top + Bd.head + 3;
    text(chap.name, side.x + 31, top + Bd.headBase, Bd.headRole, "l");
    const touch = Z.touch;   // the chapter's name is what a finger taps (the rows are too close); a tap between rows does nothing
    areas.push({ id: "chapter." + gi, rect: [side.x - touch.pad, top + touch.dy, side.w + 2 * touch.pad, touch.h] });
    for (const trait of chap.traits) {
      const cy = y + rowH / 2, bx = side.x + label[col], goldX = side.x + side.w - Z.goldRight, shape = { cy, bx, shut: false, scale: null, set: null, gold: trait.gold ? goldX : null };
      if (trait.shape === "scale") shape.scale = { w: barW, at: null, rough: null, copies: null, others: trait.yours, green: trait.green, seen: trait.seen, open: true };
      else shape.set = { n: trait.looks.length, step: Bd.step, found: trait.yours, shows: null, carries: null, green: trait.green, seen: trait.seen };
      text(trait.name, side.x, cy + Bd.rowBase - 14, Bd.nameRole, "l");
      const at = board.flat.findIndex((flat) => flat.id === trait.id);
      if (place.zone === "rows" && at === place.row) ringBox = [side.x - Z.ring.padX, Math.round(cy - rowH / 2 + 1), side.w + 2 * Z.ring.padX, rowH - 2];
      grp.rows.push(shape); y += rowH;
    }
    pic.groups.push(grp); colY[col] = y + Bd.gap;
  });
  return { ringBox, colY };
}

export function holdsView(view, m, spec, req) {
  const { st, ui } = m, R = spec.regions.page, Z = R.holds, Bd = { ...R.board, ...R.herBoard }, Sg = spec.strings.nursery.holds, [W, H] = Bd.rect.slice(2), texts = [], areas = [];
  const text = (tx, x, base, role, align, w) => { if (tx) texts.push({ text: tx, x: Math.round(x), ...(w ? { w } : {}), base: Math.round(base), role, align }); };
  const { board, block, place, row } = holdsOf(st, ui, Z.strip.max), fr = board ? frameOf(board.species) : null;
  const from = spec.strings.nursery.crumb;   // ← goes back to the shelf
  let okWord = null, subject = "";
  const pic = { species: board?.species ?? "", size: [W, H], alone: [], groups: [], legend: { y: 0, items: [] } };
  text(Sg.title, Z.title.x, Z.title.baseline, Z.title.role, "l");
  if (!board || !fr) { text(Sg.noKind, Z.title.x, Z.sub.baseline, Z.sub.role, "l"); }
  else {
    const kindName = board.kind, pods = board.pods === 1 ? Sg.pod1 : fill(Sg.pods, { n: board.pods });
    text(fill(Sg.sub, { kind: kindName, pods }), Z.sub.x, Z.sub.baseline, Z.sub.role, "l");
    text(fill(Sg.foundLine, { found: board.found, pairs: board.pairs }), Z.found.x, Z.found.baseline, Z.found.role, "l");
    pic.pod = { id: podId(req, board.species), x: Z.pod.x, y: Z.pod.y, w: Z.pod.w };
    stripPart({ board, block, pic, text }, spec, kindName);
    const { ringBox, colY } = rowsPart({ board, place, pic, text, areas }, Z, Bd);
    pic.ring = place.zone === "strip" ? stripRing(Z.strip, place.card) : place.zone === "block" ? Z.goal.ring : ringBox;
    // the limit line and the key under the board
    const bottom = Math.max(...colY) - Bd.gap, Lm = Z.limit, Lg = Z.legend, base = bottom + Lm.gap;
    text(Sg.limit, Lm.x, base, Lm.role, "l");
    const ys = [base + Lg.top, base + Lg.top + Lg.pitch];
    const yours = fill(Sg.lgYours, { kind: kindName });
    const keyRows = [[{ kind: "others", word: yours }, { kind: "green", word: Sg.lgGreen }], [{ kind: "seen", word: Sg.lgSeen }, { kind: "gold", word: Sg.lgGold }]];
    keyRows.forEach((marks, at) => {
      let left = Lg.x;
      for (const mark of marks) {
        pic.legend.items.push({ x: left, kind: mark.kind, y: ys[at] });
        const wordX = left + Lg.glyph[mark.kind] + Lg.glyphGap; text(mark.word, wordX, ys[at] + 5, Lg.role, "l");
        left = wordX + Math.round(mark.word.length * Lg.perChar) + Lg.gap;
      }
    });
    pic.legend.y = ys[0];
    // the ring's line is the foot's middle, its ✓ the foot's own
    const line = ringLine({ board, block, place, row }, spec, whichPods);
    subject = line.left; okWord = line.ok;
  }
  const stage = req({ kind: "pageboard", id: `pageboard:${board?.species ?? "S01"}:${hash(JSON.stringify(pic))}`, ...pic });
  view.page = { name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] }, scale: { texts } };
  view.line = { ok: okWord, back: from, subject, need: "" };
  view.areas = areas;
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = 0;
  view.holds = { board, block, place, row, news: row && board ? board.byTrait[row.id] ?? null : null };
  return view;
}
