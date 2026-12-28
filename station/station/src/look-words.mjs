// A look says what it is of: the one place that turns a trait's look into the words a screen shows (editorial 12-24).
//   iris "copper" -> "copper eyes"; markings "plain" -> "plain coat"; a signature count is the number and the kind's noun
//   ("2 leaves"), the signature size joins it ("1 big leaf"). "between" is never shown (see skipWord).
// A kind with no noun listed shows the count alone.
import { frameOf } from "./genome.mjs";

// The signature's noun by kind, [one, several] (editorial 12-24); a kind with one form says it for both.
const NOUN = {
  S01: ["leaf", "leaves"], S02: ["lobe", "lobes"], S03: ["tail tip"], S04: ["knob", "knobs"], S05: ["flap", "flaps"],
  S06: ["bead", "beads"], S07: ["tail knob"], S08: ["slat", "slats"], S09: ["quill", "quills"], S10: ["wave tip"],
  S11: ["antennae"], S12: ["plume"], S13: ["cone"], S14: ["coil"], S15: ["knob", "knobs"], S16: ["spark", "sparks"],
  S17: ["curl"], S18: ["curtain"], S19: ["tail"], S20: ["coin", "coins"]
};
// With a count the noun agrees with it; with none the kind's plural stands (a kind with one form has only it).
const noun = (species, count) => {
  const forms = NOUN[species];
  return forms ? (count != null && Number(count) === 1 ? forms[0] : forms[1] ?? forms[0]) : "";
};
export const BROW_TASSELS = "brow-tassels";
export const SIGNATURE_COUNT = "signature-count", SIGNATURE_SIZE = "signature-size", SIGNATURE_CURL = "signature-curl";
// Words that are never shown: the middle of a scale, an ordinary efficiency and the off/on of a trait with no middle.
export const skipWord = (word) => word === "between" || word === "ordinary" || word === "off/on";

// "2 leaves"; with a size "1 big leaf"; with a curl "small coiled tail tip"; the number alone for a kind with no noun.
export const signatureWords = (species, count, size = "", curl = "") => {
  const has = count != null && count !== "";
  if (!has && !size && !curl) return "";
  const word = noun(species, has ? count : null);
  return word ? [has ? count : "", size, curl, word].filter(Boolean).join(" ") : has ? String(count) : "";
};
// A trait's look as one phrase: what a screen shows for the traits with no part of their own (editorial 12-24). By trait id, then look.
const FORM = {
  "eye-size": { small: "small eyes", large: "large eyes" },
  stride: { "short steps": "short steps", "long steps": "long steps" },
  pace: { steady: "steady pace", quick: "quick pace" },
  nerve: { jumpy: "jumpy", unflappable: "unflappable" },
  curiosity: { reserved: "reserved", seeking: "always seeking" },
  turning: { "wide turns": "wide turns", "tight turns": "tight turns" },
  thrift: { thrifty: "thrifty" },
  efficiency: { thrifty: "thrifty" },
  strength: { light: "little strength", strong: "strong" },
  reserve: { "tires soon": "tires soon", "goes long": "goes long" },
  weave: { "straight scurry": "straight scurry", "weaving glide": "weaving glide", straight: "runs straight", "big weave": "big weave" },
  waddle: { "slight sway": "slight sway", "big waddle": "big waddle" },
  flap: { "slow beat": "slow wingbeat", "quick beat": "quick wingbeat" },
  pull: { weak: "weak pull", strong: "strong pull" },
  phase: { solid: "solid body", faint: "faint body" },
  drive: { steady: "steady going", bursts: "goes in bursts" },
  charge: { "a spark": "a spark", "a bolt": "a bolt" },
  [BROW_TASSELS]: { on: "tassels", off: "no tassels" }
};
// One look by trait. A scale's end is its end word and the body part, never the trait's title (editorial 12-24: "short legs", "slim tail",
// "close-set eyes", "redder coat", "curious face"); a look that already names its part stands as it is ("thin rings", "small ears").
// A trait with no form says nothing ("": the screens leave it out).
const PART = {
  "leg length": "legs", "leg girth": "legs", "tail length": "tail", "tail girth": "tail", head: "head", "torso girth": "body",
  "eye spacing": "eyes", tint: "coat", shade: "coat", attitude: "face"
};
const NAMES_ITS_PART = ["eyes", "ears"];
// A signature trait's look, by trait id: the count, the size and the curl each take the kind's noun.
const SIGNATURE = {
  [SIGNATURE_COUNT]: (species, word) => signatureWords(species, word),
  [SIGNATURE_SIZE]: (species, word) => signatureWords(species, null, word),
  [SIGNATURE_CURL]: (species, word) => signatureWords(species, null, "", word)
};
// A marking's describing form where it stands before "coat" (editor 12-28): plain, spotted, saddled, shaded, banded, patched coat.
// The marking's own name (saddle, bands, patches) stays in the Pair screen, the Markings row and the chips.
const COAT_FORM = { spots: "spotted", saddle: "saddled", bands: "banded", patches: "patched", stripes: "striped" };
const BY_NAME = { iris: (word) => `${word} eyes`, markings: (word) => `${COAT_FORM[word] ?? word} coat` };
const partOf = (word, name) => {
  if (NAMES_ITS_PART.includes(name)) return word;
  return PART[name] ? `${word}${name === "eye spacing" ? "-set" : ""} ${PART[name]}` : "";
};
export function lookText(species, trait, word, isScale, traitName) {
  if (skipWord(word)) return "";
  if (BY_NAME[trait]) return BY_NAME[trait](word);
  if (SIGNATURE[trait]) return SIGNATURE[trait](species, word);
  return FORM[trait] ? FORM[trait][word] ?? "" : partOf(word, traitName.toLowerCase());
}
// A mibi's looks in a text line, from ownLooks' { trait: look }: the card says its marking and eyes.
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
// A strip look ({ species, trait, traitName, shape, word }, as boardOf gives it) as the board's strip and the Library say it.
export const stripName = (look) => lookText(look.species, look.trait, look.word, look.shape === "scale", look.traitName);
export const wordText = (species, look) => {
  const trait = frameOf(species)?.chapters.flatMap((chapter) => chapter.traits).find((one) => one.id === look.trait);
  return lookText(species, look.trait, look.word, look.kind === "scale", trait?.name ?? "");
};
