// The arrival's card for the pod under the ring (picture 8): what the Companion saw of its parent, as the pod page's own data says it
// (nursery.shelfRows: the row of the pod's origin, its words and which of them are new to the player). Pure; no words and no places.
//   card = { row, scale: { name, word, at (0 | 1) } | null, set: { name, trait, looks, word } | null,
//            rest: [word] (seen words the pictures do not draw), fresh: the first new look, by name, or null }
import * as S from "./state.mjs";
import * as N from "./nursery.mjs";
import { frameOf } from "./genome.mjs";
import { END } from "./new-to-you.mjs";
import { squareOf } from "./trait-crops.mjs";
import { wordText } from "./look-words.mjs";

// The stretch of a scale's bar the Companion saw: the first or the last END of it, roughly.
export const seenRange = (end) => (end === 0 ? [0, END] : [1 - END, 1]);

// The pods that came home and are still on the shelf, in the order they came.
export const arrivingPods = (st, arrival) => arrival.ids.map((id) => S.podById(st, id)).filter(Boolean);

const traitOf = (species, id) => frameOf(species)?.chapters.flatMap((chapter) => chapter.traits).find((trait) => trait.id === id);
const nameOf = (species, word) => traitOf(species, word.trait)?.name ?? "";

const scaleOf = (species, word) => word && { name: nameOf(species, word), word: word.word, at: word.at };
function setOf(species, word) {
  if (!word) return null;
  const looks = (traitOf(species, word.trait)?.looks ?? []).map(String);
  return { name: nameOf(species, word), trait: word.trait, looks, word: word.word };
}
const freshOf = (species, word) => (word ? wordText(species, word) : null);

// A pod's row says at most two words. A scale word is drawn as its bar; a set word as its cards when the kind has signed cards for it;
// a word the pictures cannot draw (a second of a kind, a set with no cards) is said in `rest`.
export function cardOf(st, pod) {
  const row = N.shelfRows(st).find((one) => one.ids.includes(pod.id));
  if (!row) return null;
  const scale = row.words.find((word) => word.kind === "scale");
  const set = row.words.find((word) => word.kind === "set" && squareOf(row.species, word.trait, word.word));
  const rest = row.words.filter((word) => word !== scale && word !== set).map((word) => wordText(row.species, word)).filter(Boolean);
  const fresh = row.words.filter((word) => word.isNew).map((word) => freshOf(row.species, word)).find(Boolean) ?? null;
  return { row, scale: scaleOf(row.species, scale), set: setOf(row.species, set), rest, fresh };
}

// Where the ring stands after a press of left or right, kept inside the pods that are there.
export const ringMoved = (at, step, count) => Math.max(0, Math.min(count - 1, at + step));

// The first pod on screen: moved only as far as keeps the ringed pod in view.
export function firstShown(at, first, visible, count) {
  const low = Math.max(0, at - visible + 1), high = Math.min(at, Math.max(0, count - visible));
  return Math.max(low, Math.min(high, first));
}

// ✓ on the arrival: the pod to ring first when the ring is off a new look and another pod has one (else null: ✓ shelves).
export function newPodAhead(st, arrival) {
  const news = arrivingPods(st, arrival).map((pod) => cardOf(st, pod)?.row.isNew ?? false);
  return news[arrival.at] || !news.includes(true) ? null : news.indexOf(true);
}
