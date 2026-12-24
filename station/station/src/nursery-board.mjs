// What the pods hold (station step 9-1; the accepted walk-4 picture 13): the board of one kind's whole shelf. Pure functions of the save; no drawing, no words (the view puts the words from pods.json strings.nursery).
// Her board's pattern (page-props.mjs boardScreen): every trait of the kind is one small row in its own shape (a scale bar, a set of squares), by chapter. On each row:
//   yours   your living mibis of the kind: a dot a mibi on a scale, a filled square a look some mibi shows on a set (what she shows only; nothing hidden is read);
//   green   where the young of your own pods can land: every pair row's green (nursery.greenOf: the forecast over the two parents the pod kept, so a returned parent changes nothing);
//   seen    dashed white: what the Companion saw of a found pod's parent from afar, roughly (nursery.knownWords, as the shelf says it);
//   gold    a dot at the row's end when the pods reach a look none of your mibis shows.
// A pod is never read: the only things used are the pair row's green and the found row's words. What a mibi does (the "doing" traits) is never known before the hatch, so those rows are not on this board.
import * as S from "./state.mjs";
import { frameOf, traitState } from "./genome.mjs";
import { shapeOf, scalePlace, scaleAt, scaleEnds } from "./trait-shapes.mjs";
import { roundOfCoat, squareOf } from "./trait-crops.mjs";
import * as N from "./nursery.mjs";
import { stripName } from "./look-words.mjs";

export const END = N.END;
const isDoings = (ch) => ch.traits.every((t) => t.nature === "doing");
const living = (st, species) => st.mibis.filter((m) => !m.released && S.speciesOf(m) === species && m.genome);
const merge = (xs) => { const s = xs.map((x) => [Math.min(...x), Math.max(...x)]).sort((p, q) => p[0] - q[0]), out = []; for (const x of s) { const l = out[out.length - 1]; if (l && x[0] <= l[1] + 0.02) l[1] = Math.max(l[1], x[1]); else out.push([...x]); } return out; };

// The columns of a list of chapters (her board's rule, shared): the first half of those about the body left, the rest right; those about what she does alternate, left first. -> Map(chapter id -> 0 | 1)
export function boardColumns(chapters) {
  const bodyN = chapters.filter((c) => !isDoings(c)).length; let nDo = 0;
  return new Map(chapters.map((c, k) => [c.id, isDoings(c) ? nDo++ % 2 : k < Math.ceil(bodyN / 2) ? 0 : 1]));
}

// The kind the board is for: the ring's row on the shelf, else the first row, else the kind of your first living mibi; null with neither.
export function boardKind(st, rows, ring) {
  const r = ring?.z === "shelf" ? rows[ring.i] : null, m = st.mibis.find((x) => !x.released && x.genome);
  return r?.species ?? rows[0]?.species ?? (m ? S.speciesOf(m) : null);
}

// What a pair row's green reaches on one trait.
function greenReach(fr, trait, shape, land) {
  if (!land) return null;
  if (shape === "scale") { const b = land.blends[trait.id]; return b ? { green: true, stretches: [b.range.map((v) => scaleAt(fr, trait, v))], looks: [] } : null; }
  const l = land.sets[trait.id]; return l && l.length ? { green: true, stretches: [], looks: l } : null;
}
// What the words a row already says reach on one trait (a found row's seen words).
function seenReach(trait, shape, row) {
  const ws = row.words.filter((w) => w.trait === trait.id); if (!ws.length) return null;
  return shape === "scale" ? { green: false, stretches: ws.map((w) => (w.at === 0 ? [0, END] : [1 - END, 1])), looks: [] } : { green: false, stretches: [], looks: ws.map((w) => w.word) };
}
// What one row's pods reach on one trait: { green, stretches: [[a, b]] (a scale), looks: [word] (a set) }.
function reachOf(st, fr, t, shape, row) {
  return row.kind === "pair" ? greenReach(fr, t, shape, row.land) : seenReach(t, shape, row);
}
const originWords = (row) => (row.kind === "pair" ? row.parents.map((q) => S.cap(q.name)).join(" + ") : row.kind === "line" ? S.cap(row.of ?? "a returned mibi") : S.PLACE_WORD[row.place] ?? "wild");

// Which pods bring one look: { pods, origins (rows), one (the row's kind and words, when one row) }; the strip and the goal's block say it.
export function podsOf(hits) {
  const one = hits.length === 1 ? hits[0] : null;
  const total = hits.reduce((sum, hit) => sum + hit.count, 0);
  return { pods: total, origins: hits.length, one: one ? { kind: one.kind, words: originWords(one) } : null };
}

// The board of one kind: { species, kind (its name), pods, found, pairs, rows (the shelf's rows of the kind), chapters: [{ id, name, col, traits: [row] }], flat (the rows in the ring's order: left column then right), strip, byTrait }
//   row = { id, name, chapter, shape, ends, yours: [pos] | [index], green: [[a, b]] | [index], seen: [[a, b]] | [index], looks: [word] (a set), gold, news: [{ word, end, index }] }
export function boardOf(st, species, order = "newest") {
  const fr = species == null ? null : frameOf(species); if (!fr) return null;
  const shelf = N.shelfRows(st, order).filter((r) => r.species === species), mine = living(st, species);
  const out = { species, kind: S.cap(fr.species.name ?? ""), rows: shelf, pods: shelf.reduce((n, r) => n + r.count, 0), found: shelf.filter((r) => r.kind !== "pair").reduce((n, r) => n + r.count, 0), pairs: shelf.filter((r) => r.kind === "pair").reduce((n, r) => n + r.count, 0), chapters: [], flat: [], strip: [], byTrait: {} };
  const chs = fr.chapters.filter((c) => !isDoings(c) && !c.sealed), cols = boardColumns(chs);
  for (const ch of chs) {
    const group = { id: ch.id, name: ch.name, col: cols.get(ch.id), traits: [] };
    for (const t of ch.traits) {
      if (t.nature === "doing") continue;
      const shape = shapeOf(fr, t), ends = shape === "scale" ? scaleEnds(t).ends : [], reach = shelf.map((r) => ({ r, c: reachOf(st, fr, t, shape, r) })).filter((x) => x.c);
      const row = { id: t.id, name: t.name, chapter: ch.id, shape, ends, looks: t.looks ?? [], yours: [], green: [], seen: [], gold: false, news: [] };
      if (shape === "scale") {
        row.yours = mine.map((m) => scalePlace(fr, t, m.genome)?.shows).filter((v) => v != null);
        row.green = merge(reach.filter((x) => x.c.green).flatMap((x) => x.c.stretches)); row.seen = merge(reach.filter((x) => !x.c.green).flatMap((x) => x.c.stretches));
        for (const e of [0, 1]) {
          const hit = shelf.filter((r) => r.news.some((n) => n.trait === t.id && n.kind === "scale" && n.at === e)); if (!hit.length) continue;
          row.news.push({ word: ends[e] ?? "", end: e, index: e ? 1 : 0, hits: hit });
        }
      } else {
        const shown = new Set(mine.map((m) => String(traitState(fr, t, m.genome)?.shows)));
        row.yours = row.looks.map((l, i) => (shown.has(String(l)) ? i : -1)).filter((i) => i >= 0);
        row.green = [...new Set(reach.filter((x) => x.c.green).flatMap((x) => x.c.looks))].map((l) => row.looks.indexOf(l)).filter((i) => i >= 0);
        row.seen = [...new Set(reach.filter((x) => !x.c.green).flatMap((x) => x.c.looks))].map((l) => row.looks.indexOf(l)).filter((i) => i >= 0);
        for (const i of new Set([...row.green, ...row.seen])) { const hit = shelf.filter((r) => r.news.some((n) => n.trait === t.id && n.kind === "set" && n.word === row.looks[i])); if (hit.length) row.news.push({ word: row.looks[i], end: null, index: i, hits: hit }); }
        row.news.sort((p, q) => p.index - q.index);
      }
      row.gold = row.news.length > 0;
      if (row.gold) { const keys = [...new Set(row.news.flatMap((n) => n.hits.map((r) => r.key)))]; out.byTrait[t.id] = { keys, pods: keys.reduce((n, k) => n + shelf.find((r) => r.key === k).count, 0), looks: row.news.map((n) => n.word) }; }
      group.traits.push(row);
    }
    if (group.traits.length) out.chapters.push(group);
  }
  out.flat = [0, 1].flatMap((c) => out.chapters.filter((g) => g.col === c).flatMap((g) => g.traits.map((t) => ({ ...t, col: c }))));
  // the strip: each new look a pod can bring, with its picture and which pods (the rows that hit it)
  for (const g of out.chapters) for (const row of g.traits) for (const n of row.news) {
    const card = row.shape === "set" ? squareOf(species, row.id, n.word) : null, round = row.shape === "scale" ? roundOfCoat(species, row.id)?.[n.end ? 2 : 0] ?? null : null;
    const look = { species, trait: row.id, traitName: row.name, shape: row.shape, word: n.word };
    if (!stripName(look)) continue;   // a look with no plain word yet is left out, as the shelf pill leaves it out
    out.strip.push({ ...look, green: n.hits.some((r) => r.kind === "pair"),
      ...podsOf(n.hits), card, round, keys: n.hits.map((r) => r.key) });
  }
  out.strip.sort((p, q) => (p.shape === "set" ? 0 : 1) - (q.shape === "set" ? 0 : 1));   // the looks with a card first (the strip's two cells), then the coat ends
  return out;
}
// A look the pods can bring wears the green rim when one of your own pairs' pods brings it, the dashed white one when it was
// only seen on a wild one: the shelf's board and the Library's page for a kind draw it the same.
export const stripRim = (s) => (s.green ? "green" : "seen");
// The strip's looks as the Library's page stands them: the green ones first under the shelf board's heading, the wild ones
// after under "seen out there"; at most `max` looks in all.
export function stripGroups(strip, max) {
  const shown = strip.slice(0, max);
  return [true, false].map((green) => ({ green, items: shown.filter((s) => !!s.green === green) })).filter((g) => g.items.length);
}
