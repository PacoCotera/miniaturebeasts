// Your land as props (land-build-2c): the Pods page state `land`, the wide page of holds-props.mjs. The stage is the `landview` picture
// (land-picture.mjs) and the foot says "Your land". Every mibi tucked away stands on the seed's patch where land.mjs spotOf puts her, as the
// Companion's idle frame of her kind; her seed picks which idle frame and which way she faces. With nobody there: the bare patch and one line.
// The ring (ui.landRing, a mibi id; the pad moves it, a finger on a mibi puts it there), her label under her feet and the foot's
// words for the ringed one; a place several share shows one figure and a count. ✓ opens the ringed mibi's card (intents/land.mjs).
import * as S from "../state.mjs";
import { fill } from "./words.mjs";
import { yoursLine } from "../age-words.mjs";
import { WORD_SPECIES } from "../../../../src/data/species-words.mjs";
import { landSeed, landPatchOf, spotOf } from "../land.mjs";
import { landPatch, landCreatures } from "../land-files.mjs";
import {
  CREATURE_ROW_FIRST, CREATURE_ROW_FRAMES, CREATURE_GAME_KINDS, CREATURE_IDLE_FRAMES, CREATURE_WALK_FRAMES, creature_row_get,
} from "../../../../src/data/creatures.mjs";
import { SP_LOIKA, SP_TUIKIS, SP_UNTUVA, SP_AZKON, SP_RUPAR } from "../../../../src/data/species.mjs";

// the Companion's kind number of each kind of mibi (src/data/species.mjs)
const KIND = { S01: SP_LOIKA, S03: SP_TUIKIS, S02: SP_UNTUVA, S07: SP_AZKON, S08: SP_RUPAR };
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

// --- the close view (land-follow-1): the same land at CLOSE x, centred on the mibi she follows -----------------------------------------
// pods.follow = { id, x, y (her tile, fractions while she walks), moving, flip, phase (ms, walk and idle frames) } is kept by
// intents/land.mjs followTick; nothing of it is saved. The picture is the patch at a whole-number scale and a window of it (the
// camera) that keeps her near the middle and stops at the patch's edge; the others stand at their places, at the same scale.
const patchPoint = (patch, tx, ty) => [patch.at[0] + (tx + 0.5) * patch.tile, patch.at[1] + (ty + 0.5) * patch.tile];
const clampTo = (value, most) => Math.round(Math.max(0, Math.min(most, value)));

// The animation frame of the one she follows: a walk frame on the way, an idle one (each her own start) at rest.
function frameOf(follow, close, kind, art, gs) {
  const base = creature_row_get(art.rows, kind, CREATURE_ROW_FIRST), idle = (CREATURE_GAME_KINDS >> kind) & 1 ? CREATURE_IDLE_FRAMES : 1;
  const walking = follow.moving && idle > 1 ? CREATURE_WALK_FRAMES : 0;
  if (walking) return base + CREATURE_IDLE_FRAMES + (Math.floor(follow.phase / close.stepMs) % walking);
  return base + (Math.floor(follow.phase / close.idleMs) + ((gs >>> 4) % idle)) % idle;
}

export function closeOf(st, patchId, zone, follow) {
  const patch = landPatch(patchId), scale = zone.close.scale, [width, height] = zone.rect.slice(2), top = zone.at[1];
  const [hx, hy] = patchPoint(patch, follow.x, follow.y), view = [width - zone.at[0], height - top];
  const cam = [clampTo(hx * scale - view[0] / 2, patch.w * scale - view[0]), clampTo(hy * scale - view[1] / 2, patch.h * scale - view[1])];
  const onScreen = (tx, ty) => {
    const [px, py] = patchPoint(patch, tx, ty);
    return [Math.round(zone.at[0] + px * scale - cam[0]), Math.round(top + py * scale - cam[1])];
  };
  const mibis = mibisOf(st, patchId, zone).map((one) => {
    const mine = one.id === follow.id, [tx, ty] = mine ? [follow.x, follow.y] : one.tile.split(",").map(Number), [x, y] = onScreen(tx, ty);
    return { ...one, x, y, mine, tx, ty };
  });
  const first = mibis.find((one) => one.mine);
  if (first) {
    const gs = S.tuckedAway(st).find((one) => one.id === follow.id).gs;
    first.frame = frameOf(follow, zone.close, KIND[first.species], landCreatures(), gs);
    first.flip = follow.flip; first.ground = patch.classes[Math.round(follow.y)]?.[Math.round(follow.x)] ?? first.where;
  }
  return { mibis, cam, scale, first };
}

// Her one line along the foot: name, kind, how long with you, what she is doing and where.
function lineOf(st, one, follow, Sg, now) {
  const mine = S.tuckedAway(st).find((m) => m.id === one.id), kind = WORD_SPECIES[KIND[one.species]], since = yoursLine(mine, now);
  const doing = Sg.doing[follow.moving ? "walk" : "rest"][one.ground] ?? "";
  const article = /^[AEIOU]/.test(kind) ? "an" : "a", span = since ? (since.span ?? Sg.today) : null;
  return fill(span ? Sg.line : Sg.lineBare, { name: S.cap(one.name), kind: article + " " + kind, span, doing });
}

function closeView(view, model, spec, req) {
  const { st, ui } = model, zone = spec.regions.page.land, Sg = spec.strings.nursery.land, texts = [], id = landPatchOf(landSeed(st));
  const follow = ui.follow, { mibis, cam, scale, first } = closeOf(st, id, zone, follow), tag = zone.close, [width, height] = zone.rect.slice(2);
  const inView = (one) => one.x > -tag.touch.w && one.x < width + tag.touch.w && one.y > zone.at[1] && one.y < height + tag.touch.up;
  const shown = mibis.filter(inView);
  const figures = shown.map((one) => ({ id: one.id, frame: one.frame, flip: one.flip, x: one.x, y: one.y }));
  const areaOf = (one) => ({ id: "mibi." + one.id, rect: [one.x - tag.touch.w / 2, one.y - tag.touch.up, tag.touch.w, tag.touch.h] });
  const areas = shown.filter((one) => !one.mine).slice(0, zone.touch.max).map(areaOf);
  const ring = { ...zone.ring, rx: zone.ring.rx * scale, ry: zone.ring.ry * scale, dy: zone.ring.dy * scale };
  const marks = ringAndLabel(first, { ...zone, ring, touch: { ...zone.touch, up: tag.touch.up }, label: { ...zone.label, gap: tag.labelGap } }, texts);
  const pic = { size: [width, height], at: zone.at, ground: zone.ground, patch: id, scale, cam, figures, badges: [], ...marks, plate: tag.line.plate };
  texts.push(wordsAt(lineOf(st, first, follow, Sg, model.now ?? Date.now()), tag.line.x, tag.line.w, tag.line.baseline, tag.line.role));
  const stage = req({ kind: "landview", id: `landview:${id}:${hash(JSON.stringify(pic))}`, ...pic });
  view.page = {
    name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] }, scale: { texts },
  };
  view.line = { ok: fill(Sg.ok, { name: S.cap(first.name) }), back: Sg.crumbClose, subject: " ", need: "" };
  view.top = { readout: { text: Sg.foot, mark: null } };
  view.areas = areas;
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = 0;
  return view;
}

// She is followed only while she is still on the land.
const followed = (model, zone) => {
  const follow = model.ui?.follow;
  return !!follow && mibisOf(model.st, landPatchOf(landSeed(model.st)), zone).some((one) => one.id === follow.id);
};

export function landView(view, model, spec, req) {
  if (followed(model, spec.regions.page.land)) return closeView(view, model, spec, req);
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
