// Which picture an owned mibi takes (Fix 1b part 3; Composed states, rule 5): a mibi the player owns is never absent. An adult or elder takes, in order, (1) its species' signed adult stand mibi-adult-SNN-WxH,
// (2) its species' signed juvenile stand mibi-juvenile-SNN at the size below, drawn 1:1, never scaled, (3) the host's stand-in from its own genome at the adult's own size (the rig, shown as a stand-in).
// A view asks `standLook` and names the picture by what it returns; the hook (pictures.mjs, kind mibi) asks the same, so both agree. A juvenile has only its own stand (step 3 when none).
import { assetEntry } from "../../ui/assets.mjs";

// the adult places whose juvenile master is smaller: the living windows' 144×152 resident holds the 104×112 juvenile; every other size has a juvenile master of its own size
const JUVENILE_OF = { "144x152": [104, 112] };
export const juvenileSize = ([w, h]) => JUVENILE_OF[`${w}x${h}`] ?? [w, h];
// a placed master of any record status at exactly this size, not a built stand-in (the hook's own test)
export const placedAt = (id, w, h) => { const m = assetEntry(id); return !!m && m.status !== "empty" && !!m.file && m.w === w && m.h === h; };
// The coats (release 21g, art desk ruling R21-COAT-V8): a kind's pictures baked at build time in a Tint x Shade grid (ui/tools/coat-masters.mjs), placed as mibi-<stage>-SNN-<tint>-<shade>-... beside the painted master,
// which is the between-dark coat. COAT_TRAITS names, per kind, the look traits that make the coat (Tint and Shade) and the Markings; the Markings pick the adult's awake picture (MARKED_PICTURE), in the mibi's coat.
const COAT_OF_KIND = { tint: "body-hue", shade: "body-value", marking: "markings" };
export const COAT_TRAITS = Object.fromEntries(["S01", "S02", "S03", "S04", "S05", "S07", "S08", "S12", "S17", "S20"].map((k) => [k, COAT_OF_KIND]));
// the cell of each kind's palette marked 'painted': that coat is the painted master (the desk's palette-SNN-v8.json), so a mibi with no read coat shows it
export const PAINTED_COAT = { S01: "between-dark", S02: "between-between", S03: "between-between", S04: "between-between", S05: "between-between", S07: "between-between", S08: "between-between", S12: "between-between", S17: "between-between", S20: "between-between" };
export const MARKED_PICTURE = { spotted: "lay-spots", saddle: "lay-saddle", shaded: "lay-gradient", bands: "lay-bands", patches: "lay-patches" };   // plain = the stand
// A kind whose painted stand carries a marking has a plain stand of its own, placed as a sixth marking
// (mibi-adult-S02-between-between-lay-plain-304x312); a mibi whose Markings are read and say plain takes it.
// A kind with none (Loika and the rest) keeps the painted stand and its coat text as before.
export const PLAIN_PICTURE = "lay-plain";
export const plainStand = (species) => placedAt(`mibi-adult-${species}-between-between-${PLAIN_PICTURE}-304x312`, 304, 312);
// the pictures that face left (measured on the placed 304x312 pictures): the spotted Loika, whose spots were baked from a picture
// that faces the other way, and the Loika with the larger crown and no marking ("<tone>+reach"); every other adult picture faces right
export const LAYS_FACING_LEFT = { S01: ["lay-spots"] };
export const coatFacesLeft = (species, coat) => {
  const [, lay, more] = (coat ?? "").split("+");
  return (LAYS_FACING_LEFT[species]?.includes(lay) ?? false) || (species === "S01" && lay === "reach" && more === undefined);
};
// the coat a mibi's drawn looks (looks.mjs drawnLooks: only a chapter that is read draws) call for, "<tint>-<shade>" or "<tint>-<shade>+<lay picture>", or null (the painted coat): the kind has no coat traits or the chapter is unread
export const coatOf = (species, looks, table = COAT_TRAITS) => {
  const t = table[species], tint = looks?.[t?.tint], shade = looks?.[t?.shade];
  const far = REACH_MASTER[species] && looks?.[REACH_MASTER[species]] === "past big";
  if (!t || tint == null || shade == null) return far ? `${PAINTED_COAT[species]}+reach` : null;
  const word = looks[t.marking], coat = `${tint}-${shade}`;
  const lay = word === "plain" ? (plainStand(species) ? PLAIN_PICTURE : null) : MARKED_PICTURE[word];
  return `${coat}${lay ? "+" + lay : ""}${far ? "+reach" : ""}`;
};
// A mibi whose Signature size is past big (both copies far: the rare cassette's young) wears the signed crown.
// It is painted for every coat and marking (the coat string ends "+reach"): "<tint>-<shade>[+<lay picture>]+reach".
const REACH_MASTER = Object.fromEntries(["S01", "S02", "S03", "S07", "S08", "S12", "S17", "S20"].map((k) => [k, "signature-size"]));
// The signed picture's id for a coat, per kind: the Loika's crown ends "-signature-reach"; the Rupar's slats, the Azkon's hook, the
// Untuva's fan, the Wickle's spiral, the Peplos's quiff, the Tuikis's tail tip and the Tuliko's crest
// follow their kind (mibi-adult-S08-rare-<coat>[-lay-<marking>]-<size>;
// the between-between coat with no marking is mibi-adult-S08-rare-<size>).
const RARE_AFTER_KIND = (species, base, lay) => `-${species}-rare-${base === PAINTED_COAT[species] && !lay ? "" : `${base}${lay ? "-" + lay : ""}-`}`;
const REACH_PREFIX = {
  S01: (species, base, lay) => `-${species}-${base}${lay ? "-" + lay : ""}-signature-reach-`,
  ...Object.fromEntries(["S02", "S03", "S07", "S08", "S12", "S17", "S20"].map((k) => [k, RARE_AFTER_KIND])),
};
// the master of a coat: the id with the coat after the kind (mibi-adult-S01-304x312 -> mibi-adult-S01-redder-dark-304x312), when that master is placed at the id's own size; the adult's awake stand with a marking takes the marked picture
// (mibi-adult-S01-redder-dark-lay-spots-304x312); the saddle also marks the calm, curl and shake poses; other poses, the asleep and the young show the coat only; else the painted master's own id (between-dark is the painted master)
const coatFinder = (id, species) => {
  const at = /-(\d+)x(\d+)$/.exec(id);
  return at && ((mid) => {
    const named = id.replace(`-${species}-`, `-${species}-${mid}-`);
    return named !== id && placedAt(named, +at[1], +at[2]) ? named : null;
  });
};
// the marked picture of a coat's marking for this id (the awake stand, or any pose with a marked file placed), or null
// (a pose with no marked file falls back to the plain pose)
export function markedMaster(id, species, coat) {
  const [tone, lay] = (coat ?? "").split("+"), find = coatFinder(id, species); if (!lay || lay === "reach" || !find) return null;
  const size = /-(\d+x\d+)$/.exec(id)[1], stand = ["adult", "juvenile"].some((ms) => id === `mibi-${ms}-${species}-${size}`);
  return stand || /^mibi-(adult|juvenile)-[^-]+-[a-z][a-z-]*-\d+x\d+$/.test(id) ? find(`${tone}-${lay}`) : null;
}
// A young with a marking at a small place whose marked file does not exist (only the 304 x 312 ones do): the marked
// 304 x 312 master to draw her from, reduced by area average (layered-stand.mjs markedSmallPicture), or null.
// By rule, not by kind: any kind whose marked young master is placed at 304 x 312 and whose plain young picture of this size is placed.
export function youngMarkedReduced(species, coat, wide, high) {
  // a plain or spotted young keeps her painted small picture (the painted master is the spotted one)
  if (!coat || /\+lay-(plain|spots)(\+reach)?$/.test(coat) || (wide === 304 && high === 312)) return null;
  const small = `mibi-juvenile-${species}-${wide}x${high}`;
  if (markedMaster(small, species, coat) || !placedAt(small, wide, high)) return null;
  const big = markedMaster(`mibi-juvenile-${species}-304x312`, species, coat);
  return big && placedAt(big, 304, 312) ? big : null;
}
function plainCoatMaster(id, species, coat) {
  if (!coat) return id;
  const find = coatFinder(id, species); if (!find) return id;
  return markedMaster(id, species, coat) || find(coat.split("+")[0]) || id;
}
// A pose is shown in a mibi's own marking: the marking is the one the plain pictures carry (the kind has no marked stand picture
// for it), or the pose has its marked picture placed (so a pose appears by itself the day art adds it).
export function poseInMarking(species, stage, pose, coat) {
  const ms = stage === "juvenile" ? "juvenile" : "adult", stand = `mibi-${ms}-${species}-304x312`;
  return !markedMaster(stand, species, coat) || !!markedMaster(`mibi-${ms}-${species}-${pose}-304x312`, species, coat);
}
export const coatMaster = (id, species, coat) => (coat?.endsWith("+reach")
  ? reachMaster(id, species, coat.slice(0, -6)) ?? plainCoatMaster(id, species, coat.slice(0, -6)) : plainCoatMaster(id, species, coat));
// The signed crown's master of a coat at the id's own size (the one size painted), or null:
// mibi-adult-S01-<tint>-<shade>[-lay-<marking>]-signature-reach-304x312.
function reachMaster(id, species, coat) {
  const [base, lay] = coat.split("+"), size = /-(\d+)x(\d+)$/.exec(id);
  // a marking with no picture of its own (the Rupar's spots are painted on every stand) takes the coat's, as the plain stand does
  const crown = [lay, null].map((marking) => id.replace(`-${species}-`, REACH_PREFIX[species](species, base, marking)))
    .find((named) => named !== id && size && placedAt(named, +size[1], +size[2]));
  return crown ?? null;
}
// { stage, size, step }: stage "juvenile" with the juvenile's size when step 2 applies, else the asked stage and size (step 1: the adult stand is placed; step 3: the genome stand-in)
export function standLook(species, stage, size) {
  const [w, h] = size;
  if (stage === "juvenile") {
    if (placedAt(`mibi-juvenile-${species}-${w}x${h}`, w, h)) return { stage, size: [w, h], step: 1 };
    const [jw, jh] = juvenileSize(size);   // release 21d: a young asked at the adult's 144 x 152 place takes its own 104 x 112 master, 1:1, as an adult with no stand of its size does
    if ((jw !== w || jh !== h) && placedAt(`mibi-juvenile-${species}-${jw}x${jh}`, jw, jh)) return { stage, size: [jw, jh], step: 2 };
    return { stage, size: [w, h], step: 3 };
  }
  if (placedAt(`mibi-adult-${species}-${w}x${h}`, w, h)) return { stage, size: [w, h], step: 1 };
  const [jw, jh] = juvenileSize(size);
  if (placedAt(`mibi-juvenile-${species}-${jw}x${jh}`, jw, jh)) return { stage: "juvenile", size: [jw, jh], step: 2 };
  return { stage, size: [w, h], step: 3 };
}
