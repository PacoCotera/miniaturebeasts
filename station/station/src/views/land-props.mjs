// Where a pair's young can land, as props: the Tint and Shade stretches with both parents' faces on them, and the Markings cards (the dashed rim on a marking the pair cannot give, the parents' faces on the ones they
// wear, the "new" tag). One drawer for the pairing screen and for the page of a pod of your own pair (the accepted walk-4 pictures 6 and 10): the caller passes where it stands (a `land` block of pods.json) and the
// two parents, living or kept as a pod's snapshots. The picture is `bars` and `cards` of the `pairing` / `podpage` stage (nursery-pictures.mjs landPictures).
import { frameOf } from "../genome.mjs";
import { faceOf } from "./page-props.mjs";
import { placedAt, MARKED_PICTURE } from "../stands.mjs";
import { drawnLooks } from "../looks.mjs";
import { CROPS } from "../trait-crops.mjs";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// What a mibi stands as: its genome with every chapter shown (the screen is about what the coat would look like, read or not)
export const looksOf = (fr, mb) => drawnLooks(fr, { genome: mb.genome, read: fr.chapters.map((c) => c.id) });

// The marking cards in the kind's order: [word, picture id, crop window]; the signed square back-crop her page uses (trait-crops.mjs) when the kind has one, else the whole 48s.
function markingCards(sp) {
  const coat = "mibi-adult-" + sp + "-between-between", all = ["plain", ...Object.keys(MARKED_PICTURE)].map((w) => [w, w === "plain" ? `${coat}-48x48` : `${coat}-${MARKED_PICTURE[w]}-48x48`]).filter(([, id]) => placedAt(id, 48, 48));
  const mc = CROPS[sp]?.cards?.markings, crops = mc?.square ? Object.entries(mc.masters).map(([w, id]) => [w, id, mc.squares?.[w] ?? mc.square]).filter(([, id]) => placedAt(id, 304, 312)) : [];
  return crops.length ? crops : all;
}

// Ld: the `land` block (bar, cards); Sg: strings.pairing; text(tx, x, base, role, align, w): the caller's text list;
// a, b: the two parents (each with its genome); land: { tint, shade } as state.coatLand gives it; markings: [{ word, isNew }] as pairing-model.markingChoices gives it.
// ends(row, range): called for each stretch drawn, so the caller says what stands beside it. -> { bars, cards }
export function landView({ Ld, Sg, text, a, b, sp, land, markings, ends }) {
  const fr = frameOf(sp), B = Ld.bar, Cd = Ld.cards, bars = [], cards = [];
  const pos = (v) => B.x + clamp(v, 0, 1) * B.w, faceA = faceOf(sp, a, fr), faceB = faceOf(sp, b, fr);
  B.rows.forEach((row) => {
    const L = land?.[row.label]; if (!L) return;
    bars.push({ x: B.x, y: row.cy - Math.round(B.h / 2), w: B.w, h: B.h, range: [Math.round(pos(L.range[0])), Math.round(pos(L.range[1]))], marks: [{ id: faceA, cx: Math.round(pos(L.parents[0])) }, { id: faceB, cx: Math.round(pos(L.parents[1])) }], d: B.mark });
    text(Sg[row.label], B.labelX, row.cy + B.labelBase, B.labelRole);
    ends(row, L);
  });
  const worn = (mb) => looksOf(fr, mb).markings ?? "plain", sa = worn(a), sb = worn(b), can = new Map(markings.map((q) => [q.word, q])), shown = markingCards(sp);
  if (shown.length) text(Sg.markings, Cd.labelX, Cd.labelBase, Cd.labelRole);
  shown.forEach(([w, id, win], i) => {
    const cx = Cd.x0 + i * Cd.pitch, c = can.get(w), tagBox = c?.isNew ? [cx + Math.round((Cd.d - Cd.tag.w) / 2), Cd.y + Cd.tag.dy, Cd.tag.w, Cd.tag.h] : null;
    cards.push({ id, word: w, crop: win ?? null, x: cx, y: Cd.y, d: Cd.d, dim: !c, marks: [sa === w ? faceA : null, sb === w ? faceB : null].filter(Boolean), mark: Cd.mark, tag: tagBox });
    text(w, cx - 6, Cd.nameBase, c ? Cd.nameRole : "glass.quiet", "c", Cd.d + 12);
    if (tagBox) text(Sg.newMark, tagBox[0], tagBox[1] + Cd.tag.base, Cd.tag.role, "c", Cd.tag.w);
  });
  return { bars, cards };
}
