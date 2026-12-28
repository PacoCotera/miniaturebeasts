// The Library's Level 2 as props (library.json l2, the screen library.species): the page of one kind, in the two shapes of her board. The board is one `pageboard` picture of the Library's
// region with the words over it: every chapter, every trait a row in its own shape (a scale is a bar with a dot for each of yours, a set a row of squares, filled where the look is found), then the kind
// and its people on the right. A row opens its chapter (library-kind-open.mjs). The kind's own board (nursery-board.mjs boardOf) and the field guide (library.mjs fieldGuide) say what each row shows.
// The props name what and give the boxes of the targets in the picture's coordinates (the words are placed the way her page's are: regions.page.texts).
//   m: { st, sv, settings, ui (UI.lib: { species, state, cur, open, l2 }), metrics }, spec (library.json), frame (frame.json), pods (pods.json: her board's numbers and the strip's words)
import * as S from "../state.mjs";
import * as Lib from "../library.mjs";
import { frameOf } from "../genome.mjs";
import { keyToken } from "../looks.mjs";
import { stripName } from "../look-words.mjs";
import { boardOf, boardColumns, stripRim, stripGroups } from "../nursery-board.mjs";
import { scalePlace, shapeOf } from "../trait-shapes.mjs";
import { faceOf } from "./page-props.mjs";
import { whichPods } from "./holds-props.mjs";
import { fill } from "./words.mjs";
import { req as collector, slot as slotOf } from "./requests.mjs";
import { measureRole } from "../../../ui/specs/measure.mjs";
import { measureOf, ladder, fitter, familyOf, familyAll } from "./library-props.mjs";
import { goalPins } from "./goal-pins-view.mjs";
import { openView, traitLine } from "./library-kind-open.mjs";
import crateSpec from "../../../ui/specs/station/crate.json" with { type: "json" };
import { walkFinds } from "../crate.mjs";
import { findWords } from "./crate-props.mjs";
import { pageWriter, viewProps } from "./library-page.mjs";
const BAR_TOP = 512;   // the bottom bar starts here on the page: the aim box must end above it

const TOUCH = 48;   // the least a finger's target is, tall (face px)
const isDoings = (chapter) => chapter.traits.every((trait) => trait.nature === "doing");
export const livingOf = (st, sid) => st.mibis.filter((mibi) => !mibi.released && S.speciesOf(mibi) === sid && mibi.genome);
// A doing is shown for a mibi once it has been watched enough to know it (state.mjs pageKnown); a body trait is always there to read.
const known = (mibi, trait) => S.pageKnown(mibi, trait) >= 1;

// What the kind shows on the page: the board of its shelf, the field guide, the people.
function kindOf(m, spec, pods) {
  const { st, settings, ui } = m, sid = ui.species, fr = frameOf(sid);
  if (!fr || Lib.speciesStatus(st, sid) === "unmet") throw new Error(`Level 2 shows a met or found species, not ${sid}`);
  const guide = Lib.fieldGuide(st, sid, settings), shown = fr.chapters.filter((chapter) => !guide.chapters.find((c) => c.id === chapter.id)?.sealed);
  return { ctx: m, spec, pods, sid, fr, guide, shown, board: boardOf(st, sid), mine: livingOf(st, sid), cols: boardColumns(shown) };
}

// A trait's row: the shape, the marks (yours: dots on a scale or the indices of the looks some mibi shows; found: the indices of the looks found; seen: the Companion's), the gold dot.
function rowModel(kind, trait) {
  const { fr, guide, board, mine } = kind, shape = shapeOf(fr, trait), held = board.flat.find((row) => row.id === trait.id) ?? null;
  const guided = guide.chapters.flatMap((chapter) => chapter.traits).find((t) => t.id === trait.id);
  if (shape === "scale") {
    const yours = held ? held.yours : mine.filter((mibi) => known(mibi, trait)).map((mibi) => scalePlace(fr, trait, mibi.genome)?.shows).filter((v) => v != null);
    return { shape, yours, seen: held?.seen ?? [], gold: !!held?.gold, looks: [], found: [] };
  }
  const looks = held?.looks?.length ? held.looks : guided.possible, yours = held?.yours ?? [];
  const found = [...new Set([...looks.map((look, i) => (guided.found.includes(look) ? i : -1)).filter((i) => i >= 0), ...yours])];
  return { shape, yours, seen: held?.seen ?? [], gold: !!held?.gold, looks, found };
}

// The column widths of the labels (the longest trait name sets it), as her board does.
function labelWidths(kind, Bd) {
  const width = (column) => Math.max(Bd.label, ...kind.shown.filter((chapter) => kind.cols.get(chapter.id) === column).flatMap((chapter) => chapter.traits.map((trait) => Math.ceil(trait.name.length * Bd.namePerChar) + Bd.nameGap)));
  return [width(0), width(1)];
}
// The note on a chapter's head: how many looks are still to find, "all found", or what a mibi does.
function chapterNote(kind, chapter) {
  const Sg = kind.spec.l2.strings.chapter, found = kind.guide.chapters.find((c) => c.id === chapter.id);
  if (isDoings(chapter)) return kind.mine.some((mibi) => chapter.traits.some((trait) => known(mibi, trait))) ? "" : Sg.watch;
  return found.unseen ? fill(Sg.toFind, { n: found.unseen }) : Sg.all;
}

// The rows of the board: the groups the picture draws, the words and the row boxes. Returns { groups, boxes, heads (each chapter's name as a finger's target) }.
export function boardRows(kind, writer) {
  const { spec, pods } = kind, Bd = pods.regions.page.board, B = spec.l2.board, label = labelWidths(kind, Bd), colY = [B.top, B.top];
  const count = (column) => kind.shown.filter((c) => kind.cols.get(c.id) === column).reduce((n, c) => n + c.traits.length, 0), groupsIn = (column) => kind.shown.filter((c) => kind.cols.get(c.id) === column).length;
  const roomy = Math.floor((B.foot - B.top - Math.max(groupsIn(0), groupsIn(1)) * (Bd.head + 3 + Bd.gap)) / Math.max(1, count(0), count(1)));
  const rowH = Math.min(B.row, Math.max(Bd.rowMin, roomy)), groups = [], boxes = new Map(), heads = [];
  for (const chapter of kind.shown) {
    const column = kind.cols.get(chapter.id), C = B.cols[column], top = colY[column], group = { chapter: chapter.id, x: C.x, y: top, dim: false, rows: [] };
    const headTop = Math.max(0, Math.round(top + Bd.head / 2 - TOUCH / 2));   // the name's finger target; the rows have none
    heads.push({ chapter: chapter.id, rect: [C.x, headTop, C.w, TOUCH] });
    writer.text(chapter.name, C.x + 31, top + Bd.headBase, Bd.headRole); writer.text(chapterNote(kind, chapter), C.x + C.w - 2, top + Bd.headBase, Bd.noteRole, "r");
    let y = top + Bd.head + 3;
    for (const trait of chapter.traits) {
      const cy = y + rowH / 2, model = rowModel(kind, trait), bar = C.w - label[column] - Bd.barGap - 14, bx = C.x + label[column];
      group.rows.push(rowPicture(model, { cy, bx, bar, step: Bd.step, gold: model.gold ? C.x + C.w - B.goldRight : null }));
      writer.text(trait.name, C.x, cy + Bd.rowBase - 14, Bd.nameRole);
      boxes.set(trait.id, { chapter: chapter.id, rect: [C.x - B.ring.padX, cy - rowH / 2 + 1, C.w + 2 * B.ring.padX, rowH - 2], model });
      y += rowH;
    }
    groups.push(group); colY[column] = y + Bd.gap;
  }
  return { groups, boxes, heads };
}
// A row as the picture draws it (reading-pictures.mjs pageBoardPicture).
function rowPicture(model, place) {
  const row = { cy: place.cy, bx: place.bx, shut: false, scale: null, set: null, gold: place.gold };
  if (model.shape === "scale") row.scale = { w: place.bar, at: null, rough: null, copies: null, others: model.yours, green: [], seen: model.seen, open: true };
  else row.set = { n: model.looks.length, step: place.step, found: model.found, shows: null, carries: null, green: [], seen: model.seen };
  return row;
}

// The right column: the kind as the game draws it, its name and counts, its people (the faces), what was seen out there that none of yours shows, the place for his aim.
function sideColumn(kind, writer) {
  const { spec, board, fr, guide, mine, ctx } = kind, Sg = spec.l2.strings, P = spec.l2.board.side, out = { faces: [], strip: [], people: [], pins: null, goal: null };
  writer.text(fr.species.name, P.name.x, P.name.base, P.name.role);
  const found = guide.foundCurrent, shelf = board.pods === 1 ? `1 ${Sg.pod}` : `${board.pods} ${Sg.pods}`;
  const counts = [mine.length ? fill(Sg.yours.some, { n: mine.length }) : Sg.yours.none, fill(Sg.looks, { n: found, m: found + guide.unseen }), board.pods ? fill(Sg.onShelf, { n: shelf }) : ""];
  counts.forEach((words, k) => writer.text(words, P.counts.x, P.counts.bases[k], P.counts.roles[k]));
  let top = P.family.headBase;
  const family = familyOf(ctx.st, ctx.sv, kind.sid, P.family.max, ctx.ui.faces?.[kind.sid] ?? 0);
  if (family.length) { peopleOf(kind, writer, family, out); top += P.family.block; }
  const heights = (max) => stripGroups(board.strip, max).reduce((sum, group) => sum + P.strip.top + group.items.length * P.strip.pitch + P.strip.after, 0);
  const room = BAR_TOP - P.pins.h, withWalk = walkFinds(ctx.st, kind.sid, crateSpec.strings.find.items).length ? P.walk.block : 0;
  let stripMax = P.strip.max;   // the finds take what is left over "Your aim"; if not one row fits, "seen out there" shows one look instead of two
  while (stripMax > 1 && top + heights(stripMax) + withWalk > room) stripMax--;
  for (const group of stripGroups(board.strip, stripMax)) {
    writer.text(stripHeading(kind, group).toUpperCase(), P.strip.x, top, P.strip.headRole);
    stripOf(kind, writer, group.items, top, out);
    top += P.strip.top + group.items.length * P.strip.pitch + P.strip.after;
  }
  top = walkOf(kind, writer, top);
  const Pn = P.pins; out.pins = [Pn.x, Math.max(top, Pn.minTop), Pn.w, Pn.h];
  out.goal = goalPins(kind, writer, out.pins);
  return out;
}
// "From the walk": what he brought home from the walk of this kind, newest first, on one line ("Truffle's whisker · she kept calm beside you"; more than one: "Truffle's whisker and 2 more").
// A kind with no find writes nothing. -> the top the next block starts at.
function walkOf(kind, writer, top) {
  const { spec, ctx: { st, metrics }, sid } = kind, W = spec.l2.board.side.walk, Sg = spec.l2.strings.walk;
  const finds = walkFinds(st, sid, crateSpec.strings.find.items);
  if (!finds.length) return top;
  const [first, ...rest] = finds.map((find) => findWords(crateSpec.strings, find));
  const measure = measureRole(metrics, kind.frame, W.role), fits = (line) => measure(line) <= W.w;
  const lines = rest.length ? [fill(Sg.more, { title: first.title, count: rest.length })]
    : [first.quiet ? fill(Sg.one, { title: first.title, quiet: first.quiet }) : first.title, first.title];
  writer.text(Sg.head.toUpperCase(), W.x, top + W.headDy, W.headRole);
  writer.text(lines.find(fits) ?? lines[lines.length - 1], W.x, top + W.lineDy, W.role);
  return top + W.block;
}
function peopleOf(kind, writer, family, out) {
  const { spec, fr, sid } = kind, F = spec.l2.board.side.family, Sg = spec.l2.strings;
  writer.text(fill(Sg.people, { kind: fr.species.name }).toUpperCase(), F.x, F.headBase, F.headRole);
  family.slice(0, F.max).forEach(({ mb, where }, k) => {
    const x = F.x + k * F.pitch, top = F.headBase + F.top;
    out.faces.push({ face: faceOf(sid, mb, fr), her: false, x: x + F.inset, y: top, d: F.d });
    writer.centred(S.cap(mb.name ?? ""), x + F.nameDx, F.headBase + F.nameDy, F.nameRole, F.pitch);
    writer.box(`family.${mb.id}`, "face", [x, top - 4, F.box[0], F.box[1]]);
    out.people.push({ id: mb.id, name: S.cap(mb.name ?? ""), where });
  });
}
// The words over a group of the strip: the green looks stand under the shelf board's heading, the wild ones under "seen out there".
const stripHeading = (kind, group) => (group.green
  ? fill(kind.pods.strings.nursery.holds.stripHead, { kind: kind.fr.species.name.toLowerCase() })
  : kind.spec.l2.strings.strip);
function stripOf(kind, writer, strip, top, out) {
  const { spec, pods } = kind, T = spec.l2.board.side.strip, Hs = pods.strings.nursery.holds;
  strip.forEach((s, k) => {
    const y = top + T.top + k * T.pitch;
    out.strip.push({ kind: s.shape === "scale" ? "scale" : "shows", x: T.x, y, d: T.d, master: s.card?.master ?? s.round ?? null, window: s.card?.window ?? null, flip: !!s.card?.flip, rim: stripRim(s) });
    writer.text(stripName(s), T.x + T.textDx, y + T.nameDy, T.nameRole);
    writer.text(whichPods(Hs, s), T.x + T.textDx, y + T.podsDy, T.podsRole);
  });
}

// The legend under the rows: what a dot, a found square, a dashed white mark and a gold dot mean.
function legendOf(kind, writer) {
  const L = kind.spec.l2.board.legend, Sg = kind.spec.l2.strings.legend, items = [];
  L.pairs.forEach((pair, line) => pair.forEach(({ kind: mark, x }) => {
    items.push({ x, kind: mark, y: L.ys[line] });
    writer.text(fill(Sg[mark], { kind: kind.fr.species.name }), x + L.glyph[mark] + L.glyphGap, L.ys[line] + 5, L.role);
  }));
  return { y: L.ys[0], items };
}

// The ring: on the row or the face it is on, else the first row.
function focusOf(kind, rows, writer) {
  const { ctx: m } = kind, ids = [...rows.boxes.keys()], targets = writer.targets.filter((t) => t.group === "face");
  const want = m.ui.cur ?? m.ui.l2?.[kind.sid] ?? null, all = [...ids.map((id) => `row.${id}`), ...targets.map((t) => t.id)];
  return all.includes(want) ? want : all[0] ?? "";
}

function boardView(kind) {
  const { spec, sid, fr } = kind, writer = pageWriter(), requests = [], req = collector(requests, true), slot = slotOf(req, "its master (library.json)");
  const rows = boardRows(kind, writer), side = sideColumn(kind, writer), legend = legendOf(kind, writer);
  for (const [id, row] of rows.boxes) writer.box(`row.${id}`, "row", row.rect);
  const cur = focusOf(kind, rows, writer), ringBox = writer.targets.find((t) => t.id === cur)?.rect ?? null;
  const picture = { species: sid, size: spec.l2.page.rect.slice(2), body: spec.l2.board.side.body, alone: side.goal ? [...side.strip, side.goal.alone] : side.strip, marks: side.goal?.marks ?? [], groups: rows.groups, kin: side.faces, pins: side.pins, legend, ring: ringBox };
  const id = req({ kind: "pageboard", page: true, id: `pageboard:${sid}:${keyToken(JSON.stringify(picture))}`, ...picture });
  const [ox, oy] = spec.l2.page.rect;   // frame.touch.areas, in face px
  const areas = rows.heads.map(({ chapter, rect }) => ({ id: `chapter.${chapter}`, rect: [rect[0] + ox, rect[1] + oy, rect[2], rect[3]] }));
  const F = spec.l2.board.side.family;   // more people than the row holds: a finger drags it along (intents/library.mjs dragFaces)
  if (familyAll(kind.ctx.st, sid).length > F.max) {
    const rect = [F.x + ox, F.headBase + F.top - 4 + oy, F.max * F.pitch, F.box[1]];
    areas.push({ id: "faces", rect, scroll: true, noTap: true });
  }
  return { props: viewProps(spec, { id, writer, cur, state: "board" }, slot), touch: { areas }, line: boardLine(kind, rows, side, cur), top: { readout: { text: fr.species.name, mark: slot(spec.l1.cell.mark.slice.replace("{SNN}", sid), spec.l1.cell.mark.rect.slice(2)) } }, requests, later: [] };
}
// The bottom line: ✓ Open {Trait} and how much of it is found; on a face ✓ See the family and where it is; ← Library.
function boardLine(kind, rows, side, cur) {
  const { spec } = kind, Sg = spec.l2.strings, line = { ok: null, subject: "", back: Sg.back, need: null };
  if (cur.startsWith("row.")) {
    const row = rows.boxes.get(cur.slice(4)), trait = kind.shown.flatMap((chapter) => chapter.traits).find((t) => t.id === cur.slice(4));
    line.ok = fill(Sg.open, { Trait: trait.name });
    const word = row.model.shape === "set" ? "found" : isDoings(kind.shown.find((c) => c.id === row.chapter)) ? "watch" : "scale";
    line.subject = traitLine(kind.fit, Sg, word, { Trait: trait.name, n: row.model.found.length, m: row.model.looks.length });
  } else if (cur.startsWith("family.")) {
    const person = side.people.find((p) => `family.${p.id}` === cur);
    line.ok = Sg.family; line.subject = ladder(kind.fit, [Sg.familyAt[person.where], Sg.familyNameless[person.where]], { Name: person.name });
  }
  return line;
}

// Level 2 of one species as props: { props (state, regions, focus), line, top, requests, later }.
export function speciesBuild(m, spec, frame, pods) {
  const kind = { ...kindOf(m, spec, pods), frame, metrics: m.metrics };
  kind.fit = measureOf(m.metrics) && fitter(m.metrics, frame);
  return m.ui.state === "open" && m.ui.open ? openView(kind) : boardView(kind);
}
