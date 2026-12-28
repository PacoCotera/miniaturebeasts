// The pictures of her page, her chapter, her board, the nursery and the discs of a trait's looks, composed in the logic process once by id and sent to the face as one picture each: the face never blurs,
// blends, tints or scales.
//   readdisc     a look's disc (round, its inner shade and a drop shadow; picture = d + 8), veiled at 28 % for a carried size; the template chips at 92 %; the unread disc of a trait
//                (the ghost of its first look and the "?" in the chapter colour).
// Pure: the same request gives the same bytes.
import { RGB, C } from "./pixels.mjs";
import { assetEntry, asset as assetOf, registerAsset, hasAsset, registerSlot } from "../../ui/assets.mjs";
import { layeredStand, composeStand, resample } from "./layered-stand.mjs";
import { drawnLooks } from "./looks.mjs";
import { coatMaster } from "./stands.mjs";
import { lookColours } from "./specimen.mjs";
import { SIZES, shapePicture, picSizeOf } from "./trait-shape-pictures.mjs";
import { cropSpecOf, cropPixels, coverWindow, ART, CHIP_WINDOW } from "./trait-crops.mjs";
import {
  paintedIcon, nurseryPicture, podPagePicture, cassettePagePicture, pairingPicture, keys as paintKeys
} from "./nursery-pictures.mjs";

// The colour of each chapter, as the discs and her page draw it.
export const CH = { coat: "#f08a6a", face: "#7ec8f0", movement: "#9ad27a", stamina: "#c9a4f2", shape: "#f2a0c0", "legs-tail": "#6fe0d0", legs: "#6fe0d0", character: "#b8a0b0", glow: "#f2e68a", charge: "#f2e68a" };

// The crops a trait-shape request places (station-build-2): each signed master's window, reduced once to the picture size (the window is narrowed to the picture's shape, never stretched). A master that is not
// placed gives no picture there (the card or end stays as the code draws it).
export function cropOf(masterId, window, dw, dh) {
  const m = assetEntry(masterId); if (!m || m.status === "empty" || !m.file || m.w !== ART[0] || m.h !== ART[1]) return null;
  const a = assetOf(masterId);
  return cropPixels({ w: a.w, h: a.h, rgba: a.rgba() }, coverWindow(window, dw, dh), dw, dh, resample);
}
function cropPics(r) {
  const spec = r.species ? cropSpecOf(r.species, r.model) : null, sz = spec ? picSizeOf(r.model, r.size) : null; if (!sz) return null;
  if (spec.ends) return { ends: spec.ends.map((id) => cropOf(id, spec.window, sz.w, sz.h)) };
  return { cards: Object.fromEntries(Object.entries(spec.cards).map(([look, id]) => [look, cropOf(id, spec.windows[look] ?? spec.window, sz.w, sz.h)])) };
}

const MINT = [143, 227, 200], AMBER = [240, 180, 90], CREAM = [239, 233, 220];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
// the places of §2.3: the picture's top left on the screen and its scale; the Tuikis' overview at 0.98
export const PLACES = { overview: { at: [163, 112], s: 0.94 }, close: { at: [142, 112], s: 1.16 }, detail: { at: [114, 84], s: 1.3 } };

// ---- the layers ----
export const placed = (id) => { const e = assetEntry(id); return !!e && !!e.file && e.status !== "empty"; };
export const pixels = (id) => (placed(id) ? assetOf(id).rgba() : null);
function blur(a, w, h, r) {   // a gaussian blur of an alpha plane (separable, radius r)
  const k = Math.max(1, Math.ceil(r * 3)), wt = []; let s = 0; for (let i = -k; i <= k; i++) { const v = Math.exp(-(i * i) / (2 * r * r)); wt.push(v); s += v; } for (let i = 0; i < wt.length; i++) wt[i] /= s;
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -k; i <= k; i++) { const xx = Math.min(w - 1, Math.max(0, x + i)); v += a[y * w + xx] * wt[i + k]; } t[y * w + x] = v; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -k; i <= k; i++) { const yy = Math.min(h - 1, Math.max(0, y + i)); v += t[yy * w + x] * wt[i + k]; } o[y * w + x] = v; }
  return o;
}

// ---- compositing in straight-alpha float RGBA (W3C compositing and blending) ----
const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
function setLum(c, l) { const d = l - lum(c); let r = [c[0] + d, c[1] + d, c[2] + d]; const L = lum(r), n = Math.min(...r), x = Math.max(...r); if (n < 0) r = r.map((v) => L + ((v - L) * L) / (L - n)); if (x > 1) r = r.map((v) => L + ((v - L) * (1 - L)) / (x - L)); return r; }
const softLight = (b, s) => (s <= 0.5 ? b - (1 - 2 * s) * b * (1 - b) : b + (2 * s - 1) * ((b <= 0.25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b)) - b));
const MODES = { normal: (b, s) => s, screen: (b, s) => 1 - (1 - b) * (1 - s), softLight };
export class Pane {
  constructor(w, h) { this.w = w; this.h = h; this.c = new Float32Array(w * h * 3); this.a = new Float32Array(w * h); }
  // a source colour (rgb 0..1) at alpha `as` over pixel i, in `mode`
  put(i, s, as, mode = "normal") {
    if (as <= 0) return; const ab = this.a[i], o = i * 3;
    let cs = s;
    if (mode === "color") { const cb = [this.c[o], this.c[o + 1], this.c[o + 2]]; const mix = setLum(s, lum(cb)); cs = [0, 1, 2].map((k) => (1 - ab) * s[k] + ab * mix[k]); }
    else if (mode !== "normal") { const f = MODES[mode]; cs = [0, 1, 2].map((k) => (1 - ab) * s[k] + ab * f(this.c[o + k], s[k])); }
    const ao = as + ab * (1 - as); for (let k = 0; k < 3; k++) this.c[o + k] = ao > 0 ? (as * cs[k] + ab * this.c[o + k] * (1 - as)) / ao : 0; this.a[i] = ao;
  }
  // another pane over this one at (x, y), its alpha times `k` (a group's mask or opacity)
  over(p, x, y, k = null) { for (let yy = 0; yy < p.h; yy++) for (let xx = 0; xx < p.w; xx++) { const X = x + xx, Y = y + yy; if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue; const j = yy * p.w + xx, al = p.a[j] * (k ? k(xx, yy, X, Y) : 1); if (al > 0) this.put(Y * this.w + X, [p.c[j * 3], p.c[j * 3 + 1], p.c[j * 3 + 2]], al); } }
  rgba() { const out = new Uint8ClampedArray(this.w * this.h * 4); for (let i = 0; i < this.w * this.h; i++) { for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(this.c[i * 3 + k] * 255); out[i * 4 + 3] = Math.round(this.a[i] * 255); } return out; }
}
const grad = (stops, t) => { if (t <= stops[0][0]) return stops[0][1]; for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { const [t0, c0] = stops[i - 1], [t1, c1] = stops[i], f = (t - t0) / (t1 - t0); return c0.map((v, k) => v + (c1[k] - v) * f); } return stops.at(-1)[1]; };


function dot(pane, W, cx, cy, r, col, a) { for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++) for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) { const m = clamp01(r + 0.5 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy)); if (m > 0 && x >= 0 && y >= 0 && x < W && y < pane.h) pane.put(y * W + x, col, a * m); } }
function ring(pane, W, cx, cy, r, col, a) { for (let y = Math.floor(cy - r - 2); y <= Math.ceil(cy + r + 2); y++) for (let x = Math.floor(cx - r - 2); x <= Math.ceil(cx + r + 2); x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy), m = clamp01(1 - Math.abs(d - r)); if (m > 0 && x >= 0 && y >= 0 && x < W && y < pane.h) pane.put(y * W + x, col, a * m); } }

// ---- the discs (§2.5, §3 per species) ----
// A look's picture for a disc: the stand's own pixels where the species has a layered stand (a crop of the composed stand with that look), else its colour
const CROPS = { colour: [135, 165, 100, 100], markings: [190, 135, 95, 95], crown: [52, 12, 150, 100], "eye-rings": [60, 108, 110, 90], eyes: [60, 108, 110, 90] };
const BARE = { crown: [52, 42, 150, 100] };
export function discPicture(r, env) {
  const d = r.d, P = d + 8, pane = new Pane(P, P), c = P / 2, R = d / 2, fr = env.frameOf(r.species), col = hex(CH[r.chapter] ?? "#cccccc").map((v) => v / 255);
  // the drop shadow: 0 3px 8px rgba(0,0,0,.45)
  for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { const dd = Math.hypot(x + 0.5 - c, y + 0.5 - c - 3 * (d / 92)); pane.put(y * P + x, [0, 0, 0], 0.45 * clamp01((R + 3 - dd) / 6) * clamp01(1 - Math.max(0, R - dd) / R)); }
  const inner = new Pane(d, d); let pic = null;
  if (r.look != null && fr) pic = lookPixels(fr, r, d);
  if (r.ghost && pic && !pic.flat) pic = { px: ghostOf(pic.px, d) };   // the unread disc's ghost of its first look: blurred 2.5 px, 60 % grey
  for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) { const j = y * d + x, t = Math.hypot((x + 0.5) / d - 0.4, (y + 0.5) / d - 0.35) / 0.85, g = grad([[0, [23, 50, 56]], [1, [10, 23, 26]]], t);
    inner.put(j, g.map((v) => v / 255), 1);
    if (pic) { if (pic.flat) { if (!r.ghost) inner.put(j, pic.flat, 1); } else inner.put(j, [pic.px[j * 4] / 255, pic.px[j * 4 + 1] / 255, pic.px[j * 4 + 2] / 255], (pic.px[j * 4 + 3] / 255) * (r.ghost ? 0.32 : 1)); } }
  if (r.glyph) glyphMark(inner, d, r.glyph, col, r.alpha ?? 1);
  if (r.q) qMark(inner, d, col, r.carried ? 0.45 : 0.7);
  if (r.veil) for (let j = 0; j < d * d; j++) inner.put(j, [8 / 255, 20 / 255, 24 / 255], r.veil);
  // inset 0 1px 2px rgba(0,0,0,.5) and the disc's round edge
  pane.over(inner, 4, 4, (xx, yy) => { const dd = Math.hypot(xx + 0.5 - R, yy + 0.5 - R); return clamp01(R + 0.5 - dd) * (r.alpha ?? 1); });
  for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) { const dd = Math.hypot(x + 0.5 - R, y + 0.5 - R - 1); const e = clamp01(R + 0.5 - Math.hypot(x + 0.5 - R, y + 0.5 - R)) * clamp01((dd - (R - 2.5)) / 2.5); if (e > 0) pane.put((y + 4) * P + x + 4, [0, 0, 0], 0.5 * e * (r.alpha ?? 1)); }
  return pane.rgba();
}
function lookPixels(fr, r, d) {
  const sid = fr.species.id, t = fr.chapters.flatMap((c) => c.traits).find((x) => x.id === r.trait), ch = fr.chapters.find((c) => c.traits.includes(t)); if (!t) return null;
  const stand = layeredStand(sid, "adult", [304, 312], "default"), win = (r.look === "bare head" && BARE[r.trait]) || CROPS[r.trait];
  if (stand && win) {
    const looks = { ...drawnLooks(fr, { genome: null, read: [] }) }; looks[r.trait] = r.look; const c = composeStand(stand, looks), px = c.rgba(), [x, y, w, h] = win, s = Math.min(w, h), cx = x + w / 2, cy = y + h / 2, x0 = Math.round(cx - s / 2), y0 = Math.round(cy - s / 2);
    const crop = new Uint8ClampedArray(s * s * 4); for (let yy = 0; yy < s; yy++) for (let xx = 0; xx < s; xx++) { const sx = x0 + xx, sy = y0 + yy; if (sx < 0 || sy < 0 || sx >= c.w || sy >= c.h) continue; crop.set(px.subarray((sy * c.w + sx) * 4, (sy * c.w + sx) * 4 + 4), (yy * s + xx) * 4); }
    return { px: resample(crop, s, s, d, d) };
  }
  const looks = Array.isArray(t.looks) ? t.looks : [], idx = Math.max(0, looks.indexOf(r.look)), c = lookColours({ id: t.id, chapterId: ch?.id, sid }, String(r.look), idx)[0] ?? "#cccccc";
  return { flat: hex(c).map((v) => v / 255) };
}
function ghostOf(px, d) {
  const a = new Float32Array(d * d), out = new Uint8ClampedArray(px.length); const ch = [0, 1, 2, 3].map((k) => { const pl = new Float32Array(d * d); for (let i = 0; i < d * d; i++) pl[i] = px[i * 4 + k] * (k < 3 ? px[i * 4 + 3] / 255 : 1); return blur(pl, d, d, 2.5); }); void a;
  for (let i = 0; i < d * d; i++) { const al = ch[3][i], c = [0, 1, 2].map((k) => (al > 0 ? ch[k][i] / (al / 255) : 0)), g = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(c[k] * 0.4 + g * 0.6); out[i * 4 + 3] = Math.round(al); }
  return out;
}
// The drawn template glyphs (the mock's line work): a gait's footfalls, an amount's three bars, Build's ellipse, Haunch's and Topline's curves, the eye's rings; in the chapter colour
function glyphMark(p, d, g, col, a) {
  const kind = g.replace(/\d+$/, ""), i = +(g.match(/\d+$/)?.[0] ?? 0), lw = Math.max(1, d / 28), segs = [], dots = [];
  const curve = (f) => { for (let k = 0; k <= 24; k++) segs.push(f(k / 24)); segs.push(null); };
  if (kind === "gait") { const pos = [[0.12, 0.32, 0.52, 0.72, 0.92], [0.12, 0.24, 0.5, 0.62, 0.88], [0.1, 0.19, 0.28, 0.66, 0.75, 0.84]][i % 3]; pos.forEach((f, j) => dots.push([d * (0.12 + 0.76 * f), d * (0.5 + (j % 2 ? 1 : -1) * 0.06), d * 0.05])); }
  else if (kind === "bar") { for (let j = 0; j < 3; j++) { const on = j <= i, x0 = d * (0.24 + j * 0.18); for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) { const inb = x >= x0 && x < x0 + d * 0.14 && y >= d * (0.62 - (j + 1) * 0.08) && y < d * 0.66; if (inb && (on || x < x0 + lw || x >= x0 + d * 0.14 - lw || y < d * (0.62 - (j + 1) * 0.08) + lw || y >= d * 0.66 - lw)) p.put(y * d + x, col, a); } } return; }
  else if (kind === "build") { const ry = [6, 8, 10][i % 3] / 28; curve((t) => [d / 2 + Math.cos(t * 2 * Math.PI) * d * 0.34, d / 2 + 1 + Math.sin(t * 2 * Math.PI) * d * ry]); }
  else if (kind === "haunch") { const h = [0.62, 0.5, 0.38][i % 3]; curve((t) => { const u = t < 0.5 ? t * 2 : (t - 0.5) * 2, A = t < 0.5 ? [0.14, 0.66, 0.3, 0.5, 0.5, 0.56] : [0.5, 0.56, 0.7, h, 0.86, 0.66]; const q = (k) => (1 - u) * (1 - u) * A[k] + 2 * (1 - u) * u * A[k + 2] + u * u * A[k + 4]; return [q(0) * d, q(1) * d]; }); }
  else if (kind === "topline") { const tt = [0, -0.12, 0.12][i % 3], mid = tt ? 0 : -0.14; curve((u) => { const q = (a0, a1, a2) => (1 - u) * (1 - u) * a0 + 2 * (1 - u) * u * a1 + u * u * a2; return [q(0.14, 0.5, 0.86) * d, q(0.5 - tt, 0.5 + mid, 0.5 + tt) * d]; }); }
  else if (kind === "eyes") { const ring = [1.2, 2.4, 3.8][i % 3] * d / 42; for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) { const r = Math.hypot(x + 0.5 - d / 2, y + 0.5 - d / 2); if (r < d * 0.3) p.put(y * d + x, r < d * 0.1 ? [26 / 255, 20 / 255, 18 / 255] : r < d * 0.3 - ring ? [200 / 255, 116 / 255, 44 / 255] : [233 / 255, 220 / 255, 192 / 255], a); } return; }
  for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) { let best = 9; for (let k = 1; k < segs.length; k++) { const s0 = segs[k - 1], s1 = segs[k]; if (!s0 || !s1) continue; const dx = s1[0] - s0[0], dy = s1[1] - s0[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x + 0.5 - s0[0]) * dx + (y + 0.5 - s0[1]) * dy) / L)); best = Math.min(best, Math.hypot(x + 0.5 - s0[0] - t * dx, y + 0.5 - s0[1] - t * dy)); }
    let m = clamp01(lw / 2 + 0.5 - best); for (const [cx, cy, rr] of dots) m = Math.max(m, clamp01(rr + 0.5 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy))); if (m > 0) p.put(y * d + x, col, a * m); }
}
function qMark(p, d, col, a) {   // the "?" in the chapter colour: a hook and a dot, scaled with the disc
  const s = d * 0.276, cx = d / 2, cy = d / 2 - s * 0.05, w = Math.max(1.4, s * 0.085);   // about 18 px tall in the 88 px disc, a light stroke, scaled with the disc (UI/UX 2026-10-30, S1; was 0.62 and 0.13: 42 px and heavy)
  const seg = (t) => { if (t < 0.62) { const ang = Math.PI * 1.05 - (t / 0.62) * Math.PI * 1.55; return [cx + Math.cos(ang) * s * 0.24, cy - s * 0.12 - Math.sin(ang) * s * 0.22]; } const u = (t - 0.62) / 0.38; return [cx + s * 0.02 * (1 - u), cy + s * 0.04 + u * s * 0.12]; };
  for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) { let best = 9; for (let k = 0; k <= 40; k++) { const [px, py] = seg(k / 40); best = Math.min(best, Math.hypot(x + 0.5 - px, y + 0.5 - py)); }
    const dot = Math.hypot(x + 0.5 - cx, y + 0.5 - (cy + s * 0.32)); const m = Math.max(clamp01(w / 2 + 0.5 - best), clamp01(w * 0.7 + 0.5 - dot)); if (m > 0) p.put(y * d + x, col, a * m); }
}

// ---- her page's stage (station-match-3 slice 1a; the wide form, the only one) ----
// One opaque picture of the screen above the foot line (1024 x 552). At the left: the room covered to the left part (centred across, 60 % down), a radial
// shade, her adult master at the body box, the leader lines, the chips on her body (a 30 px disc with the chapter's 24 x 24 read emblem at 18, nearest) and
// the ring on the chapter in hand (a segmented 70 px chapter mark inside a 88 px orange focus circle). At the right: the ground, the tag's pill with the
// blue key's sign, and a column of rows, one a chapter (a 44 px chapter ring; the chapter in hand framed in orange, 2.5 px, 12 % orange fill).
// The room and her are game masters; the lines, chips, rings, pill and rows are interface drawn by code (rings, bars and keys are UI marks). Text is the face's.
// r: { species, size: [w, h], left: [x, y, w, h], panel: { x, ground }, body: { x, y, w }, tag: [x, y, w, h], radius, tagKey: [x, y, w, h], hand,
//   spots: [{ chapter, at: [x, y], line: [x1, y1, x2, y2], ring: "1,0,..." | "" }],
//   rows: { x, w, h, radius, fill, ring, ringX, frame: { border, fillPct }, cells: [{ chapter, y, petals: "1,0,..", hand }] } }
export const PAGE_CREAM = [246 / 255, 231 / 255, 184 / 255], PAGE_ORANGE = [240 / 255, 122 / 255, 31 / 255], PAGE_INK = [16 / 255, 20 / 255, 28 / 255], PAGE_BLUE = [143 / 255, 208 / 255, 230 / 255], PAGE_GOLD = [1, 201 / 255, 77 / 255];
export const segDist = (px, py, x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / L)); return Math.hypot(px - x1 - t * dx, py - y1 - t * dy); };
export function paintPage(out, x0, y0, x1, y1, f) { const W = out.w, H = out.h; for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, Math.ceil(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, Math.ceil(x1)); x++) { const r = f(x + 0.5, y + 0.5); if (r && r[1] > 0) out.put(y * W + x, r[0], clamp01(r[1])); } }
export const rrectSd = (px, py, x, y, w, h, r) => { const qx = Math.abs(px - (x + w / 2)) - (w / 2 - r), qy = Math.abs(py - (y + h / 2)) - (h / 2 - r); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
function pageEmblem(out, chapter, cx, cy, px) {   // the chapter's 24 x 24 read emblem, nearest-neighbour at px, centred
  const id = `rail-emblem-${chapter}-read-24x24`, src = pixels(id); if (!src) return;
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) { const sx = Math.min(23, Math.floor((x * 24) / px)), sy = Math.min(23, Math.floor((y * 24) / px)), i = (sy * 24 + sx) * 4, a = src[i + 3] / 255, X = Math.round(cx - px / 2) + x, Y = Math.round(cy - px / 2) + y;
    if (a > 0 && X >= 0 && Y >= 0 && X < out.w && Y < out.h) out.put(Y * out.w + X, [src[i] / 255, src[i + 1] / 255, src[i + 2] / 255], a); }
}
function pageRing(out, cx, cy, S, petalStates, chapter) {   // the chapter mark of shared.css/shared.js: a disc and one round-capped petal a trait
  const n = petalStates.length, w = Math.max(5, S * 0.105), R = S / 2 - w / 2 - 1, COL = { 1: PAGE_CREAM, 0: [1, 1, 1], c: PAGE_ORANGE, g: PAGE_BLUE }, ALPHA = { 1: 1, 0: 0.5, c: 1, g: 1 }, gap = n === 1 ? 0 : 0.34;
  paintPage(out, cx - S / 2, cy - S / 2, cx + S / 2, cy + S / 2, (x, y) => { const d = Math.hypot(x - cx, y - cy); return d < R - w / 2 - 1 + 0.5 ? [PAGE_INK, 0.8 * clamp01(R - w / 2 - 1 + 0.5 - d)] : null; });
  petalStates.forEach((s, i) => { const a0 = -Math.PI / 2 + (i * 2 * Math.PI) / n + gap / 2, a1 = -Math.PI / 2 + ((i + 1) * 2 * Math.PI) / n - gap / 2;
    paintPage(out, cx - S / 2, cy - S / 2, cx + S / 2, cy + S / 2, (x, y) => { const rho = Math.hypot(x - cx, y - cy); let d;
      if (n === 1) d = Math.abs(rho - R); else { let th = Math.atan2(y - cy, x - cx); while (th < a0 - 1e-9) th += 2 * Math.PI; if (th <= a1) d = Math.abs(rho - R); else d = Math.min(Math.hypot(x - cx - R * Math.cos(a0), y - cy - R * Math.sin(a0)), Math.hypot(x - cx - R * Math.cos(a1), y - cy - R * Math.sin(a1))); }
      return [COL[s] ?? COL[0], (ALPHA[s] ?? 0.5) * clamp01(w / 2 + 0.5 - d)]; }); });
  pageEmblem(out, chapter, cx, cy, 24 * Math.max(1, Math.round(((S * 0.42) / 24) * 2) / 2));
}
function paintIcon(out, picture, at) {   // a placed picture (square, rgba) at at.left, at.top, at.size wide, nearest-neighbour
  const { rgba, side } = picture;
  for (let row = 0; row < at.size; row++) for (let col = 0; col < at.size; col++) {
    const from = (step) => Math.min(side - 1, Math.floor((step * side) / at.size));
    const src = (from(row) * side + from(col)) * 4;
    const alpha = (rgba[src + 3] / 255) * at.alpha;
    if (alpha > 0) out.put((at.top + row) * out.w + at.left + col, [rgba[src] / 255, rgba[src + 1] / 255, rgba[src + 2] / 255], alpha);
  }
}
// What she can spend: the chip in the pill's own ink, each count's picture at its place (a count of nothing dimmed)
function paintOnHand(out, onHand) {
  const [x, y, width, height] = onHand.rect;   // the figures are the face's text
  const ink = (px, py) => [PAGE_INK, 0.84 * clamp01(0.5 - rrectSd(px, py, x, y, width, height, onHand.radius))];
  paintPage(out, x - 1, y - 1, x + width + 1, y + height + 1, ink);
  for (const item of onHand.items) {
    const found = hasAsset(item.id) ? assetOf(item.id) : null;
    const at = { left: item.x, top: item.y, size: item.px, alpha: item.dim ? 0.4 : 1 };
    if (found) paintIcon(out, { rgba: found.rgba(), side: found.w }, at);
  }
}
// A rounded box of the page: the fill, or the frame (an orange border and a faint orange fill) when it is the one in hand
function paintBox(out, box, look) {
  const { round, fill, hand, F } = look;
  paintPage(out, box.x - 2, box.y - 2, box.x + box.w + 2, box.y + box.h + 2, (px, py) => { const sd = rrectSd(px, py, box.x, box.y, box.w, box.h, round.radius), edge = clamp01(0.5 - sd); if (edge <= 0) return null;
    if (!hand) return [fill.map((v) => v / 255), edge];
    const inner = clamp01(0.5 - (sd + F.border)); return [PAGE_ORANGE, inner > 0.999 ? F.fillPct / 100 : edge - inner * (1 - F.fillPct / 100)]; });
}
// The ring on her picture: an orange border inside the picture's edge
function paintRingPic(out, rp) {
  const [lx, ly, lw, lh] = rp.rect, x0 = lx + rp.inset, y0 = ly + rp.inset, w = lw - 2 * rp.inset, h = lh - 2 * rp.inset;
  paintPage(out, x0 - 2, y0 - 2, x0 + w + 2, y0 + h + 2, (px, py) => { const sd = rrectSd(px, py, x0, y0, w, h, rp.radius), edge = clamp01(0.5 - sd); if (edge <= 0) return null; const inner = clamp01(0.5 - (sd + rp.border)); return edge - inner > 0 ? [PAGE_ORANGE, edge - inner] : null; });
}
// A sleeper on her page: her curled picture (graded to the light now on, as the room's sleepers are) at her awake figure's size and place (the body box: the 304 x 312 cut scaled to its width, its foot on the same ground line),
// solid (straight alpha over the scene), with a soft contact shade under the foot, so that she lies on the ground and none hovers.
function paintSleeper(out, r, [LX, LY, LW, LH]) {
  const curl = hasAsset(r.sleep.curl) ? assetOf(r.sleep.curl) : null; if (!curl) return;
  const k = r.body.w / 304, cw = Math.round(curl.w * k), ch = Math.round(curl.h * k), src = resample(curl.rgba(), curl.w, curl.h, cw, ch);
  const x0 = r.body.x - Math.round(((curl.w - 304) / 2) * k), y0 = r.body.y;
  let l = cw, rr = -1, bot = -1; for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (src[(y * cw + x) * 4 + 3] >= 128) { if (x < l) l = x; if (x > rr) rr = x; if (y > bot) bot = y; }
  if (rr < 0) return;
  const hw = (rr - l + 1) / 2, cx = x0 + (l + rr) / 2, foot = y0 + bot, sh = new Float32Array(out.w * out.h);
  const w = out.w; for (let y = Math.max(0, Math.floor(foot - 0.07 * hw)); y < Math.min(out.h, Math.ceil(foot + 0.1 * hw)); y++) for (let x = Math.max(0, Math.floor(cx - hw)); x < Math.min(w, Math.ceil(cx + hw)); x++) {
    const u = (x + 0.5 - cx) / (hw * 0.92), v = (y + 0.5 - (foot + 0.015 * hw)) / (0.085 * hw); if (u * u + v * v <= 1) sh[y * w + x] = 1; }
  const soft = blur(sh, w, out.h, Math.max(1, 0.06 * hw));
  for (let i = 0; i < soft.length; i++) { const X = i % w, Y = (i / w) | 0; if (soft[i] > 0.004 && X >= LX && Y >= LY && X < LX + LW && Y < LY + LH) out.put(i, [18 / 255, 12 / 255, 6 / 255], 0.6 * soft[i]); }
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const X = x0 + x, Y = y0 + y, i = (y * cw + x) * 4; if (X < LX || Y < LY || X >= LX + LW || Y >= LY + LH || !src[i + 3]) continue; out.put(Y * w + X, [src[i] / 255, src[i + 1] / 255, src[i + 2] / 255], src[i + 3] / 255); }
}
export function pageStagePicture(r) {
  const [W, H] = r.size, [LX, LY, LW, LH] = r.left, out = new Pane(W, H), bg = (r.sleep && pixels(r.sleep.scene)) || pixels("vivarium-near-day-544x408");   // a sleeper's page: the scene in the light now on
  for (let i = 0; i < W * H; i++) { out.c.set(r.panel.ground.map((v) => v / 255), i * 3); out.a[i] = 1; }
  if (bg) { const s = Math.max(LW / 544, LH / 408), bw = Math.round(544 * s), bh = Math.round(408 * s), sc = resample(bg, 544, 408, bw, bh), ox = Math.round((LW - bw) * 0.5), oy = Math.round((LH - bh) * 0.6);
    for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) { const X = x - ox, Y = y - oy; if (X < 0 || Y < 0 || X >= bw || Y >= bh) continue; const i = (Y * bw + X) * 4; out.put((LY + y) * W + LX + x, [sc[i] / 255, sc[i + 1] / 255, sc[i + 2] / 255], 1); } }
  { const cx = LX + LW * 0.45, cy = LY + LH * 0.45, rx = Math.max(LW * 0.45, LW * 0.55) * Math.SQRT2, ry = Math.max(LH * 0.45, LH * 0.55) * Math.SQRT2;   // the shade: clear to 45 % of the ellipse, then 42 % of #080a10 out to the corner
    paintPage(out, LX, LY, LX + LW, LY + LH, (x, y) => { const t = Math.hypot((x - cx) / rx, (y - cy) / ry); return t <= 0.45 ? null : [[8 / 255, 10 / 255, 16 / 255], 0.42 * clamp01((t - 0.45) / 0.55)]; }); }
  if (r.sleep) paintSleeper(out, r, [LX, LY, LW, LH]);
  const body = r.bare || r.sleep ? null : pixels(coatMaster(`mibi-adult-${r.species}-304x312`, r.species, r.coat));
  if (body) { const bw = r.body.w, bh = Math.round((bw * 312) / 304), sc = resample(body, 304, 312, bw, bh);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const X = r.body.x + x, Y = r.body.y + y, i = (y * bw + x) * 4; if (X < LX || Y < LY || X >= LX + LW || Y >= LY + LH || !sc[i + 3]) continue; out.put(Y * W + X, [sc[i] / 255, sc[i + 1] / 255, sc[i + 2] / 255], sc[i + 3] / 255); } }
  for (const s of r.spots) { const [x1, y1, x2, y2] = s.line; paintPage(out, Math.min(x1, x2) - 3, Math.min(y1, y2) - 3, Math.max(x1, x2) + 3, Math.max(y1, y2) + 3, (x, y) => [PAGE_CREAM, 0.85 * clamp01(1.5 - segDist(x, y, x1, y1, x2, y2))]); }
  for (const s of r.spots) { const [cx, cy] = s.at;
    if (s.ring) { const R = 44;   // the focus circle (3 px orange, a 4 px halo at 25 %, a soft glow at 40 %) round the chapter mark
      paintPage(out, cx - R - 26, cy - R - 26, cx + R + 26, cy + R + 26, (x, y) => { const d = Math.hypot(x - cx, y - cy);
        if (d > R + 26) return null; if (d <= R - 3) return null; if (d <= R) return [PAGE_ORANGE, clamp01(R + 0.5 - d)]; if (d <= R + 4) return [PAGE_ORANGE, 0.25]; const g = clamp01(1 - (d - R - 4) / 22); return [PAGE_ORANGE, 0.4 * g * g * 0.8]; });
      pageRing(out, cx, cy, 70, s.ring.split(","), s.chapter); }
    else { paintPage(out, cx - 16, cy - 16, cx + 16, cy + 16, (x, y) => { const d = Math.hypot(x - cx, y - cy); return d <= 15.5 ? (d >= 13 ? [PAGE_CREAM, 0.8 * clamp01(15.5 - d)] : [PAGE_INK, 0.78]) : null; }); pageEmblem(out, s.chapter, cx, cy, 18); } }
  { const [x, y, w, h] = r.tag; paintPage(out, x - 1, y - 1, x + w + 1, y + h + 1, (px, py) => [PAGE_INK, 0.84 * clamp01(0.5 - rrectSd(px, py, x, y, w, h, r.radius))])
    paintKeys(out, { blue: r.tagKey }); }   // the blue key's sign before "All of her": it is the key that opens it
  if (r.onHand) paintOnHand(out, r.onHand);
  const Q = r.rows;   // the chapters' rows: a fill, the chapter's ring at the left, the chapter in hand framed (an orange 2.5 px border, 12 % orange fill)
  for (const c of Q.cells) { paintBox(out, { x: Q.x, y: c.y, w: Q.w, h: Q.h }, { round: Q, fill: Q.fill, hand: c.hand, F: Q.frame }); pageRing(out, Q.x + Q.ringX + Q.ring / 2, c.y + Q.h / 2, Q.ring, c.petals.split(","), c.chapter); }
  for (const b of r.buttons ?? []) paintBox(out, b, { round: { radius: r.buttonRadius }, fill: r.buttonFill, hand: b.ring, F: r.frame });   // the Portrait and Rename buttons under the rows: a row's fill and corner; the one in hand framed as the chapter in hand is
  if (r.ringPic) paintRingPic(out, r.ringPic);
  return out.rgba();
}

// A mibi with a copy past the kind's range: the stretch past "big" tinted blue, and the notch where the kind's own range ends.
function reachStretch(out, bar, right) {
  if (!bar.reach) return;
  const notch = bar.reach, tint = (px, py) => 0.35 * clamp01(0.5 - rrectSd(px, py, notch, bar.y, right - notch, bar.h, bar.h / 2));
  paintPage(out, notch, bar.y - 1, right + 1, bar.y + bar.h + 1, (px, py) => [PAGE_BLUE, tint(px, py)]);
  const tick = (px, py) => 0.95 * clamp01(0.5 - rrectSd(px, py, notch - 1, bar.y - 5, 2, bar.h + 10, 1));
  paintPage(out, notch - 2, bar.y - 6, notch + 2, bar.y + bar.h + 6, (px, py) => [[1, 1, 1], tick(px, py)]);
}
// The blue mark of a copy on a bar (a rounded bar, 16 wide, with a soft halo).
function blueMark(out, x, mark) {
  paintPage(out, x - 8, mark.y - mark.h / 2 - 3, x + 8, mark.y + mark.h / 2 + 3, (px, py) => {
    const sd = rrectSd(px, py, x - 4, mark.y - mark.h / 2, 8, mark.h, 4), cover = clamp01(0.5 - sd);
    if (sd > 8) return null;
    if (cover <= 0) return [PAGE_BLUE, 0.3 * clamp01(1 - sd / 8)];
    return [sd > -2 ? hex("#10202a").map((val) => val / 255) : PAGE_BLUE, cover];
  });
}
// The marks of the copies a cassette wrote: the young one's blue marks (after the lens both copies) and, on the trait it wrote, the copy's
// own blue mark (the lens draws both marks) with the small cassette above it.
function copyMarks(out, scale, cassIcon) {
  if (scale.cop) for (const x of scale.cop.xs) blueMark(out, x, scale.cop);
  const cass = scale.cass;
  if (!cass) return;
  if (!cass.marked) blueMark(out, cass.x, cass);
  paintedIcon(out, cassIcon, cass.icon);
}
// ---- her chapter: the scale (station-match-5; the accepted walk-4-scale and walk-4-copies) ----
// One opaque picture (the Library's page, or her chapter's wide form with `panel`): her close up with the ring on the chapter's place (a lens of the same master, enlarged), or, once the lens has been pointed at the trait, the room at dusk with the
// two copies she carries side by side in a blue lens; the tray (the chapter's ring, the trait chips with the one in hand lit), the kind's pictured ends and middle as round portraits, the bar, her gold mark, the
// others' small faces and the legend's marks. Game masters (the room, her coat variants, the 64 px faces) are cut and placed, never drawn; the ring, lens rims, chips, bar and marks are interface drawn by code.
// Text is the face's. r: { species, size: [w, h], dusk, copies, body: { left, top, w }, lens: { cx, cy, d, zoom }, halves: [master, master] | null, tray: { top, h, fade }, ring: { cx, cy, s, chapter, petals },
//   panel: { x } | null (the right column from x, flat), tray (the bottom band, when there is no panel), chips: [{ x, y, w, h, on, scale }], ends: [{ cx, cy, d, master }], bar: { x0, x1, y, h, over, grad: [[r, g, b] x 3], ticks: [x..], tick: [y0, y1] }, rough: [x0, x1, y, h] | null, she: { x, y, d } | null,
//   cop: { xs: [a, b], y, h } | null, link: { x0, x1, y, h } | null, pins: [{ x, top, face, her }], legend: { dot: [x, y] | null, bar: [x, y, w, h] | null } }
const sample = (rgba, sw, i) => [rgba[i * 4] / 255, rgba[i * 4 + 1] / 255, rgba[i * 4 + 2] / 255, rgba[i * 4 + 3] / 255];
export function roomRGB(W, H, id, zoom, blur) {   // the room covered to the window (centred across, 60 % down), enlarged about the centre and blurred (box passes), as RGB 0..1; null when it is not placed
  const bg = pixels(id); if (!bg) return null;
  const s = Math.max(W / 544, H / 408), bw = Math.round(544 * s), bh = Math.round(408 * s), sc = resample(bg, 544, 408, bw, bh), ox = Math.round((W - bw) * 0.5), oy = Math.round((H - bh) * 0.6), c = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = Math.min(bw - 1, Math.max(0, Math.round((x - W / 2) / zoom + W / 2) - ox)), Y = Math.min(bh - 1, Math.max(0, Math.round((y - H / 2) / zoom + H / 2) - oy)), i = (Y * bw + X) * 4; c.set([sc[i] / 255, sc[i + 1] / 255, sc[i + 2] / 255], (y * W + x) * 3); }
  for (let pass = 0; pass < (blur ? 3 : 0); pass++) for (const horiz of [true, false]) { const t = new Float32Array(c.length), n = horiz ? W : H, m = horiz ? H : W, k = Math.round(blur * 0.55);
    for (let b = 0; b < m; b++) for (let a = 0; a < n; a++) { let r = 0, g = 0, bl = 0, cnt = 0; for (let d = -k; d <= k; d++) { const q = Math.min(n - 1, Math.max(0, a + d)), j = (horiz ? b * W + q : q * W + b) * 3; r += c[j]; g += c[j + 1]; bl += c[j + 2]; cnt++; } const o = (horiz ? b * W + a : a * W + b) * 3; t[o] = r / cnt; t[o + 1] = g / cnt; t[o + 2] = bl / cnt; }
    c.set(t); }
  return c;
}
export function sprite(out, rgba, sw, sh, left, top, w, o = {}) {   // a master placed at (left, top), w wide, through an optional brightness / contrast, a mirror (flip: a master that faces the other way) and a coverage clip (x, y) -> 0..1, in picture pixels
  const h = Math.round((w * sh) / sw), sc = resample(rgba, sw, sh, w, h), br = o.bright ?? 1, ct = o.contrast ?? 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = Math.round(left) + x, Y = Math.round(top) + y; if (X < 0 || Y < 0 || X >= out.w || Y >= out.h) continue; const [r, g, b, a] = sample(sc, w, y * w + (o.flip ? w - 1 - x : x)); if (!a) continue; const cv = o.clip ? o.clip(X + 0.5, Y + 0.5) : 1; if (cv <= 0) continue;
    out.put(Y * out.w + X, [r, g, b].map((v) => clamp01(((v * br - 0.5) * ct) + 0.5)), a * cv); }
}
export const discClip = (cx, cy, rad) => (x, y) => clamp01(rad + 0.5 - Math.hypot(x - cx, y - cy));
function discRim(out, cx, cy, rad, wid, col, alpha, glow) {   // a ring (wid wide, inside rad), a 2 px dark ring outside it and a soft glow of the same colour
  paintPage(out, cx - rad - 40, cy - rad - 40, cx + rad + 40, cy + rad + 40, (x, y) => { const d = Math.hypot(x - cx, y - cy);
    if (d <= rad - wid) return null; if (d <= rad) return [col, alpha * clamp01(rad + 0.5 - d) * clamp01(d - (rad - wid) + 0.5)];
    if (d <= rad + 2) return [[8 / 255, 12 / 255, 16 / 255], 0.5]; const g = clamp01(1 - (d - rad - 2) / glow); return g > 0 ? [col, 0.45 * g * g] : null; });
}
const FACE_BG = hex("#141922").map((v) => v / 255);
// A round face: the mibi's 64 px picture clipped to a disc on a dark ground, in a ring of width `wr` (disc { cx, cy, R, wr }; ring { rim, alpha }).
function faceDisc(out, face, disc, ring) {
  const { cx, cy, R, wr } = disc, at = (x, y) => Math.hypot(x - cx, y - cy), e = face ? assetEntry(face) : null;
  const f = e && e.status !== "empty" ? assetOf(face).rgba() : null;   // a baked face, or one made from the kind's stand (pictures.mjs)
  const draw = (paint) => paintPage(out, cx - R - 2, cy - R - 2, cx + R + 2, cy + R + 2, (x, y) => paint(at(x, y)));
  draw((d) => (d <= R - wr + 0.5 ? [FACE_BG, clamp01(R - wr + 0.5 - d)] : null));
  if (f) sprite(out, f, 64, 64, cx - R, cy - R, 2 * R, { clip: discClip(cx, cy, R - wr) });
  draw((d) => (d > R - wr && d <= R + 0.5 ? [ring.rim, ring.alpha * clamp01(R + 0.5 - d) * clamp01(d - (R - wr) + 0.5)] : null));
}
// A small face of a kind page's right column and of her chapter's set screen: gold ring for her, cream for the others
function kinDisc(out, k) {
  faceDisc(out, k.face, { cx: k.x + k.d / 2, cy: k.y + k.d / 2, R: k.d / 2, wr: k.her ? 2 : 1.5 }, { rim: k.her ? PAGE_GOLD : PAGE_CREAM, alpha: k.her ? 1 : 0.7 });
}
// A stretch of a bar that was seen from afar (the board's dashed white), drawn at the bar's own size: a pill's rim, cream, four pixels on and four off along x
export function seenStretch(out, x0, x1, y, h) {
  paintPage(out, x0 - 2, y - 2, x1 + 2, y + h + 2, (px, py) => { const sd = rrectSd(px, py, x0, y, x1 - x0, h, h / 2), e = clamp01(0.5 - sd); return e > 0 && sd > -2 && Math.floor(px / 4) % 2 === 0 ? [PAGE_CREAM, 0.95 * e] : null; });
}
// A round portrait cut from a window of its master (the end's own, else the trait chip's), mirrored where the end says so
function windowDisc(out, e, en, px) {
  const [wx, wy, ww] = e.window ?? CHIP_WINDOW, at = [e.flip ? en.w - wx - ww : wx, wy, ww, ww];
  const sq = cropPixels({ w: en.w, h: en.h, rgba: px }, at, ww, ww, (c) => c);
  sprite(out, sq.rgba, ww, ww, e.cx - e.d / 2 - 1, e.cy - e.d / 2 - 1, 78, { flip: e.flip, clip: discClip(e.cx, e.cy, e.d / 2 - 2) });
}
// A card of a set with no picture draws no square: the word wears the rim (gold or blue).
function bareRim(out, card) {
  const [bx, by, bw, bh] = card.bare, col = card.rim === "gold" ? PAGE_GOLD : card.rim === "blue" ? PAGE_BLUE : null;
  const rim = (px, py) => {
    const sd = rrectSd(px, py, bx, by, bw, bh, 8), edge = clamp01(0.5 - sd) * clamp01(sd + 2.5);
    return edge > 0 ? [col, edge] : null;
  };
  if (col) paintPage(out, bx - 2, by - 2, bx + bw + 2, by + bh + 2, rim);
}
// ... and the "she shows" pill sits under it.
function barePill(out, set, card) {
  const pill = set.pill, pxx = card.x + card.s / 2 - pill.w / 2, pyy = card.y + pill.dy;
  const tint = card.pill === "blue" ? PAGE_BLUE : PAGE_GOLD;
  paintPage(out, pxx - 1, pyy - 1, pxx + pill.w + 1, pyy + pill.h + 1, (px, py) => {
    return [tint, clamp01(0.5 - rrectSd(px, py, pxx, pyy, pill.w, pill.h, 10))];
  });
}
function paintBareCards(out, set) {
  for (const card of set.cards.filter((one) => one.bare)) {
    bareRim(out, card);
    if (card.pill) barePill(out, set, card);
  }
}
export function pageScalePicture(r) {
  const [W, H] = r.size, out = new Pane(W, H), roomId = `vivarium-near-${r.dusk ? "dusk" : "day"}-544x408`, LW = r.panel ? r.panel.x : W, room = roomRGB(LW, H, roomId, r.dusk ? 1 : 1.5, r.dusk ? 0 : 5), hex6 = (h) => hex(h).map((v) => v / 255), L = r.lens, S = r.sc, lg = S.legend;
  for (let i = 0; i < W * H; i++) { const x = i % W, j = Math.floor(i / W) * LW + x; if (room && x < LW) out.c.set(room.subarray(j * 3, j * 3 + 3), i * 3); else out.c.set([27 / 255, 32 / 255, 42 / 255], i * 3); out.a[i] = 1; }
  const body = pixels(coatMaster(`mibi-adult-${r.species}-304x312`, r.species, r.coat));
  if (body) sprite(out, body, 304, 312, r.body.left, r.body.top, r.body.w);
  { const q = r.dusk ? 0.5 : 0.16, col = r.dusk ? [6 / 255, 8 / 255, 14 / 255] : [8 / 255, 10 / 255, 16 / 255]; paintPage(out, 0, 0, LW, H, () => [col, q]); }
  if (r.dusk && r.halves) {   // the two copies side by side: the room as it is behind, then each master, enlarged and brightened, half a lens each, a blue bar between
    const roomHi = roomRGB(LW, H, roomId, 1, 0), box = [L.cx - L.d / 2, L.cy - L.d / 2], half = r.halves.length === 1 ? L.d : L.d / 2;   // one master (a set's hidden look) fills the lens
    for (const [k, id] of r.halves.entries()) { const px = pixels(id), x0 = box[0] + k * half, clip = (x, y) => (x >= x0 && x < x0 + half ? discClip(L.cx, L.cy, L.d / 2)(x, y) : 0);
      if (roomHi) paintPage(out, x0, box[1], x0 + half, box[1] + L.d, (x, y) => { const c = clip(x, y); if (c <= 0) return null; const j = (Math.floor(y) * LW + Math.floor(x)) * 3; return [[Math.min(1, roomHi[j] * 1.15), Math.min(1, roomHi[j + 1] * 1.15), Math.min(1, roomHi[j + 2] * 1.15)], c]; });
      if (px) sprite(out, px, 304, 312, box[0] + (L.ox ?? -63), box[1] + (L.oy ?? -190), L.zoomW, { bright: 1.35, contrast: 1.06, clip }); }
    if (r.halves.length > 1) paintPage(out, L.cx - 2, L.cy - L.d / 2, L.cx + 2, L.cy + L.d / 2, (x, y) => [PAGE_BLUE, discClip(L.cx, L.cy, L.d / 2)(x, y)]);
    discRim(out, L.cx, L.cy, L.d / 2, 4, PAGE_BLUE, 1, 30);
  } else if (!r.dusk) {   // the ring on the chapter's place: a lens of the same master, enlarged and brightened so the fur reads
    if (body) sprite(out, body, 304, 312, L.cx - L.fx * L.zoomW, L.cy - L.fy * Math.round((L.zoomW * 312) / 304), L.zoomW, { bright: 1.3, contrast: 1.06, clip: discClip(L.cx, L.cy, L.d / 2) });
    discRim(out, L.cx, L.cy, L.d / 2, 4, PAGE_GOLD, 1, 30);
  }
  if (r.panel) paintPage(out, LW, 0, W, H, () => [PAGE_INK, 1]);   // her chapter: the right column is a flat panel, her close up the left
  else { const T = r.tray, g = (t) => (t < T.fade ? (0.92 * t) / T.fade : 0.92 + (0.05 * (t - T.fade)) / (T.h - T.fade)); paintPage(out, 0, T.top - 0, W, H, (x, y) => [PAGE_INK, g(y - T.top)]); }
  { const q = r.ring; pageRing(out, q.cx, q.cy, q.s, q.petals.split(","), q.chapter); }
  for (const c of r.chips) { paintPage(out, c.x - 1, c.y - 1, c.x + c.w + 1, c.y + c.h + 1, (x, y) => [c.on ? hex6("#f6e7b8") : [1, 1, 1], (c.on ? 1 : 0.07) * clamp01(0.5 - rrectSd(x, y, c.x, c.y, c.w, c.h, c.h / 2 - 2))]);
    const gx = c.x + 11 + 5, gy = c.y + c.h / 2, bar = c.on ? [40 / 255, 34 / 255, 22 / 255] : PAGE_CREAM, dot = c.on ? [64 / 255, 50 / 255, 19 / 255] : PAGE_GOLD;
    if (c.scale) { paintPage(out, gx - 1, gy - 3, gx + 14, gy + 3, (x, y) => [bar, (c.on ? 0.7 : 0.45) * clamp01(2.5 - Math.abs(y - gy)) * clamp01(x - gx + 1) * clamp01(gx + 14 - x)]); paintPage(out, gx + 1, gy - 6, gx + 11, gy + 6, (x, y) => [dot, clamp01(5.5 - Math.hypot(x - gx - 6, y - gy))]); }
    else for (const [k, col] of [[0, bar], [1, dot], [2, bar]]) paintPage(out, gx + k * 6, gy - 4, gx + k * 6 + 5, gy + 4, () => [col, c.on ? 0.8 : 0.6]); }
  { const Q = r.set ?? { cards: [], kin: [] }, GOLD = PAGE_GOLD, BLUE = PAGE_BLUE, dash = (x, y, cx, cy, per) => ((Math.atan2(y - cy, x - cx) + Math.PI) / (2 * Math.PI)) * per % 10 < 6;   // a set's cards (walk-4-set: .card u, 70 lp, radius 13)
    paintBareCards(out, Q); for (const c of Q.cards.filter((card) => !card.bare)) { const { x, y, s } = c, cx = x + s / 2, cy = y + s / 2, per = 4 * s, own = clamp01, inside = (X, Y) => own(0.5 - rrectSd(X, Y, x, y, s, s, 13));
      paintPage(out, x - 28, y - 28, x + s + 28, y + s + 28, (px, py) => { const sd = rrectSd(px, py, x, y, s, s, 13);
        if (c.rim === "gold" && sd > 0) return sd <= 3 ? [GOLD, 0.25 * clamp01(3.5 - sd) + 0.4] : (1 - (sd - 3) / 18) > 0 ? [GOLD, 0.55 * (1 - (sd - 3) / 18) ** 2] : null;
        if (c.rim === "blue" && sd > 0) return sd > 3.5 && sd <= 7.5 ? (dash(px, py, cx, cy, per + 40) ? [BLUE, clamp01(0.5 - Math.abs(sd - 5.5) + 1.75)] : [BLUE, 0.28 * clamp01(1 - (sd - 7.5) / 12)]) : sd > 7.5 && sd < 22 ? [BLUE, 0.5 * (1 - (sd - 7.5) / 14.5) ** 2] : null;
        return null; });
      paintPage(out, x - 1, y - 1, x + s + 1, y + s + 1, (px, py) => [hex6("#141922"), inside(px, py)]);
      const px0 = c.master ? pixels(c.master) : null; if (px0) { const k = s / c.window[2], { w: mw, h: mh } = assetEntry(c.master); sprite(out, px0, mw, mh, x - c.window[0] * k, y - c.window[1] * k, Math.round(mw * k), { bright: c.bright, flip: c.flip, clip: inside }); }
      const wid = c.rim === "gold" ? 4 : 2, col = c.rim === "gold" ? GOLD : PAGE_CREAM, al = c.rim === "gold" ? 1 : c.rim === "dash" ? 0.5 : 0.8;
      paintPage(out, x - 1, y - 1, x + s + 1, y + s + 1, (px, py) => { const sd = rrectSd(px, py, x, y, s, s, 13), e = clamp01(0.5 - sd) * clamp01(sd + wid + 0.5); if (e <= 0) return null; if (c.rim === "dash" && !dash(px, py, cx, cy, per)) return null; return [col, al * e]; });
      if (c.pill) { const P = Q.pill, pw = P.w, ph = P.h, pxx = cx - pw / 2, pyy = y + P.dy; paintPage(out, pxx - 1, pyy - 1, pxx + pw + 1, pyy + ph + 1, (px, py) => [c.pill === "blue" ? hex6("#8fd0e6") : GOLD, clamp01(0.5 - rrectSd(px, py, pxx, pyy, pw, ph, 10))]); } }
    for (const c of Q.cards) if (c.cass) paintedIcon(out, r.cassIcon, c.cass);   // the small cassette on the card of the look it gave her
    for (const k of Q.kin) kinDisc(out, k); }   // the small faces: 28 lp discs in a ring (gold for her)
  for (const e of S.ends.filter((x) => x.master)) {   // a round portrait: the kind's coat in a 2 px cream ring; none placed, none drawn
    paintPage(out, e.cx - e.d / 2 - 1, e.cy - e.d / 2 - 1, e.cx + e.d / 2 + 1, e.cy + e.d / 2 + 1, (x, y) => { const d = Math.hypot(x - e.cx, y - e.cy); return d <= e.d / 2 - 2 + 0.5 ? [hex6("#141922"), clamp01(e.d / 2 - 2 + 0.5 - d)] : d <= e.d / 2 + 0.5 ? [PAGE_CREAM, 0.7 * clamp01(e.d / 2 + 0.5 - d) * clamp01(d - (e.d / 2 - 2) + 0.5)] : null; });
    const px = pixels(e.master), en = assetEntry(e.master);
    if (px && !e.window && en.w === ART[0] && en.h === ART[1]) sprite(out, px, 304, 312, e.cx - e.d / 2 + 2 - 3, e.cy - e.d / 2 + 2 - 3, 78, { clip: discClip(e.cx, e.cy, e.d / 2 - 2) });
    else if (px) windowDisc(out, e, en, px); }   // a signed 128 x 160 trait chip (Signature size), an eye picture (Eyes) or a window of a coat (Ears)
  const B = S.bar ?? { x0: 0, x1: 1, over: 0, y: -9, h: 1, ticks: [], tick: [0, 0], grad: [[0, 0, 0], [0, 0, 0], [0, 0, 0]] }, bx0 = B.x0 - B.over, bx1 = B.x1 + B.over, gradAt = (t) => grad([[0, B.grad[0]], [0.5, B.grad[1]], [1, B.grad[2]]], t);
  for (const x of B.ticks) paintPage(out, x - 1, B.tick[0], x + 1, B.tick[1], () => [PAGE_CREAM, 0.55]);
  if (S.bar) paintPage(out, bx0 - 5, B.y - 5, bx1 + 5, B.y + B.h + 5, (x, y) => { const sd = rrectSd(x, y, bx0, B.y, bx1 - bx0, B.h, B.h / 2), outer = clamp01(0.5 - (sd - 3)), edge = clamp01(0.5 - sd), inner = clamp01(0.5 - (sd + 1.5)); if (outer <= 0) return null;
    if (edge <= 0) return [PAGE_INK, 0.6 * outer]; return inner > 0.99 ? [gradAt((x - bx0) / (bx1 - bx0)).map((v) => v / 1), 1] : [PAGE_CREAM, 0.75 * edge]; }); reachStretch(out, B, bx1);
  if (S.rough) { const [x0, x1, y, h] = S.rough; paintPage(out, x0 - 2, y - 2, x1 + 2, y + h + 2, (px, py) => { const sd = rrectSd(px, py, x0, y, x1 - x0, h, h / 2), e = clamp01(0.5 - sd); return e <= 0 ? null : sd > -2 ? [PAGE_GOLD, e] : [PAGE_GOLD, 0.34 * e]; }); }
  for (const [a, b] of S.seen ?? []) seenStretch(out, bx0 + a * (bx1 - bx0), bx0 + b * (bx1 - bx0), B.y - 5, B.h + 10);
  if (S.link) { const { x0, x1, y, h } = S.link; paintPage(out, x0 - 2, y - 1, x1 + 2, y + h + 1, (px, py) => { const sd = rrectSd(px, py, x0, y - 12, x1 - x0, h + 12, 8), e = clamp01(0.5 - sd), i = clamp01(0.5 - (sd + 2)); return py < y || e <= 0 ? null : [PAGE_BLUE, e - i]; }); }
  copyMarks(out, S, r.cassIcon);
  for (const p of S.pins) {   // a pin: a 9 px stem, the mibi's 64 px face as a 34 px disc in a ring (gold and 2.5 px for her)
    paintPage(out, p.x - 1, p.top, p.x + 1, p.top + 9, () => [PAGE_CREAM, 0.6]);
    faceDisc(out, p.face, { cx: p.x, cy: p.top + 9 + 17, R: 17, wr: p.her ? 2.5 : 1.5 }, { rim: p.her ? PAGE_GOLD : PAGE_CREAM, alpha: p.her ? 1 : 0.75 }); }
  if (S.she) { const { x, y, d } = S.she, R = d / 2;   // her gold mark: a disc with a dark 3 px ring, a gold outline and a glow
    paintPage(out, x - R - 22, y - R - 22, x + R + 22, y + R + 22, (px, py) => { const q = Math.hypot(px - x, py - y); if (q <= R - 3) return [PAGE_GOLD, clamp01(R - 3 + 0.5 - q)]; if (q <= R) return [hex6("#1b202a"), 1]; if (q <= R + 2) return [PAGE_GOLD, clamp01(R + 2.5 - q)]; const g = clamp01(1 - (q - R - 2) / 20); return g > 0 ? [PAGE_GOLD, 0.5 * g * g] : null; }); }
  if (lg.dot) paintPage(out, lg.dot[0] - 12, lg.dot[1] - 12, lg.dot[0] + 12, lg.dot[1] + 12, (x, y) => { const q = Math.hypot(x - lg.dot[0], y - lg.dot[1]); return q <= 6 ? [PAGE_GOLD, clamp01(6.5 - q)] : q < 12 ? [PAGE_GOLD, 0.35 * (1 - (q - 6) / 6)] : null; });
  if (lg.bar) { const [x, y, w, h] = lg.bar; paintPage(out, x - 1, y - 1, x + w + 1, y + h + 1, (px, py) => [hex6("#8fd0e6"), clamp01(0.5 - rrectSd(px, py, x, y, w, h, 3))]); }
  if (lg.cass) paintedIcon(out, r.cassIcon, lg.cass);
  return out.rgba();
}

// A signed mark at its own size, over the card it belongs to (the goal's, views/goal-block-view.mjs and land-props.mjs);
// a master not yet loaded holds the face until it is (assets.mjs MasterPending).
export function signedMark(out, mark) {
  if (!mark) return;
  const entry = assetEntry(mark.id);
  sprite(out, assetOf(mark.id).rgba(), entry.w, entry.h, mark.x, mark.y, entry.w);
}

// The Station's own focus ring (frame.json focus.ring), inside the box: 1 px void, 2 px focus colour, 1 px void
const rgbOf = (name) => RGB[C[name]].map((byte) => byte / 255);
function paintRowRing(out, ring) {
  const { x: left, y: top, w: width, h: height, radius } = ring, core = rgbOf("focus"), key = rgbOf("void");
  paintPage(out, left - 1, top - 1, left + width + 1, top + height + 1, (px, py) => {
    const depth = -rrectSd(px, py, left, top, width, height, radius);
    const cover = clamp01(depth + 0.5) * clamp01(4.5 - depth);
    return cover > 0 ? [depth >= 1 && depth < 3 ? core : key, cover] : null;
  });
}

// A pill: a rounded bar with the page's dark fill, its ends as round as it is tall
function paintPill(out, { x: left, y: top, w: width, h: height }) {
  const fill = [27 / 255, 33 / 255, 52 / 255];
  paintPage(out, left - 2, top - 2, left + width + 2, top + height + 2, (px, py) => {
    const cover = clamp01(0.5 - rrectSd(px, py, left, top, width, height, height / 2));
    return cover <= 0 ? null : [fill, 0.94 * cover];
  });
}

// ---- her board (station-match-7; the accepted walk-5-glance): every trait of her kind as one small row in its own shape, grouped by chapter ----
// One opaque picture of the phone window: the room blurred under a shade, her, a head (emblem) a chapter and a row a trait: a scale is a 124 lp bar with her gold mark, a stretch (a doing seen a few times) or
// nothing (shut: not looked at), the blue ticks of the two copies once the lens was used and small dots for your others; a set is a row of 21 lp squares (gold hers, dashed blue the one she carries, pale a look one of yours
// has), then the legend. The words (names, notes, legend) are the face's. r: { species, size, body: { left, top, w }, groups: [{ chapter, x, y, dim, rows: [{ cy, bx, shut, scale: { w, at, rough: [a, b] | null, copies: [a, b] | null, others: [t..] } | null, set: { n, step, found: [i..], shows, carries } | null }] }],
//   legend: { y, items: [{ x, kind }] }, marks: [{ id, x, y }] (signed marks at their own size) }
export function pageBoardPicture(r) {
  const [W, H] = r.size, out = new Pane(W, H), room = roomRGB(W, H, "vivarium-near-day-544x408", 1.2, 6), CREAM = PAGE_CREAM, hex6 = (h) => hex(h).map((v) => v / 255), L = r.legend;
  for (let i = 0; i < W * H; i++) { if (room) out.c.set(room.subarray(i * 3, i * 3 + 3), i * 3); else out.c.set([27 / 255, 32 / 255, 42 / 255], i * 3); out.a[i] = 1; }
  paintPage(out, 0, 0, W, H, (x, y) => [[12 / 255, 15 / 255, 22 / 255], y < 190 ? 0.5 + (0.38 * y) / 190 : 0.88 + (0.06 * (y - 190)) / (H - 190)]);
  const body = r.body ? pixels(coatMaster(`mibi-adult-${r.species}-304x312`, r.species, r.coat)) : null; if (body) sprite(out, body, 304, 312, r.body.left, r.body.top, r.body.w);
  if (r.pill) paintPill(out, r.pill);   // the "Both copies" door under her name: a pill, its word is the face's
  if (r.rowRing) paintRowRing(out, r.rowRing);   // the ring on one row of the "Both copies" grid
  const GREEN = [0.45, 0.8, 0.5];   // the shelf's board (station step 9-1) adds green (where the young of your pods can land) and dashed white (seen from afar); no other new mark
  if (r.pod) { const px = pixels(r.pod.id) ?? assetOf(r.pod.id)?.rgba?.() ?? null; if (px) sprite(out, px, 144, 176, r.pod.x, r.pod.y, r.pod.w); }   // the kind's pod: a built picture (pictures.mjs), as the nursery draws it
  const dashOn = (x, y, cx, cy, per) => ((Math.atan2(y - cy, x - cx) + Math.PI) / (2 * Math.PI)) * per % 7 < 4;
  for (const a of (r.alone ?? []).filter((one) => one.master)) {   // "hers alone": a tile a line, the same marks as the legend (a gold disc: she stands at the end of a scale; a gold square: the look she shows; a dashed blue square: the look she carries)
    const cx = a.x + a.d / 2, cy = a.y + a.d / 2, R = a.d / 2, rad = a.kind === "scale" ? R : 11;
    if (a.rim !== "none") paintPage(out, a.x - 4, a.y - 4, a.x + a.d + 4, a.y + a.d + 4, (px, py) => { const sd = rrectSd(px, py, a.x, a.y, a.d, a.d, rad), e = clamp01(0.5 - sd); if (e <= 0) return null; if (a.rim === "seen") return sd > -3 && dashOn(px, py, cx, cy, 84) ? [CREAM, 0.9 * e] : [hex6("#141922"), e]; return sd > -3 ? [a.rim === "green" ? GREEN : a.kind === "carries" ? CREAM : PAGE_GOLD, (a.kind === "carries" ? 0.85 : 1) * e] : [hex6("#141922"), e]; });
    const mpx = a.master ? pixels(a.master) : null;   // the signed crop where a look maps (a coat end: the whole round master as the portrait discs; a look: the card's square window), inside the tile's 3 px rim
    if (mpx && a.kind === "scale") { const k = a.d / 76; sprite(out, mpx, 304, 312, Math.round(cx - a.d / 2 + (2 - 3) * k), Math.round(cy - a.d / 2 + (2 - 3) * k), Math.round(78 * k), { clip: discClip(cx, cy, R - 3) }); }
    else if (mpx && a.window) { const k = (a.d - 6) / a.window[2], inX = a.x + 3, inY = a.y + 3, inD = a.d - 6, { w: mw, h: mh } = assetEntry(a.master); sprite(out, mpx, mw, mh, inX - a.window[0] * k, inY - a.window[1] * k, Math.round(mw * k), { bright: a.kind === "carries" ? 1.25 : 1, flip: a.flip, clip: (X, Y) => clamp01(0.5 - rrectSd(X, Y, inX, inY, inD, inD, 8)) }); }
    else if (a.kind === "scale") paintPage(out, cx - 9, cy - 9, cx + 9, cy + 9, (px, py) => [PAGE_GOLD, clamp01(9.5 - Math.hypot(px - cx, py - cy))]);
    else if (a.kind === "shows") paintPage(out, cx - 10, cy - 10, cx + 10, cy + 10, (px, py) => [PAGE_GOLD, clamp01(0.5 - rrectSd(px, py, cx - 9, cy - 9, 18, 18, 3))]);
    if (a.kind === "carries") paintPage(out, a.x - 8, a.y - 8, a.x + a.d + 8, a.y + a.d + 8, (px, py) => { const sd = rrectSd(px, py, a.x - 3.5, a.y - 3.5, a.d + 7, a.d + 7, 14), e = clamp01(1.75 - Math.abs(sd + 1.25)); return e > 0 && dashOn(px, py, cx, cy, 84) ? [PAGE_BLUE, e] : null; });
  }
  // a signed mark at its own size over its card (the goal's); a master not yet loaded holds the face (assets.mjs MasterPending)
  for (const mark of r.marks ?? []) signedMark(out, mark);
  for (const g of r.groups) {
    pageEmblem(out, g.chapter, g.x + 12, g.y + 13, 24);
    if (g.dim) paintPage(out, g.x, g.y, g.x + 24, g.y + 26, () => [[12 / 255, 15 / 255, 22 / 255], 0.4]);
    for (const w of g.rows) {
      const cy = w.cy;
      if (w.gold != null) paintPage(out, w.gold - 12, cy - 12, w.gold + 12, cy + 12, (px, py) => { const d = Math.hypot(px - w.gold, cy - py); return d <= 5 ? [PAGE_GOLD, clamp01(5.5 - d)] : d < 12 ? [PAGE_GOLD, 0.3 * (1 - (d - 5) / 7)] : null; });
      if (w.scale) { const q = w.scale, x = (t) => w.bx + 9 + t * (q.w - 18), x0 = w.bx + 3, x1 = w.bx + q.w - 3, open = q.at != null || !!q.rough || !!q.open;
        paintPage(out, x0 - 2, cy - 6, x1 + 2, cy + 6, (px, py) => { const sd = rrectSd(px, py, x0, cy - 3.5, x1 - x0, 7, 3.5), e = clamp01(0.5 - sd); if (e <= 0) return null; return open ? [CREAM, 0.3 * e] : sd > -1.5 ? [CREAM, 0.42 * e] : null; });
        const stretch = (g, seen) => { const a = Math.min(x(g[0]), x(g[1]) - 10), b = Math.max(x(g[1]), a + 10); paintPage(out, a - 2, cy - 9, b + 2, cy + 9, (px, py) => { const sd = rrectSd(px, py, a, cy - 7, b - a, 14, 7), e = clamp01(0.5 - sd); if (e <= 0) return null; if (seen) return sd > -1.5 && Math.floor(px / 4) % 2 === 0 ? [CREAM, 0.95 * e] : null; return sd > -1.5 ? [GREEN, e] : [GREEN, 0.45 * e]; }); };
        for (const g of q.green ?? []) stretch(g, false); for (const g of q.seen ?? []) stretch(g, true);
        if (q.rough) { const a = x(q.rough[0]), b = x(q.rough[1]); paintPage(out, a - 2, cy - 9, b + 2, cy + 9, (px, py) => { const sd = rrectSd(px, py, a, cy - 7, b - a, 14, 7), e = clamp01(0.5 - sd); return e <= 0 ? null : sd > -1.5 ? [PAGE_GOLD, e] : [PAGE_GOLD, 0.4 * e]; }); }
        if (q.copies) { const [a, b] = q.copies.map(x).sort((p, s) => p - s); paintPage(out, a, cy + 9.2, b + 1, cy + 11.7, () => [PAGE_BLUE, 1]);
          for (const t of q.copies) paintPage(out, x(t) - 3, cy - 10, x(t) + 3, cy + 11, (px, py) => [PAGE_BLUE, clamp01(0.5 - rrectSd(px, py, x(t) - 2, cy - 9, 4, 19, 2))]); }
        if (q.at != null) paintPage(out, x(q.at) - 9, cy - 9, x(q.at) + 9, cy + 9, (px, py) => { const d = Math.hypot(px - x(q.at), py - cy); return d <= 5.75 ? [PAGE_GOLD, clamp01(6 - d)] : d <= 7.25 ? [hex6("#1b202a"), clamp01(7.5 - d)] : null; });
        // your others' dots come after her mark, or one close to hers sat under its dark ring
        for (const t of q.others) paintPage(out, x(t) - 4, cy - 4, x(t) + 4, cy + 4, (px, py) => [CREAM, 0.8 * clamp01(3.7 - Math.hypot(px - x(t), py - cy))]); }
      if (w.set) { const q = w.set, sx = (i) => w.bx + 13 + i * q.step, sq = (i, h, col, al, edge) => paintPage(out, sx(i) - h - 1, cy - h - 1, sx(i) + h + 1, cy + h + 1, (px, py) => { const sd = rrectSd(px, py, sx(i) - h, cy - h, 2 * h, 2 * h, 2.5), e = clamp01(0.5 - sd); if (e <= 0) return null; return edge ? (sd > -edge ? [col, al * e] : null) : [col, al * e]; });
        for (let i = 0; i < q.n; i++) { const found = q.found.includes(i); sq(i, 5, hex6("#1a1f29"), 1); if (found) sq(i, 5, CREAM, 0.62); else sq(i, 5, CREAM, 0.42, 1.5); }
        const rim = (i, col, dash) => paintPage(out, sx(i) - 10, cy - 10, sx(i) + 10, cy + 10, (px, py) => { const sd = rrectSd(px, py, sx(i) - 8, cy - 8, 16, 16, 4), e = clamp01(0.5 - sd); return e > 0 && sd > -2 && (!dash || dashOn(px, py, sx(i), cy, 40)) ? [col, e] : null; });
        for (const i of q.green ?? []) rim(i, GREEN, false); for (const i of q.seen ?? []) if (!(q.green ?? []).includes(i)) rim(i, CREAM, true);
        if (q.shows != null) sq(q.shows, 7, PAGE_GOLD, 1);
        if (q.carries != null) { const cx = sx(q.carries); paintPage(out, cx - 13, cy - 13, cx + 13, cy + 13, (px, py) => { const sd = rrectSd(px, py, cx - 10.5, cy - 10.5, 21, 21, 5), e = clamp01(1.75 - Math.abs(sd + 1.25)); return e > 0 && dashOn(px, py, cx, cy, 84) ? [PAGE_BLUE, e] : null; }); } } } }
  for (const k of r.kin ?? []) kinDisc(out, k);
  if (r.pins) { const [x, y, w, h] = r.pins; paintPage(out, x - 2, y - 2, x + w + 2, y + h + 2, (px, py) => { const sd = rrectSd(px, py, x, y, w, h, 10); return sd <= 0.5 && sd > -1 ? [[152 / 255, 157 / 255, 152 / 255], 0.35 * clamp01(0.5 - sd)] : null; }); }   // the place kept for the pins: an outline, empty
  if (r.ring) { const [x, y, w, h] = r.ring; paintPage(out, x - 3, y - 3, x + w + 3, y + h + 3, (px, py) => { const sd = rrectSd(px, py, x, y, w, h, 9); return sd <= 0.5 && sd > -2.2 ? [PAGE_ORANGE, clamp01(0.5 - sd)] : sd <= -2.2 ? [PAGE_ORANGE, 0.06] : null; }); }
  if (r.ok) paintKeys(out, { pad: null, ok: r.ok });
  for (const it of L.items) { const cy = it.y ?? L.y;
    if (it.kind === "scale") { paintPage(out, it.x, cy - 3, it.x + 22, cy + 3, (px, py) => [CREAM, 0.6 * clamp01(2.5 - Math.abs(py - cy))]); paintPage(out, it.x + 6, cy - 6, it.x + 16, cy + 6, (px, py) => [PAGE_GOLD, clamp01(5.5 - Math.hypot(px - it.x - 11, py - cy))]); }
    else if (it.kind === "set") for (const [k, col] of [[0, CREAM], [1, PAGE_GOLD], [2, CREAM]]) paintPage(out, it.x + k * 8, cy - 4, it.x + k * 8 + 6, cy + 4, () => [col, k === 1 ? 1 : 0.7]);
    else if (it.kind === "shows") paintPage(out, it.x, cy - 6, it.x + 12, cy + 6, () => [PAGE_GOLD, 1]);
    else if (it.kind === "carries") paintPage(out, it.x, cy - 7.5, it.x + 5, cy + 7.5, (px, py) => [PAGE_BLUE, clamp01(0.5 - rrectSd(px, py, it.x, cy - 7.5, 5, 15, 2))]);
    else if (it.kind === "green") paintPage(out, it.x, cy - 6, it.x + 24, cy + 6, (px, py) => { const sd = rrectSd(px, py, it.x, cy - 5, 24, 10, 5), e = clamp01(0.5 - sd); return e <= 0 ? null : sd > -1.5 ? [GREEN, e] : [GREEN, 0.45 * e]; });
    else if (it.kind === "seen") paintPage(out, it.x, cy - 6, it.x + 24, cy + 6, (px, py) => { const sd = rrectSd(px, py, it.x, cy - 5, 24, 10, 5), e = clamp01(0.5 - sd); return e > 0 && sd > -1.5 && Math.floor(px / 4) % 2 === 0 ? [CREAM, e] : null; });
    else if (it.kind === "gold") paintPage(out, it.x - 2, cy - 7, it.x + 12, cy + 7, (px, py) => [PAGE_GOLD, clamp01(5.5 - Math.hypot(px - it.x - 5, py - cy))]);
    else if (it.kind === "found") { paintPage(out, it.x, cy - 5, it.x + 10, cy + 5, (px, py) => [CREAM, 0.62 * clamp01(0.5 - rrectSd(px, py, it.x, cy - 5, 10, 10, 2.5))]); paintPage(out, it.x + 14, cy - 6, it.x + 26, cy + 6, (px, py) => { const sd = rrectSd(px, py, it.x + 15, cy - 5, 10, 10, 2.5); return sd > -1.5 ? [CREAM, 0.42 * clamp01(0.5 - sd)] : null; }); }   // a found square and a not yet square, as the rows draw them
    else if (it.kind === "others") paintPage(out, it.x, cy - 4, it.x + 7, cy + 4, (px, py) => [CREAM, 0.8 * clamp01(3.5 - Math.hypot(px - it.x - 3.5, py - cy))]); }
  return out.rgba();
}

// ---- registering (the picture kinds pictures.mjs hands here) ----
export function registerReading(r, env) {
  if (hasAsset(r.id)) return;
  const made = (w, h, f) => registerAsset({ id: r.id, w, h, status: "derived", until: null, build: () => { let data = null; return { w, h, rgba: () => data ?? (data = f()) }; } });
  switch (r.kind) {
    case "traitshape": return made(SIZES[r.size][0], SIZES[r.size][1], () => shapePicture(r.model, r.size, { colours: r.colours, pics: cropPics(r) }).rgba);   // a trait's scale or set (trait-shape-pictures.mjs), with its crops of the signed art (trait-crops.mjs)
    case "pagestage": return made(r.size[0], r.size[1], () => pageStagePicture(r));
    case "pagescale": return made(r.size[0], r.size[1], () => pageScalePicture(r));
    case "pageboard": return made(r.size[0], r.size[1], () => pageBoardPicture(r));
    case "nursery": return made(r.size[0], r.size[1], () => nurseryPicture(r));   // the nursery and a pod's page (nursery-pictures.mjs)
    case "podpage": return made(r.size[0], r.size[1], () => podPagePicture(r));
    case "cassettepage": return made(r.size[0], r.size[1], () => cassettePagePicture(r));   // a cassette's page (cassettes-shelf-1)
    case "pairing": return made(r.size[0], r.size[1], () => pairingPicture(r));   // the pairing screen (station step 8-3)
    case "readdisc": return made(r.d + 8, r.d + 8, () => discPicture(r, env));
    default: return registerSlot({ id: r.id, w: r.size?.[0] ?? 1, h: r.size?.[1] ?? 1, until: "the reading screen" });
  }
}
