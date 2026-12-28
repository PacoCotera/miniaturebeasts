// The genome framework's catalogue, version 15 (catalogue 14 plus two pigments, pale pink and deep pink, in the body and second colour
// records, known only to the Igara's frame, S10 at frame version 5, so no other frame moves); version 14 was (catalogue 13 plus one record,
// form.torso-length, body length, which starts at frame 9, so a frame of version 8 or older builds exactly as it did, byte for byte).
// Version 13 was the language pin: iris colour, attitude, the signature's size, count and curl, an eye count that is a plan switch, four
// more marking layouts at indices 6 to 9, and the records the language retires; every one of them starts at frame 8, so a frame of version
// 7 or older builds exactly as at pin 12, byte for byte). Version 12 was pin 11's genome-string records, then the Peplos genome: curl
// antennae, a locked dew tongue; pin 11 stays the content the S20 body frame names): the v1 authoring catalogue6 (114 validated pairs
// and six drafts, snapshotted with provenance in catalogue6-data.mjs) plus the records the
// taxonomy proposal lists as missing for the V1 roster (design/proposals/taxonomy.md §3, "What the
// catalogue needs": 11 switches · 25 loci + 6 alleles) and the three gaps the species frames list
// first (emission, a dorsal cap sheet, a belly field).
//
// Scope follows the trunk-and-branch pan-genome (taxonomy §2, decided): a trunk locus can be
// carried by any body that has its owner; a branch locus exists only in one clan. Absent parts have
// no locus at all in a species' genome; "switched off" is kept only for part switches a species
// leaves open (sleeping copies). Plan switches are frame facts: they pick the rig and are never
// carried per individual ("plan switches are always locked").
import { CATALOGUE6 } from "./catalogue6-data.mjs";
import { sha256hex } from "./sha256.mjs";

export const PLAN_SWITCHES = new Set([
  "development.axial-repeat", "development.symmetry", "development.attachment-repeat",
  "development.articulated-chain", "development.membrane-rooting", "development.fin-rooting",
  "development.axial-deformation", "organization.region-depth", "organization.region-layout",
  "organization.body-symmetry", "organization.region-join", "organization.head-module",
  "organization.appendage-role", "organization.appendage-groups", "organization.free-link-count",
  "anatomy.posterior-presence", "anatomy.wing-presence", "anatomy.support-pair-count",
  "appearance.fur-presence", "appearance.anatomical-covering", "appearance.covering-kind",
  "structure.ocular-pair", "cognition.innate-profile-presence",
  "anatomy.eye-count",   // catalogue 13: two or three, a fact of the kind (Lehten has three); no locus may vary it
]);
// Part switches turn one small part on or off; a species may open one (frames.py PART_SWITCHES,
// plus the new presence switches below).
export const PART_SWITCHES = new Set([
  "anatomy.muzzle-presence", "anatomy.crown-presence", "anatomy.exterior-eye-presence",
  "anatomy.auricular-presence", "anatomy.axial-tail-presence", "appearance.marking-switch",
  "appearance.face-mask", "appearance.tail-rings", "anatomy.horn-presence", "anatomy.beak-presence", "appearance.feather-presence",
  "anatomy.shell-presence", "anatomy.antenna-presence", "anatomy.wing-case-presence", "anatomy.foot-skirt-presence", "anatomy.dew-tongue",
  "anatomy.leaf-presence", "physiology.charged-body",
  "anatomy.tail-tip-bulb", "anatomy.top-cap-sheet", "appearance.belly-field",
  "anatomy.tail-curl-presence", "anatomy.fur-skirt-presence", "anatomy.brow-tuft-presence", // frame version 6: the fluffy species
  "anatomy.whisker-presence", // frame version 7 (pin 11): the whisker switch, whose count, length, droop, curl and glow sleep without it
]);
// A branch locus belongs to its clan, a trunk locus to every clan. A species may also borrow a branch record of another clan by naming it in its
// spec's `borrows` (species.mjs); the record itself is never changed (the species, not the record, says who borrows it).
export const inClan = (locus, clan) => locus.scope === "trunk" || locus.clan === clan;
export const DOING_FAMILIES = new Set(["mechanics-movement", "energy-nutrition", "cognition-tendencies", "fantastic-physiology"]);
const FAMILY_ALIAS = { Structure: "structure", Appearance: "appearance", "Sensing and signaling": "sensing-signaling" };
export const canonicalFamily = (id) => FAMILY_ALIAS[id] ?? id;

// The first frame version whose blend grid may reach an allele that lies past the older frames' range (see gridLocus).
export const GRID_FRAME = 10;
const mean = (lo, hi) => ({ operator: "copy-mean", alleles: Object.entries({ ...lo, ...hi }).map(([id, value]) => ({ id, label: id, value })) });
const pairMap = (alleles, map) => ({ operator: "pair-map", alleles: Object.entries(alleles).map(([id, value]) => ({ id, label: id, value })), pairMap: map });
const enable = () => ({ operator: "dominant-enable", alleles: [{ id: "off", label: "off", value: false }, { id: "on", label: "on", value: true }] });
// A complete unordered pair map from a dominance order (first wins over later).
const dominance = (order) => { const map = {}; for (const a of order) for (const b of order) map[[a, b].sort().join("|")] = order.indexOf(a) <= order.indexOf(b) ? a : b; return map; };
// Catalogue 13 vocabularies. Kept equal to framework/language.mjs by tests/pin13.test.mjs (this file imports nothing of the language registry).
const IRIS_COLOURS = ["amber", "honey", "olive", "moss", "hazel", "teal", "slate", "violet", "copper"];
const ATTITUDES = ["content", "curious", "deadpan", "knowing"];   // order: content > curious > deadpan > knowing
export const SIGNATURE_COUNT_MAX = 13;   // the highest count on the roster's bands (Belatz's quill crown, 7-13)
// A complete pair map over the whole numbers 1..n: the child of two copies is their mean rounded up.
const wholeMean = (n) => { const map = {}; for (let a = 1; a <= n; a++) for (let b = 1; b <= n; b++) map[[String(a), String(b)].sort().join("|")] = Math.ceil((a + b) / 2); return map; };

// New records. `scope` is trunk or branch (with its clan); `owner` is what must be on: a part
// switch, "head", "flaps", "contact" (contact chains), "tail", "ears", "fur", or null (any body);
// `consumer` names what draws or weighs it.
// Pin 11 (frame version 7): Tuliko's genes become catalogue records, the genome string's first user (the proposal T-20261102-genome-string, A.2 and A.3; the owner's
// rulings of 2026-11-02: a shared gene means the same name, direction and two-copy rule in every species with each species setting its own size band; the generic
// looks are trunk, open to every species; only the lantern and its glow family are clan C20, Tuliko only). 43 trunk records and 5 branch records of C20, the
// marking layout's four alleles, and a content digest. Every record carries `sinceFrame: 7`: a frame of version 6 or older lists none of it and sees none of the new
// alleles, so every frame S01 to S19 builds byte for byte as at pin 10. A species opens a record only when its frame version is 7 or later.
// The game designer's rulings of 3 Nov 2026 are in place (pin 11 is unreleased, so no pin 12): the rosette is `appearance.marking-rosette` and wakes only on a spotted layout; sleep rules are
// `wakesWhen` and name the shown look; the eye records ride the eye switch and `form.head` needs a head; `anatomy.whisker-presence` is the whisker switch; `appearance.body-hue-shift` is dropped.
const F7 = { sinceFrame: 7, provenance: { catalogue: "mb-genome-framework@11 (frame version 7)", proposal: "T-20261102-genome-string proposal, A.3" } };
// A POSITION: a continuous record whose copies are a position t on [0, 1] (not a size). Three named bins sit at 0, 0.5 and 1 (the player's words, lowest to highest: the
// direction is that order, higher t is more of the last word); between them a copy lies on the 59-step grid (BLEND_STEPS). The record fixes the name, the direction, the
// words and how two copies show (copy-mean); the size t stands for comes from the engine that draws it (the house band in the form engine, a species band in the body
// engine, written in the frame as `band`). The words are working words for the copywriter.
const position = (lo, mid, hi) => ({ operator: "copy-mean", measure: "position", alleles: [[lo, 0], [mid, 0.5], [hi, 1]].map(([id, value]) => ({ id, label: id, value })) });
const renable = () => ({ operator: "recessive-enable", alleles: [{ id: "off", label: "off", value: false }, { id: "on", label: "on", value: true }] });
// Tuliko's marking layout alleles, appended after bands and patches so every older copy keeps its index (and a frame of version 6 or older its bit width).
const MARKING_ORDER = ["masked", "points", "bands", "patches", "spotted", "capped"];
// Catalogue 13's four layouts, appended after capped (indices 6 to 9); in a pair they win over every older layout.
const LANGUAGE_LAYOUTS = ["saddle", "brindle", "gradient", "back-spots"];
// the marking layouts of the genome in the player's one word each (the copywriter, 6 Nov 2026): the Markings looks, and what the asleep line says for a layout a coat carries but does not show
export const LAYOUT_WORD = { plain: "plain", "back-spots": "spotted", saddle: "saddle", gradient: "shaded", bands: "bands", patches: "patches" };
const NEW_LOCI_11 = [
  // Coat (appearance). A record that draws only for certain looks carries `wakesWhen: { locus: [looks] }`: it is awake when the SHOWN look of any named locus is one of the listed
  // looks, asleep otherwise (a sleeping record is still carried and crossed, copy by copy; only the drawing skips it). It names the shown look, never a copy.
  { id: "appearance.body-hue", ...F7, family: "appearance", label: "Body hue", scope: "trunk", owner: null, consumer: "engine: the coat's base hue, a position on the engine's hue band", ...position("low", "between", "high") },
  { id: "appearance.body-value", ...F7, family: "appearance", label: "Coat value", scope: "trunk", owner: null, consumer: "engine: the coat's lightness", ...position("dark", "between", "light") },
  { id: "appearance.countershade", ...F7, family: "appearance", label: "Countershade", scope: "trunk", owner: null, consumer: "engine: a dark back and a light underside", ...position("low", "between", "high") },
  { id: "appearance.surface-grain", ...F7, family: "appearance", label: "Skin grain", scope: "trunk", owner: null, consumer: "engine: the continuous partner of the surface-texture kind", ...position("fine", "between", "coarse") },
  { id: "appearance.fleck", ...F7, family: "appearance", label: "Fleck", scope: "trunk", owner: null, consumer: "engine: small flecks over the coat", ...position("low", "between", "high") },
  { id: "appearance.cream-extent", ...F7, family: "appearance", label: "Cream reach", scope: "trunk", owner: null, consumer: "engine: how far the cream field reaches (C01's belly-field-extent stays the Loika's)", ...position("low", "between", "high") },
  { id: "appearance.pattern-kind", ...F7, family: "appearance", label: "Pattern", scope: "trunk", owner: null,
    consumer: "engine: a reaction-diffusion pattern, or none", ...pairMap({ none: "none", spots: "spots", labyrinth: "labyrinth",
    rings: "rings" }, dominance(["none", "spots", "labyrinth", "rings"])) },
  { id: "appearance.pattern-scale", ...F7, family: "appearance", label: "Pattern scale", scope: "trunk", owner: null,
    wakesWhen: { "appearance.pattern-kind": ["spots", "labyrinth", "rings"] },
    consumer: "engine: the pattern's scale; asleep when the shown pattern is none", ...position("small", "between", "large") },
  { id: "appearance.pattern-contrast", ...F7, family: "appearance", label: "Pattern contrast", scope: "trunk", owner: null,
    wakesWhen: { "appearance.pattern-kind": ["spots", "labyrinth", "rings"] },
    consumer: "engine: the pattern's contrast; asleep when the shown pattern is none", ...position("low", "between", "high") },
  { id: "appearance.marking-rosette", ...F7, family: "appearance", label: "Rosette", scope: "trunk", owner: null,
    wakesWhen: { "appearance.marking-layout": ["spotted"] },
    consumer: "engine: how far the spots of the spotted layout close into rosettes; asleep unless the shown layout is spotted",
    ...position("low", "between", "high") },
  { id: "appearance.band-count", ...F7, family: "appearance", label: "Band count", scope: "trunk", owner: null, wakesWhen: { "appearance.marking-layout": ["bands", "bands-and-patches"], "appearance.glow-pattern": ["belly-arcs"] }, consumer: "engine: the number of tail bands (a whole number when drawn) and the number of belly arcs (2 or 3); asleep unless the shown layout is bands or the shown glow pattern is belly arcs", ...position("few", "between", "many") },
  { id: "appearance.emblem", ...F7, family: "appearance", label: "Emblem", scope: "trunk", owner: null, consumer: "engine: a small emblem on the coat, or none", ...pairMap({ none: "none", heart: "heart", star: "star" }, dominance(["none", "heart", "star"])) },
  { id: "appearance.emblem-place", ...F7, family: "appearance", label: "Emblem place", scope: "trunk", owner: null,
    wakesWhen: { "appearance.emblem": ["heart", "star"] }, consumer: "engine: where the emblem sits; asleep with no emblem",
    ...pairMap({ forehead: "forehead", belly: "belly" }, dominance(["forehead", "belly"])) },
  { id: "appearance.emblem-size", ...F7, family: "appearance", label: "Emblem size", scope: "trunk", owner: null, wakesWhen: { "appearance.emblem": ["heart", "star"] }, consumer: "engine: the emblem's size; asleep with no emblem", ...position("small", "between", "large") },
  { id: "appearance.freckle-density", ...F7, family: "appearance", label: "Freckle density", scope: "trunk", owner: null, consumer: "engine: freckles over the face and back", ...position("sparse", "between", "dense") },
  { id: "appearance.freckle-glow", ...F7, family: "appearance", label: "Freckle glow", scope: "branch", clan: "C20", owner: null, consumer: "engine: glowing freckles (Tuliko's glow family)", ...position("low", "between", "high") },
  { id: "appearance.emission-hue", ...F7, family: "appearance", label: "Glow hue", scope: "trunk", owner: null, consumer: "engine: the colour of any glow", ...position("low", "between", "high") },
  { id: "appearance.lantern-bleed", ...F7, family: "appearance", label: "Lantern bleed", scope: "branch", clan: "C20", owner: null,
    wakesWhen: { "anatomy.tail-tip-form": ["lantern"] },
    consumer: "engine: the lantern's warm bleed down the tail; asleep unless the shown tail tip is a lantern",
    ...position("low", "between", "high") },
  { id: "appearance.glow-pattern", ...F7, family: "appearance", label: "Glow pattern", scope: "branch", clan: "C20", owner: null, consumer: "engine: the firefly arcs on the belly, or none", ...pairMap({ none: "none", "belly-arcs": "belly-arcs" }, dominance(["none", "belly-arcs"])) },
  // Face.
  { id: "form.eye-size", ...F7, family: "structure", label: "Eye size", scope: "trunk", owner: "anatomy.exterior-eye-presence", consumer: "engine: eye size over the head, a position on the engine's band", ...position("small", "between", "large") },
  { id: "form.eye-height", ...F7, family: "structure", label: "Eye height", scope: "trunk", owner: "anatomy.exterior-eye-presence", consumer: "engine: how high the eyes sit on the head", ...position("low", "between", "high") },
  { id: "form.eye-spacing", ...F7, family: "structure", label: "Eye spacing", scope: "trunk", owner: "anatomy.exterior-eye-presence", consumer: "engine: how far apart the eyes sit", ...position("close", "between", "wide") },
  { id: "form.mouth-width", ...F7, family: "structure", label: "Mouth width", scope: "trunk", owner: "head", consumer: "engine: the mouth's width", ...position("narrow", "between", "wide") },
  { id: "form.mouth-height", ...F7, family: "structure", label: "Mouth height", scope: "trunk", owner: "head", consumer: "engine: how high the mouth sits on the face", ...position("low", "between", "high") },
  // smile is appended (the owner, 3 Nov 2026): content and open keep their indexes; smile is the Tuliko's quiet type mouth
  { id: "appearance.mouth-rest", ...F7, family: "appearance", label: "Mouth at rest", scope: "trunk", owner: "head",
    consumer: "engine: the mouth's resting look", ...pairMap({ content: "content", open: "open", smile: "smile" },
    dominance(["smile", "content", "open"])) },
  { id: "appearance.blush", ...F7, family: "appearance", label: "Blush", scope: "trunk", owner: "head", consumer: "engine: blush on the cheeks; both copies on to show (the owner, 3 Nov 2026: a rare find, not the Tuliko's type face)", ...renable() },
  { id: "anatomy.fang-presence", ...F7, family: "structure", label: "Fangs", scope: "trunk", owner: "head", consumer: "engine: small fangs (a face family, 2026-11-02 20:27); both copies on to show", ...renable() },
  { id: "anatomy.whisker-presence", ...F7, family: "structure", label: "Whiskers", scope: "trunk", owner: "head", consumer: "engine: whiskers on the face, or none; the whisker records sleep without it", ...enable() },
  { id: "form.whisker-count", ...F7, family: "structure", label: "Whisker count", scope: "trunk", owner: "anatomy.whisker-presence", consumer: "engine: the number of whiskers a side when the whiskers are on (a whole number when drawn)", ...position("few", "between", "many") },
  { id: "form.whisker-length", ...F7, family: "structure", label: "Whisker length", scope: "trunk", owner: "anatomy.whisker-presence", consumer: "engine: whisker length", ...position("short", "between", "long") },
  { id: "form.whisker-droop", ...F7, family: "structure", label: "Whisker droop", scope: "trunk", owner: "anatomy.whisker-presence", consumer: "engine: how far the whiskers hang", ...position("level", "between", "drooping") },
  { id: "form.whisker-curl", ...F7, family: "structure", label: "Whisker curl", scope: "trunk", owner: "anatomy.whisker-presence", consumer: "engine: how far the whiskers curl", ...position("straight", "between", "curled") },
  { id: "appearance.whisker-glow", ...F7, family: "appearance", label: "Whisker glow", scope: "branch", clan: "C20", owner: "anatomy.whisker-presence", consumer: "engine: glowing whisker tips (Tuliko's glow family)", ...renable() },
  // allele order is the Tuliko's (prick, lop, nub: permanent, an index in every copy); dominance is prick > nub > lop
  { id: "form.ear-kind", ...F7, family: "structure", label: "Ear shape", scope: "trunk", owner: "ears",
    consumer: "engine: prick, nub or lop ears", ...pairMap({ prick: "prick", lop: "lop", nub: "nub" },
    dominance(["prick", "nub", "lop"])) },
  { id: "form.ear-length", ...F7, family: "structure", label: "Ear length", scope: "trunk", owner: "ears", consumer: "engine: ear length", ...position("short", "between", "long") },
  { id: "form.ear-width", ...F7, family: "structure", label: "Ear width", scope: "trunk", owner: "ears", consumer: "engine: ear width", ...position("slim", "between", "broad") },
  { id: "form.ear-splay", ...F7, family: "structure", label: "Ear splay", scope: "trunk", owner: "ears", consumer: "engine: how far the ears tilt out (one name for the ear tilt of the foundation list; anatomy.ear-tilt means upright or drooping)", ...position("low", "between", "high") },
  { id: "form.ear-droop", ...F7, family: "structure", label: "Ear droop", scope: "trunk", owner: "ears", consumer: "engine: how far the ears droop", ...position("upright", "between", "drooping") },
  // Shape, legs and tail.
  { id: "form.head", ...F7, family: "structure", label: "Head size", scope: "trunk", owner: "head", consumer: "engine: head size over the body", ...position("small", "between", "big") },
  { id: "form.torso-girth", ...F7, family: "structure", label: "Torso girth", scope: "trunk", owner: null, consumer: "engine: the torso's girth", ...position("slim", "between", "round") },
  { id: "form.leg-length", ...F7, family: "structure", label: "Leg length", scope: "trunk", owner: "contact", consumer: "engine: leg length", ...position("short", "between", "long") },
  { id: "form.leg-girth", ...F7, family: "structure", label: "Leg girth", scope: "trunk", owner: "contact", consumer: "engine: leg girth", ...position("slim", "between", "sturdy") },
  { id: "form.tail-length", ...F7, family: "structure", label: "Tail length", scope: "trunk", owner: "tail", consumer: "engine: tail length", ...position("short", "between", "long") },
  { id: "form.tail-girth", ...F7, family: "structure", label: "Tail girth", scope: "trunk", owner: "tail", consumer: "engine: tail girth (the root, 35 %, and the taper together)", ...position("slim", "between", "stout") },
  { id: "form.tail-curl", ...F7, family: "structure", label: "Tail curl", scope: "trunk", owner: "tail", consumer: "engine: the tail's curl (not C19's fiddlehead growth.tail-curl-turn)", ...position("straight", "between", "curled") },
  { id: "form.tail-carry", ...F7, family: "structure", label: "Tail carriage", scope: "trunk", owner: "tail", consumer: "engine: how high the tail is carried", ...position("low", "between", "raised") },
  { id: "anatomy.tail-tip-form", ...F7, family: "structure", label: "Tail tip", scope: "branch", clan: "C20", owner: "tail",
    consumer: "engine: a lantern, a tuft or a plain tail tip (the lantern is Tuliko's signature)",
    ...pairMap({ lantern: "lantern", tuft: "tuft", plain: "plain" }, dominance(["lantern", "tuft", "plain"])) },
  { id: "form.tail-tip-size", ...F7, family: "structure", label: "Tip size", scope: "trunk", owner: "tail", consumer: "engine: the tail tip's size", ...position("small", "between", "large") },
];

const F6 = { sinceFrame: 6, provenance: { catalogue: "mb-genome-framework@10 (frame version 6)", proposal: "design/proposals/genome-fluffy.md" } };
const F9 = { sinceFrame: 9, provenance: { catalogue: "mb-genome-framework@14 (frame version 9, body length)", proposal: "the mesh body path, what the genome needs" } };
const F8 = { sinceFrame: 8, provenance: { catalogue: "mb-genome-framework@13 (frame version 8, the language)", proposal: "the language codification, the language design sections 3 and 4" } };
const NEW_LOCI = [
  // Mammal look (S04–S08, S10; trunk): fur on tail and ears, a face mask, tail rings, ear tilt. 2 · 4.
  { id: "appearance.fur-reach", family: "appearance", label: "Fur reach", scope: "trunk", owner: "fur", consumer: "sketch: the fur material on the tail and the ears too", ...pairMap({ body: "body", tail: "body-and-tail", ears: "body-ears-and-tail" }, dominance(["ears", "tail", "body"])) },
  { id: "appearance.face-mask", family: "appearance", label: "Face mask", scope: "trunk", owner: "head", consumer: "sketch: a second-pigment field over the eyes", ...enable() },
  { id: "appearance.face-mask-shape", family: "appearance", label: "Mask shape", scope: "trunk", owner: "appearance.face-mask",
    consumer: "sketch: a band across the eyes, or stripes down the face",
    ...pairMap({ band: "band", stripes: "stripes" }, { "band|band": "band", "band|stripes": "band", "stripes|stripes": "stripes" }) },
  { id: "appearance.tail-rings", family: "appearance", label: "Tail rings", scope: "trunk", owner: "tail", consumer: "sketch: second-pigment rings along the tail", ...enable() },
  { id: "growth.tail-ring-count", family: "appearance", label: "Ring count", scope: "trunk", owner: "appearance.tail-rings", consumer: "sketch: rings along the tail (one is a pale tip)", ...pairMap({ one: 1, four: 4 }, { "one|one": 1, "four|one": 2, "four|four": 4 }) },
  { id: "anatomy.ear-tilt", family: "structure", label: "Ear tilt", scope: "trunk", owner: "ears", consumer: "rig: ears upright or drooping", ...pairMap({ upright: "upright", drooping: "drooping" }, { "upright|upright": "upright", "drooping|upright": "upright", "drooping|drooping": "drooping" }) },
  // Proportions by kind (the proportions milestone): the two ear measures an artist takes that no
  // locus carried, ear set (on the side of the head or on its crown) and ear width over ear length.
  { id: "growth.auricular-set-ratio", family: "structure", label: "Ear set", scope: "trunk", owner: "ears", consumer: "rig: the ear root's lateral offset over the head's half width (side or crown)", ...mean({ side: 0.78 }, { crown: 0.42 }) },
  { id: "growth.auricular-width-ratio", family: "structure", label: "Ear width", scope: "trunk", owner: "ears", consumer: "rig: ear width over ear length", ...mean({ narrow: 0.42 }, { broad: 0.8 }) },
  // Horns (C08 branch): 1 · 2, plus the hoof allele on the terminal form.
  { id: "anatomy.horn-presence", family: "structure", label: "Horns", scope: "branch", clan: "C08", owner: "head", consumer: "rig: a pair of horns on the head", ...enable() },
  { id: "growth.horn-curl", family: "structure", label: "Horn curl", scope: "branch", clan: "C08", owner: "anatomy.horn-presence", consumer: "rig: horn bend", ...mean({ straight: 0.2 }, { curled: 1.4 }) },
  { id: "anatomy.horn-branching", family: "structure", label: "Horn branching", scope: "branch", clan: "C08",
    owner: "anatomy.horn-presence", consumer: "rig: plain horns or antlers with a tine",
    ...pairMap({ plain: "plain", antler: "antler" }, { "plain|plain": "plain", "antler|plain": "antler", "antler|antler": "antler" }) },
  // Big bird (C09 branch): a beak, feathers. 2 · 3, plus the one-pair allele on support-pair-count.
  { id: "anatomy.beak-presence", family: "structure", label: "Beak", scope: "branch", clan: "C09", owner: "head", consumer: "rig: a wedge beak in place of the muzzle", ...enable() },
  { id: "growth.beak-length-ratio", family: "structure", label: "Beak length", scope: "branch", clan: "C09", owner: "anatomy.beak-presence", consumer: "rig: beak length over head length", ...mean({ short: 0.5 }, { long: 1.1 }) },
  { id: "appearance.feather-presence", family: "appearance", label: "Feathers", scope: "branch", clan: "C09", owner: "fur", consumer: "sketch: the fur material drawn as feathers", ...enable() },
  { id: "appearance.feather-length", family: "appearance", label: "Feather length", scope: "branch", clan: "C09", owner: "appearance.feather-presence", consumer: "sketch: feather length on body and flaps", ...mean({ short: 0.2 }, { long: 0.45 }) },
  { id: "growth.feather-crest", family: "structure", label: "Feather crest", scope: "branch", clan: "C09", owner: "anatomy.crown-presence", consumer: "rig: the crown drawn as a feather crest, by height", ...mean({ low: 0.6 }, { tall: 1.4 }) },
  // Shell (C11 branch): 1 · 2.
  { id: "anatomy.shell-presence", family: "structure", label: "Shell", scope: "branch", clan: "C11", owner: null, consumer: "rig: a domed shell over the body", ...enable() },
  { id: "growth.shell-dome-ratio", family: "structure", label: "Shell dome", scope: "branch", clan: "C11", owner: "anatomy.shell-presence", consumer: "rig: dome height over body depth", ...mean({ low: 0.6 }, { high: 1.1 }) },
  { id: "appearance.shell-plates", family: "appearance", label: "Shell plates", scope: "branch", clan: "C11",
    owner: "anatomy.shell-presence", consumer: "sketch: a plate field on the shell",
    ...pairMap({ smooth: "smooth", plated: "plated" }, { "smooth|smooth": "smooth", "plated|smooth": "plated",
    "plated|plated": "plated" }) },
  // Insect-like (S12, S13; trunk unless one clan): antennae, wing cases, flap markings, translucent flaps. 2 · 6.
  { id: "anatomy.antenna-presence", family: "structure", label: "Antennae", scope: "trunk", owner: "head", consumer: "rig: antenna pair on the head", ...enable() },
  { id: "growth.antenna-length-ratio", family: "structure", label: "Antenna length", scope: "trunk", owner: "anatomy.antenna-presence", consumer: "rig: antenna length over head depth", ...mean({ short: 0.7 }, { long: 1.5 }) },
  { id: "anatomy.antenna-form", family: "structure", label: "Antenna form", scope: "trunk", owner: "anatomy.antenna-presence",
    consumer: "rig: thread, club or fern-tip curl", version: 2, ...pairMap({ thread: "thread", club: "club", curl: "curl" },
    dominance(["curl", "club", "thread"])) }, // catalogue 12: feather retired (nothing is drawn feathered)
  { id: "anatomy.wing-case-presence", family: "structure", label: "Wing cases", scope: "branch", clan: "C13", owner: null, consumer: "rig: two hard half-shells over the back", ...enable() },
  { id: "growth.wing-case-extent", family: "structure", label: "Wing-case extent", scope: "branch", clan: "C13", owner: "anatomy.wing-case-presence", consumer: "rig: how far back the cases reach", ...mean({ short: 0.5 }, { long: 0.9 }) },
  { id: "anatomy.wing-case-seam", family: "structure", label: "Wing-case seam", scope: "branch", clan: "C13",
    owner: "anatomy.wing-case-presence", consumer: "rig: cases closed or parted",
    ...pairMap({ closed: "closed", parted: "parted" }, { "closed|closed": "closed", "closed|parted": "closed",
    "parted|parted": "parted" }) },
  { id: "appearance.flap-marking", family: "appearance", label: "Flap markings", scope: "trunk", owner: "flaps",
    consumer: "sketch: marking field on thin surfaces", ...pairMap({ plain: "plain", spots: "spots", bars: "bars" },
    { "plain|plain": "plain", "plain|spots": "spots", "spots|spots": "spots", "bars|plain": "bars", "bars|spots": "bars-and-spots",
    "bars|bars": "bars" }) },
  { id: "appearance.flap-translucency", family: "appearance", label: "Flap translucency", scope: "trunk", owner: "flaps", consumer: "sketch: thin-surface opacity (the transparency draft, validated for flaps)", ...mean({ opaque: 0 }, { clear: 0.6 }) },
  // Catalogue 12, moth (C12 branch): the dew-drinker's coiled tongue. Locked on, no chapter, no trait: nothing a player shapes.
  { id: "anatomy.dew-tongue", family: "structure", label: "Dew tongue", scope: "branch", clan: "C12", owner: "head", consumer: "rig: a coiled tongue under the head", ...enable() },
  // Slug (C14 branch): a foot skirt; sheen is trunk, a surface finish any body can carry. 1 · 2.
  { id: "anatomy.foot-skirt-presence", family: "structure", label: "Foot skirt", scope: "branch", clan: "C14", owner: null, consumer: "rig: a flat skirt under the body", ...enable() },
  { id: "growth.foot-skirt-width-ratio", family: "structure", label: "Skirt width", scope: "branch", clan: "C14", owner: "anatomy.foot-skirt-presence", consumer: "rig: skirt overhang over body width", ...mean({ narrow: 0.15 }, { wide: 0.4 }) },
  { id: "appearance.sheen", family: "appearance", label: "Sheen", scope: "trunk", owner: null, consumer: "sketch: specular highlight strength (surface texture's first consumer)", ...mean({ matte: 0 }, { glossy: 1 }) },
  // Plant (C15 branch): leaves on branches, a leaf covering, feeding on light; the root foot is a terminal allele. 1 · 3 (+ light feeding, the uptake draft's consumer).
  { id: "anatomy.leaf-presence", family: "structure", label: "Leaves", scope: "branch", clan: "C15", owner: null, consumer: "rig: leaf sheets on every body region", ...enable() },
  { id: "growth.leaf-count", family: "structure", label: "Leaf count", scope: "branch", clan: "C15", owner: "anatomy.leaf-presence", consumer: "rig: leaves per region", ...pairMap({ few: 2, many: 4 }, { "few|few": 2, "few|many": 3, "many|many": 4 }) },
  { id: "growth.leaf-length-ratio", family: "structure", label: "Leaf length", scope: "branch", clan: "C15", owner: "anatomy.leaf-presence", consumer: "rig: leaf length over the owner's cross radius", ...mean({ short: 0.8 }, { long: 1.6 }) },
  { id: "appearance.leaf-covering", family: "appearance", label: "Leaf covering", scope: "branch", clan: "C15", owner: null,
    consumer: "sketch: a leafy mantle material on the body regions", ...pairMap({ bare: "bare", leafy: "leafy" },
    { "bare|bare": "bare", "bare|leafy": "leafy", "leafy|leafy": "leafy" }) },
  { id: "energy.light-feeding", family: "energy-nutrition", label: "Light feeding", scope: "branch", clan: "C15", owner: null, consumer: "behaviour: uptake from light (the uptake draft's first consumer)", ...mean({ low: 0.4 }, { high: 1 }) },
  // Lightning (C16 branch): the first fantastic-physiology loci. 1 · 3. Emission is trunk (C03 needs it too).
  { id: "physiology.charged-body", family: "fantastic-physiology", label: "Charged body", scope: "branch", clan: "C16", owner: null, consumer: "sketch: a translucent body of charge, lit from within", ...enable() },
  { id: "physiology.charge", family: "fantastic-physiology", label: "Charge", scope: "branch", clan: "C16", owner: "physiology.charged-body", consumer: "behaviour: storm Energy held", ...mean({ low: 0.3 }, { high: 1 }) },
  { id: "physiology.phase", family: "fantastic-physiology", label: "Phase", scope: "branch", clan: "C16", owner: "physiology.charged-body", consumer: "behaviour and sketch: how see-through, fading by day", ...mean({ solid: 0.2 }, { faint: 0.7 }) },
  { id: "physiology.pull", family: "fantastic-physiology", label: "Pull", scope: "branch", clan: "C16", owner: "physiology.charged-body", consumer: "behaviour: how strongly it draws a strike", ...mean({ weak: 0.3 }, { strong: 1 }) },
  { id: "appearance.emission-brightness", family: "mechanics-movement", label: "Glow brightness", scope: "trunk", owner: null, consumer: "behaviour: dusk glow strength; sketch: the emission slot's intensity", ...mean({ dim: 0.4 }, { bright: 1 }) },
  { id: "appearance.emission-length", family: "mechanics-movement", label: "Glow length", scope: "trunk", owner: null, consumer: "behaviour: how long the glow lasts", ...mean({ short: 0.3 }, { long: 1 }) },
  // The three gaps the frames list first. C03: a bulb at the tail tip that carries the glow.
  { id: "anatomy.tail-tip-bulb", family: "structure", label: "Tail-tip bulb", scope: "branch", clan: "C03", owner: "tail", consumer: "rig: a bulb at the tail tip that carries the emission slot", ...enable() },
  // C02: a single cap sheet on top, with its own colour and spots.
  { id: "anatomy.top-cap-sheet", family: "structure", label: "Top cap sheet", scope: "branch", clan: "C02", owner: "flaps", consumer: "rig: one dorsal sheet replaces the radial flap triple", ...enable() },
  { id: "appearance.cap-palette", family: "appearance", label: "Cap colour", scope: "branch", clan: "C02", owner: "anatomy.top-cap-sheet",
    consumer: "sketch: the cap's own pigment slot", operator: "partition-map",
    alleles: [{ id: "coral", label: "coral", value: "#e98268" }, { id: "raspberry", label: "raspberry", value: "#d95688" },
    { id: "marigold", label: "marigold", value: "#e8b83f" }, { id: "plum", label: "plum", value: "#a967b8" }], pairMap: null },
  { id: "appearance.cap-spots", family: "appearance", label: "Cap spots", scope: "branch", clan: "C02", owner: "anatomy.top-cap-sheet", consumer: "sketch: a spot field on the cap", ...pairMap({ none: "none", spots: "spots" }, { "none|none": "none", "none|spots": "spots", "spots|spots": "spots" }) },
  // C01: Pip's cream belly and third crest leaf.
  { id: "appearance.belly-field", family: "appearance", label: "Belly field", scope: "branch", clan: "C01", owner: null, consumer: "sketch: an underside field in the second pigment", ...enable() },
  { id: "growth.crest-leaf-count", family: "structure", label: "Crest leaves", scope: "branch", clan: "C01", owner: "anatomy.crown-presence", consumer: "rig: two or three crest leaves", ...pairMap({ two: 2, three: 3 }, { "two|two": 2, "three|two": 3, "three|three": 3 }) },
  // Catalogue 9, the Loika calibrated to Pip: how far up the body the belly field reaches, and how high the eyes sit on the head.
  { id: "growth.belly-field-extent", family: "appearance", label: "Belly reach", scope: "branch", clan: "C01", owner: "appearance.belly-field", consumer: "sketch: the share of the body's depth the underside field covers, from below", ...mean({ low: 0.33 }, { high: 0.5 }) },
  { id: "growth.exterior-eye-height-ratio", family: "structure", label: "Eye height", scope: "branch", clan: "C01", owner: "anatomy.exterior-eye-presence", consumer: "rig: the eye centre's height over the head's half depth (0.2 above the middle elsewhere)", ...mean({ middle: 0.0 }, { high: 0.2 }) },
  // Frame version 6, the fluffy species (design/proposals/genome-fluffy.md): a tail curl and a plume from the crown (branch C19, the fiddlehead of the ferns),
  // a fur skirt to the floor and brow tufts (branch C18, the mop of the boulders), and hands on a free front pair (owned by the arms). Records appended at
  // the end, known by frame version 6; nothing existing changes. A species of another clan borrows a branch record by naming it (spec `borrows`).
  { id: "anatomy.tail-curl-presence", ...F6, family: "structure", label: "Tail curl", scope: "branch", clan: "C19", owner: "tail", consumer: "rig: the tail ends in a curl; rooted on the crown it is a plume curling forward", ...enable() },
  { id: "growth.tail-curl-turn", ...F6, family: "structure", label: "Curl turn", scope: "branch", clan: "C19", owner: "anatomy.tail-curl-presence", consumer: "rig: the extra turn along the tail, in radians, the curvature growing toward the tip", ...mean({ loose: 1.2, curled: 2.4 }, { tight: 3.6 }) },
  { id: "growth.tail-rise", ...F6, family: "structure", label: "Tail root", scope: "branch", clan: "C19",
    owner: "anatomy.tail-curl-presence",
    consumer: "rig: where the tail roots, the rear or the crown (a plume rising from the top); a choice, fixed per species",
    ...pairMap({ rear: 0, crown: 1 }, { "rear|rear": 0, "crown|rear": 0, "crown|crown": 1 }) },
  { id: "anatomy.fur-skirt-presence", ...F6, family: "structure", label: "Fur skirt", scope: "branch", clan: "C18", owner: "fur", consumer: "rig: a flared sheet of fur from the waist down, to the floor at full drop, hiding the legs", ...enable() },
  { id: "growth.fur-skirt-drop", ...F6, family: "structure", label: "Skirt drop", scope: "branch", clan: "C18", owner: "anatomy.fur-skirt-presence", consumer: "rig: how far the fur hangs from the waist to the floor (1 is floor length); fixed per species", ...mean({ knee: 0.6 }, { floor: 1 }) },
  { id: "growth.fur-skirt-flare", ...F6, family: "structure", label: "Skirt flare", scope: "branch", clan: "C18", owner: "anatomy.fur-skirt-presence", consumer: "rig: the skirt's overhang over the body's width", ...mean({ close: 0.1 }, { wide: 0.5 }) },
  { id: "anatomy.brow-tuft-presence", ...F6, family: "structure", label: "Brow tufts", scope: "branch", clan: "C18", owner: "head", consumer: "rig: a tuft of fur over each eye", ...enable() },
  { id: "growth.brow-tuft-length", ...F6, family: "structure", label: "Brow tuft length", scope: "branch", clan: "C18", owner: "anatomy.brow-tuft-presence", consumer: "rig: tuft length over head height; at long the tip stops above the eye's upper rim", ...mean({ short: 0.4 }, { long: 1 }) },
  { id: "growth.hand-size-ratio", ...F6, family: "structure", label: "Hand size", scope: "trunk", owner: "arms", consumer: "rig: the hand's size over the arm's thickness (a palm and three fingers); fixed per species", ...mean({ small: 0.7 }, { plump: 1.3 }) },
  ...NEW_LOCI_11,
  // Catalogue 13, the language (the language design sections 3 and 4). Each record starts at frame 8: a frame of an older version never carries it.
  { id: "anatomy.eye-count", ...F8, family: "structure", label: "Eye count", scope: "trunk", owner: "head", consumer: "rig: how many eyes the face has (a plan switch: two, or three for the shell-carrier; locked, never in a pool, never crossed)", ...pairMap({ two: 2, three: 3 }, dominance(["three", "two"])) },
  { id: "appearance.iris-colour", ...F8, family: "appearance", label: "Iris colour", scope: "trunk", owner: "anatomy.exterior-eye-presence", consumer: "sketch: the iris of the eye, first-ranked shows", ...pairMap(Object.fromEntries(IRIS_COLOURS.map((c) => [c, c])), dominance(IRIS_COLOURS)) },
  { id: "appearance.attitude", ...F8, family: "appearance", label: "Attitude", scope: "trunk", owner: "anatomy.exterior-eye-presence", consumer: "sketch: the gaze, the lid and the curve of the smile together", ...pairMap(Object.fromEntries(ATTITUDES.map((c) => [c, c])), dominance(ATTITUDES)) },
  { id: "signature.size", ...F8, family: "structure", label: "Signature size", scope: "trunk", owner: null, consumer: "rig: the signature part's height over standing height (a fifth to a third; a kind's band is the type +-15%, clamped to 0.20-0.33)", ...mean({ low: 0.2 }, { high: 0.33 }), alleles: [...mean({ low: 0.2 }, { high: 0.33 }).alleles, { id: "far", label: "far", value: 0.363051, sinceFrame: GRID_FRAME }], gridBase: [0.2, 0.33] },   // far: room past big (frame version 10; owner 2026-12-12, the rare cassette), a quarter of the wild width (0.20 to 0.33) past 0.33, on the grid: the 74th step of the old size, 0.13/59, from 0.20, with the same steps as before from 0.20 to 0.33 (`gridBase`); no pool holds it and no frame before version 10 knows it (`sinceFrame`)
  { id: "signature.count", ...F8, family: "structure", label: "Signature count", scope: "trunk", owner: null,
    consumer: "rig: how many of the signature part there are (whole numbers; a child of two parents rounds up)",
    ...pairMap(Object.fromEntries(Array.from({ length: SIGNATURE_COUNT_MAX }, (_, i) => [String(i + 1), i + 1])),
    wholeMean(SIGNATURE_COUNT_MAX)) },
  { id: "signature.curl", ...F8, family: "structure", label: "Signature curl", scope: "trunk", owner: null, consumer: "rig: turns of bend in one plane, never a twist", ...mean({ straight: 0 }, { coiled: 1.75 }) },
  // Catalogue 14: body length (the mesh body path). A trunk position like its girth sibling; starts at frame 9, so only a frame made after the language frames can open it. OWED to the copywriter: the three words.
  { id: "form.torso-length", ...F9, family: "structure", label: "Body length", scope: "trunk", owner: null, consumer: "engine: the torso's length along the spine (on a sculpted body, the chest bone's length); a kind's band is its type +-15%", ...position("short", "between", "long") },
];

// Alleles added to v1 records (taxonomy §3: "+ 6 alleles"). A changed record is a new record
// version under this catalogue's pin; v1's pin is the parent and its own records stay exact.
// Catalogue 15 (owner 2026-11-20, the Igara): two pigments sampled from the picked axolotl painting. The stamp registry is append-only and S10's frame 5 is in it, so the two are appended to
// that frame's colour lists and to no other frame's: `onlyIn` names the one frame that knows them (species@frame version) (bit widths stay 4 and 3, an older print decodes the same). Deep pink is the
// belly's tone, deeper than the body's pale pink.
const PINK_ALLELES = [{ id: "pale-pink", label: "pale pink", value: "#b7747f", onlyIn: "S10@5 S10@8" }, { id: "deep-pink", label: "deep pink", value: "#9a5566", onlyIn: "S10@5 S10@8" }];   // S10@8 is the Igara's language frame, the one the Station loads (igara-catalogue-wire-1)
const ADDED_ALLELES = {
  "anatomy.contact-terminal-form": { alleles: [{ id: "hoof", label: "hoof", value: "hoof" },
    { id: "webbed", label: "webbed", value: "webbed" }, { id: "root", label: "root", value: "root" }],
    pairMap: dominance(["root", "hoof", "webbed", "wedge", "pad", "rounded"]),
    why: "a hoof foot (C08), a webbed foot (C10), a root foot (C15)" },
  "anatomy.support-pair-count": { alleles: [{ id: "one", label: "one", value: 1 }], pairMap: { "one|one": 1, "one|two": 2, "one|three": 2, "two|two": 2, "three|two": 3, "three|three": 3 }, why: "one pair of legs for the big bird (C09)" },
  "growth.core-half-length": { alleles: [{ id: "huge", label: "huge", value: 0.92 }], why: "a fourth size class above large, so bear- and deer-size read bigger than the puffball" },
  "growth.auricular-length-ratio": { alleles: [{ id: "tall", label: "tall", value: 1.4 }, { id: "small", label: "small", value: 0.45, sinceFrame: 6 }, { id: "medium", label: "medium", value: 0.75, sinceFrame: 6 }], why: "tall ears for the fox (C05): the clan's signature ear clears the head by two thirds of its height, which long (1.0) cannot; small (0.45) and medium (0.75), known from frame version 6, are the Loika's ear band beside short (0.6)" },
  // Catalogue 8: the head-ratio floor lowered to 0.25 of a region so a turtle's head fits (S11, the lead's decision 2026-10-08).
  "growth.head-length-ratio": { alleles: [{ id: "tiny", label: "tiny", value: 0.22 }], since: 8, why: "a head a quarter of its region long, for the turtle (C11); small (0.3) was the floor" },
  "growth.head-width-ratio": { alleles: [{ id: "tiny", label: "tiny", value: 0.25 }], since: 8, why: "a head a quarter of its region wide, for the turtle (C11); low (0.31) was the floor" },
  "growth.head-depth-ratio": { alleles: [{ id: "tiny", label: "tiny", value: 0.25 }], since: 8, why: "a head a quarter of its region deep, for the turtle (C11); low (0.36) was the floor" },
  // Catalogue 9: the Loika calibrated to the accepted Pip (the owner's decision 2026-10-08): the rig is structure
  // and proportion, so its ranges reach the measures taken from art/miniature-lives.
  "growth.exterior-eye-size-ratio": { alleles: [{ id: "huge", label: "huge", value: 0.44 }], since: 9, why: "Pip's eye ring is 0.43 of the head's height; large (0.32) gave 0.31" },
  "growth.muzzle-projection-ratio": { alleles: [{ id: "stub", label: "stub", value: 0.32 }], since: 9, why: "Pip's snout clears the head by a tenth of its length; short (0.58) gave three tenths" },
  "growth.muzzle-width-ratio": { alleles: [{ id: "full", label: "full", value: 0.85 }], since: 9, why: "Pip's snout is the whole lower face" },
  "growth.core-width-ratio": { alleles: [{ id: "wide", label: "wide", value: 0.65 }], since: 9, why: "Pip's body is as round from the front as from the side" },
  "growth.core-depth-ratio": { alleles: [{ id: "deep", label: "deep", value: 0.7 }], since: 9, why: "Pip's body is 0.92 as tall as it is long; high (0.61) gave 0.82" },
  // Catalogue 10: a light, muted body pigment for the fine-tuned Loika (the owner's decision 2026-10-17 13:15; T-20261016-200), appended so every older copy keeps its index and its 4 bits.
  "appearance.body-palette": { alleles: [{ id: "ash", label: "ash", value: "#8e98a4" }, ...PINK_ALLELES], since: 10, why: "a dove grey-blue a value step above russet, natural on the moss: the Loika's third colour; catalogue 15 appends pale pink and deep pink (the Igara's pair, S10 only)" },
  "appearance.underside-palette": { alleles: PINK_ALLELES, since: 15, why: "catalogue 15: pale pink and deep pink for the second colour (the Igara's pair, S10 only)" },
  // Catalogue 11 (frame version 7): the Tuliko's four marking layouts, appended after bands and patches. The record's version moves; bands|patches stays co-dominant; a pair with a new
  // layout follows the order masked > points > bands > patches > spotted > capped (the Tuliko's order, with patches placed beside bands: the proposal is silent on patches).
  // Each new allele is known only from frame version 7 (`sinceFrame`), so an older frame keeps its two alleles and its one bit.
  "appearance.marking-layout": { alleles: [...["masked", "points", "spotted", "capped"].map((id) => ({ id, label: id, value: id, sinceFrame: 7 })), ...LANGUAGE_LAYOUTS.map((id) => ({ id, label: id, value: id, sinceFrame: 8 }))], pairMap: (map) => ({ ...dominance([...[...LANGUAGE_LAYOUTS].reverse(), ...MARKING_ORDER]), ...map }), since: 11, why: "the Tuliko's four layouts (masked, points, spotted, capped) beside bands and patches, then (catalogue 13, frame 8) the language's saddle, brindle, gradient and back-spots at indices 6 to 9; a pair with a language layout shows the language layout (back-spots over gradient over brindle over saddle), a pair of older layouts is untouched; the plain look is the marking switch off" },
  "anatomy.crown-form": { alleles: [{ id: "leaf", label: "leaf", value: "leaf" }], pairMap: (map) => ({ ...map, "leaf|leaf": "leaf", "leaf|pointed": "leaf", "leaf|rounded": "leaf" }), since: 9, why: "Pip's crest is three leaf sheets, not spikes" },
};

// v1 records whose consumer lived outside the construction target table (the shared pigments and
// the marking field, bound through v1's MARKING_TARGETS), plus the older records this framework
// gives a consumer to (taxonomy §3: "consumers for 4 carried records and 2 drafts"); the rest stay
// carried by v1, not drawn, and are absent here (`consumer: null`).
const V1_TARGETS = {
  "appearance.body-palette": "appearance.bodyPalette", "appearance.underside-palette": "appearance.modulePalette",
  "appearance.marking-switch": "markings.enabled", "appearance.marking-layout": "markings.layout", "appearance.marking-extent": "markings.extent",
  "appearance.marking-scale": "markings.scale", "appearance.marking-orientation": "markings.orientation", "appearance.marking-contrast": "markings.contrast",
};
const NEW_CONSUMERS = {
  "appearance.body-palette": "sketch: the body pigment slot", "appearance.underside-palette": "sketch: the second pigment slot (chains, flaps, ears, tail, belly, masks)",
  "appearance.marking-switch": "sketch: the marking field", "appearance.marking-layout": "sketch: the marking field", "appearance.marking-extent": "sketch: the marking field",
  "appearance.marking-scale": "sketch: the marking field", "appearance.marking-orientation": "sketch: the marking field", "appearance.marking-contrast": "sketch: the marking field",
  "development.regional-growth": "rig: the mass hierarchy (even, central, anterior) scales the regions",
  "structure.attachment-position": "rig: where along its region a limb pair roots",
  "structure.join-neck-ratio": "rig: neck length between head and body on a narrow join",
  "structure.fin-span": "rig: fin reach on a swimmer (fin-rooting on)",
  "movement.fin-steering": "behaviour: swim turning weight",
  "appearance.surface-texture": "sketch: fine ridges as a surface grain",
};

// Catalogue 13 retires records the language contradicts (the language design section 1). Retire, never delete: an older frame keeps
// the record byte for byte and an old genome still decodes. A retired record is refused when a frame of version 8 or later
// would open it (species.mjs buildFrame), unless one of the kind's signed per-check exception records (language.mjs
// EXCEPTIONS, the language design section 9) covers it: `coveredBy` names that check and, where an exception is scoped, its scope.
export const RETIRED_MARK = "language 2026-11-05";
const PALE = { check: "coat.pale" }, EARS = { check: "face.clear", scope: "ears" };
const RETIRED = {
  "appearance.body-palette": ["named body colours, clan-style; colour comes from the land", { check: "coat.land" }],
  "appearance.underside-palette": ["a pale underside; the language has no pale belly", PALE],
  "appearance.cap-palette": ["the cap's own colours; the accent is the land's", null],
  "appearance.belly-field": ["a cream belly field; no pale belly", PALE],
  "growth.belly-field-extent": ["how far up the cream belly field reaches; no pale belly", PALE],
  "anatomy.muzzle-presence": ["a snout; no animal muzzle or pet nose", null],
  "growth.muzzle-projection-ratio": ["snout length; no animal muzzle", null],
  "growth.muzzle-width-ratio": ["snout width; no animal muzzle", null],
  "anatomy.beak-presence": ["a beak; no beak", null],
  "growth.beak-length-ratio": ["beak length; no beak", null],
  "anatomy.auricular-presence": ["ears; no pet ears", EARS],
  "anatomy.auricular-form": ["ear shape; no pet ears", EARS],
  "growth.auricular-length-ratio": ["ear length; no pet ears", EARS],
  "growth.auricular-set-ratio": ["ear set; no pet ears", EARS],
  "growth.auricular-width-ratio": ["ear width; no pet ears", EARS],
  "anatomy.ear-tilt": ["ear tilt; no pet ears", EARS],
  "anatomy.leaf-presence": ["the walking plant; the leaf crest is the one plant accent", null],
  "growth.leaf-count": ["leaves on the body; plants are not a body", null],
  "growth.leaf-length-ratio": ["leaf length on the body; plants are not a body", null],
  "appearance.leaf-covering": ["a leafy mantle; plants are not a body", null],
  "energy.light-feeding": ["feeding on light, the walking plant's; no plant kinds", null],
  "anatomy.wing-case-presence": ["beetle wing cases; no beetle kinds", null],
  "growth.wing-case-extent": ["wing-case length; no beetle kinds", null],
  "anatomy.wing-case-seam": ["wing-case seam; no beetle kinds", null],
  "anatomy.tail-tip-bulb": ["a separate ball on the tail; the tail swells into its tip", null],
};
for (const id of Object.keys(RETIRED)) if (!NEW_LOCI.some((l) => l.id === id) && !CATALOGUE6.loci.some((l) => l.id === id)) throw new Error(`retired record ${id} is not in the catalogue`);

const retiredFields = (id) => ({ retired: RETIRED_MARK, retiredWhy: RETIRED[id][0], retiredCoveredBy: RETIRED[id][1] });
function v1Locus(l) {
  const family = canonicalFamily(l.family);
  const status = l.status === "validated" ? "validated" : "draft";
  const sw = PLAN_SWITCHES.has(l.id) ? "plan" : PART_SWITCHES.has(l.id) ? "part" : null;
  const added = ADDED_ALLELES[l.id];
  return {
    ...l, family, status, scope: "trunk", switch: sw, target: l.target ?? V1_TARGETS[l.id] ?? null,
    ...(RETIRED[l.id] ? retiredFields(l.id) : {}),
    ...(added ? { alleles: [...l.alleles, ...added.alleles], pairMap: typeof added.pairMap === "function" ? added.pairMap(l.pairMap) : added.pairMap ?? l.pairMap, version: l.version + 1, addedAlleles: { ids: added.alleles.map((a) => a.id), why: added.why, since: added.since ?? 7 } } : {}),
    nature: DOING_FAMILIES.has(family) ? "doing" : "look",
    consumer: NEW_CONSUMERS[l.id] ?? (l.target ? `rig: ${l.target}` : DOING_FAMILIES.has(family) ? "behaviour: carried, weighed by the state machine" : null),
    provenance: { catalogue: `${CATALOGUE6.id}@${CATALOGUE6.version}`, digest: CATALOGUE6.foundationDigest, recordVersion: l.version, ...(added ? { amended: `mb-genome-framework@${added.since ?? 7} adds alleles; the v1 record stays exact under its own pin` } : {}) },
  };
}
function newLocus(l) {
  return {
    status: "validated", version: 1, units: null, requires: l.owner && l.owner.includes(".") ? [l.owner] : [], applicability: null, bounds: null, target: null,
    ...l, switch: PLAN_SWITCHES.has(l.id) ? "plan" : PART_SWITCHES.has(l.id) ? "part" : null,
    ...(RETIRED[l.id] ? retiredFields(l.id) : {}),
    nature: DOING_FAMILIES.has(l.family) ? "doing" : "look",
    provenance: l.provenance ?? { catalogue: "mb-genome-framework@7", proposal: "design/proposals/taxonomy.md §3 and species-frames.md §7" },
  };
}

export const CATALOGUE = {
  // Pin 8: 7 plus the tiny head alleles (a changed range is a new pin; frames and genomes carry the pin
  // they were built against, and a saved mibi keeps its own). Pin 12 names one content: `digest`, below.
  id: "mb-genome-framework", version: 15, schema: "mb-catalogue/15",
  parent: { id: CATALOGUE6.id, version: CATALOGUE6.version, foundationDigest: CATALOGUE6.foundationDigest, source: CATALOGUE6.source },
  families: CATALOGUE6.families,
  loci: [...CATALOGUE6.loci.map(v1Locus), ...NEW_LOCI.map(newLocus)],
  context: CATALOGUE6.context,
};
for (const l of CATALOGUE.loci) if (CATALOGUE.loci.filter((m) => m.id === l.id).length !== 1) throw new Error(`duplicate locus ${l.id}`);
for (const l of CATALOGUE.loci) if (l.operator === "pair-map") for (const a of l.alleles) for (const b of l.alleles) if (!Object.hasOwn(l.pairMap, [a.id, b.id].sort().join("|"))) throw new Error(`${l.id}: incomplete pair map at ${a.id}|${b.id}`);
export const LOCI = new Map(CATALOGUE.loci.map((l) => [l.id, l]));
// A `wakesWhen` rule must name loci of the catalogue and looks those loci can show (a pair-map's values, an enable's on and off).
const showable = (l) => (l.operator === "pair-map" ? [...new Set(Object.values(l.pairMap))] : l.operator === "dominant-enable" || l.operator === "recessive-enable" ? [true, false] : l.alleles.map((a) => a.id));
for (const l of CATALOGUE.loci) if (l.wakesWhen) {
  if (!Object.keys(l.wakesWhen).length) throw new Error(`${l.id}: an empty wakesWhen`);
  for (const [id, looks] of Object.entries(l.wakesWhen)) {
    const w = LOCI.get(id); if (!w) throw new Error(`${l.id}: wakesWhen names ${id}, which is not a record`);
    if (!Array.isArray(looks) || !looks.length || !looks.every((x) => showable(w).includes(x))) throw new Error(`${l.id}: wakesWhen ${id} lists a look it cannot show`);
  }
}
// One look, one record. The catalogue holds an older record and a newer one for the same look in a few places (the newer `form.*` and `appearance.*` records of pin 11 beside the
// body engine's older ones); a breeder who saw both would see two controls with one label. A frame may open at most one record of each pair below (game designer, 3 Nov 2026).
export const LOOK_PAIRS = [
  ["Ear shape", "anatomy.auricular-form", "form.ear-kind"], ["Ear droop", "anatomy.ear-tilt", "form.ear-droop"], ["Ear width", "growth.auricular-width-ratio", "form.ear-width"],
  ["Eye size", "growth.exterior-eye-size-ratio", "form.eye-size"], ["Eye height", "growth.exterior-eye-height-ratio", "form.eye-height"], ["Eye spacing", "growth.exterior-eye-spacing-ratio", "form.eye-spacing"],
  ["Cream reach", "growth.belly-field-extent", "appearance.cream-extent"],
  // Catalogue 13: the signature's generic records beside the older per-kind ones (the language design section 4): a frame opens one of each pair, never both.
  ["Signature count", "signature.count", "growth.crest-leaf-count"],
  ["Signature size", "signature.size", "growth.feather-crest"], ["Signature size", "signature.size", "form.tail-tip-size"],
  ["Signature curl", "signature.curl", "growth.tail-curl-turn"], ["Signature curl", "signature.curl", "form.tail-curl"],
];
for (const [, a, b] of LOOK_PAIRS) if (!LOCI.has(a) || !LOCI.has(b)) throw new Error(`look pair ${a} / ${b}: not both records`);
// The pairs a set of opened records breaks: [{ look, ids }] (empty when the frame is sound).
export const lookConflicts = (openIds) => { const open = new Set(openIds); return LOOK_PAIRS.filter(([, a, b]) => open.has(a) && open.has(b)).map(([look, a, b]) => ({ look, ids: [a, b] })); };
// The sleep rule, read by every reader (the resolver, the frame, the forecast): a record with no `wakesWhen` is awake as far as looks go (its owner is another rule); one with it is awake
// when the shown look of any record it names is among the looks it lists. `shownOf(id)` is the shown look of a record, or undefined where the individual does not show one (the
// record is not carried, or is itself asleep): such a record wakes nothing.
export const wakesFor = (locus, shownOf) => !locus.wakesWhen || Object.entries(locus.wakesWhen).some(([id, looks]) => { const v = shownOf(id); return v !== undefined && looks.includes(v); });
// The catalogue's content digest (pin 11; V9 of the genome-string proposal: pin 10 named two contents, 169 records on main and 178 on the build branches). SHA-256 of the
// canonical text of what a genome's meaning rests on: each record's id, status, family, operator, scope, clan, owner, wakesWhen (its loci and looks sorted), since-frame, its alleles (id, value,
// since-frame) and its pair map with sorted keys, in catalogue order. Words (labels, consumers, provenance) and the record version are left out: a copywriter's edit
// moves no genome. `digestAt(v)` is the digest of the content a frame of version v sees (records and alleles with a later `sinceFrame` left out): digestAt(6) is the
// 178-record content of pin 10 on the build branches, digestAt(7) is pin 11.
// An allele a frame of version v (of species `sid`) knows: from its `sinceFrame` on; an `onlyIn` allele only in that one frame (species@version). No species named: none of them, so the catalogue digest, every other frame's digest and every other frame's lists stay byte for byte.
export const knows = (a, v, sid) => !(a.sinceFrame > v) && (!a.onlyIn || a.onlyIn.split(" ").includes(`${sid}@${v}`));
const canon = (l, v, sid) => JSON.stringify([l.id, l.status, l.family, l.operator, l.scope, l.clan ?? null, l.owner ?? null, l.wakesWhen ? Object.keys(l.wakesWhen).sort().map((k) => [k, [...l.wakesWhen[k]].sort()]) : null, l.sinceFrame ?? 0,
  l.alleles.filter((a) => knows(a, v, sid)).map((a) => [a.id, a.value, a.sinceFrame ?? 0]),
  l.pairMap ? Object.keys(l.pairMap).sort().filter((k) => k.split("|").every((id) => l.alleles.some((a) => a.id === id && knows(a, v, sid)))).map((k) => [k, l.pairMap[k]]) : null]);
export const digestAt = (frameVersion, sid) => sha256hex(CATALOGUE.loci.filter((l) => !(l.sinceFrame > frameVersion)).map((l) => canon(l, frameVersion, sid)).join("\n"));
CATALOGUE.digest = digestAt(Infinity);
// The header a form frame records: every frame built here names pin 12 and the digest of the content its own version sees (digestAt). Pins 10 and 11 are history: pin 11 is named
// only by the S20 body frame's frozen file.
// Catalogue 13 is the language's: a frame of version 8 or later names it. A frame of version 7 or older keeps naming pin 12 (its bytes do not move: pin 13 adds only records and alleles
// that start at frame 8, so digestAt(7) is pin 12's digest).
export const LANGUAGE_FRAME = 8;
// Catalogue 14 adds one record that starts at frame 9: a frame of version 8 keeps naming pin 13 and its digest (digestAt(8) is pin 13's digest), a frame of version 7 or older pin 12.
export const BODY_LENGTH_FRAME = 9;
export const PIN_PINK = 15, PIN_PINK_FRAME = 5, PINK_SPECIES = "S10";   // the Igara's frame 5 names catalogue 15 (it holds the pinks); every other frame keeps its pin and its digest
export const PIN = 14, PIN_BEFORE_BODY_LENGTH = 13, PIN_BEFORE_LANGUAGE = 12;
export const pinOfFrame = (frameVersion) => (frameVersion >= BODY_LENGTH_FRAME ? PIN : frameVersion >= LANGUAGE_FRAME ? PIN_BEFORE_BODY_LENGTH : PIN_BEFORE_LANGUAGE);
export const catalogueHeader = (frameVersion, sid) => { const pink = sid === PINK_SPECIES &&
  (frameVersion === PIN_PINK_FRAME || frameVersion === LANGUAGE_FRAME);
  return { id: CATALOGUE.id, version: pink ? PIN_PINK : pinOfFrame(frameVersion), digest: digestAt(frameVersion, sid),
  parent: CATALOGUE.parent }; };
export const VALIDATED = CATALOGUE.loci.filter((l) => l.status === "validated");
export const DRAFTS = CATALOGUE.loci.filter((l) => l.status !== "validated").map((l) => l.id);
export const V1_DEFAULTS = CATALOGUE6.defaults;
export const PIGMENTS = Object.fromEntries(
  CATALOGUE.loci.filter((l) => l.operator === "partition-map").flatMap((l) => l.alleles.map((a) => [`${l.id}:${a.id}`, a.value])));
export const BODY_PIGMENTS = Object.fromEntries(LOCI.get("appearance.body-palette").alleles.map((a) => [a.id, a.value]));
export const SECOND_PIGMENTS = Object.fromEntries(LOCI.get("appearance.underside-palette").alleles.map((a) => [a.id, a.value]));
export const locusById = (id) => { const l = LOCI.get(id); if (!l) throw new Error(`unknown locus ${id}`); return l; };
// The allele ids of a record as a frame of this version sees them (an allele appended later is not there; no version: all of them).
export const alleleIds = (id, frameVersion = Infinity, sid) => locusById(id).alleles.filter((a) => knows(a, frameVersion, sid)).map((a) => a.id);

// Operator semantics, as v1's resolver applies them (compositional-vocabulary-adapter.mjs:
// copy-mean, dominant-enable, recessive-enable, pair-map keyed by the sorted copy pair;
// partition-map returns the ordered pigment array of the sorted pair).
// A continuous locus (copy-mean) takes a copy as a named allele or as a number in its range (the
// cross blends): the named alleles are then the bins the player sees as looks.
export const isContinuous = (locus) => locus.operator === "copy-mean" && locus.alleles.every((a) => typeof a.value === "number");
export function copyValue(locus, copy) {
  if (typeof copy === "number") { if (!isContinuous(locus)) throw new Error(`${locus.id}: a numeric copy on a locus that is not continuous`); return copy; }
  const a = locus.alleles.find((x) => x.id === copy);
  if (!a) throw new Error(`${locus.id}: unknown allele ${copy}`);
  return a.value;
}
// The bin of a copy: a named copy is its own; a numeric one is the nearest named allele by value.
export function binFor(locus, copy) {
  if (typeof copy !== "number") return copy;
  let best = null, d = Infinity;
  for (const a of locus.alleles) { const e = Math.abs(a.value - copy); if (e < d) { d = e; best = a.id; } }
  return best;
}
// A frame's own view of a continuous locus: the blend grid (stepValue, stepOf, quantize, offStepEnds, scaleSteps, reachRange) spreads over
// the alleles the frame's version knows, so a frame older than GRID_FRAME keeps the grid it always had and its stamps decode on it; a later
// frame has the wider one. Only an allele with sinceFrame >= GRID_FRAME moves the grid; every other allele counts whatever the frame.
const GRID_VIEWS = new Map();
const beyond = (al, fv) => al.sinceFrame >= GRID_FRAME && al.sinceFrame > fv;
// A frame that knows such an allele keeps the older grid exactly (the locus's `gridBase`: the range the 1/BLEND_STEPS step is
// measured over, the same lowest value and step as before) and has more steps past its top, out to the new allele;
// so no value that exists today moves.
export function gridLocus(locus, frameVersion = Infinity) {
  if (!locus.alleles.some((al) => beyond(al, frameVersion))) return locus;
  const key = `${locus.id}@${frameVersion}`;
  const known = locus.alleles.filter((al) => !beyond(al, frameVersion));
  if (!GRID_VIEWS.has(key)) GRID_VIEWS.set(key, { ...locus, gridBase: undefined, alleles: known });
  return GRID_VIEWS.get(key);
}
// The locus as a frame sees it (the frame's grid version, `gridFrame`, else its own; a frame without one is older than any wider grid).
export const frameLocus = (frame, id) => gridLocus(locusById(id), frame?.gridFrame ?? frame?.frameVersion ?? 0);
// The value range of a set of named alleles (the catalogue's, or a species pool): [min, max].
export const valueRange = (locus, ids = locus.alleles.map((a) => a.id)) => { const vs = ids.map((id) => copyValue(locus, id)); return [Math.min(...vs), Math.max(...vs)]; };

// The reach (gene cassettes, cassette.mjs): how far past a scale's wild range a copy may lie, a share of the wild width past each end
// ({ low, high }, zero when absent), never past the catalogue's own range (the blend step ends there). With no reach it is the wild range.
export function reachRange(locus, ids, reach) {
  const [lo, hi] = valueRange(locus, ids), [clo, chi] = valueRange(locus), width = hi - lo;
  return [Math.max(clo, lo - (reach?.low ?? 0) * width), Math.min(chi, hi + (reach?.high ?? 0) * width)];
}

// The blend step (decided 2026-10-09: blends are stored on a fixed fine step so the stamp holds the
// exact genome). A blended copy is one of BLEND_STEPS + 1 values spread evenly over the catalogue's
// range of the locus, from its lowest named allele (step 0) to its highest (step BLEND_STEPS), each
// rounded to 1e-6. The stamp's codec (genome-stamp/src/codec.mjs, stepValue) computes the same values
// from the same allele values, so a stepped copy round-trips exactly; its cost is measured there.
export const BLEND_STEPS = 59;   // 1/59 of the range: the finest step 6 bits of a stamp hold beside up to 4 named alleles
const round6 = (v) => Math.round(v * 1e6) / 1e6;
// The grid of a locus: its lowest value, the size of a step, and the last step. The step is 1/BLEND_STEPS of the range, or of `gridBase`
// (the older range, when a later frame has added steps past its top).
export function gridOf(locus) {
  const [low, high] = valueRange(locus), [from, to] = locus.gridBase ?? [low, high], size = (to - from) / BLEND_STEPS;
  return { low: from, size, max: Math.round((high - from) / size) };
}
export function stepValue(locus, k) { const { low, size } = gridOf(locus); return round6(low + k * size); }
// The step a number sits on, or -1 when it is off the step (a value from before the step).
export function stepOf(locus, v) {
  if (typeof v !== "number") return -1;
  const { low, size, max } = gridOf(locus), k = Math.round((v - low) / size);
  return k >= 0 && k <= max && stepValue(locus, k) === v ? k : -1;
}
// A blended value on the step: the nearest step, kept inside `bounds` (a species pool's range) by
// moving inward to the nearest step that lies within it. A pool end that sits off the step is one more
// place to land (a named end is a place breeding can reach; a named value in the middle of a pool is
// not). Monotone, so a range's ends quantise to the ends of its quantised children; idempotent.
export function quantize(locus, v, bounds = valueRange(locus)) {
  const { low: lo, size } = gridOf(locus), eps = 1e-9;
  const kmin = Math.ceil((bounds[0] - lo) / size - eps), kmax = Math.floor((bounds[1] - lo) / size + eps);
  if (kmin > kmax) throw new Error(`${locus.id}: no step inside [${bounds[0]}, ${bounds[1]}]`);
  let best = stepValue(locus, Math.min(kmax, Math.max(kmin, Math.round((v - lo) / size))));
  for (const e of offStepEnds(locus, bounds)) if (Math.abs(e - v) < Math.abs(best - v)) best = e;
  return best;
}
// The ends of `bounds` that fall off the blend step (none when they sit on it).
export function offStepEnds(locus, bounds) {
  const [, hi] = valueRange(locus), { low: lo, size } = gridOf(locus);
  return [...new Set(bounds)].filter((e) => e > lo && e < hi && Math.abs((e - lo) / size - Math.round((e - lo) / size)) * size > 1e-9);
}
// The steps the eye can tell apart (gdd 7.3 line 5; engine job E1). A first guess of seven per scale (SCALE_STEPS); the art director sets
// the real number scale by scale (SCALE_STEPS_BY, locus id -> count) and nothing else changes. Each step is a point of the fine blend step
// (so the stamp holds it exactly), spread evenly over the pool's range, the pool's own ends included.
export const SCALE_STEPS = 7;
export const SCALE_STEPS_BY = {};
export function scaleSteps(locus, bounds = valueRange(locus)) {
  const n = Math.max(2, SCALE_STEPS_BY[locus.id] ?? SCALE_STEPS), [lo, hi] = bounds;
  return [...new Set(Array.from({ length: n }, (_, i) => quantize(locus, lo + (i * (hi - lo)) / (n - 1), bounds)))];
}
// The nearest scale step to a value.
export function onScaleStep(locus, v, bounds = valueRange(locus)) {
  let best = null;
  for (const s of scaleSteps(locus, bounds)) if (best === null || Math.abs(s - v) < Math.abs(best - v)) best = s;
  return best;
}
// Two copy pairs carry the same copies, in either order (a pair has no order): the one comparison the
// frame check and the cross use for a locked pair.
export const samePair = (p, q) => Array.isArray(p) && Array.isArray(q) && p.length === 2 && q.length === 2 && ((p[0] === q[0] && p[1] === q[1]) || (p[0] === q[1] && p[1] === q[0]));

export function resolveCopies(locus, copies) {
  if (!Array.isArray(copies) || copies.length !== 2) throw new Error(`${locus.id}: two copies required`);
  const values = copies.map((c) => copyValue(locus, c));
  switch (locus.operator) {
    case "copy-mean": return Math.round(((values[0] + values[1]) / 2) * 1e6) / 1e6;
    case "dominant-enable": return values.some(Boolean);
    case "recessive-enable": return values.every(Boolean);
    case "pair-map": {
      const key = [...copies].sort().join("|");
      if (!Object.hasOwn(locus.pairMap, key)) throw new Error(`${locus.id}: no pair map for ${key}`);
      return locus.pairMap[key];
    }
    case "partition-map": {
      const sorted = [...copies].sort();
      return [...new Set(sorted.map((id) => locus.alleles.find((a) => a.id === id).value))];
    }
    default: throw new Error(`${locus.id}: operator ${locus.operator} is not implemented`);
  }
}

// The player's words for what a locus can show from a pool (frames.py looks_for).
export function looksFor(locus, pool) {
  const pairs = [];
  for (let i = 0; i < pool.length; i++) for (let j = i; j < pool.length; j++) pairs.push([pool[i], pool[j]]);
  if (locus.operator === "copy-mean") { // one word per distinct mean
    const seen = new Map();
    for (const [a, b] of pairs) { const m = resolveCopies(locus, [a, b]); if (!seen.has(m)) seen.set(m, a === b ? a : `between ${a} and ${b}`); }
    return [...seen.values()];
  }
  const out = [];
  const push = (s) => { if (!out.includes(s)) out.push(s); };
  for (const [a, b] of pairs) {
    const v = resolveCopies(locus, [a, b]);
    if (locus.operator === "partition-map") push(a === b ? a : `${a} and ${b}`);
    else if (locus.operator === "pair-map") push(typeof v === "boolean" ? (v ? "on" : "off") : String(v));
    else push(a === b ? a : [a, b].sort().join("/"));
  }
  return out;
}
