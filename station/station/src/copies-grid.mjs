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
import { fill } from "./views/words.mjs";

const isDoings = (chapter) => chapter.traits.every((trait) => trait.nature === "doing");
const sightsOf = (mibi, trait) => Math.round(S.pageKnown(mibi, trait) * S.PAGE_SIGHTS);
// A place on a scale (0..1) as the kind's word for it: the trait's looks run in order of value
const scaleWord = (trait, at) => {
  const looks = trait.looks ?? [];
  if (!looks.length) return "";
  return String(looks[Math.max(0, Math.min(looks.length - 1, Math.round(at * (looks.length - 1))))]);
};

// What she shows at one trait: { text, known }
function showsOf(words, mibi, trait, model, shut) {
  if (shut) return { text: words.gridNotLooked, known: false };
  const set = model.shape === "set" ? model.looks.filter((look) => look.shows).map((look) => String(look.look)) : [];
  const text = model.shape === "scale" ? (model.shows == null ? "" : scaleWord(trait, model.shows)) : set.join(", ");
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
const lensCarries = (words, trait, model) => {
  if (model.shape === "scale") {
    if (!model.copies) return null;
    const [first, second] = model.copies.map((at) => scaleWord(trait, at));
    return { text: fill(first === second ? words.gridBoth : words.gridTwo, { word: first, first, second }), ways: [words.footLens] };
  }
  const hidden = model.looks.find((look) => look.hidden);
  return { text: hidden ? copyWords(words, String(hidden.look), 1) : words.gridNothing, ways: [words.footLens] };
};
// The pairing screen's own count: the pinned look, else the aim's two traits
function pairingCarries(words, ctx, mibi, trait) {
  const { goal, aim, frame } = ctx, said = (look, count) => ({ text: copyWords(words, look, count), ways: [words.footPairing] });
  if (goal) return goal.trait.id === trait.id ? said(goal.look, copiesOfLook(goal.frame, goal.trait, mibi, goal.look)) : null;
  const at = aim ? aim.traits.findIndex((one) => traitOfLocus(frame, one.id)?.id === trait.id) : -1;
  if (at < 0) return null;
  const one = aim.traits[at], look = (at === 0 ? ctx.looks.marking || one.look : ctx.looks.eyes) || words.gridNoLook;
  return said(look, P.copyCount(aim, one, mibi));
}
function carriesOf(words, ctx, mibi, trait, model) {
  const lens = S.pageLensed(mibi, trait) ? lensCarries(words, trait, model) : null;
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
    const model = modelOf(trait, others, shut), shows = showsOf(words, mibi, trait, model, shut);
    const carries = shut ? none : carriesOf(words, ctx, mibi, trait, model);
    return { chapter, trait, shows, carries, foot: footOf(ctx, chapter, trait, shows, carries) };
  });
}
// The rows, the left half then the right in the board's own order, and the chapter heads between them:
// { rows: [{ chapter, trait, col, line, shows, carries, foot }], heads: [{ chapter, col, line }], lines }.
// `modelOf(trait, others, shut)` is her page's pageModel (views/page-props.mjs).
export function gridRows(st, spec, mibi, frame, modelOf) {
  const words = spec.strings.read, sid = S.speciesOf(mibi), colOf = boardColumns(frame.chapters);
  const aim = aimOf(st, sid), looks = aim ? aimLooks(st, sid, aim) : {};
  const ctx = { words, mibi, modelOf, frame, aim, looks, goal: pairingGoal(st, sid), gave: gaveOf(mibi) };
  const rows = [], heads = [], line = [0, 0];
  const readers = (chapter) => st.mibis.filter((one) => !one.released && one.id !== mibi.id && S.speciesOf(one) === sid && one.genome
    && S.pageRead(one).includes(chapter.id)).map((one) => one.genome);
  for (const chapter of [0, 1].flatMap((col) => frame.chapters.filter((one) => colOf.get(one.id) === col))) {
    const col = colOf.get(chapter.id);
    heads.push({ chapter, col, line: line[col]++ });
    for (const row of chapterRows(ctx, chapter, readers(chapter))) rows.push({ ...row, col, line: line[col]++ });
  }
  return { rows, heads, lines: Math.max(...line) };
}
