// Where a pair's young can land, as props: the Tint and Shade stretches with both parents' faces on them, and the Markings cards
// (the dashed rim on a marking the pair cannot give, the parents' faces on the ones they wear, the "new" tag). One drawer for the
// pairing screen and for the page of a pod of your own pair (the accepted walk-4 pictures 6 and 10): the caller passes where it
// stands (a `land` block of pods.json) and the two parents, living or kept as a pod's snapshots. The picture is `bars` and `cards`
// of the `pairing` / `podpage` stage (nursery-pictures.mjs landPictures).
import { frameOf } from "../genome.mjs";
import { faceOf } from "./page-props.mjs";
import { placedAt, plainStand, MARKED_PICTURE, PLAIN_PICTURE } from "../stands.mjs";
import { drawnLooks } from "../looks.mjs";
import { CROPS } from "../trait-crops.mjs";

const clamp = (value, low, high) => (value < low ? low : value > high ? high : value);
// What a mibi stands as: its genome with every chapter shown (the screen is about what the coat would look like, read or not)
export const looksOf = (frame, mibi) => drawnLooks(frame, { genome: mibi.genome, read: frame.chapters.map((chapter) => chapter.id) });

// The marking cards in the kind's order: [word, picture id, crop window]. The signed square back-crop her page uses
// (trait-crops.mjs) when the kind has one, else the whole 48s.
// the kind's own plain picture when it has one
const plainOf = (coat) => (placedAt(`${coat}-${PLAIN_PICTURE}-48x48`, 48, 48) ? `${coat}-${PLAIN_PICTURE}-48x48` : `${coat}-48x48`);
function markingCards(sp) {
  const coat = "mibi-adult-" + sp + "-between-between", marked = (word) => `${coat}-${MARKED_PICTURE[word]}-48x48`;
  // a kind with a plain stand whose spots are its painted picture (the Tuikis) has no lay-spots file: its card is her painted 48
  const own = (word) => word === "spotted" && plainStand(sp) && !placedAt(marked(word), 48, 48);
  const picture = (word) => (own(word) ? `mibi-adult-${sp}-48x48` : marked(word));
  const whole = ["plain", ...Object.keys(MARKED_PICTURE)]
    .map((word) => [word, word === "plain" ? plainOf(coat) : picture(word)]).filter(([, id]) => placedAt(id, 48, 48));
  const crops = CROPS[sp]?.cards?.markings;
  const cut = crops?.square
    ? Object.entries(crops.masters).map(([word, id]) => [word, id, crops.squares?.[word] ?? crops.square]).filter(([, id]) => placedAt(id, 304, 312))
    : [];
  return cut.length ? cut : whole;
}

// One stretch a coat blend: the green range and both parents' faces on it, its name at the left; the caller says what stands beside it.
// `cassette`: { tint?, shade? } = { blue, green: [low, high] } for a look a cassette in the pod carries (cassettes-own-1): the green is where her young can
// land with its copy in place of one parent's, a single place when low meets high; the blue is the cassette's copy.
function stretches({ Ld, Sg, text, land, faces, ends, cassette }) {
  const bar = Ld.bar, pos = (value) => bar.x + clamp(value, 0, 1) * bar.w, bars = [];
  bar.rows.forEach((row) => {
    const forecast = land?.[row.label]; if (!forecast) return;
    const given = cassette?.[row.label], range = (given?.green ?? forecast.range).map((value) => Math.round(pos(value)));
    const marks = forecast.parents.map((value, at) => ({ id: faces[at], cx: Math.round(pos(value)) }));
    bars.push({ x: bar.x, y: row.cy - Math.round(bar.h / 2), w: bar.w, h: bar.h, range, marks, d: bar.mark,
      ...(given ? { blue: Math.round(pos(given.blue)), single: given.green[0] === given.green[1] } : {}) });
    text(Sg[row.label], bar.labelX, row.cy + bar.labelBase, bar.labelRole);
    ends(row, forecast);
  });
  return bars;
}

// One card a marking the kind has: dimmed when the pair cannot give it, a "new" tag when none of yours wears it,
// the parents' faces on it when they wear it, the goal's mark when it is the look he aims for (kept at full strength on a dimmed card).
function cards({ Ld, Sg, text, sp, markings, faces, worn, goalWord }) {
  const card = Ld.cards, can = new Map(markings.map((marking) => [marking.word, marking])), shown = markingCards(sp), out = [];
  if (shown.length) text(Sg.markings, card.labelX, card.labelBase, card.labelRole);
  shown.forEach(([word, id, crop], at) => {
    const cx = card.x0 + at * card.pitch, given = can.get(word), tagGeometry = card.tag;
    const tag = given?.isNew ? [cx + Math.round((card.d - tagGeometry.w) / 2), card.y + tagGeometry.dy, tagGeometry.w, tagGeometry.h] : null;
    const marks = faces.filter((_, parent) => worn[parent] === word);
    const goal = word === goalWord && card.goal ? { id: card.goal.id, x: cx + card.goal.dx, y: card.y + card.goal.dy } : null;
    out.push({ id, word, crop: crop ?? null, x: cx, y: card.y, d: card.d, dim: !given, marks, mark: card.mark, tag, goal });
    text(word, cx - 6, card.nameBase, given ? card.nameRole : "glass.quiet", "c", card.d + 12);
    if (tag) text(Sg.newMark, tag[0], tag[1] + tagGeometry.base, tagGeometry.role, "c", tagGeometry.w);
  });
  return out;
}

// Ld: the `land` block (bar, cards); Sg: strings.pairing; text(tx, x, base, role, align, w): the caller's text list;
// parents: the two (each with its genome) of kind sp; land: { tint, shade } as state.coatLand gives it;
// markings: [{ word, isNew }] as pairing-model.markingChoices gives it; ends(row, range): called for each stretch drawn;
// goalWord: the marking he aims for (goal.mjs), or null; it returns { bars, cards }.
export function landView({ Ld, Sg, text, parents, sp, land, markings, ends, goalWord = null, cassette = null }) {
  const frame = frameOf(sp), faces = parents.map((mibi) => faceOf(sp, mibi, frame));
  const worn = parents.map((mibi) => looksOf(frame, mibi).markings ?? "plain");
  return { bars: stretches({ Ld, Sg, text, land, faces, ends, cassette }), cards: cards({ Ld, Sg, text, sp, markings, faces, worn, goalWord }) };
}
