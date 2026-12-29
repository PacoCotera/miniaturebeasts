// The Pods pictures, registered in the asset manifest at the size the layout spec lists, and built through the asset
// cache by id. A view asks for a picture with a plain-JSON request; this module turns
// the request into a registered entry (a placeholder, flagged, with what it waits for) whose builder draws it once at
// its size: the pod from its signed layers, the stamp on whole-pixel cells; the marks, the places, the frames and the figures are the studio's masters,
// taken by id when placed. Nothing is ever cropped and enlarged.
import { assetEntry, placeMaster, registerSlot, asset as assetOf, registerAsset, hasAsset, isFilled, dropAsset } from "../../ui/assets.mjs";
import { PB, C, HEX, RGB, art, fromRGBA, bay } from "./pixels.mjs";
import { registerMoving } from "./moving.mjs";
import { gradedOf, grade } from "./light-grade.mjs";
import { registerStepSlot } from "./room-steps.mjs";
import { juvenileMirrored, mirrorPic, adultFacing, youngFacing } from "./facing.mjs";
import { resample, layeredStand, composeStand, standPictureId, standVariant, fitDown, curlPicture, curlOfStand, factorPicture, youngSmallId, variantPixels } from "./layered-stand.mjs";
import { drawnLooks } from "./looks.mjs";
import { portraitSource, portraitOpening } from "./portrait-source.mjs";
import { podFromLayers, layersPlaced, podStatus, rackPodFromLayers, rackLayersPlaced, rackBase, rackCrownIds, rackPatternId, leastFinal } from "./podmasters.mjs";
import { SPECS } from "./game.mjs";
import { emblemArt, dewArt, ICON, founderArt } from "./art.mjs";
import { stampGenome, stampSizing, traitState } from "./genome.mjs";
import { dimPicture, labelPlate } from "./stamplook.mjs";
import { stampGeometry, rasterize } from "../../genome-stamp/src/stamp.mjs";
import { relit } from "./relight.mjs";
import { specimenFor } from "./specimen-cache.mjs";
import { renderCell } from "./specimen.mjs";
import { facePicture, windowOf } from "./face-pictures.mjs";
import { placedAt, coatMaster, coatOf, youngMarkedReduced, PAINTED_COAT } from "./stands.mjs";
import { farPicture, miniPicture } from "./lineage-pictures.mjs";
import { map_pane_picture } from "./map-pane.mjs";
import { landPicture, pictureOf } from "./land-picture.mjs";
import { landPatch, landCreatures, landPlace, landMark } from "./land-files.mjs";
import { scaleBarPicture } from "./scale-bar.mjs";
import { registerReading, discPicture } from "./reading-pictures.mjs";

const LINEAGE_IDS = {};   // Level 3's current entry of each kind (lineagefar, lineagemini), a newer one supersedes it;
// and Level 2's page: [shown, the one before]
const MAPPANE_SHOWN = [];   // the map room's pane pictures the face holds, the oldest first: the one shown and the one before it (see the mappane case)
const LANDVIEW_SHOWN = [];   // the land view's pictures the face holds, as MAPPANE_SHOWN
const FACE_STAGE = new Map();   // the stage each face entry was drawn at
const DROPPED = [];   // the ids whose entry a newer picture superseded: the host drops them on the face (the Library 3 gate's P4: the face's table recycles only by least recent use)
// The superseded ids since the last call, taken (the host drops each on the face).
export const droppedPictures = () => DROPPED.splice(0);
const PLACE_COL = { meadow: "lime", pond: "ice", rock: "sand", wood: "sprout", cave: "lavender" };
// A Cross seed or end shows the trait, not the creature (loop-audit UX F6.2/B7): the look the pairing's copies show, as the Pods reading room draws that look (reading-pictures.mjs discPicture: the coat disc of a Tint or a Shade, the Markings disc with or
// without its pattern), centred on a bone tile. The chapters with no swatch in the reading room (Shape, Movement, Stamina) return null: the creature crop stays, until the reading room has their picture.
const SWATCH_TRAITS = new Set(["body-hue", "body-value", "markings"]);
function swatchPic(r, g, w, h, env) {
  if (!SWATCH_TRAITS.has(r.trait)) return null;
  const fr = env.frameOf(r.species), t = fr?.chapters.flatMap((c) => c.traits).find((x) => x.id === r.trait), ch = t && fr.chapters.find((c) => c.traits.includes(t)); if (!t) return null;
  const look = traitState(fr, t, g).shows; if (look == null) return null;
  const d = h - 8, P = d + 8, disc = discPicture({ d, species: r.species, chapter: ch.id, trait: r.trait, look }, env), bg = RGB[C.bone], out = new Uint8ClampedArray(w * h * 4), x0 = Math.floor((w - P) / 2);
  for (let i = 0; i < w * h; i++) { out[i * 4] = bg[0]; out[i * 4 + 1] = bg[1]; out[i * 4 + 2] = bg[2]; out[i * 4 + 3] = 255; }
  for (let y = 0; y < P && y < h; y++) for (let x = 0; x < P; x++) { const s = (y * P + x) * 4, o = (y * w + x0 + x) * 4, a = disc[s + 3] / 255; for (let k = 0; k < 3; k++) out[o + k] = Math.round(disc[s + k] * a + out[o + k] * (1 - a)); }
  return { w, h, rgba: () => out };
}
const put = (id, w, h, until, build, extra = {}) => { if (!hasAsset(id)) registerAsset({ id, w, h, status: "placeholder", until, build: () => build(), ...extra }); return id; };

// The pod at the exact size of its box, never scaled: every class (large, medium, small, collection, and the list's "well") from the signed layers recoloured by the species' pair (podmasters.mjs);
// a class whose layers are not placed is an empty (transparent) picture.
const UNKNOWN_PAIR = () => [HEX[C.stone], HEX[C.bone]];   // only until the signed pod-<class>-unknown pictures are placed
const podClass = ([bw, bh]) => { const classes = SPECS.pods.classes.pod; return Object.keys(classes).find((k) => classes[k][0] === bw && classes[k][1] === bh); };
const layerClass = (cls) => (cls === "list" ? "well" : cls);   // the list pod (40×48) is the masters' "well" class
const podComposed = (size) => { const cls = podClass(size); return !!cls && layersPlaced(layerClass(cls)); };   // a pod from the signed layers is painted art, not the palette's
function podPicture(species, state, [bw, bh], env) {
  const cls = podClass([bw, bh]);
  if (cls && layersPlaced(layerClass(cls))) {
    const frame = species ? env.frameOf(species) : null, pair = frame ? frame.pod.colourPair.map((c) => c.hex) : UNKNOWN_PAIR();
    return podFromLayers(layerClass(cls), pair, frame?.pod.shellPattern, SPECS.pods.podLayers.patterns, state === "sealed", frame?.taxonomy?.clan ?? null);
  }
  return new PB(bw, bh);
}
const hatchPB = (w = 112) => { const pb = new PB(w, 56); pb.rect(0, 2, w, 52, C.slate); pb.rect(4, 6, w - 8, 44, C.night); pb.rect(8, 24, w - 16, 8, C.void); pb.ell(w / 2, 28, 5.5, 11.5, C.leaf, { rot: 0.6, sh: [C.sprout, C.forest] }); pb.outline(() => C.ink); return pb; };
// The find's place picture at the size it is asked for (drawn at that size, never scaled): a frame, a dark inner square and the place's colour in the middle.
const placePB = (place, size = 16) => { const pb = new PB(size, size), c = C[PLACE_COL[place] || "mist"], k = size / 16; pb.rect(k, k, size - 2 * k, size - 2 * k, c); pb.rect(3 * k, 3 * k, size - 6 * k, size - 6 * k, C.ink); pb.rect(5 * k, 5 * k, size - 10 * k, size - 10 * k, c); return pb; };
// A kin's ring: the small pod's circle, a 2 px band in `hairline`.
const starPB = () => dewArt(12);
// The stamp on its label: cells of whole pixels, cell = floor(104 / (N + 2)) and at least 2, drawn with its quiet margin, centred on the 120 label.
export function stampPicture(frame, genome, readIds) {
  const sg = stampGenome(frame, genome, readIds); if (!sg) return null;
  const { N, cell, size } = stampSizing(frame, genome);
  return { N, cell, size, build: () => fromRGBA(rasterize(stampGeometry(sg), N * cell, { ss: 3, size })) };
}

// The stamp with its quiet margin (the outer cell, paper and registration dots) left clear, so the label's well shows there: the Habitat card's quiet plate (art desk R21c-1).
const clearMargin = (pic, cell) => ({ w: pic.w, h: pic.h, rgba: () => { const o = Uint8ClampedArray.from(pic.rgba()); for (let y = 0; y < pic.h; y++) for (let x = 0; x < pic.w; x++) if (x < cell || y < cell || x >= pic.w - cell || y >= pic.h - cell) o[(y * pic.w + x) * 4 + 3] = 0; return o; } });
// A picture that is a placed master of another id at exactly this size takes that master (a mark, a place picture, the unknown pod); otherwise the stand-in builds.
const masterAt = (masterId, w, h) => { const m = assetEntry(masterId); return m && m.status !== "empty" && m.file && m.w === w && m.h === h ? m : null; };   // a placed master of any record status (signed, new, held, placeholder), not a built stand-in
const derivedAt = (masterId, w, h) => { const m = assetEntry(masterId); return m && m.status === "derived" && m.w === w && m.h === h ? m : null; };   // a step picture mixed from two placed paintings (room-steps.mjs)
// A built picture the code draws itself (a creature, an item, a light or an effect) in place of its master is a stand-in, never drawn in a golden (assets.mjs BUILT_NOT_IN_GOLDENS); one it only places,
// recolours, reduces or grades from signed pixels, a plain plate or a type glyph stays a placeholder.
const STAND_IN = { status: "stand-in" };
// pixelsOf: the picture the id shows (the master itself, or its per-light grade, fix 7)
const putOrMaster = (id, masterId, w, h, until, build, extra = {}, pixelsOf = masterId) => { const m = masterId && masterAt(masterId, w, h);
  if (m) { if (!hasAsset(id)) placeMaster({ id, w, h, file: m.file, hash: m.hash, signed: m.signed, slice: m.slice, tile: m.tile,
  status: m.status }, assetOf(pixelsOf)); return id; } return put(id, w, h, until, build, extra); };

// The sources of a moving set's stand-in cells: the placed juvenile stand-in at the size, or for an adult Pip's placed stand (the adult plan), else the rig of the species' type specimen at that size; the 96 × 88 juvenile stand-in for the curl.
const placedPic = (id, w, h, light = "day") => { const m = masterAt(id, w, h); return m ? assetOf(gradedOf(id, light)) : null; };   // a placed master takes the scene's light (fix 7); the rig is never graded
const walkPic = (id, w, h, light) => { const p = placedPic(id, w, h, light); return p && juvenileMirrored(id) ? mirrorPic(p) : p; };   // the Home walk turns by its set's native side: a mirrored young's stand is taken back to the master's own way
// The plain-renderer placeholder is never drawn (art director, 2026-11-09). A mibi with no signed stand at the size takes the kind's signed painted stand at the nearest larger size (its own stage first), reduced
// by the existing fitDown, never enlarged; a kind with none at all draws nothing and is listed in `unpaintedCases()` for the art director. (The 32 px token lives on the Companion page only: the Station has no copy to centre.)
const STAND_SIZES = [[304, 312], [144, 152], [104, 112], [96, 96], [96, 88], [48, 48]].sort((a, b) => a[0] * a[1] - b[0] * b[1]);
const UNPAINTED = new Set();
export const unpaintedCases = () => [...UNPAINTED].sort();
const paintedFallback = (species, stage, w, h, light = "day") => {
  for (const st of stage === "juvenile" ? ["juvenile", "adult"] : ["adult", "juvenile"]) for (const [W, H] of STAND_SIZES) {
    if (W < w || H < h) continue; const p = placedPic(`mibi-${st}-${species}-${W}x${H}`, W, H, light); if (!p) continue;
    if (W === w && H === h) return p; const px = fitDown(p.rgba(), W, H, w, h); return { w, h, rgba: () => px };
  }
  UNPAINTED.add(`${species} ${stage} ${w}x${h}`); return { w, h, rgba: () => new Uint8ClampedArray(w * h * 4) };
};
export const movingSource = (env) => ({
  stand: (species, stage, w, h, light) => walkPic(`mibi-${stage === "juvenile" ? "juvenile" : "adult"}-${species}-${w}x${h}`, w, h, light) ?? paintedFallback(species, stage, w, h, light),
  nap: (species, light) => placedPic(`mibi-juvenile-${species}-96x88`, 96, 88, light) ?? paintedFallback(species, "juvenile", 96, 88, light),
});
// A layered stand (layered-stand.mjs): the base with the layers the mibi's drawn looks call for, composed here in the logic process once and kept by id like the stamp; the face is given the pixels 1:1 and never a layer.
// A light grades the composed picture (light-grade.mjs), as it grades a master. The layers are proof cut-outs until the masters land (art.mjs PLACEHOLDERS "stand-layers"), so the picture is a placeholder.
const LAYER_UNTIL = "the eye-ring overlays and the colour ramps (T-20261016-200, T-20261016-203): the stand is the signed version 4 base and layers, with the base's rings and charcoal coat";
function registerLayered(r) {
  const stand = layeredStand(r.species, r.stage, r.size, r.view, r.pose); if (!stand) throw new Error(`mibi ${r.id}: the species has no layered stand at ${(r.size).join("×")}${r.pose ? " in the pose " + r.pose : ""}`);   // a request names its pose only when it is not the anchor (the default)
  const [w, h] = stand.size, day = standPictureId(stand, r.looks);
  if (!hasAsset(day)) registerAsset({ id: day, w, h, status: "placeholder", until: LAYER_UNTIL, build: () => composeStand(stand, r.looks) });
  if (r.id !== day && !hasAsset(r.id)) registerAsset({ id: r.id, w, h, status: "placeholder", until: LAYER_UNTIL, build: () => grade(assetOf(day), r.light ?? "day") });
}
// Register what a view asked for. `env`: { podById, frameOf }. Returns nothing; the ids are in the requests.
// A kind the art desk baked no small faces for (Untuva, Azkon) still shows her face: each coat's face id (page-props faceOf) is
// made from the painted stand of that coat through the kind's face window, as the Library's own faces are.
const FACE_40 = Object.fromEntries([["w", 40], ["h", 40]]), rgbOf = (name) => RGB[C[name]];
const FACE_SIZE = Object.fromEntries([["w", 64], ["h", 64]]),   // as words.mjs counted: the asset registry names its fields w and h
   FACE_TINTS = ["redder", "between", "yellower", "bluer", "pinker"], FACE_SHADES = ["light", "between", "dark"];
function registerFallbackFaces() {   // asked on every registration: the masters are placed after the first one; a made face is skipped
  const spec = SPECS.library?.faces, rgb = (n) => RGB[C[n]];
  for (const k of Object.keys(PAINTED_COAT)) for (const tint of FACE_TINTS) for (const shade of FACE_SHADES) {
    const id = `mibi-face-${k}-${tint}-${shade}-64x64`, coat = `${tint}-${shade}`;
    const art = coat === PAINTED_COAT[k] ? `mibi-adult-${k}-304x312` : `mibi-adult-${k}-${coat}-304x312`;
    if (placedAt(id, 64, 64) || hasAsset(id) || !placedAt(art, 304, 312) || !spec?.windows?.crop?.[k]) continue;
    const face = () => facePicture({ species: k, stage: "adult", size: 64, art: assetOf(art).rgba(),
      window: windowOf(k, "adult", spec, null, null, true, "small") }, spec, rgb).rgba;
    registerAsset({ id, ...FACE_SIZE, status: "derived", until: null, build: () => { let data = null; return { ...FACE_SIZE, rgba: () => data ??= face() }; } });
  }
}
export function registerPictures(reqs, env) {
  registerFallbackFaces();
  for (const r of reqs) {
    const until = r.until || "the Pods masters (station-layouts.md, Placeholders on Pods)";
    switch (r.kind) {
      case "pod": if (!r.species && r.state === "sealed" && podClass(r.size) && masterAt(`pod-${layerClass(podClass(r.size))}-unknown`, r.size[0], r.size[1])) { putOrMaster(r.id, `pod-${layerClass(podClass(r.size))}-unknown`, r.size[0], r.size[1]); break; } { const composed = podComposed(r.size); put(r.id, r.size[0], r.size[1], "the pod renderer's masters", () => podPicture(r.species, r.state, r.size, env), composed ? { status: podStatus(layerClass(podClass(r.size))) } : {}); break; }
      case "rackpod": {   // the Home rack pod: the signed 24×32 layers recoloured by the species' pair (home.json regions.rackPod.layers); an empty picture until the base layers are placed
        const P = SPECS.home.regions.rackPod; if (!r.size || r.size[0] !== P.size[0] || r.size[1] !== P.size[1]) throw new Error(`rackpod ${r.id}: size ${r.size} is not the spec's ${P.size}`); const L = P.layers, patterns = SPECS.pods.podLayers.patterns, frame = r.species ? env.frameOf(r.species) : null, placed = rackLayersPlaced(L), pid = rackPatternId(frame, L, patterns);
        put(r.id, P.size[0], P.size[1], "the rack pod's layers (the home hand masters)", () => (placed ? rackPodFromLayers(frame, L, SPECS.pods.podLayers.pigmentChips, patterns, P.size) : new PB(P.size[0], P.size[1])), placed ? { status: leastFinal([...rackBase(L), ...rackCrownIds(frame, L), ...(pid ? [pid] : [])]) } : {}); break;
      }
      case "podpart": {   // a piece of a pod from its signed layers at their own size (the opened pod's bowl and cap, pod-opened-*), recoloured by the species' pair, never scaled (T-20261016-222)
        const frame = r.species ? env.frameOf(r.species) : null, pair = frame ? frame.pod.colourPair.map((c) => c.hex) : UNKNOWN_PAIR();
        put(r.id, r.size[0], r.size[1], "the opened pod's layers", () => (layersPlaced(r.cls) ? podFromLayers(r.cls, pair, frame?.pod.shellPattern, SPECS.pods.podLayers.patterns, false, frame?.taxonomy?.clan ?? null) : new PB(r.size[0], r.size[1])), layersPlaced(r.cls) ? { status: podStatus(r.cls) } : {}); break;
      }
      case "podside": {   // the pod beside the nest in the inside view: the renderer's collection pod (88 x 112) reduced once to 0.8x (70 x 90), the same Lanczos reduction as podicon, scale only
        const frame = r.species ? env.frameOf(r.species) : null, pair = frame ? frame.pod.colourPair.map((c) => c.hex) : UNKNOWN_PAIR(), [w, h] = r.size;
        const unknown = !r.species && r.state === "sealed" && masterAt("pod-collection-unknown", 88, 112);   // the unknown pod is the signed master itself, as the full-size pod is
        put(r.id, w, h, "the collection pod's layers", () => { if (!unknown && !layersPlaced("collection")) return new PB(w, h); const big = unknown ? assetOf("pod-collection-unknown") : podFromLayers("collection", pair, frame?.pod.shellPattern, SPECS.pods.podLayers.patterns, r.state === "sealed", frame?.taxonomy?.clan ?? null), px = fitDown(big.rgba(), big.w, big.h, w, h); return { w, h, rgba: () => px }; }); break;
      }
      case "relit": {   // a figure lit to the capsule's roof lamp, with its shadow and the moss blades in front of its feet, one picture (relight.mjs), made in the logic process; parts: [{ id, over?: [id] }], bg: { id, at: [x, y] } or null
        const ok = r.parts.every((p) => isFilled(p.id) || hasAsset(p.id));
        registerAsset({ id: r.id, w: r.area[0], h: r.area[1], status: "derived", until: null, build: () => { let data = null; return { w: r.area[0], h: r.area[1], rgba: () => { if (data) return data;
          if (!ok) return (data = new Uint8ClampedArray(r.area[0] * r.area[1] * 4));
          const src = (id) => { const a = assetOf(id); return { rgba: a.rgba(), w: a.w, h: a.h }; };
          data = relit({ parts: r.parts.map((p) => ({ ...src(p.id), over: (p.over ?? []).filter((o) => isFilled(o) || hasAsset(o)).map((o) => src(o).rgba) })), scale: r.scale ?? 1, figH: r.figH ?? 0, sink: r.sink ?? 0, inset: r.inset ?? 12, area: r.area, anchor: r.anchor, bg: r.bg && (isFilled(r.bg.id) || hasAsset(r.bg.id)) ? { ...src(r.bg.id), x: r.bg.at[0], y: r.bg.at[1] } : null }); return data; } }; } });
        break;
      }
      case "place": putOrMaster(r.id, `place-${r.place}-${r.size || 16}x${r.size || 16}`, r.size || 16, r.size || 16, "the place picture set", () => placePB(r.place, r.size || 16), STAND_IN); break;
      case "slot": {   // a master at exactly this size takes the id; otherwise the id is an empty slot, waiting
        if (registerStepSlot(r, SPECS.rooms)) break;   // a room picture at a step of the day curve (room-steps.mjs): derived from the two paintings the step mixes
        const m =assetEntry(r.master), e = assetEntry(r.id);
        if (m && m.file && m.status !== "empty" && m.w === r.size[0] && m.h === r.size[1]) { if (!e || e.status === "empty") placeMaster({ id: r.id, w: m.w, h: m.h, file: m.file, hash: m.hash, signed: m.signed, slice: m.slice, tile: m.tile, status: m.status }, assetOf(r.master)); }
        else registerSlot({ id: r.id, w: r.size[0], h: r.size[1], until: r.until });
        break;
      }
      case "hatch": putOrMaster(r.id, `ring-hatch-${r.size[0]}x${r.size[1]}`, r.size[0], r.size[1], "the pod list master", () => hatchPB(r.size[0]), STAND_IN); break;
      case "emblem": putOrMaster(r.id, `rail-emblem-${r.chapter}-${r.state || "unread"}-24x24`, 24, 24, "the chapter rail master", () => emblemArt(r.chapter, 24), STAND_IN); break;
      case "star": putOrMaster(r.id, "glint-star-12x12", 12, 12, "the glint master", starPB, STAND_IN); break;
      case "stampplate": put(r.id, r.size, r.size, "the stamp label's plate (the stampCase look)", () => labelPlate(r.size, RGB[C.bone], RGB[C.hairline], r.k)); break;   // the plate of the 120 label, dimmed by K × WARM with its hairline edge (stamplook.mjs)
      case "stamp": put(r.id, r.size, r.size, "the stamp's label art", () => { const fr = env.frameOf(r.species), g = r.bud ? env.budGenome() : r.mibi != null ? env.mibiGenome(r.mibi) : (() => { const p = env.podById(r.pod); return r.choices ? env.founderGenome(p, r.choices) : p.genome; })(); const built = stampPicture(fr, g, r.read), pic0 = built.build(), pic = r.quiet ? clearMargin(pic0, built.cell) : pic0; return r.k ? dimPicture(pic, r.k) : pic; }); break;   // with a k the stamp is dimmed in linear light when it is rasterised (stamplook.mjs)
      case "founder": { const painted = placedPic(coatMaster(`mibi-adult-${r.species}-${r.size[0]}x${r.size[1]}`, r.species, r.coat), r.size[0], r.size[1]) ?? paintedFallback(r.species, "adult", r.size[0], r.size[1]);   // Create's founder: the species' painted adult, one flat picture, never the rig render (a nearer size reduced when none at this size)
        put(r.id, r.size[0], r.size[1], "the founder's painting (the species' painted adult; the calm unknown where a chapter is unread: unknown.mjs)", () => { const p = env.podById(r.pod), fr = env.frameOf(r.species), g = env.founderGenome(p, r.choices || {}); return founderArt(fr, g, r.read, r.size[0], r.size[1], painted, !!r.whole); }, { status: "master" }); break; }   // the signed treatment (ghost, veil) on the painted layer, clear on the art layer
      case "crop": {   // a window of a placed master, 1:1 (never scaled): the master's pixels at `at`, `size` wide and high, transparent where the window passes the master's edge; a master not placed leaves the labelled stand-in
        registerStepSlot({ id: r.master, size: r.of, until: r.until }, SPECS.rooms);   // a master at a step of the day curve is derived from the two paintings it mixes, as the room's own pictures are
        const m = masterAt(r.master, r.of[0], r.of[1]) ?? derivedAt(r.master, r.of[0], r.of[1]), [w, h] = r.size, [x0, y0] = r.at; if (hasAsset(r.id)) break;
        if (!m) { put(r.id, w, h, r.until, () => { const pb = new PB(w, h); pb.rect(0, 0, w, h, C.stone); return pb; }); break; }
        registerAsset({ id: r.id, w, h, status: "derived", until: null, build: () => { let data = null; return { w, h, rgba: () => { if (data) return data; const s = assetOf(r.master).rgba(), W = r.of[0], H = r.of[1]; data = new Uint8ClampedArray(w * h * 4);
          for (let y = 0; y < h; y++) { const sy = y0 + y; if (sy < 0 || sy >= H) continue; for (let x = 0; x < w; x++) { const sx = x0 + x; if (sx < 0 || sx >= W) continue; data.set(s.subarray((sy * W + sx) * 4, (sy * W + sx) * 4 + 4), (y * w + x) * 4); } } return data; } }; } });
        break;
      }
      case "specimen": {   // the Library module's specimen (build spec 4.2): the generator's painted RGB picture of the species' found looks and its three brighter levels, made in the logic process once (specimen-cache.mjs) and named by their ids; every level is an opaque picture of the window's size, painted art, never snapped to the palette
        const [w, h] = r.size, frame = env.frameOf(r.species);
        r.levels.forEach((id, k) => { if (!hasAsset(id)) registerAsset({ id, w, h, status: "derived", until: null, build: () => { let data = null; return { w, h, rgba: () => data ?? (data = specimenFor(frame, r.found, r.species, r.shut).levels[k]) }; } }); });
        break;
      }
      case "ph": put(r.id, r.size[0], r.size[1], r.until, () => { const pb = new PB(r.size[0], r.size[1]), [w, h] = r.size; const edge = r.hollow ? C.stone : C.mist; if (!r.hollow) pb.rect(0, 0, w, h, C.stone); pb.rect(0, 0, w, 1, edge); pb.rect(0, h - 1, w, 1, edge); pb.rect(0, 0, 1, h, edge); pb.rect(w - 1, 0, 1, h, edge); return pb; }); break;   // the PH look: a stone plate with a 1 px mist edge inside, or a 1 px stone edge with no fill
      case "portrait": {   // the sitting's portrait at 40×30, derived on the Station (derive.mjs): an empty slot until its source arrives, then filled (assets.mjs: a stand-in fills an empty slot); the status is "derived", never in the placeholder register
        if (r.size && r.size[0] === 528 && r.size[1] === 392) {   // the opening itself, 1:1 (the Sitting's portrait state): from the kept source, else an empty slot
          const o = portraitOpening(r.digest);
          if (!o) registerSlot({ id: r.id, w: 528, h: 392, until: "the sitting's portrait (its opening, kept on the Station while it is held)" }); else registerAsset({ id: r.id, w: 528, h: 392, status: "derived", build: () => o });
          break;
        }
        const src = portraitSource(r.digest);
        if (!src) registerSlot({ id: r.id, w: 40, h: 30, until: "the sitting's portrait (derived on the Station from its opening)" }); else registerAsset({ id: r.id, w: 40, h: 30, status: "derived", build: () => src });
        break;
      }
      case "mibi": { if (r.looks) { registerLayered(r); break; }
        const [pw, ph] = r.size;   // a young's marking with no small file: her 304 master reduced (layered-stand.mjs youngSmallId)
        if (r.stage === "juvenile" && youngMarkedReduced(r.species, r.coat, pw, ph)) {
          const day = youngSmallId(r.species, r.coat, pw, ph), light = r.light ?? "day";
          const build = () => (light === "day" ? assetOf(day) : grade(assetOf(day), light));
          if (!hasAsset(r.id)) registerAsset({ ...assetEntry(day), id: r.id, build });
          break;
        }
        if (r.factor && r.master) {   // a factor view (the mibi collection): the species' signed 304 x 312 stand reduced by one factor (layered-stand.mjs factorPicture), derived from signed pixels; a light grades it as it grades a master
          const day = r.id.replace(/:(dawn|dusk|night|@L\d\d|@\d{4})$/, ""); if (!hasAsset(day)) { const [w, h] = r.size; registerAsset({ id: day, w, h, status: "derived", until: null, build: () => factorPicture(assetOf(r.master), r.factor, r.size, day) }); }
          if (r.id !== day && !hasAsset(r.id)) registerAsset({ id: r.id, w: r.size[0], h: r.size[1], status: "derived", until: null, build: () => grade(assetOf(day), r.light ?? "day") });
          break; } const [w, h] = r.size, young = r.stage === "juvenile", mm = coatMaster(`mibi-${young ? "juvenile" : "adult"}-${r.species}-${w}x${h}`, r.species, r.coat); putOrMaster(r.id, mm, w, h, young ? "the juvenile stand-in at this size (art director), then the painted mibi" : "the adult's signed stand at this size (the adult plan); an adult without one is asked as its species' juvenile stand (stands.mjs, station-layouts.md Composed states rule 5)", () => { const f = paintedFallback(r.species, r.stage, w, h, r.light ?? "day"); return { w, h, rgba: f.rgba }; }, { status: "derived" }, gradedOf(mm, r.light ?? "day")); break; }   // the adult hook: an adult or elder takes mibi-adult-SXX-WxH when placed; else the view has asked for mibi-juvenile-SXX at the place's size (stands.mjs); else the kind's nearest larger signed stand, reduced (never the rig)
      case "mibiv": {   // a mibi in a state the collection marks on the figure (dark, cold, outline: layered-stand.mjs variantPixels), made from its picture's pixels once
        registerPictures([r.base], env); if (hasAsset(r.id)) break; const b = assetOf(r.base.id); if (!b) break; const st = assetEntry(r.base.id)?.status === "placeholder" ? "placeholder" : "derived";
        registerAsset({ id: r.id, w: b.w, h: b.h, status: st, until: st === "placeholder" ? LAYER_UNTIL : null, build: () => { let px = null; return { w: b.w, h: b.h, rgba: () => px ?? (px = variantPixels(assetOf(r.base.id).rgba(), b.w, b.h, r.variant, (n) => RGB[C[n]])) }; } });
        break; }
      case "dim": {   // a room's house tile not bought: its placed tile darkened x 0.55 (the collection v2 design, G1), made from the tile's pixels once; an empty slot until the tile is placed
        if (hasAsset(r.id)) break; const b = hasAsset(r.master) ? assetOf(r.master) : null; if (!b) { registerSlot({ id: r.id, w: r.size[0], h: r.size[1], until: "the house tile (placed with the rooms)" }); break; }
        registerAsset({ id: r.id, w: b.w, h: b.h, status: "derived", until: null, build: () => { let px = null; return { w: b.w, h: b.h, rgba: () => px ?? (px = variantPixels(assetOf(r.master).rgba(), b.w, b.h, "dark", (n) => RGB[C[n]])) }; } });
        break; }
      case "curl": {   // a sleeper's curl at the stand's scale: a layered species' composed curl pose, else the 304 curl master reduced by the standing figure's factor, with its own shadow (layered-stand.mjs curlPicture), composed once here; a light grades it as it grades a stand
        const lay = r.looks && layeredStand(r.species, r.stage, [304, 312], r.view, "curl"), src = lay ? curlOfStand(lay, r.looks) : assetOf(r.master), pic = curlPicture(src, r.species, r.stage, r.factor, r.view, lay ? `${standVariant(lay, r.looks).key}|${r.stage}` : r.master);
        if (!hasAsset(r.day)) registerAsset({ id: r.day, w: pic.w, h: pic.h, status: "derived", until: null, build: () => pic });
        if (r.id !== r.day && !hasAsset(r.id)) registerAsset({ id: r.id, w: pic.w, h: pic.h, status: "derived", until: null, build: () => grade(assetOf(r.day), r.light ?? "day") });
        break;
      }
      case "moving": registerMoving(r.id, movingSource(env)); break;   // a moving set's atlas: composed from its placed masters or its stand-ins
      case "icon": put(r.id, r.px, r.px, "the icon set", () => ICON[r.name](r.px)); break;
      case "librarycell": {   // a Level 1 cell's picture (library.json l1.cell.picture): the specimen generator's cell harness (specimen.mjs renderCell), the found specimen or the met pencil study on its cell's flat ground; made once in the logic process, its time printed
        const [w, h] = r.size; if (hasAsset(r.id)) break;
        registerAsset({ id: r.id, w, h, status: "derived", until: null, build: () => ({ w, h, rgba: () => cellPixels(r, env) }) });
        break;
      }
      case "kindface": {   // a kind's face on the crate's What you learned page, no mibi of it needed: its signed 40 x 40 face, placed 1:1
        // (a kind with no baked face, the Untuva and the Azkon: cut from its painted stand through the art desk's window, as the Library's;
        // a kind with no painted coat: no picture)
        const coat = PAINTED_COAT[r.species], src = `mibi-face-${r.species}-${coat}-40x40`, art = `mibi-adult-${r.species}-304x312`;
        const spec = SPECS.library?.faces, window = coat && spec?.windows?.crop?.[r.species] ? windowOf(r.species, "adult", spec, null, null, true) : null;
        if (coat && masterAt(src, 40, 40)) putOrMaster(r.id, src, 40, 40, "the kind's signed face", () => new PB(40, 40));
        else if (window && placedAt(art, 304, 312)) {
          const rq = { species: r.species, stage: "adult", size: 40, window }, face = () => facePicture({ ...rq, art: assetOf(art).rgba() }, spec, rgbOf).rgba;
          registerAsset({ id: r.id, ...FACE_40, status: "derived", until: null, build: () => { let data = null; return { ...FACE_40, rgba: () => data ??= face() }; } });
        }
        break;
      }
      case "casepic": {   // a cassette's signed cut-out (its rare one too) reduced once (Lanczos) to fit `size`: the crate's lifted one
        const [wide, high] = r.size, src = masterAt(r.master, 861, 1329);
        const cut = () => pictureOf([wide, high], fitDown(assetOf(r.master).rgba(), src.w, src.h, wide, high));
        put(r.id, wide, high, "the cassette's cut-out master", () => (src ? cut() : new PB(wide, high)));
        break;
      }
      case "landmark": {   // a landmark's signed piece (ui/assets/land/landmarks/<file>.png) at its own size, or at `scale` of it (crate.mjs landmarkRow): the What you learned page. LandPending until the file is in
        const mark = landMark(r.file), k = r.scale ?? 1;   // a scale below 1: Lanczos
        const w = Math.round(mark.width * k), h = Math.round(mark.height * k);
        const rgba = () => (k < 1 ? resample(mark.rgba, mark.width, mark.height, w, h) : mark.rgba);
        put(r.id, w, h, null, () => pictureOf([w, h], rgba()), { status: "derived" });
        break;
      }
      case "face": {   // a mibi's face for the Library (library.json faces, face-pictures.mjs): from its layered stand through the species' face window, at its size, on libGround; a labelled stand-in where the species has none; its time printed
        // the id names the mibi and the size, not the stage (the art director, F4): a face drawn at another stage than its entry's (a mibi with no portrait that grew) is a new picture, and the old one goes from the face
        const [w, h] = r.size; const fcoat = (coatOf(r.species, r.looks) ?? "").split("+")[0], fkey = r.stage + (fcoat ? "|" + fcoat : ""); if (hasAsset(r.id) && FACE_STAGE.get(r.id) === fkey) break; if (hasAsset(r.id)) { dropAsset(r.id); DROPPED.push(r.id); } FACE_STAGE.set(r.id, fkey); const spec = SPECS.library.faces, rgb = (n) => RGB[C[n]];
        const fstage = r.stage === "elder" ? "adult" : r.stage, mid = `mibi-${fstage === "juvenile" ? "juvenile" : "adult"}-${r.species}-304x312`, aid = `mibi-adult-${r.species}-304x312`;
        const layered = !!spec.windows?.[r.species]?.[fstage] && !!layeredStand(r.species, r.stage, [304, 312], "default");
        const painted = !layered && !!spec.windows?.crop?.[r.species] && placedAt(mid, 304, 312) && placedAt(aid, 304, 312);   // release 21d: every face is cut from the kind's painted stand through the art desk's window
        const bakedId = [w <= 40 ? 40 : 64].map((s) => `mibi-face-${r.species}-${fcoat || PAINTED_COAT[r.species] || "between-dark"}-${s}x${s}`)[0], baked = placedAt(bakedId, bakedId.endsWith("40x40") ? 40 : 64, bakedId.endsWith("40x40") ? 40 : 64);   // the desk's baked face in the coat (release 21h2): 40 x 40 at 40 and below, 64 x 64 above (a size between is reduced from the 64)
        const stand = layered || painted || baked;
        registerAsset({ id: r.id, w, h, status: stand ? "derived" : "stand-in", until: stand ? null : "the kind's painted stand and the art desk's face window", build: () => { let data = null; return { w, h, rgba: () => { if (data) return data;
          const rq = { species: r.species, stage: r.stage, looks: r.looks, size: w, faded: !!r.faded, round: !!r.round };
          if (baked) { const fa = assetOf(bakedId); rq.faceArt = { w: fa.w, h: fa.h, rgba: fa.rgba() }; }
          else if (painted) { const pm = assetOf(mid), pa = assetOf(aid), px = (p) => ({ w: p.w, h: p.h, rgba: p.rgba() }); rq.art = (fcoat ? assetOf(coatMaster(mid, r.species, fcoat)) : pm).rgba(); /* the mibi's coat: the window below is the painted stand's, the recolour leaves the alpha alone */ rq.window = windowOf(r.species, fstage, spec, px(pa), px(pm), adultFacing(r.species) === youngFacing(r.species)); }
          const p = facePicture(rq, spec, rgb); console.log(`# face ${r.id}: rendered in ${p.ms.toFixed(0)} ms${p.standIn ? " (the stand-in)" : ""}`); return (data = p.rgba); } }; } });
        break;
      }
      case "scalebar": {   // a hatch-card scale bar's track (scale-bar.mjs): the trait's two colours along it, dimmed; made once by id
        const [width, height] = r.size, ground = RGB[C[r.ground]];
        const build = () => scaleBarPicture({ size: r.size, radius: r.radius, from: r.from, to: r.to, dim: r.dim, ground });
        put(r.id, width, height, null, build, { status: "derived" });
        break;
      }
      case "lineagefar": case "lineagemini": {   // Level 3's pictures (lineage-pictures.mjs: the whole lineage at FAR, and the same drawing reduced for CLOSE's inset): made once by id (the digest of what they draw) when the face first
        // needs their pixels, in the logic process; the FAR picture on the ground master's own pixels for its rect (flat libGround until it is placed); its time printed
        const [w, h] = r.size; if (hasAsset(r.id)) break; const old = LINEAGE_IDS[r.kind]; if (old && old !== r.id) { dropAsset(old); DROPPED.push(old); } LINEAGE_IDS[r.kind] = r.id; const rgb = (n) => RGB[C[n]];
        registerAsset({ id: r.id, w, h, status: "derived", until: null, build: () => { let data = null; return { w, h, rgba: () => { if (data) return data;
          const p = r.kind === "lineagefar" ? farPicture(r.input, SPECS.library, { rgb, ground: sheetGround() }) : miniPicture(r.input, SPECS.library, { rgb }); console.log(`# lineage ${r.id}: rendered in ${p.ms.toFixed(1)} ms`); return (data = p.rgba); } }; } });
        break;
      }
      case "mappane": {
        // the map room's pane (map-pane.mjs): the Companion's own map drawer on the docked save, made once for an id (the digest of what it
        // draws); its time printed. r.input: { files, made, room } as map-pane.mjs makes them. The face repaints a picture only when
        // the slot under
        // it changes, and a dropped picture's slot is the next one's: so the picture shown before this one stays a scene longer, and
        // only the one
        // before that goes (a new pane never lands in the slot of the one it replaces).
        const [width, height] = r.size;
        const at = MAPPANE_SHOWN.indexOf(r.id);
        if (at >= 0) MAPPANE_SHOWN.splice(at, 1);
        MAPPANE_SHOWN.push(r.id);
        while (MAPPANE_SHOWN.length > 2) { const old = MAPPANE_SHOWN.shift(); dropAsset(old); DROPPED.push(old); }
        if (hasAsset(r.id)) break;
        const build = () => {
          const pane = map_pane_picture(r.input.files, r.input.made, r.input.room);
          console.log(`# map pane ${r.id}: rendered in ${pane.ms.toFixed(1)} ms`);
          return pane;
        };
        put(r.id, width, height, null, build, { status: "derived" });
        break;
      }
      case "landview": {   // your land (land-picture.mjs): the seed's patch with the tucked-away mibis' Companion frames on it, made once for an id (the digest of what it draws); a new one supersedes the one before the last, as the map pane
        const [width, height] = r.size, at = LANDVIEW_SHOWN.indexOf(r.id);
        if (at >= 0) LANDVIEW_SHOWN.splice(at, 1);
        LANDVIEW_SHOWN.push(r.id);
        while (LANDVIEW_SHOWN.length > 2) { const old = LANDVIEW_SHOWN.shift(); dropAsset(old); DROPPED.push(old); }
        if (hasAsset(r.id)) break;
        put(r.id, width, height, null, () => {
          const t0 = performance.now(), hands = { placeOf: landPlace, pixelsOf: assetOf, otherOf: (id) => landPatch(id), markOf: landMark };
          const made = landPicture(r, landPatch(r.patch), landCreatures(), hands);
          console.log(`# land ${r.id}: rendered in ${(performance.now() - t0).toFixed(1)} ms (${r.figures.length} figures)`);
          return made;
        }, { status: "derived" });
        break;
      }
      case "pagestage": case "pagescale": case "pageboard": case "nursery": case "podpage": case "cassettepage": case "pairing":
      case "traitshape": case "readdisc": {
        supersedePage(r);
        registerReading(r, env);
      } break;
      // the composed pictures of reading-pictures.mjs
      default: throw new Error("unknown picture kind " + r.kind);
    }
  }
}
// The Library's page for a kind is one picture, asked again for each place of the ring, so a kind's page costs two pictures, not a row's worth: the one on the screen and the one before it. The one two back goes (its entry
// and the face's): the face hands a dropped slot to the next picture at once, and a picture that lands in the slot the screen is showing is not repainted.
function supersedePage(r) {
  if (!r.page || hasAsset(r.id)) return;
  const [shown, before] = LINEAGE_IDS.page ?? []; if (before) { dropAsset(before); DROPPED.push(before); } LINEAGE_IDS.page = [r.id, shown];
}
// ---- the Library's cell pictures made off the open path (the Library 2 gate's F5) ----
// A Level 1 cell picture takes from 40 ms to over a second here (3 to 4 times that on a Pi 4), and the logic thread answers nothing while one is made. So the props name only pictures that are made (libraryMade):
// a cell not yet made draws its quiet ground; the builder hands the rest to wantLibrary, and the host makes one at a time (warmLibraryNext) after a frame is out and never in a hold; the next props name it, and the face swaps it in.
const CELLS = new Map();   // a Level 1 cell picture's pixels by id, once made
const WARM = [], ASKED = new Map();   // the requests waiting to be made, in the order asked, and when each was asked
const sheetGround = () => (masterAt("library-ground-1024x522", 1024, 522) ? { w: 1024, h: 522, rgba: assetOf("library-ground-1024x522").rgba() } : null);   // the ground master's pixels, or null while it is not placed (flat libGround)
function cellPixels(r, env, say = (s) => console.log(s)) {
  const have = CELLS.get(r.id); if (have) return have;
  const frame = env.frameOf(r.species), fr = r.shut?.length ? { ...frame, chapters: frame.chapters.map((ch) => ({ ...ch, sealed: r.shut.includes(ch.id) })) } : frame;
  const p = renderCell(fr, { [r.species]: r.found ?? {} }, { pencil: r.status === "met", ground: RGB[C[r.ground]], gen: r.gen ?? null }); say(`# library cell ${r.id}: ${r.status}, rendered in ${p.ms.toFixed(0)} ms (${r.size[0]} x ${r.size[1]})`);
  CELLS.set(r.id, p.rgba); return p.rgba;
}
// Whether a Library cell picture is made.
export const libraryMade = (id) => CELLS.has(id);
// Ask for pictures to be made off the open path: each request not made and not waiting joins the queue.
export function wantLibrary(reqs) {
  for (const r of reqs) {
    if (libraryMade(r.id) || WARM.some((q) => q.id === r.id)) continue;
    WARM.push(r); ASKED.set(r.id, performance.now());
  }
}
export const libraryWaiting = () => WARM.map((r) => r.id);
// Make the next waiting picture, in the order asked: { id, kind, ms (to make it), waited (since it was asked) }, or null when none waits.
export function warmLibraryNext(env, say = (s) => console.log(s)) {
  if (!WARM.length) return null;
  const r = WARM.shift(), t0 = performance.now();
  cellPixels(r, env, say);
  const at = ASKED.get(r.id) ?? t0; ASKED.delete(r.id);
  return { id: r.id, kind: r.kind, ms: performance.now() - t0, waited: performance.now() - at };
}
export const clearLibraryCells = () => { CELLS.clear(); WARM.length = 0; ASKED.clear(); };

// The material icons the text runs draw (16 px).
// 14 and 15 px: the mibi collection's card lines; the clash line's ✕ is the master icon-cross-16 (painted), not the stand-in sprite
export const iconRequests = () => [...["energy", "data", "essence", "cross"].flatMap((name) => [14, 15,
  16].map((px) => ({ kind: "icon", id: `icon:${name}:${px}`, name, px }))),
  { kind: "slot", id: "icon-cross-16", master: "icon-cross-16", size: [16, 16], until: "the cross icon master (the clash line's ✕)" }];
