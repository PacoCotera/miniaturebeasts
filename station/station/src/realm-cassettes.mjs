// A realm's cassettes for one kind (cassettes-untuva-2; design's page "cassettes-kinds"): the set a realm holds, made from the kind's
// frame and the realm's seed alone, with no wild ones read. Pure: the same frame and seed give the same set. The set holds 3 to 5
// ordinary cassettes and, when asked, the one rare cassette last. Whose each cassette is, is not decided here: the game sets the owner
// when the cassette comes to lie (src/rules/cassette.mjs).
//
// What an ordinary cassette carries: its first look is a marking and a coat end in turn, so a set has both; the first cassette of a set
// always carries one of the kind's signature looks; then none to two more of the kind's other looks. Never "between", never the marking
// switch, no look twice in a kind, and no look the kind has no picture for yet (NO_PICTURE). The rare cassette is the kind's Signature
// size at the far end of its reach and nothing else; a frame with no reach makes none. The cassette itself is made by cassette.mjs.
import { wildGs } from "./genome.mjs";
import { makeCassette, isLook, scaleBounds } from "../../species/framework/cassette.mjs";

export const REALM_CASSETTES_MIN = 3;
export const REALM_CASSETTES_MAX = 5;

// Looks a kind has no picture for yet, by species: the Tuliko's saddle (until her saddle card is placed).
const NO_PICTURE = { S20: ["saddle"] };
// The coat's two ends, by locus; the markings are the layout locus.
const COAT = { "appearance.body-hue": ["low", "high"], "appearance.body-value": ["dark", "light"] };
const LAYOUT = "appearance.marking-layout", SWITCH = "appearance.marking-switch";
const BETWEEN = ["between", "mid", "middle"];

// The looks a frame may write on a cassette, each as { locus, copy }: every allele of every open look locus.
export function lookList(frame) {
  const out = [];
  for (const row of frame.loci) {
    if (!isLook(frame, row.id) || !Array.isArray(row.alleles)) continue;
    for (const copy of row.alleles) out.push({ locus: row.id, copy });
  }
  return out;
}

// The rare cassette's one look: the first locus with a reach past its wild end, at that far end, or null.
export function rareLook(frame) {
  for (const row of frame.loci) {
    if (!isLook(frame, row.id) || !(frame.reach?.[row.id]?.high > 0)) continue;
    const { wild, reach } = scaleBounds(frame, row.id);
    if (reach[1] > wild[1]) return { [row.id]: reach[1] };
  }
  return null;
}

// The set of a realm for one kind: [{ cassette, rare }] in the order made, the rare one last. `frame` is the kind's frame.
export function realmCassettes(frame, seed, { rare: withRare = false } = {}) {
  const species = frame.species.id, missing = NO_PICTURE[species] ?? [];
  const tie = (look) => wildGs(seed, `cassette|${species}|${look.locus}|${look.copy}`), byTie = (left, right) => tie(left) - tie(right);
  const all = lookList(frame).filter((look) => look.locus !== SWITCH && typeof look.copy === "string" && look.copy !== "far"
    && !BETWEEN.includes(look.copy) && !missing.includes(look.copy));
  const coats = all.filter((look) => COAT[look.locus]?.includes(look.copy)).sort(byTie);
  const marks = all.filter((look) => look.locus === LAYOUT).sort(byTie);
  const rest = all.filter((look) => !COAT[look.locus] && look.locus !== LAYOUT).sort(byTie);
  const sign = rest.findIndex((look) => look.locus.startsWith("signature."));
  const want = REALM_CASSETTES_MIN + wildGs(seed, `count|${species}`) % (REALM_CASSETTES_MAX - REALM_CASSETTES_MIN + 1), set = [];
  for (let nth = 0; nth < want; nth++) {
    const first = (nth % 2 === 0 ? marks : coats).shift();
    if (first === undefined) break;
    const looks = [first], more = nth === 0 ? 1 : wildGs(seed, `size|${species}|${nth}`) % 3;
    if (nth === 0 && sign >= 0) looks.push(rest.splice(sign, 1)[0]);
    while (looks.length < 1 + more) {
      const at = rest.findIndex((look) => !looks.some((have) => have.locus === look.locus));
      if (at < 0) break;
      looks.push(rest.splice(at, 1)[0]);
    }
    const made = makeCassette(frame, Object.fromEntries(looks.map((look) => [look.locus, look.copy])));
    if (made.cassette) set.push({ cassette: made.cassette, rare: false });
  }
  const far = withRare ? rareLook(frame) : null, last = far === null ? null : makeCassette(frame, far).cassette;
  return last ? [...set, { cassette: last, rare: true }] : set;
}
