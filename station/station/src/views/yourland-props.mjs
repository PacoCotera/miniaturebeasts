// Your land as props (land-build-2c): the Pods page state `land`, the wide page of holds-props.mjs. The stage is the `landview` picture
// (land-picture.mjs) and the foot says "Your land". Every mibi tucked away stands on the seed's patch where land.mjs spotOf puts her, as the
// Companion's idle frame of her kind; her seed picks which idle frame and which way she faces. With nobody there: the bare patch and one line.
// The ring (ui.landRing, a mibi id; the pad moves it, a finger on a mibi puts it there), her label under her feet and the foot's
// words for the ringed one; a place several share shows one figure and a count. ✓ opens the ringed mibi's card (intents/land.mjs).
import * as S from "../state.mjs";
import { fill } from "./words.mjs";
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

// Where each mibi on the land stands on the stage, in the order they went in (the earlier ones hold their tiles): one entry a mibi,
// { id, name, species, tile, where (the ground letter), frame, flip, x, y }, feet in stage pixels.
export function mibisOf(st, patchId, spec) {
  const patch = landPatch(patchId), art = landCreatures(), taken = new Set(), [ox, oy] = spec.at, out = [];
  for (const mibi of S.tuckedAway(st)) {
    const species = S.speciesOf(mibi), seed = mibi.gs >>> 0, look = figureOf(art.rows, species, seed), spot = spotOf(patch, species, seed, taken);
    if (!look || !spot) continue;
    taken.add(spot.x + "," + spot.y);
    const feet = (offset, from, tile) => Math.round(offset + from + (tile + 0.5) * patch.tile);
    const where = { tile: spot.x + "," + spot.y, where: spot.c, x: feet(ox, patch.at[0], spot.x), y: feet(oy, patch.at[1], spot.y) };
    out.push({ id: mibi.id, name: mibi.name, species, ...look, ...where });
  }
  return out;
}

// The places they stand: one per tile, { ids (in the order they went in), x, y }, the order the pad walks.
export function standsOf(mibis) {
  const at = new Map();
  for (const mibi of mibis) {
    const stand = at.get(mibi.tile);
    if (stand) stand.ids.push(mibi.id); else at.set(mibi.tile, { ids: [mibi.id], x: mibi.x, y: mibi.y });
  }
  return [...at.values()];
}

// Who is ringed: the one the host holds when she is on the land, else the first.
export const ringedOf = (mibis, ring) => mibis.find((one) => one.id === ring) ?? mibis[0] ?? null;

// The pad moves the ring to the nearest place in the direction of the key (along the key's axis first, the cross way counting double).
export function ringStep(mibis, ring, dir) {
  const here = ringedOf(mibis, ring); if (!here) return null;
  const axis = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir]; if (!axis) return null;
  let best = null, bestScore = Infinity;
  for (const stand of standsOf(mibis)) {
    if (stand.ids.includes(here.id)) continue;
    const dx = stand.x - here.x, dy = stand.y - here.y, along = dx * axis[0] + dy * axis[1], across = Math.abs(dx * axis[1] + dy * axis[0]);
    if (along <= 0) continue;
    const score = along + 2 * across;
    if (score < bestScore) { bestScore = score; best = stand.ids[0]; }
  }
  return best;
}

// A tap on a place rings the next one there when she is ringed already, else the first.
export function ringTap(mibis, ring, id) {
  const stand = standsOf(mibis).find((one) => one.ids.includes(id)); if (!stand) return ring;
  const at = stand.ids.indexOf(ring);
  return at < 0 ? stand.ids[0] : stand.ids[(at + 1) % stand.ids.length];
}

// The ring and the label of the ringed mibi, in picture pixels: the label under her feet (above her head when the
// picture ends), its words in `texts`.
function ringAndLabel(ringed, zone, texts) {
  const { label: tag, touch, ring } = zone, name = S.cap(ringed.name), [width, height] = zone.rect.slice(2);
  const across = tag.pad * 3 + tag.face + name.length * tag.charW, centred = Math.round(ringed.x - across / 2);
  const left = Math.max(tag.edge, Math.min(width - tag.edge - across, centred));
  let top = ringed.y + tag.gap; if (top + tag.h > height - tag.edge) top = ringed.y - touch.up - tag.gap - tag.h;
  const faceTop = top + Math.round((tag.h - tag.face) / 2);
  texts.push(wordsAt(name, left + 2 * tag.pad + tag.face, name.length * tag.charW, top + tag.baseDy, tag.role));
  return {
    ring: { x: ringed.x, y: ringed.y + ring.dy, rx: ring.rx, ry: ring.ry, colour: ring.colour },
    label: {
      plate: { rect: [left, top, across, tag.h], colour: tag.colour, alpha: tag.alpha },
      faceBack: { rect: [left + tag.pad - 2, faceTop - 2, tag.face + 4, tag.face + 4], colour: tag.faceColour, alpha: 255 },
      face: { frame: ringed.frame, flip: ringed.flip, x: left + tag.pad, y: faceTop, side: tag.face },
    },
  };
}

// A centred line of words in a box starting at `left`, `base` pixels down.
const wordsAt = (text, left, width, base, role) => ({ text, x: left, w: width, base, role, align: "c" });

// One figure a place (the ringed one when she stands there), a count badge where several share, a finger's box for each place.
function placesOf(mibis, ringed, zone) {
  const badge = zone.badge, touch = zone.touch, figures = [], badges = [], areas = [];
  for (const stand of standsOf(mibis)) {
    const shownId = ringed && stand.ids.includes(ringed.id) ? ringed.id : stand.ids[0], shown = mibis.find((one) => one.id === shownId);
    figures.push({ id: shown.id, frame: shown.frame, flip: shown.flip, x: stand.x, y: stand.y });
    if (stand.ids.length > 1) {
      badges.push({ ...badge, x: stand.x + badge.dx, y: stand.y + badge.dy, count: stand.ids.length });
    }
    if (areas.length < touch.max) {
      areas.push({ id: "mibi." + stand.ids[0], rect: [stand.x - touch.w / 2, stand.y - touch.up, touch.w, touch.h] });
    }
  }
  return { figures, badges, areas };
}

export function landView(view, model, spec, req) {
  const { st, ui } = model, zone = spec.regions.page.land, Sg = spec.strings.nursery.land, texts = [], id = landPatchOf(landSeed(st));
  const mibis = mibisOf(st, id, zone), none = !mibis.length && !S.tuckedAway(st).length, ringed = ringedOf(mibis, ui?.landRing);
  const { figures, badges, areas } = placesOf(mibis, ringed, zone);
  const marks = ringed ? ringAndLabel(ringed, zone, texts) : { ring: null, label: null };
  const pic = {
    size: zone.rect.slice(2), at: zone.at, ground: zone.ground, patch: id, figures, badges, ...marks,
    plate: none ? zone.empty.plate : null,
  };
  if (none) texts.push(wordsAt(Sg.empty, zone.empty.x, zone.empty.w, zone.empty.baseline, zone.empty.role));
  const stage = req({ kind: "landview", id: `landview:${id}:${hash(JSON.stringify(pic))}`, ...pic });
  const page = { name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] } };
  view.page = { ...page, scale: { texts } };
  const name = ringed ? S.cap(ringed.name) : "";
  const subject = ringed ? fill(Sg.ringed, { name, where: Sg.where[ringed.where] ?? "" }) : Sg.foot;
  view.line = { ok: ringed ? fill(Sg.ok, { name }) : null, back: Sg.crumb, subject, need: "" };
  view.top = { readout: { text: Sg.foot, mark: null } };   // the top bar keeps the Vivarium's title, its readout is "Your land"
  view.areas = areas;
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = 0;
  return view;
}
