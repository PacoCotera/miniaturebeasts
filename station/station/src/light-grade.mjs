// The per-light grade of the residents (global fix 7; the architect's ruling 2026-10-15 04:32): a resident's picture on Vivarium, Home, Idle and Habitat (close view) takes the scene's background light.
// A derived picture of its signed master, never code-drawn: rgb_out = srgb(lin(rgb_master) × GAIN[light]) per pixel, alpha unchanged, rounded to nearest with ties to even (numpy's round, as the oracle).
// The oracle is the art director's art/station-masters/pods/concepts/light-grade/light-grade.py (masters-pods 917a4801); this file is its arithmetic in its order, as a 256-entry table per channel, so the
// per-pixel work is integer lookups only and the goldens are byte-identical on WASM and native. Pure: no DOM, no clock. The face receives the graded pixels by the ordinary `asset` message (no recolour, no opa, no overlay).
import { stepOfKey } from "./light-curve.mjs";
import { assetEntry, asset as assetOf, registerAsset, hasAsset, dropAsset, manifest } from "../../ui/assets.mjs";

// Linear-light gains (R, G, B) per light, the art director's (masters-pods 917a4801). No gain exceeds 1: a resident is never brighter than its master. One block: the art director changes a gain on one line.
export const GAIN = {
  dawn: [0.86, 0.90, 1.00],
  day: [1, 1, 1],
  dusk: [1.00, 0.78, 0.72],
  night: [0.58, 0.50, 0.43],
};
export const LIGHTS = Object.keys(GAIN);
// A pale coat shows the tint least, so at dusk and night its gain goes a third further from 1 (the art director, 12-07).
// Pale: the mean linear luminance of the picture's opaque pixels reaches PALE.
export const PUSH = { dusk: 4 / 3, night: 4 / 3 };
export const PALE = 0.35;
// The room's blue at night (the art director's pick, 2026-12-18; rule 10): a resident takes 0.45 of the room's own night grade, fitted on
// the room pictures (sRGB 0-255: out = G·x + O). It is folded into the night tables as ONE grade (the linear-light gain first, then this
// step on its result, one rounding), never a second pass. A step between dusk and night takes it by its share of night; dusk and dawn none.
export const ROOM_NIGHT = { share: 0.45, gain: [0.32, 0.34, 0.29], offset: [9, 25, 40] };
const pushed = (gain, k) => gain.map((channel) => Math.max(0, 1 - (1 - channel) * k));

const lin = (a) => { a = a / 255; return a <= 0.04045 ? a / 12.92 : ((a + 0.055) / 1.055) ** 2.4; };
const srgb = (l) => { l = Math.min(1, Math.max(0, l)); return (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055) * 255; };
const roundEven = (x) => { const r = Math.round(x); return Math.abs(x % 1) === 0.5 ? 2 * Math.round(x / 2) : r; };   // to nearest, a half to the even neighbour (Math.round takes it up)

// value taken `share` of the way to the room's night grade
const blue = (value, channel, share) => {
  return value + share * (ROOM_NIGHT.gain[channel] * value + ROOM_NIGHT.offset[channel] - value);
};
// Uint8Array(768), R0..R255, G0..G255, B0..B255; night: the share of the room's blue folded in (0..1)
export const tableOf = (gain, night = 0) => {
  const table = new Uint8Array(768);
  const share = night * ROOM_NIGHT.share, clamp = (value) => Math.min(255, Math.max(0, value));
  for (let c = 0; c < 3; c++) for (let v = 0; v < 256; v++) table[c * 256 + v] = roundEven(clamp(blue(srgb(lin(v) * gain[c]), c, share)));
  return table;
};
const nightOf = (light) => (light === "night" ? 1 : 0);
export const LUT = Object.fromEntries(LIGHTS.map((light) => [light, tableOf(GAIN[light], nightOf(light))]));
const PALE_LUT = Object.fromEntries(Object.entries(PUSH).map(([light, k]) => [light, tableOf(pushed(GAIN[light], k), nightOf(light))]));

// The day cycle (scheme revision 2): a light is a name (the four above) or a step key of the curve ("@Lmm" in the loop, "@HHMM" on the real clock; light-curve.mjs). A resident's gain at a step is the
// steps's painting mix of the residents' GAIN (linear light) times the step's own gain (deep, cool, warm, cloud); never above 1. The host gives the curve once (frame.json light.curve).
let CURVE = null;
export const useCurve = (C) => { CURVE = C; STEPS.clear(); };
const STEPS = new Map();   // key -> { gain, lut }
const stepOf = (key) => {
  if (STEPS.has(key)) return STEPS.get(key);
  const s = CURVE && stepOfKey(key, CURVE); if (!s) return null;
  const gain = [0, 1, 2].map((c) => Object.entries(s.mix).reduce((a, [k, v]) => a + v * GAIN[k][c], 0) * s.gain[c]);
  const k = 1 + Object.entries(PUSH).reduce((sum, [name, factor]) => sum + (s.mix[name] ?? 0) * (factor - 1), 0);
  const night = s.mix.night ?? 0;
  const e = { gain, night, lut: tableOf(gain, night), pale: tableOf(pushed(gain, k), night) };
  STEPS.set(key, e); return e;
};
export const stepOfLight = (key) => (CURVE ? stepOfKey(key, CURVE) : null);   // the curve step ({ mix, gain, mood, … }) of a step key, null for a painting name or an unknown key
export const gainOfKey = (key) => GAIN[key] ?? stepOf(key)?.gain ?? null;
const lutOf = (key) => LUT[key] ?? stepOf(key).lut;
const paleLutOf = (key) => PALE_LUT[key] ?? (LUT[key] ? LUT[key] : stepOf(key).pale);

const needLight = (light) => { if (!GAIN[light] && !stepOf(light)) throw new Error(`light-grade: "${light}" is not a light (${LIGHTS.join(", ")}) or a step of the curve`); };

// Two signed paintings of one room mixed in linear light, then the step's gain (at most 1): out = srgb((lin(a)·(1−w) + lin(b)·w) · gain), per channel, alpha from a. a, b: { w, h, rgba() } of one size;
// w: the share of b, 0..1; gain: [r, g, b]. Rounded to nearest, ties to even, as the oracle (tools/light-mix-oracle.py). The room pictures of a step are this; nothing is drawn.
const LIN = new Float64Array(256).map((_, v) => lin(v));
export function mixGrade(a, b, w, gain) {
  if (a.w !== b.w || a.h !== b.h) throw new Error("light-grade: mixGrade needs two pictures of one size");
  let data = null;
  return { w: a.w, h: a.h, rgba: () => {
    if (data) return data;
    const s = a.rgba(), u = b.rgba(); data = new Uint8ClampedArray(s.length);
    for (let i = 0; i < s.length; i += 4) {
      for (let c = 0; c < 3; c++) data[i + c] = roundEven(srgb((LIN[s[i + c]] * (1 - w) + LIN[u[i + c]] * w) * gain[c]));
      data[i + 3] = s[i + 3];
    }
    return data;
  } };
}

const isPale = (rgba) => {
  let sum = 0, count = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] === 0) continue;
    sum += 0.2126 * LIN[rgba[i]] + 0.7152 * LIN[rgba[i + 1]] + 0.0722 * LIN[rgba[i + 2]]; count++;
  }
  return count > 0 && sum / count >= PALE;
};

// s through table t into data, alpha copied.
const paint = (pixels, data, table) => {
  for (let i = 0; i < pixels.length; i += 4) {
    data[i] = table[pixels[i]]; data[i + 1] = table[256 + pixels[i + 1]]; data[i + 2] = table[512 + pixels[i + 2]];
    data[i + 3] = pixels[i + 3];
  }
};

// A graded copy of a picture { w, h, rgba() }: RGB through the table, alpha copied, straight alpha throughout (the RGB of transparent pixels is mapped too, as the oracle does). Day is the picture itself.
export function grade(picture, light) {
  needLight(light); if (light === "day") return picture;
  let data = null;
  return { w: picture.w, h: picture.h, rgba: () => {
    if (data) return data;
    const s = picture.rgba(); data = new Uint8ClampedArray(s.length);
    const pale = isPale(s), t = pale ? paleLutOf(light) : lutOf(light);
    paint(s, data, t);
    return data;
  } };
}

// The resident masters: the stills at every size and the moving-set cells (the contact shadows are not graded: the art director's answer).
const RESIDENT = /^mibi-(juvenile|adult)-S\d{2}-(?!shadow-)/;
const graded = (id, light) => `${id}:${light}`;
// The id of the graded picture of a placed resident master at a light, registered on first ask (derived, built lazily and cached, never sent to the face itself); the master's own id at day or when the master is not placed
// (the caller falls through to its stand-in, ungraded). Throws for a master outside the resident families (halo, bed, paintings, founder) and for an unknown light.
export function gradedOf(masterId, light) {
  needLight(light);
  if (!RESIDENT.test(masterId)) throw new Error(`light-grade: ${masterId} is not a resident master`);
  if (light === "day") return masterId;
  const m = assetEntry(masterId); if (!m || !m.file || m.status === "empty") return masterId;
  const id = graded(masterId, light);
  if (!hasAsset(id)) registerAsset({ id, w: m.w, h: m.h, status: "derived", until: null, build: () => grade(assetOf(masterId), light) });
  return id;
}
// Forget a light's derived pictures (the host drops them when the light changes; a table pass re-derives them from the cached master if the light returns).
export function dropLight(light) {
  needLight(light); const tail = ":" + light;
  for (const e of manifest()) if (e.id.endsWith(tail) && /^(mibi-(juvenile|adult)-S\d{2}-|mibi:|moving:)/.test(e.id)) dropAsset(e.id);
}

// The tint of Your land's close view (art 12-12): the whole picture, painting and figures together, multiplied with the light's colour at
// its share and, at night, its colours made `desat` greyer; dusk and night blend by the step's mix, day and dawn none. `grade` is the
// spec's { night|dusk: { colour [r, g, b], amount, desat } }. Gives { mul: [r, g, b] (1 = unchanged), desat } or null when there is none.
// `key`: a painting name or a step key of the curve.
export function landGain(key, grade) {
  const mix = GAIN[key] ? { [key]: 1 } : stepOfLight(key)?.mix ?? {}, mul = [1, 1, 1];
  let desat = 0, any = false;
  for (const name of ["night", "dusk"]) {
    const share = mix[name] ?? 0, one = grade[name];
    if (share <= 0) continue;
    any = true; desat += share * one.desat;
    for (let channel = 0; channel < 3; channel++) mul[channel] -= share * one.amount * (1 - one.colour[channel] / 255);
  }
  return any ? { mul, desat } : null;
}

// The clock's light on Your land's whole view: the share of each of the field's own grades (src/render/day-grade.mjs) that the
// light now on is mixed of, { dawn, dusk, night }, or null by day. The hours are the curve's, as the close view's. `key`: a
// painting name or a step key.
export function landLight(key) {
  const mix = GAIN[key] ? { [key]: 1 } : stepOfLight(key)?.mix ?? {}, out = {};
  let any = false;
  for (const name of ["dawn", "dusk", "night"]) if ((mix[name] ?? 0) > 0) { out[name] = mix[name]; any = true; }
  return any ? out : null;
}
