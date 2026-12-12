// Gene cassettes, engine side (owner 2026-11-19 "B", 11-21 22:1x). Dormant: no cassette exists in a game and every reach is
// zero, so nothing here runs in play. Nothing is drawn by a roll: a cassette's copy is exact and passes whole.
//
// The stand-in. A cross writes its child's pair of copies in the parents' order: copy 0 is the first parent's, copy 1 the second's
// (cross.mjs drawLoci), and origin.parentIds names the two. Nothing later reorders a pair (quantizeGenome keeps order; only the sha's
// canonical text sorts, to name the genome). A found pod is a wild one's young by a mate nobody met: by the same order, its copy 0 is the
// wild one's he knows and its copy 1 the unmet mate's; a pod record without a cross origin (origin.kind "pod" or "shed", an old save's
// included) answers as a found pod, and no field is added to any record.
//
// The reach. A kind's frame may carry `reach: { <locus id>: { low, high } }`, each a share of the scale's wild width (the pool's range)
// that a cassette's copy may lie past that end. Absent or zero: no reach cassette can exist for the scale. A copy past the wild range is
// a number on the blend grid (so the stamp holds it exactly), never past the catalogue's own range (the grid ends there).
import { LOCI, frameLocus, isContinuous, stepOf, copyValue, reachRange } from "./catalogue.mjs";
import { blendRange } from "./cross.mjs";

export const CASSETTE_LOOKS_MAX = 3;
const LOOK_CHAPTERS = ["coat", "face", "shape", "legs-tail"];
const EPS = 1e-9;

const rowOf = (frame, id) => frame.loci.find((row) => row.id === id);
export const reachOf = (frame, id) => ({ low: frame.reach?.[id]?.low ?? 0, high: frame.reach?.[id]?.high ?? 0 });

// A look the cassette may write: an open heritable locus that is not a doing and not what makes the kind (a frame row names its nature and
// chapter; a row without them, as the bots' test frame's, is read by its kind).
export function isLook(frame, id) {
  const row = rowOf(frame, id);
  if (!row || row.kind === "locked") return false;
  return (row.nature ? row.nature === "look" : row.kind !== "heritable-doing") && (!row.chapter || LOOK_CHAPTERS.includes(row.chapter));
}

// The bounds a copy of a scale may take: the wild range, and with the reach, past either end inside the catalogue's range.
export function scaleBounds(frame, id) {
  const row = rowOf(frame, id);
  return { wild: blendRange(frame, row), reach: reachRange(frameLocus(frame, id), row.alleles, frame.reach?.[id]) };
}

const within = (value, [low, high]) => value >= low - EPS && value <= high + EPS;

// What a copy is, for a look: "wild" (inside what wild ones show), "reach" (a scale's value past it, inside its reach) or null.
export function copyKind(frame, id, copy) {
  const row = rowOf(frame, id), locus = frameLocus(frame, id);
  if (!isContinuous(locus)) return row.alleles.includes(copy) ? "wild" : null;
  const { wild, reach } = scaleBounds(frame, id);
  const value = typeof copy === "number" ? copy : row.alleles.includes(copy) ? copyValue(locus, copy) : NaN;
  if (!within(value, reach)) return null;
  if (within(value, wild)) return "wild";
  return typeof copy === "number" && stepOf(locus, copy) >= 0 ? "reach" : null;
}

// Why a set of looks cannot be on a cassette, or null: one to three looks, each a look with an allowed copy, a reach copy alone.
function looksRefusal(frame, looks) {
  const ids = Object.keys(looks ?? {});
  if (ids.length < 1 || ids.length > CASSETTE_LOOKS_MAX) return "a cassette holds one to three looks";
  let past = 0;
  for (const id of ids) {
    if (!isLook(frame, id)) return `${id} is not a look`;
    const kind = copyKind(frame, id, looks[id]);
    if (!kind) return `${id}: that copy is outside what the kind and its reach allow`;
    if (kind === "reach") past++;
  }
  return past && ids.length !== 1 ? "a reach cassette carries exactly one look" : null;
}

// A cassette: { schema, species, looks: { <locus id>: copy }, reach }. Returns { cassette } or { refused }.
export function makeCassette(frame, looks) {
  const refused = looksRefusal(frame, looks);
  if (refused) return { refused };
  const reach = Object.keys(looks).some((id) => copyKind(frame, id, looks[id]) === "reach");
  return { cassette: { schema: "mb-cassette/1", species: frame.species.id, looks: { ...looks }, reach } };
}

// Which of a pod's two copies came from which parent: sides[n] is where copy n came from. A cross: the parents' ids, in order (the lean
// picks one). A found pod: "known" (the wild one he knows) and "mate" (the one nobody met).
export function copySides(genome) {
  const origin = genome.origin ?? {};
  const own = origin.kind === "cross" && Array.isArray(origin.parentIds) && origin.parentIds.length === 2;
  return own ? { found: false, sides: [...origin.parentIds] } : { found: true, sides: ["known", "mate"] };
}

// The copy the write replaces: for a pod of his own pair, the one from the parent the lean names (its id); for a found pod, the mate's.
// null for a lean that names no parent, or for parents that are one mibi (nothing to lean to).
function replacedCopy(genome, lean) {
  const { found, sides } = copySides(genome);
  if (found) return 1;
  const at = sides.indexOf(lean);
  return at < 0 || sides[0] === sides[1] ? null : at;
}

// Why the pod cannot take the cassette, or null. Never for what the pod holds.
function podRefusal(frame, pod, cassette) {
  if (!pod?.genome || !cassette?.looks) return "no pod or no cassette";
  if (pod.state !== "shelf") return "a pod already growing or hatched takes none";
  if (pod.cassette || pod.genome.origin?.cassette) return "one cassette to a pod";
  if (cassette.species !== frame.species.id || pod.genome.species !== frame.species.id) return "another kind's cassette";
  return looksRefusal(frame, cassette.looks);
}

// The write. pod: { genome, state: "shelf" | "growing" | "hatched", cassette?: the one already in it }. At each look the cassette
// carries it replaces the copy from the leaned parent (found pod: the unmet mate's) and nothing else. Refuses a pod already growing or hatched, a
// second cassette on one pod, another kind's cassette, anything that is not a look. Pure: the pod is not changed; returns { genome } (the
// new one, its origin marked with the cassette's looks and which copy it replaced, never the value) or { refused }.
export function writeCassette(frame, pod, cassette, lean = null) {
  const refused = podRefusal(frame, pod, cassette);
  if (refused) return { refused };
  const at = replacedCopy(pod.genome, lean);
  if (at === null) return { refused: "the lean names no parent of this pod" };
  const loci = { ...pod.genome.loci }, ids = Object.keys(cassette.looks);
  for (const id of ids) loci[id] = Object.assign([...loci[id]], { [at]: cassette.looks[id] });
  return { genome: { ...pod.genome, loci, origin: { ...(pod.genome.origin ?? {}), cassette: { looks: ids, at } } } };
}

// What the pod's page will draw, as data: from the row's origin, the cassette and the lean; never from the pod. origin: { parents: [first,
// second], ids: [firstId, secondId] } with the two parents' genomes for an own row, or { known } the wild one's genome for a found row. Per
// look of the cassette: the copy it writes, whether it lies past the wild range, and the copies that stay (own row: the other parent's two,
// the leaned parent's gone; found row: the known wild one's two). The copy that gave way is not in it.
export function pageMarks(frame, origin, cassette, lean = null) {
  const own = !!origin.parents;
  const stays = (id) => (own ? [...origin.parents[origin.ids.indexOf(lean) === 0 ? 1 : 0].loci[id]] : [...origin.known.loci[id]]);
  const looks = Object.keys(cassette.looks).map((id) => ({
    locus: id, copy: cassette.looks[id], past: copyKind(frame, id, cassette.looks[id]) === "reach", stays: stays(id)
  }));
  return { own, lean: own ? lean : null, looks };
}
