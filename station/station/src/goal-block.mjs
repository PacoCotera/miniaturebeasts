// What the board's goal block says about the goal look (the walkthrough's picture 2): where it can land, and who carries it and where it was seen. Pure functions of the save; the words are the view's.
// The engine's own reading throughout: a young takes one copy of each parent at every locus of the trait (cross.mjs), and what it shows is genome.mjs's wornLooks, as pairing-model.mjs markingsOf reads it.
import * as S from "./state.mjs";
import { frameOf, wornLooks } from "./genome.mjs";
import * as N from "./nursery.mjs";
import { podsOf } from "./nursery-board.mjs";
import { squareOf } from "./trait-crops.mjs";
import { goalOf } from "./goal.mjs";

const traitOf = (fr, id) => fr.chapters.flatMap((c) => c.traits).find((t) => t.id === id);
const copiesAt = (m, id) => m.genome.loci[id] ?? [];
const readsLook = (fr, t, genome, look) => wornLooks(fr, t, genome).map(String).includes(look);

// The share of the copy pairings of a and b whose young the engine reads as wearing the look, over every locus of the trait: 0 (never) to 1. A parent with no copy at a locus leaves the young the first parent's own.
export function landShare(fr, t, a, b, look) {
  let pairings = [a.genome.loci];
  for (const id of t.loci) {
    const ca = copiesAt(a, id), cb = copiesAt(b, id), pairs = ca.length && cb.length ? ca.flatMap((x) => cb.map((y) => [x, y])) : [null];
    pairings = pairings.flatMap((loci) => pairs.map((pair) => (pair ? { ...loci, [id]: pair } : loci)));
  }
  return pairings.filter((loci) => readsLook(fr, t, { ...a.genome, loci }, look)).length / pairings.length;
}

// How many of a mibi's two copies carry the look: 0, 1 or 2, read or not. The trait's last locus names the look (a marking's layout; the locus before it only switches it on): a copy there carries the look when it
// would show with that copy doubled and each other locus doubled on one of the mibi's own copies. The pairing faces count the same.
export function copiesOfLook(fr, t, m, look) {
  if (!m?.genome) return 0;
  const naming = t.loci[t.loci.length - 1], others = t.loci.slice(0, -1);
  const shows = (loci) => readsLook(fr, t, { ...m.genome, loci: { ...m.genome.loci, ...loci } }, look);
  const withOthers = (loci0) => others.reduce((all, id) => all.flatMap((loci) => (copiesAt(m, id).length ? [...new Set(copiesAt(m, id))].map((c) => ({ ...loci, [id]: [c, c] })) : [loci])), [loci0]);
  return [0, 1].filter((j) => { const c = copiesAt(m, naming)[j]; return c !== undefined && withOthers({ [naming]: [c, c] }).some(shows); }).length;
}

// The goal of a kind as the board's block shows it, or null with no goal: { trait, traitName, word, card (the look's own card), pair ({ share, pods, origins, one } of the pair row that lands it best, else null),
// pods (podsOf the rows that reach it, pair or found), carriers (names, most copies first), wild (a wild pod was seen with it) }.
export function goalBlockOf(st, species) {
  const goal = goalOf(st, species), fr = frameOf(species), t = goal && fr && traitOf(fr, goal.trait); if (!t) return null;
  const rows = N.shelfRows(st).filter((r) => r.species === species);
  const pairs = rows.filter((r) => r.kind === "pair" && r.kept).map((r) => ({ row: r, share: landShare(fr, t, r.kept[0], r.kept[1], goal.look) })).filter((x) => x.share > 0);
  const wild = rows.filter((r) => r.kind === "wild" && r.words.some((w) => w.trait === t.id && String(w.word) === goal.look)), best = pairs.sort((x, y) => y.share - x.share || y.row.count - x.row.count)[0] ?? null;
  const carriers = st.mibis.filter((m) => !m.released && S.speciesOf(m) === species && m.genome).map((m) => ({ name: S.cap(m.name), n: copiesOfLook(fr, t, m, goal.look) })).filter((c) => c.n).sort((x, y) => y.n - x.n);
  return {
    trait: t.id, traitName: t.name, word: goal.look, card: squareOf(species, t.id, goal.look),
    pair: best ? { share: best.share, ...podsOf([best.row]) } : null, pods: podsOf([...pairs.map((x) => x.row), ...wild]),
    carriers: carriers.map((c) => c.name), wild: wild.length > 0,
  };
}
