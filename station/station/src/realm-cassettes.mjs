// A realm's cassettes (cassettes-build-1a, owner 12-11 "yes, as drawn, found pods first"): the fixed set a realm
// holds for one kind, made once from the realm's seed and the wild ones of that kind.
// Pure: the same seed and the same wild ones give the same set.
//
// Per kind 3 to 5 ordinary cassettes, each of one to three looks (one copy of each), each belonging to one wild one of the realm. No two
// cassettes of the realm carry the same look (a look is one allele of one open look locus). Which looks get a cassette leans to what the
// realm lacks: the kind's looks are ranked by how many of the realm's wild ones show or carry them, fewest first, and the cassettes take
// them in that order. After them comes the realm's one rare cassette: the last of the set, the Loika's Signature size at the far end of its
// reach and nothing else; a frame with no reach makes none. The cassette itself is made by cassette.mjs makeCassette.
import { wildGs, wildGenome } from "./genome.mjs";
import { makeCassette, isLook, scaleBounds } from "../../species/framework/cassette.mjs";

export const REALM_CASSETTES_MIN = 3;
export const REALM_CASSETTES_MAX = 5;

// A small seeded draw: n of the numbers 0.. below `count`, from the realm's seed and a word.
const draw = (seed, word, count) => wildGs(seed, word) % count;

// The looks a frame may write on a cassette, each as { locus, copy }: every allele of every open look locus.
export function lookList(frame) {
  const out = [];
  for (const row of frame.loci) {
    if (!isLook(frame, row.id) || !Array.isArray(row.alleles)) continue;
    for (const copy of row.alleles) out.push({ locus: row.id, copy });
  }
  return out;
}

// How many of the wild ones show or carry the look: a wild one carries it when either of her two copies is it.
const carriedBy = (genomes, look) => genomes.filter((genome) => (genome.loci[look.locus] ?? []).includes(look.copy)).length;

// The looks in the order cassettes take them: fewest wild ones first; a tie is broken by the realm's seed, so the order is the realm's own.
export function rankedLooks(frame, seed, genomes) {
  const tieOf = (look) => wildGs(seed, `look|${look.locus}|${look.copy}`);
  const ranked = lookList(frame).map((look) => ({ look, holders: carriedBy(genomes, look), tie: tieOf(look) }));
  ranked.sort((left, right) => left.holders - right.holders || left.tie - right.tie);
  return ranked.map((entry) => entry.look);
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

// The owners of the set: `count` different wild ones, picked from the realm's by the seed.
function owners(seed, species, ids, count) {
  const pool = [...ids].sort((left, right) => left - right);
  const out = [];
  while (out.length < count && pool.length) out.push(pool.splice(draw(seed, `owner|${species}|${out.length}`, pool.length), 1)[0]);
  return out;
}

// One ordinary cassette: the next looks of the ranked queue (taken out of it), one to three of them, each of a different locus.
function ordinaryCassette(frame, seed, queue, owner, nth) {
  const size = 1 + draw(seed, `size|${frame.species.id}|${nth}`, 3), looks = {};
  for (let at = 0; at < queue.length && Object.keys(looks).length < size; at++) {
    if (!(queue[at].locus in looks)) { looks[queue[at].locus] = queue[at].copy; queue.splice(at, 1); at--; }
  }
  const made = makeCassette(frame, looks);
  return made.cassette ? { owner, cassette: made.cassette } : null;
}

// The set of a realm for one kind: [{ owner: a wild one's id, cassette }] in the order made. `frame` is the kind's frame, `ids` the realm's
// wild ones of that kind. Fewer wild ones than the set's size give fewer cassettes (a cassette is always one wild one's).
// The rare cassette is made only when asked ({ rare: true }): the Companion's field asks for it (src/platform/cassettes.mjs).
export function realmCassettes(frame, seed, ids, markedId = null, { rare: withRare = false } = {}) {
  const species = frame.species.id, rare = withRare ? rareLook(frame) : null;
  const genomes = ids.map((id) => wildGenome(frame, seed, id, markedId));
  const want = REALM_CASSETTES_MIN + draw(seed, `count|${species}`, REALM_CASSETTES_MAX - REALM_CASSETTES_MIN + 1);
  const who = owners(seed, species, ids, want + (rare ? 1 : 0));
  const rareOwner = rare && who.length > 1 ? who.pop() : null;   // the last owner holds the rare one
  const queue = rankedLooks(frame, seed, genomes);
  const set = who.map((owner, nth) => ordinaryCassette(frame, seed, queue, owner, nth)).filter(Boolean);
  const last = rareOwner === null ? null : makeCassette(frame, rare).cassette;
  return last ? [...set, { owner: rareOwner, cassette: last }] : set;
}
