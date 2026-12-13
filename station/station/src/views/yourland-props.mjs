// Your land as props (land-build-2c): the Pods page state `land`, the wide page of holds-props.mjs. The stage is the `landview` picture
// (land-picture.mjs) and the foot says "Your land". Every mibi tucked away stands on the seed's patch where land.mjs spotOf puts her, as the
// Companion's idle frame of her kind; her seed picks which idle frame and which way she faces. With nobody there: the bare patch and one line.
// The ring (ui.landRing, a mibi id; the pad moves it, a finger on a mibi puts it there), her label under her feet and the foot's
// words for the ringed one; a place several share shows one figure and a count. ✓ opens the ringed mibi's card (intents/land.mjs).
import * as S from "../state.mjs";
import { fill } from "./words.mjs";
import { yoursLine } from "../age-words.mjs";
import { WORD_SPECIES } from "../../../../src/data/species-words.mjs";
import {
  landSeed, landPatchOf, spotOf, landWord, patchesOf, patchFor, waitingKind, joinFor, withJoined, kindOfPatch, freePlaces, HOME_PATCHES,
  LANDMARKS, landmarkOf, landmarkWaiting, withLandmark,
} from "../land.mjs";
import { mibiReq, mibiPictureOf, figureOf as roomBoxOf, restOf, hash as seedOf } from "./home-props.mjs";
import { landPatch, landCreatures, landMark } from "../land-files.mjs";
import { landGain } from "../light-grade.mjs";
import { diaryPanel } from "./diary-panel.mjs";
import { wordsAt } from "./land-words.mjs";
import { placeAt, herPoint, figureAt, spreadOthers } from "../land-stand.mjs";
import {
  CREATURE_ROW_FIRST, CREATURE_ROW_FRAMES, CREATURE_GAME_KINDS, CREATURE_IDLE_FRAMES, creature_row_get,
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
// { id, name, species, patch, tile, where (the ground letter), frame, flip, x, y }, feet in stage pixels. Only the mibis whose kind's
// patch is `patchId` (land.mjs patchFor): each patch holds its own tiles.
export function mibisOf(st, patchId, spec) {
  const patch = landPatch(patchId, st), art = landCreatures(), taken = new Set(), [ox, oy] = spec.at, out = [];
  const cell = patchesOf(st).find((one) => one.id === patchId)?.cell ?? [0, 0];
  for (const mibi of S.tuckedAway(st)) {
    const species = S.speciesOf(mibi);
    if (patchFor(st, species) !== patchId) continue;
    const seed = mibi.gs >>> 0, look = figureOf(art.rows, species, seed), spot = spotOf(patch, species, seed, taken);
    if (!look || !spot) continue;
    taken.add(spot.x + "," + spot.y);
    const feet = (offset, from, tile) => Math.round(offset + from + (tile + 0.5) * patch.tile);
    const where = { tile: spot.x + "," + spot.y, where: spot.c, x: feet(ox, patch.at[0], spot.x), y: feet(oy, patch.at[1], spot.y) };
    // where she stands over the whole land as laid out (land-places-1): her patch's place, one patch a step, then her feet on it
    where.gx = where.x + cell[0] * spec.rect[2]; where.gy = where.y + cell[1] * (spec.rect[3] - spec.at[1]);
    out.push({ id: mibi.id, name: mibi.name, species, patch: patchId, ...look, ...where });
  }
  return out;
}

// Every mibi on the land, patch by patch in the order they joined (`pi`: the patch's place in that order), each as mibisOf gives her.
export function landMibis(st, spec) {
  return patchesOf(st).flatMap((one, pi) => mibisOf(st, one.id, spec).map((mibi) => ({ ...mibi, pi })));
}

// A landmark as the picture draws it (land-landmark-1): { file, x, y (the middle of its foot on the stage, the tile's middle as a mibi
// stands on hers), scale (the piece's pixels to the patch's: tile / 48 px of the ground's painting), w, h (its size on the stage) }.
const PIECE_TILE = 48;
export function markFigure(patchId, spec, mark) {
  const patch = landPatch(patchId), [ox, oy] = spec.at, scale = patch.tile / PIECE_TILE, piece = landMark(mark.file);
  const feet = (offset, from, tile) => Math.round(offset + from + (tile + 0.5) * patch.tile);
  return { file: mark.file, x: feet(ox, patch.at[0], mark.tile[0]), y: feet(oy, patch.at[1], mark.tile[1]), scale, w: piece.w * scale, h: piece.h * scale };
}
// The landmark picked on each patch of the land, as the picture draws it.
export const marksOf = (st, spec) => patchesOf(st).flatMap((one) => { const mark = landmarkOf(st, one.id); return mark ? [{ patch: one.id, ...markFigure(one.id, spec, mark) }] : []; });

// The places they stand: one per tile, { ids (in the order they went in), x, y }, the order the pad walks.
export function standsOf(mibis) {
  const at = new Map();
  for (const mibi of mibis) {
    const key = mibi.patch + ":" + mibi.tile, stand = at.get(key);
    if (stand) stand.ids.push(mibi.id);
    else at.set(key, { ids: [mibi.id], x: mibi.x, y: mibi.y, gx: mibi.gx ?? mibi.x, gy: mibi.gy ?? mibi.y });
  }
  return [...at.values()];
}

// The order the keys walk the land: patch by patch, then left to right, back to front, then id.
export const byLand = (one, two) => (one.pi ?? 0) - (two.pi ?? 0) || one.x - two.x || one.y - two.y || one.id - two.id;

// Who is ringed: the one the host holds when she is on the land, else the first.
export const ringedOf = (mibis, ring) => mibis.find((one) => one.id === ring) ?? mibis[0] ?? null;

// The close view's ◀ and ▶: the land patch after patch, each left to right (then back to front, then id); past the last comes the first.
// Every mibi on the land is reached by either key alone.
export function ringAround(mibis, id, dir) {
  const step = { left: -1, right: 1 }[dir]; if (!step) return null;
  const order = [...mibis].sort(byLand);
  const at = order.findIndex((one) => one.id === id);
  if (at < 0 || order.length < 2) return null;
  return order[(at + step + order.length) % order.length].id;
}

// The pad moves the ring to the nearest place in the direction of the key over the land as laid out (gx, gy: across patches too; along
// the key's axis first, the cross way counting double).
export function ringStep(mibis, ring, dir) {
  const here = ringedOf(mibis, ring); if (!here) return null;
  const axis = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir]; if (!axis) return null;
  let best = null, bestScore = Infinity;
  for (const stand of standsOf(mibis)) {
    if (stand.ids.includes(here.id)) continue;
    const dx = stand.gx - (here.gx ?? here.x), dy = stand.gy - (here.gy ?? here.y);
    const along = dx * axis[0] + dy * axis[1], across = Math.abs(dx * axis[1] + dy * axis[0]);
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

// Would a label at (left, top), `across` wide, cover one of the rects [x, y, w, h]?
const covers = (rects, left, top, across, high) =>
  rects.some(([fx, fy, fw, fh]) => left < fx + fw && left + across > fx && top < fy + fh && top + high > fy);

// The nearest clear place for a label `across` wide along the rows `rows` (tops), sliding from `middle` to either side; null if none.
function slideSpot(zone, faces, rows, middle, across) {
  const tag = zone.label, width = zone.rect[2], most = width - tag.edge - across;
  for (let slide = 0; slide <= width; slide += 8) {
    for (const row of rows) for (const side of slide ? [-1, 1] : [1]) {
      const left = Math.max(tag.edge, Math.min(most, middle + side * slide));
      if (row >= zone.at[1] && !covers(faces, left, row, across, tag.h)) return { left, top: row };
    }
  }
  return null;
}

// The label's top in the whole view: under her; above her when the picture ends there or it would cover a rect the one above would not.
function plainTop(faces, { middle, under, over, ends }, across, high) {
  const hidden = covers(faces, middle, under, across, high) && !covers(faces, middle, over, across, high);
  return ends || hidden ? over : under;
}

// Where the label of the ringed mibi goes: its left and top. Under her feet; above her head when the picture ends there or it would cover
// a rect of `fit.avoid`; in the close view (`fit.slide`) it also slides along the row to the nearest clear place, and lies over nobody
// when any place is clear. `fit`: { bottom (the lowest it may reach), gap (feet to label), tall (her height), avoid, slide }.
function labelSpot(ringed, zone, across, fit) {
  const tag = zone.label, [width, height] = zone.rect.slice(2), faces = fit.avoid ?? [];
  const middle = Math.max(tag.edge, Math.min(width - tag.edge - across, Math.round(ringed.x - across / 2)));
  const under = ringed.y + (fit.gap ?? tag.gap), over = ringed.y - (fit.tall ?? zone.touch.up) - tag.gap - tag.h;
  const at = { middle, under, over, ends: under + tag.h > (fit.bottom ?? height) - tag.edge };
  const slid = fit.slide && slideSpot(zone, faces, at.ends ? [over] : [under, over], middle, across);
  return slid || { left: middle, top: fit.slide ? (at.ends ? over : under) : plainTop(faces, at, across, tag.h) };
}

// The ring and the label of the ringed mibi, in picture pixels: the label under her feet (above her head when the picture ends or
// another face would be covered), its words in `texts`; `fit.ring` ({ rx, ry, dy }) scales the ring to her and `fit.slide` sets the
// label as the close view's: her name only, no face.
function ringAndLabel(ringed, zone, texts, fit = {}) {
  const tag = zone.label, ring = fit.ring ?? zone.ring, name = S.cap(ringed.name), words = name.length * tag.charW;
  const across = fit.slide ? tag.pad * 2 + words : tag.pad * 3 + tag.face + words;
  const { left, top } = labelSpot(ringed, zone, across, fit), faceTop = top + Math.round((tag.h - tag.face) / 2);
  texts.push(wordsAt(name, left + (fit.slide ? tag.pad : 2 * tag.pad + tag.face), words, top + tag.baseDy, tag.role));
  const plate = { rect: [left, top, across, tag.h], colour: tag.colour, alpha: tag.alpha };
  return {
    ring: { x: ringed.x, y: ringed.y + ring.dy, rx: ring.rx, ry: ring.ry, colour: zone.ring.colour },
    label: fit.slide ? { plate } : {
      plate,
      faceBack: { rect: [left + tag.pad - 2, faceTop - 2, tag.face + 4, tag.face + 4], colour: tag.faceColour, alpha: 255 },
      face: { frame: ringed.frame, flip: ringed.flip, x: left + tag.pad, y: faceTop, side: tag.face },
    },
  };
}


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

// --- the close view (land-follow-3): the painted place of the ground she stands on, the mibis at room size on its standing band -------
// pods.follow = { id, x, y (her tile, fractions while she walks), moving, flip, phase (ms, the bob), cls (the ground under her), ox, oy
// (the tile her place was entered at), sx (the picture's x there, in pixels), depth (the band's depth there, 0 back to 1 front), off (the
// shift that eases her to a free resting spot), others (where the others settled), ratio (her ink box width over height) } is kept by
// intents/land.mjs followTick; nothing of it is saved. She walks along the band: her x and depth follow where she is from where she
// entered; the others settled round her when the place opened (land-stand.mjs) and do not move, so she passes them.
// The ground under her: the class of the tile.
export const groundAt = (patch, x, y) => patch.classes[Math.round(y)]?.[Math.round(x)] ?? "g";

// Who stands in her place and where: she at her point (hers moves; her rest spot is eased free of the others), the others where they
// settled when the place opened (`follow.others`, settleOthers), so she passes them and they do not move. `first` is her.
export function closeOf(st, patchId, zone, follow, ratio) {
  const patch = landPatch(patchId, st), all = mibisOf(st, patchId, zone), mine = all.find((one) => one.id === follow.id), out = [];
  if (mine) {
    const hers = herPoint(zone, follow, ratio ?? follow.ratio);
    out.push({ ...mine, x: hers.x, y: hers.y, depth: hers.depth, w: hers.w, h: hers.h, mine: true, ground: follow.cls });
  }
  for (const spot of follow.others ?? []) {
    const one = all.find((other) => other.id === spot.id), at = figureAt(zone, follow.cls, spot.x, spot.y, spot.ratio);
    if (one) out.push({ ...one, x: at.x, y: at.y, depth: at.depth, w: at.w, h: at.h, mine: false, ground: follow.cls });
  }
  return { mibis: out, first: out.find((one) => one.mine) ?? null, patch };
}

// Who on the land is asleep by the Station time, the rule rooms use (restOf over everyone tucked away): { <id>: true } for each sleeper.
// The counting of her followed minutes (intents/land.mjs asleepOnLand) and what is drawn read this one answer.
export function asleepIds(st, settings, time, rules) {
  if (!rules || time == null) return {};
  const here = S.tuckedAway(st).map((one) => (
    { id: String(one.id), seed: seedOf(one.id), species: S.speciesOf(one), stage: S.mibiStage(st, one, settings) }));
  const out = {}, rest = restOf(here, time, rules);
  for (const id of Object.keys(rest)) if (rest[id] === "asleep") out[id] = true;
  return out;
}

// The ink box ratio (width over height) of each mibi as the rooms draw her, for the widths that keep figures apart.
export const ratioOf = (st, settings) => (id) => { const [, , across, down] = boxOf(st, settings, id); return across / down; };

// The place just opened at `follow` (enterPlace): she keeps her entry point, the others (same ground, near her, nearest first, at most
// `others`) settle round her, none within the gap of another. follow.others and follow.ratio are kept for as long as the place stays.
export function settleOthers(st, patchId, zone, follow, ratios) {
  const tag = zone.close, near = [];
  follow.ratio = ratios(follow.id);   // hers first: if an other's picture is not loaded (MasterPending) the throw leaves her placed
  for (const one of mibisOf(st, patchId, zone)) {
    if (one.id === follow.id || one.where !== follow.cls) continue;
    const [tx, ty] = one.tile.split(",").map(Number), far = Math.hypot(tx - follow.x, ty - follow.y);
    if (far <= tag.near) near.push({ id: one.id, tx, ty, far, ratio: ratios(one.id) });
  }
  near.sort((a, b) => a.far - b.far || a.id - b.id);
  const at = placeAt(zone, follow, follow.x, follow.y);
  follow.others = spreadOthers(zone, follow, figureAt(zone, follow.cls, at.x, at.y, follow.ratio), near.slice(0, tag.others));
}

// Her one line along the foot: name, kind, how long with you, what she is doing and where.
function lineOf(st, one, follow, Sg, now) {
  const mine = S.tuckedAway(st).find((m) => m.id === one.id), kind = WORD_SPECIES[KIND[one.species]], since = yoursLine(mine, now);
  const pace = follow.moving ? "walk" : "rest", own = one.patch !== landPatchOf(landSeed(st));   // a joined patch: its own ground's word
  const doing = one.asleep ? Sg.asleep : own ? fill(Sg.doingOn[pace], { ground: groundOf(st, Sg, one.patch) }) : Sg.doing[pace][one.ground] ?? "";
  const article = /^[AEIOU]/.test(kind) ? "an" : "a", span = since ? (since.span ?? Sg.today) : null;
  return fill(span ? Sg.line : Sg.lineBare, { name: S.cap(one.name), kind: article + " " + kind, span, doing });
}

// Her line's words: what her watch said while it stands (land-doings-1), else her one line.
const lineWords = (st, one, follow, Sg, now) => (
  follow.said && now < follow.said.until ? follow.said.text : lineOf(st, one, follow, Sg, now));

// The size of a mibi's room picture (home's window): juveniles are smaller.
const roomSizeOf = (st, mibi, settings) => ((mibi.stage ?? S.mibiStage(st, mibi, settings)) === "juvenile" ? [104, 112] : [144, 152]);

// The ink box of one of them as the rooms draw her: her room picture's drawn part [dx, dy, W, H].
function boxOf(st, settings, id, pose = "anchor") {
  const mibi = S.tuckedAway(st).find((one) => one.id === id), size = roomSizeOf(st, mibi, settings);
  return roomBoxOf(st, mibi, size, settings, "home", pose) ?? [0, 0, ...mibiPictureOf(st, mibi, size, settings, "day", "home", pose).size];
}

// One of them as the rooms draw her: her room picture (asked for like any room's) and its ink box.
// A sleeper is her curled picture, the room's own (pose "curl"), at the scale of her standing one.
function roomFigure(m, req, st, id, pose = "anchor") {
  const mibi = S.tuckedAway(st).find((one) => one.id === id);
  const size = roomSizeOf(st, mibi, m.settings);
  return { id: mibiReq(req, st, mibi, size, m.settings, "day", "home", pose), box: boxOf(st, m.settings, id, pose) };
}

// A figure's drawn height by its depth.
const tallOf = (tag, depth) => Math.round(tag.figure.back + (tag.figure.front - tag.figure.back) * depth);

// Her ring (scaled to her width) and her name label: under her feet, over no figure (hers included).
function closeMarks(mibis, her, zone, texts) {
  const tag = zone.close, rx = Math.round(her.w * tag.ring.k), ry = Math.max(3, Math.round(rx * tag.ring.ratio));
  const avoid = mibis.map((one) => [one.x - one.w / 2, one.y - one.h, one.w, one.h]);
  const ring = { rx, ry, dy: tag.ring.dy };
  const fit = { bottom: tag.line.plate.rect[1], gap: tag.ring.dy + ry + 3, tall: Math.round(her.h), avoid, ring, slide: true };
  return ringAndLabel(her, zone, texts, fit);
}

// Her figure of the close view: her picture and where it stands (she bobs a little as she slides, in her standing pose).
function closeFigure(model, req, tag, follow, one) {
  const { asleep } = one;
  const room = roomFigure(model, req, model.st, one.id, asleep ? "curl" : "anchor");
  const swing = Math.abs(Math.sin((follow.phase / tag.bob.ms) * Math.PI));
  const bob = one.mine && follow.moving && !asleep ? Math.round(tag.bob.px * swing) : 0;
  // her curled box is lower than her standing one: the figure is as tall as her standing height scaled the same way
  const stand = tallOf(tag, one.depth), box = boxOf(model.st, model.settings, one.id);
  const tall = asleep ? Math.max(1, Math.round((stand * room.box[3]) / box[3])) : stand;
  return {
    id: room.id, mibi: one.id, box: room.box, x: one.x, y: one.y - bob, height: tall,
    flip: one.mine ? follow.flip : one.flip, wade: follow.cls === "s" && !asleep,
  };
}

// How far the stage is carried left while her diary stands over its right part (intents/land.mjs holdCam), 0 with no diary.
export const camOf = (ui) => (ui.diary ? ui.follow?.cam ?? 0 : 0);

// The rest on your land fills the screen (pods.json land.rest.cover): the scene (the painted place under `at`, everything standing
// on it) is scaled by the one factor that covers the screen's height, centred, the sides cropped evenly; the crop moves towards her
// when her (her point and half her width) would stand nearer a cropped side than the margin, never past the painting's edge.
function restCover(zone, her) {
  const { size: [width, height], margin } = zone.rest.cover, from = [0, zone.at[1], zone.rect[2], zone.rect[3] - zone.at[1]];
  const { x: feet, w: across } = her, factor = height / from[3], room = Math.round(from[2] * factor) - width, point = feet * factor;
  const near = margin + (across / 2) * factor;
  const crop = Math.min(Math.max(room / 2, point - (width - near)), point - near);
  return { cover: { from, cx: Math.round(Math.max(0, Math.min(room, crop))) } };
}

// The rest on your land: the picture asks for the cover (the scene scaled to the screen) and the page says its stage is the whole screen.
const coverForRest = (ui, pic, zone, her) => (
  ui.bare ? Object.assign(pic, restCover(zone, her), { size: zone.rest.cover.size, canvas: pic.size }) : pic);
const fullForRest = (ui) => (ui.bare ? { full: true } : {});

// One of them as the stage shows her with the stage carried `cam` px left.
function carried(one, cam) {
  const moved = { ...one };
  moved.x -= cam;
  return moved;
}

// The others in view a finger can ring: all but her, and with her diary open the ones left of its panel.
const fingersOf = (mibis, zone, diary) => mibis.filter((one) => !one.mine && (!diary || one.x < zone.close.diary.panel.rect[0])).slice(0, zone.touch.max);

// Each one marked with `asleep`: whether the Station time puts her to sleep (the rule rooms use).
function withSleep(model, list) {
  const asleep = asleepIds(model.st, model.settings, model.time, model.restRules);
  return list.map((one) => ({ ...one, asleep: !!asleep[String(one.id)] }));
}

// The line, header, touch areas and rail of the close view.
function closeBars(view, model, spec, mibis, diary) {
  const { st, ui } = model, zone = spec.regions.page.land, Sg = spec.strings.nursery.land, tag = zone.close;
  const areaOf = (one) => ({ id: "mibi." + one.id, rect: [one.x - tag.touch.w / 2, one.y - tag.touch.up, tag.touch.w, tag.touch.h] });
  view.line = diary ? { ...diary.line, back: Sg.diary.backWord } : { ok: Sg.diary.open, back: landWord(st, Sg.crumbClose), subject: " ", need: "" };
  view.top = { readout: { text: "", mark: null } };   // the header itself reads "Following <name>" (host.mjs)
  view.areas = ui.bare ? [] : fingersOf(mibis, zone, diary).map(areaOf);
  if (diary) view.areas.push({ id: "diary", rect: tag.diary.touch.rect, scroll: true, noTap: true });
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = 0;
}

function closeView(view, model, spec, req) {
  const { st, ui } = model, zone = spec.regions.page.land, Sg = spec.strings.nursery.land, texts = [], follow = ui.follow;
  const id = follow.patch ?? landPatchOf(landSeed(st)), cam = camOf(ui);
  const closed = closeOf(st, id, zone, follow), tag = zone.close, [width, height] = zone.rect.slice(2);
  const mibis = withSleep(model, closed.mibis).map((one) => carried(one, cam)), first = mibis.find((one) => one.mine);
  const figures = mibis.map((one) => closeFigure(model, req, tag, follow, one));
  const marks = ui.bare ? { ring: null, label: null } : closeMarks(mibis, first, zone, texts);   // no ring or name at rest
  const pic = {
    size: [width, height], at: zone.at, ground: zone.ground, patch: id, place: follow.cls, figures, badges: [], cam,
    ...marks, ripple: tag.ripple, shadow: tag.shadow, grade: landGain(model.light, tag.grade),
  };
  const mine = S.tuckedAway(st).find((one) => one.id === follow.id), diary = ui.diary ? diaryPanel(model, zone, Sg, mine, texts) : null;
  if (diary) { pic.panel = diary.panel; view.diaryMax = diary.max; }   // her diary stands over the right part, in place of her one line
  else if (!ui.bare) {   // the rest on your land (ui.bare) shows no line
    pic.plate = tag.line.plate;
    const words = lineWords(st, first, follow, Sg, model.now ?? Date.now());
    texts.push(wordsAt(words, tag.line.x, tag.line.w, tag.line.baseline, tag.line.role));
  }
  coverForRest(ui, pic, zone, first);
  const stage = req({ kind: "landview", id: `landview:${id}:${hash(JSON.stringify(pic))}`, ...pic });
  const hints = { chapters: "", look: "" }, rail = { cells: [] };
  const page = { name: "", origin: "", tag: "", stage, wide: true, ...fullForRest(ui), hints, rail };
  view.page = { ...page, scale: { texts } };
  closeBars(view, model, spec, mibis, diary);
  return view;
}

// She is followed only while she is still on the land.
const followed = (model, zone) => {
  const follow = model.ui?.follow;
  return !!follow && landMibis(model.st, zone).some((one) => one.id === follow.id);
};

// The foot's words for the ringed one: where she stands, or that she is asleep.
function ringedWords(model, Sg, ringed) {
  const asleep = asleepIds(model.st, model.settings, model.time, model.restRules)[String(ringed.id)];
  const where = (HOME_PATCHES.includes(ringed.patch) && Sg.whereHome[ringed.where]) || Sg.where[ringed.where] || "";
  return fill(asleep ? Sg.ringedAsleep : Sg.ringed, { name: S.cap(ringed.name), where });
}

// The words of a patch's ground (strings land.ground, one table per patch's kind), and the head: only with two patches or more it
// names the one shown after "Your land" (or the land's name).
const groundOf = (st, Sg, id) => Sg.ground[id] ?? Sg.ground[kindOfPatch(st, id)] ?? "";
const headOf = (st, Sg, id) => landWord(st, patchesOf(st).length > 1 ? fill(Sg.head, { ground: groundOf(st, Sg, id) }) : Sg.foot);

// The species of the kind that is home with no patch of its own yet, the first such kind among those on the land (null: none).
export const waitingOf = (st) => waitingKind(st, S.tuckedAway(st).map((one) => S.speciesOf(one)));

// The whole view's foot: her name and where she stands; after "Not yet" it says a patch waits instead,
// until the ring first moves or a mibi is picked.
function wholeLine(model, Sg, ringed, waits) {
  const st = model.st;
  const name = ringed ? S.cap(ringed.name) : "";
  const own = ringed ? ringedWords(model, Sg, ringed) : landWord(st, Sg.foot);
  const subject = waits && waitingOf(st) ? Sg.waits : own;
  return { ok: ringed ? fill(Sg.ok, { name }) : null, back: landWord(st, Sg.crumb), subject, need: "" };
}

// The ask for a landmark (land-landmark-1, pods.landmark = { patch, at }): the whole view of the joined patch with the ringed landmark drawn
// in place and the card's three lines; the others are not drawn, but a finger on the place where one would stand rings it (areas mark.N).
// `at` is clamped. The land as it would be with the ringed one picked is what the patch shows, so no mibi stands inside it.
const asking = (st, ui) => (ui?.landmark && landmarkWaiting(st) === ui.landmark.patch ? ui.landmark : null);
function landmarkAsk(model, zone, Sg, ask, req) {
  const { st } = model, choices = LANDMARKS[ask.patch], at = Math.min(ask.at ?? 0, choices.length - 1), ringed = choices[at];
  const land = withLandmark(st, ask.patch, ringed);
  const mibis = landMibis(land, zone).filter((one) => one.patch === ask.patch), { figures } = placesOf(mibis, null, zone);
  const marks = choices.map((one) => ({ one, ...markFigure(ask.patch, zone, one) }));
  const tag = zone.offer, words = Sg.landmark, count = choices.length;
  const pic = {
    size: zone.rect.slice(2), at: zone.at, ground: zone.ground, patch: ask.patch, figures, badges: [], ring: null, label: null, plate: tag.landmarkPlate,
    marks: [marks[at]].map(({ file, x, y, scale }) => ({ file, x, y, scale })),
  };
  const texts = cardTexts(zone, [
    fill(words.head, { ground: groundOf(st, Sg, ask.patch) }), fill(words.body, { count: Sg.offer.counts[count] ?? String(count) }),
  ], tag.landmarkBases);
  const stage = req({ kind: "landview", id: `landview:${ask.patch}:${hash(JSON.stringify(pic))}`, ...pic });
  const where = fill(words.where, { name: words.names[ringed.id], place: at + 1, count });
  // a finger's box on each place a landmark would stand: the piece's own, at least the size of a mibi's touch box, round the piece's middle
  const box = zone.touch, areas = marks.map(({ x, y, w, h }, index) => {
    const across = Math.max(Math.round(w), box.w), down = Math.max(Math.round(h), box.h);
    return { id: "mark." + index, rect: [Math.round(x - across / 2), Math.round(y - h / 2 - down / 2), across, down] };
  });
  return { stage, texts, line: { ok: words.ok, back: words.notYet, subject: where, need: "" }, areas, head: headOf(st, Sg, ask.patch) };
}

export function landView(view, model, spec, req) {
  if (followed(model, spec.regions.page.land)) return closeView(view, model, spec, req);
  const { st, ui } = model, zone = spec.regions.page.land, Sg = spec.strings.nursery.land, texts = [];
  if (ui?.offer && waitingOf(st) === ui.offer) return offerView(view, model, spec, req);
  const ask = asking(st, ui);
  const all = landMibis(st, zone), none = !all.length && !S.tuckedAway(st).length, ringed = ringedOf(all, ui?.landRing);
  const id = ask?.patch ?? ringed?.patch ?? landPatchOf(landSeed(st)), mibis = all.filter((one) => one.patch === id);
  const { figures, badges, areas } = placesOf(mibis, ringed, zone);
  const marks = ringed ? ringAndLabel(ringed, zone, texts) : { ring: null, label: null };
  const pic = {
    size: zone.rect.slice(2), at: zone.at, ground: zone.ground, patch: id, figures, badges, ...marks,
    plate: none ? zone.empty.plate : null,
  };
  const mark = landmarkOf(st, id);
  if (mark) pic.marks = [markFigure(id, zone, mark)].map(({ file, x, y, scale }) => ({ file, x, y, scale }));
  if (none) texts.push(wordsAt(Sg.empty, zone.empty.x, zone.empty.w, zone.empty.baseline, zone.empty.role));
  const asked = ask ? landmarkAsk(model, zone, Sg, ask, req) : null;
  const stage = asked ? asked.stage : req({ kind: "landview", id: `landview:${id}:${hash(JSON.stringify(pic))}`, ...pic });
  const page = { name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] } };
  view.page = { ...page, scale: { texts: asked ? asked.texts : texts } };
  view.line = asked ? asked.line : wholeLine(model, Sg, ringed, ui.waits);
  // the top bar keeps the Vivarium's title, its readout is "Your land" (and the patch shown, with more than one)
  view.top = { readout: { text: headOf(st, Sg, id), mark: null } };
  view.areas = asked ? asked.areas : areas;
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = 0;
  return view;
}

// The offer (a second patch, land-places-1): the view draws back to show the land as laid out: the patches where they stand, and up to
// three free places that touch it as dashed outlines. The ringed place (pods.place) shows the patch that would join for the kind that
// is home, in place, with its mibis on it, framed. ✓ is "Join here", ← is "Not yet", the pad's left and right ring another place
// (intents/land.mjs). Figures stay the Companion's frames at 1x; only the paintings are drawn smaller. offerFigures: the mibis of one
// patch at its place, with their feet scaled to the paintings.
function offerFigures(st, place, zone) {
  return mibisOf(st, place.id, zone).map((one) => {
    const [across, down] = [one.x - zone.at[0], one.y - zone.at[1]].map((px) => Math.round(px * zone.offer.scale));
    return { id: one.id, frame: one.frame, flip: one.flip, x: place.x + across, y: place.y + down };
  });
}

// The scale and the top left of cell [0, 0] that hold every patch and every free place in the room above the words, centred; the scale
// is the spec's, or less when the layout is wider or taller than the room.
function offerLayout(cells, zone) {
  const tag = zone.offer, [width, height] = zone.rect.slice(2), patchH = height - zone.at[1], room = tag.room;
  const span = (axis) => Math.max(...cells.map((cell) => cell[axis])) - Math.min(...cells.map((cell) => cell[axis])) + 1;
  const [cols, rows] = [span(0), span(1)];
  const scale = Math.min(tag.scale, (width - 2 * room.side) / (cols * width), room.high / (rows * patchH));
  const across = Math.round(width * scale), down = Math.round(patchH * scale);
  const left = Math.round((width - cols * across) / 2) - Math.min(...cells.map((cell) => cell[0])) * across;
  const top = room.top + Math.round((room.high - rows * down) / 2) - Math.min(...cells.map((cell) => cell[1])) * down;
  return { scale, across, down, at: (cell) => [left + cell[0] * across, top + cell[1] * down] };
}

// The card's lines (the offer's three, the landmark's two), left-aligned as in the pictures.
function cardTexts(zone, lines, bases = [zone.offer.text.headBase, zone.offer.text.bodyBase, zone.offer.text.pickBase]) {
  const words = zone.offer.text;
  const say = (text, base, role) => ({ ...wordsAt(text, words.x, words.w, base, role), align: "l" });
  return lines.map((text, at) => say(text, bases[at], at ? words.bodyRole : words.headRole));
}
function offerTexts(zone, Sg, kind, next, count) {
  const name = WORD_SPECIES[KIND[kind]];
  return cardTexts(zone, [
    fill(Sg.head, { Article: /^[AEIOU]/.test(name) ? "An" : "A", Kind: name }), Sg.body[next] ?? Sg.body[kind],
    fill(Sg.pick, { count: Sg.counts[count] ?? String(count) }),
  ]);
}

function offerView(view, model, spec, req) {
  const { st, ui } = model, zone = spec.regions.page.land, tag = zone.offer, kind = ui.offer;
  const land = spec.strings.nursery.land, Sg = land.offer;
  const first = landPatchOf(landSeed(st)), next = joinFor(st, kind), free = freePlaces(st);
  const at = Math.min(ui.place ?? 0, free.length - 1), ringed = free[at], after = withJoined(st, kind, ringed.cell);
  const lay = offerLayout([...patchesOf(st).map((one) => one.cell), ...free.map((one) => one.cell)], zone);
  const scaled = { ...zone, offer: { ...tag, scale: lay.scale } };
  const places = patchesOf(after).map((one) => { const [left, top] = lay.at(one.cell); return { id: one.id, x: left, y: top }; });
  const figures = places.flatMap((place) => offerFigures(after, place, scaled));
  const marks = marksOf(after, zone).flatMap((mark) => {   // the landmarks picked, drawn back with their patches
    const place = places.find((one) => one.id === mark.patch);
    return [{ file: mark.file, scale: mark.scale * lay.scale, x: place.x + Math.round((mark.x - zone.at[0]) * lay.scale), y: place.y + Math.round((mark.y - zone.at[1]) * lay.scale) }];
  });
  const rectOf = (cell) => [...lay.at(cell), lay.across, lay.down];
  const outlines = free.flatMap((one, index) => (index === at ? [] : [rectOf(one.cell)]));
  const pic = {
    size: zone.rect.slice(2), at: zone.at, ground: tag.ground, patch: first, figures, marks, badges: [], ring: null, label: null, plate: tag.plate,
    drawnBack: { scale: lay.scale, mist: tag.mist, places, frame: { rect: rectOf(ringed.cell), ...tag.frame }, outlines, dash: tag.dash },
  };
  const texts = offerTexts(zone, Sg, kind, next, free.length);
  const stage = req({ kind: "landview", id: `landview:${first}:${hash(JSON.stringify(pic))}`, ...pic });
  const page = { name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] } };
  view.page = { ...page, scale: { texts } };
  const where = fill(Sg.where, { Side: Sg.sides[ringed.side], ground: groundOf(st, land, ringed.by), place: at + 1, count: free.length });
  view.line = { ok: Sg.join, back: Sg.notYet, subject: where, need: "" };
  view.top = { readout: { text: landWord(st, land.foot), mark: null } };
  view.areas = free.map((one, index) => ({ id: "place." + index, rect: rectOf(one.cell) }));
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = 0;
  return view;
}
