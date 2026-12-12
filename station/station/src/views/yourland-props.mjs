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
import { mibiReq, mibiPictureOf, figureOf as roomBoxOf } from "./home-props.mjs";
import { landPatch, landCreatures } from "../land-files.mjs";
import { landGain } from "../light-grade.mjs";
import { measureRole } from "../../../ui/specs/measure.mjs";
import { diaryRows, diaryWindow, diaryMaxFirst } from "./diary-lines.mjs";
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
  const patch = landPatch(patchId), all = mibisOf(st, patchId, zone), mine = all.find((one) => one.id === follow.id), out = [];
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

// The ink box ratio (width over height) of each mibi as the rooms draw her, for the widths that keep figures apart.
export const ratioOf = (st, settings) => (id) => { const [, , across, down] = boxOf(st, settings, id); return across / down; };

// The place just opened at `follow` (enterPlace): she keeps her entry point, the others (same ground, near her, nearest first, at most
// `others`) settle round her, none within the gap of another. follow.others and follow.ratio are kept for as long as the place stays.
export function settleOthers(st, patchId, zone, follow, ratios) {
  const tag = zone.close, near = [];
  for (const one of mibisOf(st, patchId, zone)) {
    if (one.id === follow.id || one.where !== follow.cls) continue;
    const [tx, ty] = one.tile.split(",").map(Number), far = Math.hypot(tx - follow.x, ty - follow.y);
    if (far <= tag.near) near.push({ id: one.id, tx, ty, far, ratio: ratios(one.id) });
  }
  near.sort((a, b) => a.far - b.far || a.id - b.id);
  follow.ratio = ratios(follow.id);
  const at = placeAt(zone, follow, follow.x, follow.y);
  follow.others = spreadOthers(zone, follow, figureAt(zone, follow.cls, at.x, at.y, follow.ratio), near.slice(0, tag.others));
}

// Her one line along the foot: name, kind, how long with you, what she is doing and where.
function lineOf(st, one, follow, Sg, now) {
  const mine = S.tuckedAway(st).find((m) => m.id === one.id), kind = WORD_SPECIES[KIND[one.species]], since = yoursLine(mine, now);
  const doing = Sg.doing[follow.moving ? "walk" : "rest"][one.ground] ?? "";
  const article = /^[AEIOU]/.test(kind) ? "an" : "a", span = since ? (since.span ?? Sg.today) : null;
  return fill(span ? Sg.line : Sg.lineBare, { name: S.cap(one.name), kind: article + " " + kind, span, doing });
}

// The size of a mibi's room picture (home's window): juveniles are smaller.
const roomSizeOf = (st, mibi, settings) => ((mibi.stage ?? S.mibiStage(st, mibi, settings)) === "juvenile" ? [104, 112] : [144, 152]);

// The ink box of one of them as the rooms draw her: her room picture's drawn part [dx, dy, W, H].
function boxOf(st, settings, id) {
  const mibi = S.tuckedAway(st).find((one) => one.id === id), size = roomSizeOf(st, mibi, settings);
  return roomBoxOf(st, mibi, size, settings, "home") ?? [0, 0, ...mibiPictureOf(st, mibi, size, settings, "day", "home").size];
}

// One of them as the rooms draw her: her room picture (asked for like any room's) and its ink box.
function roomFigure(m, req, st, id) {
  const mibi = S.tuckedAway(st).find((one) => one.id === id);
  return { id: mibiReq(req, st, mibi, roomSizeOf(st, mibi, m.settings), m.settings, "day", "home"), box: boxOf(st, m.settings, id) };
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
  const room = roomFigure(model, req, model.st, one.id), swing = Math.abs(Math.sin((follow.phase / tag.bob.ms) * Math.PI));
  const bob = one.mine && follow.moving ? Math.round(tag.bob.px * swing) : 0;
  return {
    id: room.id, mibi: one.id, box: room.box, x: one.x, y: one.y - bob, height: tallOf(tag, one.depth),
    flip: one.mine ? follow.flip : one.flip, wade: follow.cls === "s",
  };
}

// The width of words in the panel's role, in px: the face's own metrics when the host has them, else seven px a letter.
const measureFor = (model, role) => (model.metrics && model.frameSpec ? measureRole(model.metrics, model.frameSpec, role) : (text) => text.length * 7);

// How far the stage is carried left while her diary stands over its right part (intents/land.mjs holdCam), 0 with no diary.
export const camOf = (ui) => (ui.diary ? ui.follow?.cam ?? 0 : 0);

// Her diary as the panel on the right (picture 4): the panel's plate, its head, the rows from `ui.diary.first`, the last in view dimmer when more
// follow. Returns { panel (the picture's plates), rows (all of them, for the foot's dates), more }; the words go to `texts`.
export function diaryPanel(model, zone, Sg, mibi, texts) {
  const D = Sg.diary, tag = zone.close.diary, L = tag.list, now = model.now ?? Date.now(), since = yoursLine(mibi, now);
  const rows = diaryRows(model.st, mibi, D, model.diaryWords ?? {}, now), measure = measureFor(model, L.role);
  const room = L.bottom - L.top, max = diaryMaxFirst(rows, measure, L, room);
  const view = diaryWindow(rows, measure, L, Math.min(model.ui.diary.first | 0, max), room);
  const left = (text, x, base, role, w) => texts.push({ text, x, w, base, role, align: "l" });
  left(fill(D.head, { Name: S.cap(mibi.name) }), tag.head.x, tag.head.baseline, tag.head.role, tag.rule.w);
  if (since) left(fill(D.with, { span: since.span ?? Sg.today }), tag.with.x, tag.with.baseline, tag.with.role, tag.rule.w);
  view.rows.forEach((row, at) => {
    const dim = view.more && at === view.rows.length - 1, role = dim ? L.fadeRole : L.role;
    left(row.date, L.dateX, L.top + row.y + L.base, dim ? L.fadeRole : L.dateRole, L.dateW);
    row.lines.forEach((line, k) => left(line, L.textX, L.top + row.y + L.base + k * L.lineH, role, L.textW));
  });
  const edge = tag.panel.edge;
  return {
    panel: [{ rect: tag.panel.rect, colour: tag.panel.colour, alpha: tag.panel.alpha }, { rect: [edge.x, tag.panel.rect[1], 1, tag.panel.rect[3]], colour: edge.colour, alpha: 255 },
      { rect: [tag.rule.x, tag.rule.y, tag.rule.w, 1], colour: tag.rule.colour, alpha: 255 }],
    more: view.more, rows, since, max,
  };
}

function closeView(view, model, spec, req) {
  const { st, ui } = model, zone = spec.regions.page.land, Sg = spec.strings.nursery.land, texts = [], id = landPatchOf(landSeed(st));
  const follow = ui.follow, cam = camOf(ui), closed = closeOf(st, id, zone, follow), tag = zone.close, [width, height] = zone.rect.slice(2);
  const mibis = closed.mibis.map((one) => ({ ...one, x: one.x - cam })), first = mibis.find((one) => one.mine);
  const figures = mibis.map((one) => closeFigure(model, req, tag, follow, one));
  const areaOf = (one) => ({ id: "mibi." + one.id, rect: [one.x - tag.touch.w / 2, one.y - tag.touch.up, tag.touch.w, tag.touch.h] });
  const pic = {
    size: [width, height], at: zone.at, ground: zone.ground, patch: id, place: follow.cls, figures, badges: [], cam,
    ...closeMarks(mibis, first, zone, texts), ripple: tag.ripple, shadow: tag.shadow, plate: ui.diary ? null : tag.line.plate,
    grade: landGain(model.light, tag.grade),
  };
  const mine = S.tuckedAway(st).find((one) => one.id === follow.id), diary = ui.diary ? diaryPanel(model, zone, Sg, mine, texts) : null;
  if (diary) { pic.panel = diary.panel; view.diaryMax = diary.max; }
  else texts.push(wordsAt(lineOf(st, first, follow, Sg, model.now ?? Date.now()), tag.line.x, tag.line.w, tag.line.baseline, tag.line.role));
  const stage = req({ kind: "landview", id: `landview:${id}:${hash(JSON.stringify(pic))}`, ...pic });
  const page = { name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] } };
  view.page = { ...page, scale: { texts } };
  const D = Sg.diary, name = S.cap(first.name);
  view.line = diary
    ? { ok: D.close, back: name, subject: diary.rows.length > 1 && diary.rows.at(-1).month !== diary.rows[0].month ? fill(D.foot, { from: diary.rows[0].month, to: diary.rows.at(-1).month }) : diary.rows[0].month, need: "" }
    : { ok: D.open, back: Sg.crumbClose, subject: " ", need: "" };
  view.top = { readout: { text: "", mark: null } };   // the header itself reads "Following <name>" (host.mjs)
  view.areas = mibis.filter((one) => !one.mine && (!diary || one.x < tag.diary.panel.rect[0])).slice(0, zone.touch.max).map(areaOf);
  if (diary) view.areas.push({ id: "diary", rect: tag.diary.touch.rect, scroll: true, noTap: true });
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
