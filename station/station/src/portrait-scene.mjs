// The scene a mibi sat for, as her portrait (the Station, from the save alone): the 528×392 opening of the Sitting screen's confirm step, drawn from the same requests the confirm step makes
// (sitting-props.mjs: the chosen place's backdrop in day light, the resident in the chosen pose, view habitat, at the stage the portrait was begun at), the resident placed by the face's own rule
// (resident.c: axis and feet from sitting.json regions.resident; the picture's box at axis − dx − ⌊W/2⌋, feet − dy − H + 1). No name tag (the portrait state has none). Nothing is painted here: the pixels are the placed pictures'.
// Needs the confirm step's pictures placed; returns { rgba, w, h } (opaque), or null when a picture is missing.
import { sittingBuild } from "./views/sitting-props.mjs";
import { MasterPending } from "../../ui/assets.mjs";
import { ensureMasters } from "./masters.mjs";
import { digestOf, injectPortraitSource, portraitOpening } from "./portrait-source.mjs";

const OPENING = [528, 392];

// The confirm step's props for a delivered or begun portrait, at the stage it was begun at (the portrait shows that stage forever).
function confirmBody(m, mb, specs) {
  const p = mb.portrait, seen = { ...mb, stage: p.stage ?? mb.stage };
  const st = { ...m.st, mibis: m.st.mibis.map((x) => (x === mb ? seen : x)) };
  return sittingBuild({ ...m, st, light: "day", mibiId: mb.id, ui: { step: "confirm", pose: p.pose, place: p.place } }, specs.sitting, specs.habitat);
}

export function sceneOf(m, mb, specs, { register, asset }) {
  const body = confirmBody(m, mb, specs); if (!body) return null;
  register(body.requests);
  const R = specs.sitting.regions, g = body.props.regions;
  const back = asset(g.glass.picture), res = asset(g.resident.picture), fig = g.resident.figure;
  if (!back || !res) return null;
  const [gx, gy] = R.glass.rect, [ox, oy] = R.portrait.rect, [w, h] = OPENING;
  const out = new Uint8ClampedArray(w * h * 4), bp = back.rgba();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((y + oy - gy) * back.w + (x + ox - gx)) * 4, d = (y * w + x) * 4; out[d] = bp[s]; out[d + 1] = bp[s + 1]; out[d + 2] = bp[s + 2]; out[d + 3] = 255; }
  const [dx, dy, W, H] = fig ?? [0, 0, res.w, res.h], bx = R.resident.axis - dx - (W >> 1) - ox, by = R.resident.feet - dy - H + 1 - oy, rp = res.rgba();
  for (let y = 0; y < res.h; y++) { const Y = by + y; if (Y < 0 || Y >= h) continue;
    for (let x = 0; x < res.w; x++) { const X = bx + x; if (X < 0 || X >= w) continue; const s = (y * res.w + x) * 4, a = rp[s + 3]; if (!a) continue; const d = (Y * w + X) * 4, k = a / 255;
      for (let c = 0; c < 3; c++) out[d + c] = Math.round(rp[s + c] * k + out[d + c] * (1 - k)); } }
  return { rgba: out, w, h };
}

// A master not yet loaded is fetched (the Station's own loader) and the scene asked again; a few rounds at most, each master once.
async function sceneWhole(m, mb, specs, deps) {
  for (let round = 0; round < 8; round++) {
    try { return sceneOf(m, mb, specs, deps); }
    catch (e) { if (!(e instanceof MasterPending)) throw e; await ensureMasters([e.id], { family: true }); }
  }
  return null;
}

// Make the scene for every delivered portrait whose opening is not kept (a new delivery, a reload, an old sitting; `only` limits it to one mibi): writes `digest` and keeps the opening. Returns the number made.
export async function keepScenes(m, specs, deps, only = null) {
  let n = 0;
  for (const mb of m.st.mibis) {
    if (only && mb !== only) continue;
    const p = mb.portrait; if (!p || p.state !== "delivered") continue;
    if (p.digest && portraitOpening(p.digest)) continue;
    const s = await sceneWhole(m, mb, specs, deps); if (!s) continue;
    const digest = await digestOf(s.rgba); if (injectPortraitSource(digest, s.rgba, s.w, s.h).error) continue;
    p.digest = digest; n++;
  }
  return n;
}
