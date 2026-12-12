// Your land as props (land-build-2c): the Pods page state `land`, the wide page of holds-props.mjs. The stage is the `landview` picture
// (land-picture.mjs) and the foot says "Your land". Every mibi tucked away stands on the seed's patch where land.mjs spotOf puts her, as the
// Companion's idle frame of her kind; her seed picks which idle frame and which way she faces. With nobody there: the bare patch and one line.
// The ring (ui.landRing, a mibi id; the pad moves it, a finger on a mibi puts it there), her label under her feet and the foot's
// words for the ringed one; a place several share shows one figure and a count. ✓ opens the ringed mibi's card (intents/land.mjs).
import * as S from "../state.mjs";
import { fill } from "./words.mjs";
import { yoursLine } from "../age-words.mjs";
import { WORD_SPECIES } from "../../../../src/data/species-words.mjs";
import { landSeed, landPatchOf, spotOf, PLACE_OF } from "../land.mjs";
import { mibiReq, mibiPictureOf, figureOf as roomBoxOf } from "./home-props.mjs";
import { landPatch, landCreatures } from "../land-files.mjs";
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

// --- the close view (land-follow-3): the painted place of the ground she stands on, the mibis at room size on its standing band -------
// pods.follow = { id, x, y (her tile, fractions while she walks), moving, flip, phase (ms, the bob), cls (the ground under her), ox, oy (the tile
// her place was entered at), sx (the picture's x there, in pixels), depth (the band's depth there, 0 back to 1 front) } is kept by
// intents/land.mjs followTick; nothing of it is saved. She walks along the band: her x and depth follow where she is from where she entered,
// and the others stand where their tiles lie from the same point (clamped to the band), so she passes them and they do not move.
// The standing band: figures stand only inside it (in the shallows only in the water: x from `shallows.x`, y from `shallows.y`).
export function bandOf(zone, cls) {
  const tag = zone.close, [width, height] = zone.rect.slice(2), top = zone.at[1], pic = height - top, wade = cls === "s";
  const left = Math.round(width * Math.max(tag.band.margin, wade ? tag.shallows.x : 0)), right = Math.round(width * (1 - tag.band.margin));
  const back = Math.round(top + pic * Math.max(tag.band.top, wade ? tag.shallows.y : 0)), front = Math.round(top + pic * tag.band.bottom);
  return { left, right, back, front };
}

// The feet of a tile (fractions allowed) in the place `follow` stands in, and its depth.
export function placeAt(zone, follow, tx, ty) {
  const band = bandOf(zone, follow.cls), tag = zone.close;
  const depth = Math.max(0, Math.min(1, follow.depth + (ty - follow.oy) * tag.depthTile));
  const x = Math.max(band.left, Math.min(band.right, Math.round(follow.sx + (tx - follow.ox) * tag.tilePx)));
  return { x, y: Math.round(band.back + depth * (band.front - band.back)), depth };
}

// How she starts in the place at the tile (tx, ty): in the middle of the band, or, entering from a side, at that side.
export function enterPlace(zone, follow, tx, ty, from = null, depth = 0.5) {
  const band = bandOf(zone, follow.cls);
  Object.assign(follow, { ox: tx, oy: ty, depth, sx: from === "left" ? band.left : from === "right" ? band.right : Math.round((band.left + band.right) / 2) });
}

// The ground under her: the class of the tile.
export const groundAt = (patch, x, y) => patch.classes[Math.round(y)]?.[Math.round(x)] ?? "g";

// The animation frame of the one she follows: a walk frame on the way, an idle one (each her own start) at rest. The room masters have no
// walk frames: she moves in her standing pose (the picture's own), sliding.
export function closeOf(st, patchId, zone, follow) {
  const patch = landPatch(patchId), tag = zone.close, hers = placeAt(zone, follow, follow.x, follow.y), taken = [];
  const out = [], all = mibisOf(st, patchId, zone), mine = all.find((one) => one.id === follow.id);
  if (mine) out.push({ ...mine, x: hers.x, y: hers.y, depth: hers.depth, mine: true, ground: follow.cls, tx: follow.x, ty: follow.y });
  const near = all.filter((one) => one.id !== follow.id && one.where === follow.cls).map((one) => {
    const [tx, ty] = one.tile.split(",").map(Number);
    return { ...one, tx, ty, far: Math.hypot(tx - follow.x, ty - follow.y) };
  }).filter((one) => one.far <= tag.near).sort((a, b) => a.far - b.far || a.id - b.id).slice(0, tag.others);
  const band = bandOf(zone, follow.cls);
  for (const one of near) {   // spread: none closer than `apart` to another that stands (hers moves, so it is not counted)
    const spot = placeAt(zone, follow, one.tx, one.ty);
    let x = spot.x, tries = 0;
    const clash = (at) => taken.some((other) => Math.hypot(other.x - at, other.y - spot.y) < tag.apart);
    for (let step = 1; clash(x) && tries < 40; tries++) { x = Math.max(band.left, Math.min(band.right, spot.x + (tries % 2 ? -1 : 1) * step * 24)); if (!(tries % 2)) step++; }
    if (clash(x)) continue;
    taken.push({ x, y: spot.y });
    out.push({ ...one, x, y: spot.y, depth: spot.depth, mine: false, ground: follow.cls });
  }
  return { mibis: out, first: out.find((one) => one.mine) ?? null, patch };
}

// Her one line along the foot: name, kind, how long with you, what she is doing and where.
function lineOf(st, one, follow, Sg, now) {
  const mine = S.tuckedAway(st).find((m) => m.id === one.id), kind = WORD_SPECIES[KIND[one.species]], since = yoursLine(mine, now);
  const doing = Sg.doing[follow.moving ? "walk" : "rest"][one.ground] ?? "";
  const article = /^[AEIOU]/.test(kind) ? "an" : "a", span = since ? (since.span ?? Sg.today) : null;
  return fill(span ? Sg.line : Sg.lineBare, { name: S.cap(one.name), kind: article + " " + kind, span, doing });
}

// One of them as the rooms draw her: her room picture (home's window size) and its ink box; the picture is asked for like any room's.
function roomFigure(m, req, st, id) {
  const mibi = S.tuckedAway(st).find((one) => one.id === id), size = (mibi.stage ?? S.mibiStage(st, mibi, m.settings)) === "juvenile" ? [104, 112] : [144, 152];
  const box = roomBoxOf(st, mibi, size, m.settings, "home") ?? [0, 0, ...mibiPictureOf(st, mibi, size, m.settings, "day", "home").size];
  return { id: mibiReq(req, st, mibi, size, m.settings, "day", "home"), box };
}

function closeView(view, model, spec, req) {
  const { st, ui } = model, zone = spec.regions.page.land, Sg = spec.strings.nursery.land, texts = [], id = landPatchOf(landSeed(st));
  const follow = ui.follow, { mibis, first } = closeOf(st, id, zone, follow), tag = zone.close, [width, height] = zone.rect.slice(2);
  const figures = mibis.map((one) => {
    const room = roomFigure(model, req, st, one.id), set = one.flip, tall = tag.figure.back + (tag.figure.front - tag.figure.back) * one.depth;
    const bob = one.mine && follow.moving ? Math.round(tag.bob.px * Math.abs(Math.sin((follow.phase / tag.bob.ms) * Math.PI))) : 0;   // she slides in her standing pose, a small bob as she goes
    return { id: room.id, mibi: one.id, box: room.box, x: one.x, y: one.y - bob, height: Math.round(tall), flip: one.mine ? follow.flip : set, wade: follow.cls === "s" };
  });
  const areaOf = (one) => ({ id: "mibi." + one.id, rect: [one.x - tag.touch.w / 2, one.y - tag.touch.up, tag.touch.w, tag.touch.h] });
  const areas = mibis.filter((one) => !one.mine).slice(0, zone.touch.max).map(areaOf);
  const pic = {
    size: [width, height], at: zone.at, ground: zone.ground, patch: id, place: PLACE_OF[follow.cls], figures, badges: [], ring: null, label: null,
    ripple: tag.ripple, plate: tag.line.plate,
  };
  texts.push(wordsAt(lineOf(st, first, follow, Sg, model.now ?? Date.now()), tag.line.x, tag.line.w, tag.line.baseline, tag.line.role));
  const stage = req({ kind: "landview", id: `landview:${id}:${hash(JSON.stringify(pic))}`, ...pic });
  view.page = {
    name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] }, scale: { texts },
  };
  view.line = { ok: fill(Sg.ok, { name: S.cap(first.name) }), back: Sg.crumbClose, subject: " ", need: "" };
  view.top = { readout: { text: "", mark: null } };   // the header itself reads "Following <name>" (host.mjs)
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
