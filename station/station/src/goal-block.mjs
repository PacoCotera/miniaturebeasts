// What the board's goal block says about the goal look (the walkthrough's picture 2): where it can land, and who
// carries it and where it was seen. Pure functions of the save; the words are the view's.
// The engine's own reading throughout: a young takes one copy of each parent at every locus of the trait (cross.mjs),
// and what it shows is genome.mjs's wornLooks, as pairing-model.mjs markingsOf reads it.
import * as S from "./state.mjs";
import { frameOf, wornLooks } from "./genome.mjs";
import * as N from "./nursery.mjs";
import { podsOf } from "./nursery-board.mjs";
import { squareOf } from "./trait-crops.mjs";
import { goalOf } from "./goal.mjs";
import { LOCI, copyValue, resolveCopies } from "../../species/framework/catalogue.mjs";

export const traitOf = (frame, id) => frame.chapters.flatMap((chapter) => chapter.traits).find((trait) => trait.id === id);
const copiesAt = (mibi, locus) => mibi.genome.loci[locus] ?? [];
const readsLook = (frame, trait, genome, look) => wornLooks(frame, trait, genome).map(String).includes(look);

// The copies a young can get at one locus: every copy of one parent with every copy of the other.
// A parent with no copy there leaves the young the first parent's own: [null].
function copyPairings(first, second, locus) {
  const mine = copiesAt(first, locus);
  const theirs = copiesAt(second, locus);
  return mine.length && theirs.length ? mine.flatMap((copy) => theirs.map((other) => [copy, other])) : [null];
}

// The share of the copy pairings of two parents whose young the engine reads as wearing the look, over every locus
// of the trait: 0 (never) to 1.
export function landShare(frame, trait, first, second, look) {
  let pairings = [first.genome.loci];
  for (const locus of trait.loci) {
    const pairs = copyPairings(first, second, locus);
    pairings = pairings.flatMap((loci) => pairs.map((pair) => (pair ? { ...loci, [locus]: pair } : loci)));
  }
  const wearing = pairings.filter((loci) => readsLook(frame, trait, { ...first.genome, loci }, look));
  return wearing.length / pairings.length;
}

// The share of the copy pairings of two parents whose young the engine reads as showing a scale step at one locus (the eyes:
// resolveCopies, the mean of the two copies, so unequal copies can show a step they do not hold).
export function stepShare(locusId, first, second, step) {
  const locus = LOCI.get(locusId);
  const pairs = copyPairings(first, second, locusId).map((pair) => pair ?? copiesAt(first, locusId));
  return pairs.filter((copies) => Math.abs(resolveCopies(locus, copies) - step) < 1e-7).length / pairs.length;
}

// Each way to double the mibi's own copies at the loci before the naming one, as loci to lay over its genome.
function switchSettings(mibi, switches, naming) {
  const own = (locus) => [...new Set(copiesAt(mibi, locus))].map((copy) => [locus, [copy, copy]]);
  return switches.reduce((settings, locus) => {
    const options = own(locus);
    return options.length ? settings.flatMap((loci) => options.map(([id, pair]) => ({ ...loci, [id]: pair }))) : settings;
  }, [naming]);
}

// How many of a mibi's two copies carry the look: 0, 1 or 2, read or not. The trait's last locus names the look
// (a marking's layout; the locus before it only switches it on). A copy there carries the look when it would show with
// that copy doubled and each other locus doubled on one of the mibi's own copies. The pairing faces count the same.
export function copiesOfLook(frame, trait, mibi, look) {
  if (!mibi?.genome) return 0;
  const named = trait.loci[trait.loci.length - 1];
  const switches = trait.loci.slice(0, -1);
  const carries = (index) => {
    const copy = copiesAt(mibi, named)[index];
    if (copy === undefined) return false;
    const settings = switchSettings(mibi, switches, { [named]: [copy, copy] });
    return settings.some((loci) => readsLook(frame, trait, { ...mibi.genome, loci: { ...mibi.genome.loci, ...loci } }, look));
  };
  return [0, 1].filter(carries).length;
}

// The living mibis of the kind that carry the look, most copies first: their names.
function carriersOf(st, species, frame, trait, look) {
  return st.mibis
    .filter((mibi) => !mibi.released && S.speciesOf(mibi) === species && mibi.genome)
    .map((mibi) => ({ name: S.cap(mibi.name), copies: copiesOfLook(frame, trait, mibi, look) }))
    .filter((carrier) => carrier.copies)
    .sort((first, second) => second.copies - first.copies)
    .map((carrier) => carrier.name);
}

// The pair rows whose young can wear the look, best odds first: [{ row, share }].
function landingRows(rows, frame, trait, look) {
  return rows
    .filter((row) => row.kind === "pair" && row.kept)
    .map((row) => ({ row, share: landShare(frame, trait, row.kept[0], row.kept[1], look) }))
    .filter((pair) => pair.share > 0)
    .sort((first, second) => second.share - first.share || second.row.count - first.row.count);
}

// The goal of a kind as the board's block shows it, or null with no goal:
// { trait, traitName, word, card (the look's own card),
//   pair ({ share, pods, origins, one } of the pair row that lands it best, else null),
//   pods (podsOf the rows that reach it, pair or found), carriers (names, most copies first),
//   wild (a wild pod was seen with it) }.
export function goalBlockOf(st, species) {
  const goal = goalOf(st, species);
  const frame = frameOf(species);
  const trait = goal && frame && traitOf(frame, goal.trait);
  if (!trait) return null;
  const rows = N.shelfRows(st).filter((row) => row.species === species);
  const landing = landingRows(rows, frame, trait, goal.look);
  const isLook = (word) => word.trait === trait.id && String(word.word) === goal.look;
  const wild = rows.filter((row) => row.kind === "wild" && row.words.some(isLook));
  return {
    trait: trait.id,
    traitName: trait.name,
    word: goal.look,
    card: squareOf(species, trait.id, goal.look),
    pair: landing[0] ? { share: landing[0].share, ...podsOf([landing[0].row]) } : null,
    pods: podsOf([...landing.map((pair) => pair.row), ...wild]),
    carriers: carriersOf(st, species, frame, trait, goal.look),
    wild: wild.length > 0,
  };
}
