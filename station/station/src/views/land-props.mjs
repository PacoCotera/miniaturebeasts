// Where a pair's young can land, as props: the Tint and Shade stretches with both parents' faces on them, and the Markings cards
// (the dashed rim on a marking the pair cannot give, the parents' faces on the ones they wear, the "new" tag). One drawer for the
// pairing screen and for the page of a pod of your own pair (the accepted walk-4 pictures 6 and 10): the caller passes where it
// stands (a `land` block of pods.json) and the two parents, living or kept as a pod's snapshots. The picture is `bars` and `cards`
// of the `pairing` / `podpage` stage (nursery-pictures.mjs landPictures).
import { frameOf } from "../genome.mjs";
import { faceOf } from "./page-props.mjs";
import { placedAt, MARKED_PICTURE } from "../stands.mjs";
import { drawnLooks } from "../looks.mjs";
import { CROPS } from "../trait-crops.mjs";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// What a mibi stands as: its genome with every chapter shown (the screen is about what the coat would look like, read or not)
export const looksOf = (fr, mb) => drawnLooks(fr, { genome: mb.genome, read: fr.chapters.map((c) => c.id) });

// The marking cards in the kind's order: [word, picture id, crop window]. The signed square back-crop her page uses
// (trait-crops.mjs) when the kind has one, else the whole 48s.
function markingCards(sp) {
  const coat = "mibi-adult-" + sp + "-between-between", picture = (w) => `${coat}-${MARKED_PICTURE[w]}-48x48`;
  const whole = ["plain", ...Object.keys(MARKED_PICTURE)]
    .map((w) => [w, w === "plain" ? `${coat}-48x48` : picture(w)]).filter(([, id]) => placedAt(id, 48, 48));
  const mc = CROPS[sp]?.cards?.markings;
  const crops = mc?.square
    ? Object.entries(mc.masters).map(([w, id]) => [w, id, mc.squares?.[w] ?? mc.square]).filter(([, id]) => placedAt(id, 304, 312))
    : [];
  return crops.length ? crops : whole;
}

// One stretch a coat blend: the green range and both parents' faces on it, its name at the left; the caller says what stands beside it.
function stretches({ Ld, Sg, text, land, faces, ends }) {
  const B = Ld.bar, pos = (v) => B.x + clamp(v, 0, 1) * B.w, bars = [];
  B.rows.forEach((row) => {
    const L = land?.[row.label]; if (!L) return;
    const range = L.range.map((v) => Math.round(pos(v))), marks = L.parents.map((v, i) => ({ id: faces[i], cx: Math.round(pos(v)) }));
    bars.push({ x: B.x, y: row.cy - Math.round(B.h / 2), w: B.w, h: B.h, range, marks, d: B.mark });
    text(Sg[row.label], B.labelX, row.cy + B.labelBase, B.labelRole);
    ends(row, L);
  });
  return bars;
}

// One card a marking the kind has: dimmed when the pair cannot give it, a "new" tag when none of yours wears it,
// the parents' faces on it when they wear it.
function cards({ Ld, Sg, text, sp, markings, faces, worn }) {
  const Cd = Ld.cards, can = new Map(markings.map((q) => [q.word, q])), shown = markingCards(sp), out = [];
  if (shown.length) text(Sg.markings, Cd.labelX, Cd.labelBase, Cd.labelRole);
  shown.forEach(([w, id, crop], i) => {
    const cx = Cd.x0 + i * Cd.pitch, c = can.get(w), T = Cd.tag;
    const tag = c?.isNew ? [cx + Math.round((Cd.d - T.w) / 2), Cd.y + T.dy, T.w, T.h] : null;
    const marks = faces.filter((_, j) => worn[j] === w);
    out.push({ id, word: w, crop: crop ?? null, x: cx, y: Cd.y, d: Cd.d, dim: !c, marks, mark: Cd.mark, tag });
    text(w, cx - 6, Cd.nameBase, c ? Cd.nameRole : "glass.quiet", "c", Cd.d + 12);
    if (tag) text(Sg.newMark, tag[0], tag[1] + T.base, T.role, "c", T.w);
  });
  return out;
}

// Ld: the `land` block (bar, cards); Sg: strings.pairing; text(tx, x, base, role, align, w): the caller's text list;
// parents: the two (each with its genome) of kind sp; land: { tint, shade } as state.coatLand gives it;
// markings: [{ word, isNew }] as pairing-model.markingChoices gives it; ends(row, range): called for each stretch drawn;
// it returns { bars, cards }.
export function landView({ Ld, Sg, text, parents, sp, land, markings, ends }) {
  const fr = frameOf(sp), faces = parents.map((mb) => faceOf(sp, mb, fr)), worn = parents.map((mb) => looksOf(fr, mb).markings ?? "plain");
  return { bars: stretches({ Ld, Sg, text, land, faces, ends }), cards: cards({ Ld, Sg, text, sp, markings, faces, worn }) };
}
