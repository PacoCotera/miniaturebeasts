// The scene a mibi sat for, as her portrait (the Station, from the save alone): the 528x392 opening of the Sitting screen's confirm step.
// It is drawn from the confirm step's own requests (sitting-props.mjs: the chosen place's backdrop in day light, the resident in the
// chosen pose, at the stage the portrait was begun at), the resident placed as the face places it (resident.c: axis and feet from
// sitting.json regions.resident). No name tag; nothing is painted here. Returns { rgba, width, height } (opaque), or null when a picture is missing.
import { sittingBuild } from "./views/sitting-props.mjs";
import { MasterPending } from "../../ui/assets.mjs";
import { ensureMasters } from "./masters.mjs";
import { portraitsFile, portraitsName } from "./portrait-export.mjs";
import { mibiReq } from "./views/home-props.mjs";
import { digestOf, injectPortraitSource, portraitOpening, paintedOpening } from "./portrait-source.mjs";

const OPENING = [528, 392];

// The confirm step's props for a delivered or begun portrait, at the stage it was begun at (the portrait shows that stage forever).
function seenOf(state, mibi) {
  const seen = { ...mibi, stage: mibi.portrait.stage ?? mibi.stage };
  return { seen, st: { ...state.st, mibis: state.st.mibis.map((one) => (one === mibi ? seen : one)) } };
}
function confirmBody(state, mibi, specs) {
  const sat = mibi.portrait, { st } = seenOf(state, mibi);
  const ui = { step: "confirm", pose: sat.pose, place: sat.place };
  return sittingBuild({ ...state, st, light: "day", mibiId: mibi.id, ui }, specs.sitting, specs.habitat);
}

// The backdrop's crop under the opening, opaque.
function groundOf(back, regions) {
  const [glassX, glassY] = regions.glass.rect, [openX, openY, width, height] = regions.portrait.rect;
  const out = new Uint8ClampedArray(width * height * 4), pixels = back.rgba();
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const from = ((row + openY - glassY) * back.w + (col + openX - glassX)) * 4, to = (row * width + col) * 4;
      out.set(pixels.subarray(from, from + 3), to); out[to + 3] = 255;
    }
  }
  return out;
}
// One straight-alpha pixel over an opaque one.
function over(out, to, pixels, from) {
  const alpha = pixels[from + 3]; if (!alpha) return;
  const keep = alpha / 255;
  for (let ch = 0; ch < 3; ch++) out[to + ch] = Math.round(pixels[from + ch] * keep + out[to + ch] * (1 - keep));
}
// The resident's picture at the box the face puts it in (resident.c), clipped to the opening.
// `mask`: her outline instead of her picture: white where her alpha is 128 or more, over black.
function standOn(out, res, figure, regions, mask = false) {
  const [openX, openY, width, height] = regions.portrait.rect, [fx, fy, figW, figH] = figure ?? [0, 0, res.w, res.h], pixels = res.rgba();
  const left = regions.resident.axis - fx - (figW >> 1) - openX, top = regions.resident.feet - fy - figH + 1 - openY;
  for (let row = 0; row < res.h; row++) {
    if (top + row < 0 || top + row >= height) continue;
    for (let col = 0; col < res.w; col++) {
      if (left + col < 0 || left + col >= width) continue;
      const to = ((top + row) * width + left + col) * 4, from = (row * res.w + col) * 4;
      if (!mask) over(out, to, pixels, from);
      else if (pixels[from + 3] >= 128) out.fill(255, to, to + 3);
    }
  }
}
export function sceneOf(state, mibi, specs, { register, asset }, mask = false) {
  const body = confirmBody(state, mibi, specs); if (!body) return null;
  register(body.requests);
  const props = body.props.regions, back = asset(props.glass.picture), res = asset(props.resident.picture);
  if (!back || !res) return null;
  const regions = specs.sitting.regions, out = mask ? new Uint8ClampedArray(OPENING[0] * OPENING[1] * 4) : groundOf(back, regions);
  if (mask) for (let at = 3; at < out.length; at += 4) out[at] = 255;
  standOn(out, res, props.resident.figure, regions, mask);
  return { rgba: out, width: OPENING[0], height: OPENING[1] };
}

// Her own awake stand in her own coat at the sitting window's 304x312 (clear around her), as the game draws it.
const STAND = [304, 312];
export function standOf(state, mibi, { register, asset }) {
  const { st, seen } = seenOf(state, mibi), requests = [];
  const id = mibiReq((one) => { requests.push(one); return one.id; }, st, seen, STAND, state.settings, "day", "habitat", "anchor");
  register(requests);
  const pic = asset(id); return pic ? { rgba: pic.rgba(), width: pic.w, height: pic.h } : null;
}

// A master not yet loaded is fetched (the Station's own loader) and the picture asked again; a few rounds at most, each master once.
async function again(make) {
  for (let round = 0; round < 8; round++) {
    try { return make(); }
    catch (err) { if (!(err instanceof MasterPending)) throw err; await ensureMasters([err.id], { family: true }); }
  }
  return null;
}
const sceneWhole = (state, mibi, specs, deps) => again(() => sceneOf(state, mibi, specs, deps));

// For the art route, of every delivered portrait: its scene as the page now makes it (never the painted file), her outline in it,
// her stand and the digest a painted file is named by.
export async function portraitPieces(state, specs, deps) {
  const out = [];
  for (const mibi of state.st.mibis) {
    if (mibi.portrait?.state !== "delivered") continue;
    const scene = await sceneWhole(state, mibi, specs, deps); if (!scene) continue;
    const mask = sceneOf(state, mibi, specs, deps, true), stand = await again(() => standOf(state, mibi, deps));
    if (!mask || !stand) continue;
    const digest = await digestOf(scene.rgba);
    if (out.some((one) => one.digest === digest)) continue;   // the same scene is one file: one painted picture serves both mibis
    out.push({ digest, scene, mask, stand });
  }
  return out;
}

// Save my portraits (Settings, Move your realm): one file on this device with the pieces of every delivered portrait.
// { ok, name }, or { ok: false, why: "none" | "not saved" }. `download(name, bytes)` is the browser's save.
export async function savePortraitsFile(state, specs, deps, download) {
  const pieces = await portraitPieces(state, specs, deps), bytes = await portraitsFile(pieces), name = portraitsName(Date.now());
  if (!bytes) return { ok: false, why: "none" };
  return download(name, bytes) ? { ok: true, name } : { ok: false, why: "not saved" };
}

// Make the scene of every delivered portrait whose opening is not kept (a new delivery, a reload, an old sitting; `only` limits it
// to one mibi): writes `digest` and keeps the opening. Returns the number made.
export async function keepScenes(state, specs, deps, only = null) {
  let made = 0;
  for (const mibi of state.st.mibis) {
    if (only && mibi !== only) continue;
    const sat = mibi.portrait; if (!sat || sat.state !== "delivered") continue;
    if (sat.digest && portraitOpening(sat.digest)) continue;
    const scene = await sceneWhole(state, mibi, specs, deps); if (!scene) continue;
    const digest = await keepOpening(scene); if (!digest) continue;
    sat.digest = digest; made++;
  }
  return made;
}
// Keeps the scene's opening, or the painted picture of it when the release has one (baked/portraits/<digest>.png): the digest, or "".
async function keepOpening(scene) {
  const digest = await digestOf(scene.rgba), painted = await paintedOpening(digest);
  return injectPortraitSource(digest, painted ?? scene.rgba, scene.width, scene.height).error ? "" : digest;
}
