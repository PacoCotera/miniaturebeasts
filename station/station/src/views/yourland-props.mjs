// Your land as props (land-build-2c): the Pods page state `land`, the wide page of holds-props.mjs. The stage is the `landview` picture
// (land-picture.mjs) and the foot says "Your land". Every mibi tucked away stands on the seed's patch where land.mjs spotOf puts her, as the
// Companion's idle frame of her kind; her seed picks which idle frame and which way she faces. With nobody there: the bare patch and one line.
// ✓ opens today's list of the mibis on the land (intents/land.mjs); no ring, no label, no touch picking yet.
import * as S from "../state.mjs";
import { landSeed, landPatchOf, spotOf } from "../land.mjs";
import { landPatch, landCreatures } from "../land-files.mjs";
import {
  CREATURE_ROW_FIRST, CREATURE_ROW_FRAMES, CREATURE_GAME_KINDS, CREATURE_IDLE_FRAMES, creature_row_get,
} from "../../../../src/data/creatures.mjs";
import { SP_LOIKA, SP_TUIKIS, SP_UNTUVA, SP_AZKON } from "../../../../src/data/species.mjs";

// the Companion's kind number of each kind of mibi (src/data/species.mjs)
const KIND = { S01: SP_LOIKA, S03: SP_TUIKIS, S02: SP_UNTUVA, S07: SP_AZKON };
const hash = (text) => {
  let sum = 2166136261;
  for (let i = 0; i < text.length; i++) { sum ^= text.charCodeAt(i); sum = Math.imul(sum, 16777619) >>> 0; }
  return sum.toString(16).padStart(8, "0");
};

// Her idle frame and facing, by her seed: the kind's idle frames (the game kinds have four, the others one), and a flip for half of
// them. null when the kind has no frame.
function figureOf(rows, species, gs) {
  const kind = KIND[species], frames = kind == null ? 0 : creature_row_get(rows, kind, CREATURE_ROW_FRAMES);
  if (!frames) return null;
  const idle = (CREATURE_GAME_KINDS >> kind) & 1 ? CREATURE_IDLE_FRAMES : 1;
  return { frame: creature_row_get(rows, kind, CREATURE_ROW_FIRST) + ((gs >>> 4) % idle), flip: ((gs >>> 11) & 1) === 1 };
}

// Where each mibi on the land stands on the stage, in the order they went in (the earlier ones hold their tiles): [{ frame, x, y,
// flip }], feet in stage pixels.
export function figuresOf(st, patchId, spec) {
  const patch = landPatch(patchId), art = landCreatures(), taken = new Set(), [ox, oy] = spec.at, figures = [];
  for (const mibi of S.tuckedAway(st)) {
    const species = S.speciesOf(mibi), seed = mibi.gs >>> 0, look = figureOf(art.rows, species, seed), spot = spotOf(patch, species, seed, taken);
    if (!look || !spot) continue;
    taken.add(spot.x + "," + spot.y);
    const feet = (offset, from, tile) => Math.round(offset + from + (tile + 0.5) * patch.tile);
    figures.push({ ...look, x: feet(ox, patch.at[0], spot.x), y: feet(oy, patch.at[1], spot.y) });
  }
  return figures;
}

export function landView(view, model, spec, req) {
  const { st } = model, zone = spec.regions.page.land, Sg = spec.strings.nursery.land, texts = [], id = landPatchOf(landSeed(st));
  const figures = figuresOf(st, id, zone), none = !figures.length && !S.tuckedAway(st).length;
  const pic = { size: zone.rect.slice(2), at: zone.at, ground: zone.ground, patch: id, figures, plate: none ? zone.empty.plate : null };
  if (none) texts.push({ text: Sg.empty, x: zone.empty.x, w: zone.empty.w, base: zone.empty.baseline, role: zone.empty.role, align: "c" });
  const stage = req({ kind: "landview", id: `landview:${id}:${hash(JSON.stringify(pic))}`, ...pic });
  const page = { name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] } };
  view.page = { ...page, scale: { texts } };
  view.line = { ok: none ? null : Sg.ok, back: Sg.crumb, subject: Sg.foot, need: "" };
  view.top = { readout: { text: Sg.foot, mark: null } };   // the top bar keeps the Vivarium's title, its readout is "Your land"
  view.areas = [];
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = 0;
  return view;
}
