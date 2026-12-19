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
  if (shut) return { text: words.boardToLook, known: false };
  const set = model.shape === "set" ? model.looks.filter((look) => look.shows).map((look) => String(look.look)) : [];
  const text = model.shape === "scale" ? (model.shows == null ? "" : scaleWord(trait, model.shows)) : set.join(", ");
  if (text) return { text, known: true };
  const seen = sightsOf(mibi, trait);
  if (trait.nature !== "doing" || seen >= S.PAGE_SIGHTS) return { text: words.gridUnknown, known: false };
  return { text: seen <= 0 ? words.boardNotSeen : seen === 1 ? words.boardSeenOnce : words.boardWatch, known: false };
}
// What she carries at one trait: { text, ways } where `ways` names how it is known; a null text is not known yet
function carriesOf(words, ctx, mibi, trait, model) {
  const lensed = S.pageLensed(mibi, trait);
  if (lensed && model.shape === "scale" && model.copies) {
    const [first, second] = model.copies.map((at) => scaleWord(trait, at));
    return { text: fill(first === second ? words.gridBoth : words.gridTwo, { word: first, first, second }), ways: [words.footLens] };
  }
  if (lensed && model.shape === "set") {
    const hidden = model.looks.find((look) => look.hidden);
    return { text: hidden ? String(hidden.look) : words.gridNothing, ways: [words.footLens] };
  }
  const { goal, aim, frame } = ctx;
  if (goal && goal.trait.id === trait.id) {
    const n = copiesOfLook(goal.frame, goal.trait, mibi, goal.look);
    return { text: fill(words.gridCount, { look: goal.look, n }), ways: [words.footPairing] };
  }
  const aimed = !goal && aim ? aim.traits.findIndex((one) => traitOfLocus(frame, one.id)?.id === trait.id) : -1;
  if (aimed >= 0) {
    const one = aim.traits[aimed], look = (aimed === 0 ? ctx.looks.marking || one.look : ctx.looks.eyes) || words.gridNoLook;
    return { text: fill(words.gridCount, { look, n: P.copyCount(aim, one, mibi) }), ways: [words.footPairing] };
  }
  const gave = ctx.gave?.looks.find((look) => look.trait.id === trait.id);
  return gave ? { text: fill(words.gridCassette, { look: gave.word }), ways: [words.footCassette] } : { text: null, ways: [] };
}
// The foot's middle for one row: known, the ways joined by " and " (the newest two); not known, how the lens finds out
function footOf(words, mibi, chapter, trait, shows, carries) {
  if (carries.text != null) {
    const how = shows.known ? [trait.nature === "doing" ? words.footWatching : words.footLook] : [];
    return [...how, ...carries.ways].slice(-2).reduce((line, way) => (line ? fill(words.footAnd, { first: line, second: way }) : way), "");
  }
  if (S.canLens(mibi, chapter, trait)) {
    if (!S.lensIsFree(mibi, chapter, trait)) return words.footLensSample;
    return trait.nature === "doing" ? words.footLensFree : fill(words.footLensFirst, { chapter: chapter.name });
  }
  if (trait.nature !== "doing") return fill(words.footToLook, { chapter: chapter.name });
  return fill(words.footWatch, { n: sightsOf(mibi, trait), total: S.PAGE_SIGHTS });
}

// The rows, the left half then the right in the board's own order, and the chapter heads between them:
// { rows: [{ chapter, trait, col, line, shows, carries, foot }], heads: [{ chapter, col, line }], lines }.
// `modelOf(trait, others, shut)` is her page's pageModel (views/page-props.mjs).
export function gridRows(st, spec, mibi, frame, modelOf) {
  const words = spec.strings.read, sid = S.speciesOf(mibi), colOf = boardColumns(frame.chapters);
  const aim = aimOf(st, sid), looks = aim ? aimLooks(st, sid, aim) : {};
  const ctx = { frame, aim, looks, goal: pairingGoal(st, sid), gave: gaveOf(mibi) };
  const rows = [], heads = [], line = [0, 0], none = { text: null, ways: [] };
  const readers = (chapter) => st.mibis.filter((x) => !x.released && x.id !== mibi.id && S.speciesOf(x) === sid && x.genome
    && S.pageRead(x).includes(chapter.id)).map((x) => x.genome);
  for (const col of [0, 1]) {
    for (const chapter of frame.chapters.filter((one) => colOf.get(one.id) === col)) {
      const others = readers(chapter), shut = !S.pageRead(mibi).includes(chapter.id) && !isDoings(chapter);
      heads.push({ chapter, col, line: line[col]++ });
      for (const trait of chapter.traits) {
        const model = modelOf(trait, others, shut), shows = showsOf(words, mibi, trait, model, shut);
        const carries = shut ? none : carriesOf(words, ctx, mibi, trait, model);
        rows.push({ chapter, trait, col, line: line[col]++, shows, carries, foot: footOf(words, mibi, chapter, trait, shows, carries) });
      }
    }
  }
  return { rows, heads, lines: Math.max(...line) };
}
