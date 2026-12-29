// The pictures of a trait's scale ends and a set's cards (station-build-2; AD route fb2167): CROPS of the signed S01 coat and marking masters, nothing painted, nothing drawn by code. Each entry names the
// signed master it is cut from (ui/assets/masters/provenance.json: the coat recolour R21-COAT-V8 and the game art hand-off, both signed by the art lead) and the window of that master (x, y, w, h in its 304 x 312
// pixels). A crop is that window reduced once (Lanczos) to the size the shape picture places it at; the file for the art director to sign is the same function's output (tools/cut-trait-crops.mjs).
//   ends  per scale trait: [low, mid, high] = the master of the kind's low end, middle and high end (Tint: redder, between, yellower; Shade: dark, between, light), one square window of the coat
//   cards per set trait: look -> master (Markings: the between-between coat with the look's layout; plain is that coat bare), one wide window of the flank
// The Loika (S01) is below, the seven kinds after her in trait-crops-kinds.mjs.
// A trait or a kind with no entry keeps its empty slots (shape-pictures slotsOf).
import { MORE_CROPS } from "./trait-crops-kinds.mjs";
export const ART = [304, 312];
export const CHIP_WINDOW = [20, 36, 88];   // x, y, side of the square window of a 128 x 160 trait chip (the same as layered-stand CHIP_TILE)
const COAT = (t, s) => `mibi-adult-S01-${t}-${s}-304x312`;
const LAY = (l) => `mibi-adult-S01-between-between-lay-${l}-304x312`;
const EYE = (look) => `roll-S01-eyes-${look}-128x72`;
// A scale whose round portraits are a window of the master, not the whole master: the trait's square window (x, y, side),
// and the ends whose master is mirrored (flip: low, middle, high) so the heads face one way.
// Ears: the upper right of the head (the right-hand ear whole, the near eye, the crown's base); the master without ears faces the other way, so it is mirrored
// Eyes: the whole eye and its whole felt ring (x 26 to 110; the ring is what the three differ by) are inside the window.
// It reaches 6 px above and below the 128 x 72 picture, which the dark disc behind fills.
export const ROUND_WINDOW = {
  ears: { window: [128, 44, 112], flip: [true, false, false] },
  "eye-rings": { window: [26, -6, 84], flip: [false, false, false] },
};
export const CROPS = {
  ...MORE_CROPS,
  S01: {
    ends: {
      "body-hue": { window: [88, 70, 190, 190], masters: [COAT("redder", "between"), COAT("between", "between"), COAT("yellower", "between")] },
      "body-value": { window: [88, 70, 190, 190], masters: ["mibi-adult-S01-304x312", COAT("between", "between"), COAT("between", "light")] },   // the painted stand is the between-dark coat (stands.mjs PAINTED_COAT)
    },
    // her chapter's round portraits (station-match-5; the accepted walk-4-scale): the whole master of the kind at each end and in the middle, in the dark coat of the other trait (the painted stand is between-dark)
    round: {
      "body-hue": ["mibi-adult-S01-redder-dark-304x312", "mibi-adult-S01-304x312", "mibi-adult-S01-yellower-dark-304x312"],
      "body-value": ["mibi-adult-S01-304x312", COAT("between", "between"), COAT("between", "light")],
      // Signature size: the art desk's signed 128 x 160 trait chips (small, the stand, large), the same ones the trait tiles use (layered-stand.mjs chipId)
      "signature-size": ["trait-S01-signature-size-small-128x160", "trait-S01-signature-size-stand-128x160", "trait-S01-signature-size-large-128x160"],
      // Leg length: the signed stand and long chips; the short end has no picture (null), so it shows its word alone
      "leg-length": [null, "trait-S01-leg-length-stand-128x160", "trait-S01-leg-length-long-128x160"],
      // Eyes: the art lead's three signed Face-tab eye pictures (128 x 72): thin rings, between, wide pale rings (see ROUND_WINDOW)
      "eye-rings": [EYE("thin-rings"), EYE("between"), EYE("wide-pale-rings")],
      // Ears (art director signed 12-11): the master without ears is the low end, then the signed middle and larger-ears pictures
      ears: ["mibi-adult-S01-304x312", "mibi-adult-S01-ears-mid-304x312", "mibi-adult-S01-ears-large-304x312"],
    },
    cards: {
      // station-build-3 (AD bus 233353): each look is windowed on its marking, on the back (x 20-190, y 100-215); spotted's master faces the other way, so its window is the right flank (x 150-300, y 150-265)
      markings: { window: [30, 125, 118, 80], windows: { spotted: [150, 160, 140, 80] }, masters: { plain: COAT("between", "between"), spotted: LAY("spots"), saddle: LAY("saddle"), shaded: LAY("gradient"), bands: LAY("bands"), patches: LAY("patches") },
        // her chapter's square cards (station-match-6; the accepted walk-4-set): the same signed masters, a square window of the flank (spotted's faces the other way)
        square: [25, 90, 135, 135], squares: { spotted: [173, 125, 135, 135] },
        // the Library's page for a kind: the six cards are cut at one box of the flank, so they compare like for like; spotted's master faces the other way, so it is mirrored into that box
        kind: { window: [25, 90, 135, 135], flip: ["spotted"] } },
      // the Iris trait (art lead signed 12-11): the near eye, one window for the three looks; honey and copper are recolours of the master's iris ring
      iris: {
        window: [141, 99, 70, 70],
        masters: {
          amber: "mibi-adult-S01-304x312", honey: "mibi-adult-S01-iris-honey-304x312", copper: "mibi-adult-S01-iris-copper-304x312",
        },
        kind: { window: [141, 99, 70, 70], flip: [] },
      },
    },
  },
};
// The Library's page for a kind also shows the art desk's signed 128 x 160 count chips (painted variants of the kind's stand, one a look), each in a square window of the chip.
// A look with no chip has no entry: its card shows no frame.
export const CHIP_CARD_WINDOW = [0, 16, 128, 128];
const countChips = (kind, looks) => Object.fromEntries(looks.map((look) => [look, `trait-${kind}-signature-count-${look}-128x160`]));
const CHIPS = { S01: countChips("S01", ["1", "2", "3", "4", "5"]), S02: countChips("S02", ["4", "5", "6", "7"]), S16: countChips("S16", ["3", "4", "5"]) };
// The art a model has: { ends: [master ids] , window } for a scale, { cards: { look: master id }, window } for a set; null when the kind or trait has none.
export function cropSpecOf(species, model) {
  const k = CROPS[species]; if (!k) return null;
  if (model.shape === "scale") { const e = k.ends[model.id]; return e ? { window: e.window, ends: e.masters } : null; }
  const c = k.cards[model.id]; return c ? { window: c.window, windows: c.windows ?? {}, cards: c.masters } : null;
}
// The picture of a scale's far end, past the kind's high end (the art desk's signed reach chip, 128 x 160), or null
const REACH_CHIPS = { S01: { "signature-size": "trait-S01-signature-size-reach-128x160" } };
export const reachChipOf = (species, traitId) => REACH_CHIPS[species]?.[traitId] ?? null;
// The masters of a scale's round portraits on her chapter: [low, middle, high], or null for a kind or trait with none (a plain disc stands in)
export const roundOf = (species, traitId) => CROPS[species]?.round?.[traitId] ?? null;
// The window of the end's round portrait ({ window, flip }), or null for the whole master
export const roundWindowOf = (species, traitId, end) => {
  const win = CROPS[species]?.round?.[traitId] ? ROUND_WINDOW[traitId] : null;
  return win ? { window: win.window, flip: win.flip[end] } : null;
};
// The same masters only where the trait shows whole coats (the lens halves, "hers alone", the pods strip); null for Ears
export const roundOfCoat = (species, traitId) => (ROUND_WINDOW[traitId] ? null : roundOf(species, traitId));
// Where her chapter's lens looks on the master (x, y in its pixels): the middle of the kind's coat window (the Tint and Shade
// ends, or the Markings' square), so the lens shows a clean stretch of coat on every kind. Null for the Loika, whose lens is
// placed by pods.json (regions.page.scale.dusk and set.lens) except a Markings look with its own square, and for a trait with no crop.
export function lensCentreOf(species, traitId, look = null) {
  const crops = CROPS[species];
  if (!crops) return null;
  const marks = crops.cards?.markings, own = marks?.squares?.[look];
  // a Loika's look with its own square (spotted: her picture faces the other way) is looked at there
  if (species === "S01" && !(traitId === "markings" && own)) return null;
  const square = own ?? marks?.square;
  const window = crops.ends?.[traitId]?.window ?? (traitId === "markings" ? square : null);
  return window ? [window[0] + window[2] / 2, window[1] + window[3] / 2] : null;
}
// A set card's master and square window on her chapter: { master, window }, or null for a kind, trait or look with none
export function squareOf(species, traitId, look) {
  const c = CROPS[species]?.cards?.[traitId], master = c?.masters?.[look]; return c?.square && master ? { master, window: c.squares?.[look] ?? c.square } : null;
}
// A set card of the Library's page for a kind: { master, window, flip } (flip: the master faces the other way and is mirrored),
// or null for a kind, trait or look with none
export function kindCardOf(species, traitId, look) {
  const c = CROPS[species]?.cards?.[traitId], master = c?.masters?.[look];
  if (c?.kind && master) return { master, window: c.kind.window, flip: c.kind.flip.includes(look) };
  const chip = traitId === "signature-count" ? CHIPS[species]?.[look] : null;
  return chip ? { master: chip, window: CHIP_CARD_WINDOW, flip: false } : null;
}
// A window of a master's pixels ({ w, h, rgba }), reduced once to dw x dh with `resample` (layered-stand.mjs); a window past the art is clipped (transparent beyond).
export function cropPixels(src, window, dw, dh, resample) {
  const [x, y, w, h] = window, crop = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < h; j++) { const sy = y + j; if (sy < 0 || sy >= src.h) continue; for (let i = 0; i < w; i++) { const sx = x + i; if (sx < 0 || sx >= src.w) continue; crop.set(src.rgba.subarray((sy * src.w + sx) * 4, (sy * src.w + sx) * 4 + 4), (j * w + i) * 4); } }
  return { w: dw, h: dh, rgba: resample(crop, w, h, dw, dh) };
}
// The window narrowed (centred) to the shape of a dw x dh picture, so the reduction never stretches the art
export function coverWindow(window, dw, dh) {
  const [x, y, w, h] = window, nw = Math.min(w, Math.round((h * dw) / dh)), nh = Math.min(h, Math.round((w * dh) / dw));
  return [x + Math.floor((w - nw) / 2), y + Math.floor((h - nh) / 2), nw, nh];
}
// A stable token of what a model's pictures are cut from (it goes into the picture's id, so a changed crop is another picture)
export const cropKey = (spec) => (spec ? JSON.stringify([spec.window, spec.windows ?? null, spec.ends ?? spec.cards]) : "");
