// A look says what it is of: the one place that turns a trait's look into the words a screen shows (editorial 12-24).
//   iris "copper" -> "copper eyes"; markings "plain" -> "plain coat"; a signature count is the number and the kind's noun
//   ("2 leaves"), the signature size joins it ("1 big leaf"). "between" is never shown (see skipWord).
// A kind with a count but no noun listed shows the number alone (the kinds that lack one are named in the job report).
import { frameOf } from "./genome.mjs";

const NOUN = { S01: ["leaf", "leaves"], S02: ["lobe", "lobes"], S08: ["slat", "slats"] };
const noun = (species, count) => NOUN[species]?.[Number(count) === 1 ? 0 : 1] ?? "";
export const SIGNATURE_COUNT = "signature-count", SIGNATURE_SIZE = "signature-size";
export const skipWord = (word) => word === "between";

// "2 leaves"; with a size "1 big leaf"; the number alone for a kind with no noun.
export const signatureWords = (species, count, size = "") => {
  if (count == null || count === "") return "";
  const word = noun(species, count);
  return word ? [count, size, word].filter(Boolean).join(" ") : String(count);
};
// One look by trait. A scale's end is its end word and the body part, never the trait's title (editorial 12-24: "short legs", "slim tail",
// "close-set eyes", "redder coat", "curious face"); a look that already names its part stands as it is ("thin rings", "small ears").
// A trait whose part has no plain noun yet says nothing ("": the screens leave it out; the job report names them).
const PART = {
  "leg length": "legs", "leg girth": "legs", "tail length": "tail", "tail girth": "tail", head: "head", "torso girth": "body",
  "eye spacing": "eyes", tint: "coat", shade: "coat", attitude: "face"
};
const NAMES_ITS_PART = ["eyes", "ears"];
export function lookText(species, trait, word, isScale, traitName) {
  if (trait === "iris") return `${word} eyes`;
  if (trait === "markings") return `${word} coat`;
  if (trait === SIGNATURE_COUNT) return signatureWords(species, word);
  const name = traitName.toLowerCase();
  if (NAMES_ITS_PART.includes(name)) return word;
  return PART[name] ? `${word}${name === "eye spacing" ? "-set" : ""} ${PART[name]}` : "";
}
// A mibi's looks in a text line, from ownLooks' { trait: look }: the room menu says its marking and eyes; the list says its signature.
export const menuLooks = (species, looks, keep) => keep
  .filter((trait) => looks[trait] != null && !skipWord(looks[trait]))
  .map((trait) => lookText(species, trait, String(looks[trait]), false, ""));
// A pod's word ({ word, trait, kind }, as nursery.knownWords and newInGreen give it) as the screens say it.
// The order a shelf line names looks in: her eyes, her signature, her coat, then the rest in the kind's own order.
const COAT = ["markings", "body-hue", "body-value"];
const RANK = (trait) => (trait === "iris" ? 0 : trait === SIGNATURE_COUNT ? 1 : COAT.includes(trait) ? 2 : 3);
export const byShelfOrder = (looks) => looks
  .map((look, at) => ({ look, at }))
  .sort((one, other) => RANK(one.look.trait) - RANK(other.look.trait) || one.at - other.at)
  .map((one) => one.look);
export const wordText = (species, look) => {
  const trait = frameOf(species)?.chapters.flatMap((chapter) => chapter.traits).find((one) => one.id === look.trait);
  return lookText(species, look.trait, look.word, look.kind === "scale", trait?.name ?? "");
};
