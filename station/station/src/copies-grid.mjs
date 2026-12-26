// The trait grid, the second block of her "Both copies" view (owner 2026-12-18 19:2x): every trait of her kind,
// what she shows and what she carries. SHOWS is pageModel's; CARRIES only where it is truly known: the lens was
// used (S.pageLensed), the pairing screen counted it (the aim's two traits, or the pinned look), or her cassette
// wrote one copy; else it is not known yet. The foot says, for one row, how it is known or how to find out (the
// lens's own rule). No rule and no save field of its own; nothing is read that the player has not earned.
import * as S from "./state.mjs";
import { boardColumns } from "./nursery-board.mjs";
import { copiesOfLook } from "./goal-block.mjs";
import { gaveOf } from "./cassette-shelf.mjs";
import * as P from "./pairing.mjs";
import { aimOf, aimLooks } from "./pairing-model.mjs";
import { pairingGoal } from "./goal-pairing.mjs";
import { traitOfLocus } from "./copies-young.mjs";
import { traitState } from "./genome.mjs";
import { fill } from "./views/words.mjs";

const isDoings = (chapter) => chapter.traits.every((trait) => trait.nature === "doing");
const sightsOf = (mibi, trait) => Math.round(S.pageKnown(mibi, trait) * S.PAGE_SIGHTS);
// The word the engine reads for a genome at one trait (traitState: the one her board and her picture say)
const engineWord = (frame, trait, genome) => String(traitState(frame, trait, genome)?.shows ?? "");
// The same genome with one copy of the trait doubled (as pairing-model.mjs aimLooks does): what that copy alone says
const copyWord = (frame, trait, genome, copy) => {
  const id = trait.loci[0], one = genome.loci[id]?.[copy];
  return one == null ? "" : engineWord(frame, trait, { ...genome, loci: { ...genome.loci, [id]: [one, one] } });
};

// The word she shows at one trait: the engine's word, for a scale once placed and for a set once a look is lit (as her board shows it)
function shownWord({ mibi, frame }, trait, model) {
  const lit = model.shape === "scale" ? model.shows != null : model.looks.some((look) => look.shows);
  return lit ? engineWord(frame, trait, mibi.genome) : "";
}
// What she shows at one trait: { text, known }
function showsOf(ctx, trait, model, shut) {
  const { words, mibi } = ctx;
  if (shut) return { text: words.gridNotLooked, known: false };
  const text = shownWord(ctx, trait, model);
  if (text) return { text, known: true };
  const seen = sightsOf(mibi, trait);
  if (trait.nature !== "doing" || seen >= S.PAGE_SIGHTS) return { text: words.gridUnknown, known: false };
  return { text: seen <= 0 ? words.boardNotSeen : seen === 1 ? words.boardSeenOnce : words.boardWatch, known: false };
}
// One look and how many of her two copies are it: one form for every way it is known (the lens, the pairing screen's count)
const copyWords = (words, look, count) => {
  const form = count <= 0 ? words.gridCountNone : count >= 2 ? words.gridCountBoth : words.gridCount;
  return fill(form, { look });
};
// What she carries at one trait: { text, ways } where `ways` names how it is known; a null text is not known yet
const lensCarries = ({ words, frame, mibi }, trait, model) => {
  if (model.shape === "scale") {
    if (!model.copies) return null;
    const [first, second] = [0, 1].map((copy) => copyWord(frame, trait, mibi.genome, copy));
    return { text: fill(first === second ? words.gridBoth : words.gridTwo, { word: first, first, second }), ways: [words.footLens] };
  }
  const hidden = model.looks.find((look) => look.hidden), shown = model.looks.filter((look) => look.shows).map((look) => String(look.look));
  const text = hidden ? copyWords(words, String(hidden.look), 1) : shown.length === 1 ? copyWords(words, shown[0], 2)
    : shown.length ? fill(words.gridTwo, { first: shown[0], second: shown[1] }) : null;
  return text && { text, ways: [words.footLens] };
};
// The look the pairing screen counts at one aim trait. The marking's name is hers once she holds a copy (her own other loci pick
// saddle, spotted...); else the household carrier's name (aimLooks); the eyes use the aimed step's word.
function aimWord(ctx, mibi, trait, at, count) {
  const one = ctx.aim.traits[at];
  if (at !== 0) return ctx.looks.eyes || ctx.words.gridNoLook;
  const own = count > 0 ? engineWord(ctx.frame, trait, { ...mibi.genome, loci: { ...mibi.genome.loci, [one.id]: [one.look, one.look] } }) : "";
  return own || ctx.looks.marking || one.look;
}
// The pairing screen's own count: the pinned look, else the aim's two traits
function pairingCarries(words, ctx, mibi, trait) {
  const { goal, aim, frame } = ctx, said = (look, count) => ({ text: copyWords(words, look, count), ways: [words.footPairing] });
  if (goal) return goal.trait.id === trait.id ? said(goal.look, copiesOfLook(goal.frame, goal.trait, mibi, goal.look)) : null;
  const at = aim ? aim.traits.findIndex((one) => traitOfLocus(frame, one.id)?.id === trait.id) : -1;
  if (at < 0) return null;
  const count = P.copyCount(aim, aim.traits[at], mibi);
  return said(aimWord(ctx, mibi, trait, at, count), count);
}
function carriesOf(words, ctx, mibi, trait, model) {
  const lens = S.pageLensed(mibi, trait) ? lensCarries(ctx, trait, model) : null;
  const gave = ctx.gave?.looks.find((look) => look.trait.id === trait.id);
  const cassette = gave && { text: fill(words.gridCassette, { look: gave.word }), ways: [words.footCassette] };
  return lens ?? pairingCarries(words, ctx, mibi, trait) ?? cassette ?? { text: null, ways: [] };
}
// The foot's middle for one row: known, the ways joined by " and " (the newest two); not known, how the lens finds out
function footOf(ctx, chapter, trait, shows, carries) {
  const { words, mibi } = ctx;
  if (carries.text != null) {
    const how = shows.known ? [trait.nature === "doing" ? words.footWatching : words.footLook] : [];
    return [...how, ...carries.ways].slice(-2).reduce((line, way) => (line ? fill(words.footAnd, { first: line, second: way }) : way), "");
  }
  if (S.canLens(mibi, chapter, trait)) {
    if (!S.lensIsFree(mibi, chapter, trait)) return words.footLensSample;
    return trait.nature === "doing" ? words.footLensFree : fill(words.footLensFirst, { chapter: chapter.name });
  }
  if (trait.nature !== "doing") return fill(words.footToLook, { chapter: chapter.name });
  return fill(words.footWatch, { seen: sightsOf(mibi, trait), total: S.PAGE_SIGHTS });
}

// The rows of one chapter: [{ chapter, trait, shows, carries, foot }] (a chapter not looked at is shut: nothing carried is read)
function chapterRows(ctx, chapter, others) {
  const { words, mibi, modelOf } = ctx;
  const shut = !S.pageRead(mibi).includes(chapter.id) && !isDoings(chapter), none = { text: null, ways: [] };
  return chapter.traits.map((trait) => {
    const model = modelOf(trait, others, shut), shows = showsOf(ctx, trait, model, shut);
    const carries = shut ? none : carriesOf(words, ctx, mibi, trait, model);
    return { chapter, trait, shows, carries, foot: footOf(ctx, chapter, trait, shows, carries) };
  });
}
// The chapters in the grid's own order: the left half, then the right.
export function gridChapters(chapters) {
  const colOf = boardColumns(chapters);
  return [0, 1].flatMap((col) => chapters.filter((one) => colOf.get(one.id) === col));
}
// The rows, the left half then the right in the board's own order, and the chapter heads between them:
// { rows: [{ chapter, trait, col, line, span, shows, carries, foot }], heads: [{ chapter, col, line }], lines }.
// `modelOf(trait, others, shut)` is her page's pageModel (views/page-props.mjs).
// Each row takes one line (`span` 1); gridLines places them again.
export function gridRows(st, spec, mibi, frame, modelOf) {
  const words = spec.strings.read, sid = S.speciesOf(mibi), colOf = boardColumns(frame.chapters);
  const aim = aimOf(st, sid), looks = aim ? aimLooks(st, sid, aim) : {};
  const ctx = { words, mibi, modelOf, frame, aim, looks, goal: pairingGoal(st, sid), gave: gaveOf(mibi) };
  const rows = [], heads = [];
  const readers = (chapter) => st.mibis.filter((one) => !one.released && one.id !== mibi.id && S.speciesOf(one) === sid && one.genome
    && S.pageRead(one).includes(chapter.id)).map((one) => one.genome);
  for (const chapter of gridChapters(frame.chapters)) {
    const col = colOf.get(chapter.id);
    heads.push({ chapter, col, line: 0, order: heads.length + rows.length });
    for (const row of chapterRows(ctx, chapter, readers(chapter))) {
      rows.push({ ...row, col, line: 0, span: 1, order: heads.length + rows.length });
    }
  }
  return { rows, heads, lines: gridLines(rows, heads, () => 1) };
}
// Puts the heads and rows on their lines, each half down its own column: a head takes one line, a row `spanOf(row)` (a SHOWS word
// wider than its column wraps to a second line). Sets `line` and `span`; returns the lines of the taller half.
export function gridLines(rows, heads, spanOf) {
  const line = [0, 0];
  for (const one of [...heads, ...rows].sort((first, next) => first.order - next.order)) {
    one.line = line[one.col]; one.span = one.trait ? spanOf(one) : 1; line[one.col] += one.span;
  }
  return Math.max(...line);
}
