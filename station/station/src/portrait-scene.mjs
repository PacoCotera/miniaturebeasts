// The scene a mibi sat for, as her portrait (the Station, from the save alone): the 528x392 opening of the Sitting screen's confirm step.
// It is drawn from the confirm step's own requests (sitting-props.mjs: the chosen place's backdrop in day light, the resident in the
// chosen pose, at the stage the portrait was begun at), the resident placed as the face places it (resident.c: axis and feet from
// sitting.json regions.resident). No name tag; nothing is painted here. Returns { rgba, w, h } (opaque), or null when a picture is missing.
import { sittingBuild } from "./views/sitting-props.mjs";
import { MasterPending } from "../../ui/assets.mjs";
import { ensureMasters } from "./masters.mjs";
import { digestOf, injectPortraitSource, portraitOpening } from "./portrait-source.mjs";

const OPENING = [528, 392];

// The confirm step's props for a delivered or begun portrait, at the stage it was begun at (the portrait shows that stage forever).
function confirmBody(m, mb, specs) {
  const p = mb.portrait, seen = { ...mb, stage: p.stage ?? mb.stage };
  const st = { ...m.st, mibis: m.st.mibis.map((x) => (x === mb ? seen : x)) };
  const ui = { step: "confirm", pose: p.pose, place: p.place };
  return sittingBuild({ ...m, st, light: "day", mibiId: mb.id, ui }, specs.sitting, specs.habitat);
}

// The backdrop's crop under the opening, opaque.
function groundOf(back, R) {
  const [gx, gy] = R.glass.rect, [ox, oy, w, h] = R.portrait.rect, out = new Uint8ClampedArray(w * h * 4), bp = back.rgba();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const s = ((y + oy - gy) * back.w + (x + ox - gx)) * 4, d = (y * w + x) * 4;
      out.set(bp.subarray(s, s + 3), d); out[d + 3] = 255;
    }
  }
  return out;
}
// One straight-alpha pixel over an opaque one.
function over(out, d, rp, s) {
  const a = rp[s + 3]; if (!a) return;
  const k = a / 255;
  for (let c = 0; c < 3; c++) out[d + c] = Math.round(rp[s + c] * k + out[d + c] * (1 - k));
}
// The resident's picture at the box the face puts it in (resident.c), clipped to the opening.
function standOn(out, res, fig, R) {
  const [ox, oy, w, h] = R.portrait.rect, [dx, dy, W, H] = fig ?? [0, 0, res.w, res.h], rp = res.rgba();
  const bx = R.resident.axis - dx - (W >> 1) - ox, by = R.resident.feet - dy - H + 1 - oy;
  for (let y = 0; y < res.h; y++) {
    if (by + y < 0 || by + y >= h) continue;
    for (let x = 0; x < res.w; x++) if (bx + x >= 0 && bx + x < w) over(out, ((by + y) * w + bx + x) * 4, rp, (y * res.w + x) * 4);
  }
}
export function sceneOf(m, mb, specs, { register, asset }) {
  const body = confirmBody(m, mb, specs); if (!body) return null;
  register(body.requests);
  const g = body.props.regions, back = asset(g.glass.picture), res = asset(g.resident.picture);
  if (!back || !res) return null;
  const R = specs.sitting.regions, out = groundOf(back, R);
  standOn(out, res, g.resident.figure, R);
  return { rgba: out, w: OPENING[0], h: OPENING[1] };
}

// A master not yet loaded is fetched (the Station's own loader) and the scene asked again; a few rounds at most, each master once.
async function sceneWhole(m, mb, specs, deps) {
  for (let round = 0; round < 8; round++) {
    try { return sceneOf(m, mb, specs, deps); }
    catch (e) { if (!(e instanceof MasterPending)) throw e; await ensureMasters([e.id], { family: true }); }
  }
  return null;
}

// Make the scene of every delivered portrait whose opening is not kept (a new delivery, a reload, an old sitting; `only` limits it
// to one mibi): writes `digest` and keeps the opening. Returns the number made.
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
