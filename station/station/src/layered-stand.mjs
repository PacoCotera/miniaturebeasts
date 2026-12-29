// The layered stand: a base picture and, for each look a stand can show, cut-out layers placed on it, chosen by `drawnLooks` (looks.mjs). It is generic over loci: the layers are data
// (ui/assets/stands/index.json: { trait, looks: [the looks it draws for], order, op, file } per layer), so a new locus's layers plug in with no code change. A look with no layer draws as the base for that trait.
// The composition is made once in the logic process and kept in the asset cache by id, like the stamp; the face shows the picture 1:1 and never knows a layer existed.
//   op "over"   the layer's pixels are laid over the picture (straight alpha, the usual "over");
//   op "erase"  the layer's alpha is how much alpha the picture loses there (a crest taken off).
//   op "under"  the contact shadow (T-20261018-235): its own 304×48 canvas, drawn before the base, its row `feetRow` on the stand's feet line (`standFeet`), for the views it names; the stand's canvas is
//               extended below to hold it, and the whole is reduced once by the figure's factor. It is not a look, so it has no trait; `figure` (the drawn bbox of the figure alone, ink alpha >= 128) never includes it.
// Layers are applied in `order`. Everything is derived down from the close stand, never scaled up (tools/make-stand-layers.py cuts every size).
import { standKey, keyToken } from "./looks.mjs";
import { placedAt, coatMaster, youngMarkedReduced } from "./stands.mjs";
import { registerAsset, hasAsset, assetEntry, asset as assetOf } from "../../ui/assets.mjs";

// The art is cut once, at the close stand's 304×312. The figure is composed at the size a place wants HERE, in the logic process (the face never scales). The picture is the place's own size, because the face places a picture 1:1
// in its slot: the figure is fitted into the config's figure box by the one factor that fits, bottom-centred in the picture, transparent around it, so its feet stay on the picture's foot. The figure box is a parameter of the picture
// and goes into its variant, so another figure size is another picture id. The config is ui/specs/station/stand-sizes.json (`views`: a view's figure heights; `places`: the sizes that are standing poses). A size that is not a
// place is not a standing pose (the sleeper's curl, 96×88) and is not layered. Nothing is scaled up past the art.
let INDEX = null, PIXELS = new Map(), SIZES = null;
// index: ui/assets/stands/index.json; pixels: (file) -> { w, h, rgba() } (the page's decoder, or Node's decodePNG in the tests and the host); null clears
export function setStandLayers(index, pixels = null) {
  INDEX = index; PIXELS = new Map(); COMPOSED.clear(); CURLS.clear();
  if (index && pixels) for (const f of Object.keys(index.files)) { const p = pixels(f); if (p) PIXELS.set(f, p); }
}
export const setStandSizes = (json) => { SIZES = json ?? null; };
export const standLayersLoaded = () => !!INDEX;
export const standLayersStatus = () => INDEX?.status ?? null;
const stageKey = (stage) => (stage === "elder" ? "adult" : stage);   // an elder takes the adult's stand
const ART_SIZE = "304x312";
// The figure box a view draws a stage's stand in: the config's `views[view][stage]` is the figure's height in px (crest to feet), the box is the canvas scaled to that; a view or stage the table does not give draws
// the whole canvas fitted in the place (a tile, the Companion: unchanged). `places` lists the sizes that are standing poses.
// A view with a `factor` [n, d] (the mibi collection's views) draws every stand of every species and stage at n / d: the box is the canvas times the factor, rounded up, the same for all (never a fit per mibi).
export const viewFactor = (view) => { const f = SIZES?.views?.[view]?.factor; return Array.isArray(f) && f.length === 2 && f[0] > 0 && f[1] > 0 ? f[0] / f[1] : null; };
export const factorPlace = (view) => { const f = viewFactor(view); if (!f) return null; const [cw, ch] = ART_SIZE.split("x").map(Number); return [Math.ceil(cw * f - 1e-9), Math.ceil(ch * f - 1e-9)]; };
export function figureBox(stand, place, view) {
  const fp = factorPlace(view); if (fp) return fp;
  const h = SIZES?.views?.[view]?.[stageKey(stand.stage ?? "adult")]; if (!h) return [...place];
  const fig = INDEX.stands[stand.species][stand.stage].figure, fh = fig[3] - fig[1] + 1, [cw, ch] = ART_SIZE.split("x").map(Number), s = h / fh;
  return [Math.max(1, Math.round(cw * s)), Math.max(1, Math.round(ch * s))];
}
// the layered stand of a species and stage for a place (the size a view asks) in a view and a pose, or null: { species, stage, pose, size (the picture: the place's), figure (the box the figure is fitted in), traits, base, layers },
// every file loaded. A pose is one of the stage's cut poses (index `poses`; the anchor is the stage's own entry): its art is drawn at the factor of the stage's anchor figure, so every pose of a stage is one scale.
export function layeredStand(species, stage, place, view = "default", pose = "anchor") {
  const st = stageKey(stage), set = INDEX?.stands?.[species]?.[st]; if (!set) return null;
  if (!SIZES?.places?.includes(`${place[0]}x${place[1]}`)) return null;
  const art = set.poses?.[pose] ?? (pose === "anchor" ? set : null); if (!art) return null;
  const [cw, ch] = ART_SIZE.split("x").map(Number), sz = art.sizes?.[ART_SIZE]; if (!sz || !PIXELS.has(sz.base) || !Object.values(sz.bases ?? {}).every((f) => PIXELS.has(f)) || !sz.layers.every((l) => PIXELS.has(l.file))) return null;
  const stand = { species, stage: st, pose, size: [...place], view, traits: set.traits, base: sz.base, bases: sz.bases ?? {}, layers: sz.layers }, figure = figureBox(stand, place, view);
  const fig = art.figure, sc = Math.min(figure[0] / cw, figure[1] / ch);   // never up past the art, and the figure itself (not the canvas around it) must fit its picture
  if (sc > 1 || (fig[2] - fig[0] + 1) * sc > place[0] + 0.5 || (fig[3] - fig[1] + 1) * sc > place[1] + 0.5) return null;
  return { ...stand, figure };
}
// The pose a habit shows a stage in: { pose, owed }. The pose the species' habits map the habit to, when that pose is cut for the stage; else the curl (owed is always null now). Pure: the index's data and the placed masters only.
export const HABIT_POSE = { "sleep-curled": "curl", puff: "puff", sniff: "sniff", dig: "dig", glow: "glow", "shake-dry": "shake", calm: "calm",
  ...Object.fromEntries(["knob-balance", "tiptoe", "warm-sit", "stone-sense", "spine-count", "slab-lift", "stand-broad", "break-through",
    "fan-tilt", "bank-dig", "crown-bow", "high-look", "crest-rise", "ride-current", "tip-tap", "pod-carry", "plume-bob", "dew-find",
    "arm-stilt", "find-hug", "stretch-long", "fog-lift", "light-lean", "fog-wait", "tumble", "catch-strike", "look-up", "beacon-sit",
    "settle-wide", "wind-stream", "tail-hold", "wave-hello", "coin-ruffle", "hop-down"].map((k) => [k, k])) };
// The Sitting's stand: not a habit but her own standing picture (coat and marking as the Vivarium draws it),
// offered when no habit pose exists in her marking.
export const STAND = "stand";
export function poseFor(species, stage, habit) {
  if (habit === STAND) return { pose: "anchor", owed: null, stand: true };
  const pose = INDEX?.stands?.[species]?.habits?.[habit];
  if (pose && INDEX?.stands?.[species]?.[stageKey(stage)]?.poses?.[pose]) return { pose, owed: null };
  // release 21d (art desk R21c-4): a habit shows its own pose when that pose master is placed for the kind and stage (S02's puff and sniff, S03's dig and glow); every other habit shows the curl, which every kind has.
  // Nothing is owed any more: no request carries an owed habit key and no word of it reaches a player.
  const own = HABIT_POSE[habit], ms = stage === "juvenile" ? "juvenile" : "adult";
  if (own && own !== "curl" && placedAt(`mibi-${ms}-${species}-${own}-304x312`, 304, 312)) return { pose: own, owed: null };
  return { pose: "curl", owed: null };
}
// The base a mibi's coat calls for: a coat the stand has a painted base for (the version 4 colours, recoloured by the signed ramps), else the stand's own base (charcoal, or a coat it has no ramp for)
export const baseFor = (stand, looks) => stand.bases[looks.colour] ?? stand.base;
// The layers a mibi's looks call for, in order: a layer whose trait shows exactly its look
export const layersFor = (stand, looks) => stand.layers.filter((l) => l.op !== "under" && l.looks.includes(looks[l.trait])).sort((a, b) => a.order - b.order || a.file.localeCompare(b.file));
// The stand's contact shadow layer for its view, or null (only the views the layer names get one)
export const underOf = (stand) => stand.layers.find((l) => l.op === "under" && l.views.includes(stand.view)) ?? null;
// The picture's variant key for a stand and a mibi's looks: the looks the stand HAS a layer for (a trait it cannot show, or a look it has no layer for, is the base), so two mibis that draw the same pixels are one picture
export function standVariant(stand, looks) { const shown = {}; if (stand.bases[looks.colour]) shown.colour = looks.colour; for (const l of layersFor(stand, looks)) shown[l.trait] = looks[l.trait]; const key = standKey(stand.species, stand.traits, shown) + "@" + stand.figure.join("x") + (underOf(stand) ? "+u" : "") + (stand.pose && stand.pose !== "anchor" ? "#" + stand.pose : ""); return { key, token: keyToken(key) }; }
export const standPictureId = (stand, looks, light = "day") => { const { token } = standVariant(stand, looks); return `mibi:${stand.species}~${token}:${stand.stage}:${stand.size[0]}x${stand.size[1]}${light === "day" ? "" : ":" + light}`; };

// Scaling down (Lanczos 3, premultiplied alpha, separable): the canvas fitted into w×h by the one factor that fits, bottom-centred, transparent around
const lanczos = (x) => { x = Math.abs(x); if (x < 1e-9) return 1; if (x >= 3) return 0; const px = Math.PI * x; return (3 * Math.sin(px) * Math.sin(px / 3)) / (px * px); };
export function taps(n, m) {   // for each of m output samples, its source indexes and weights over n source samples
  const sc = n / m, f = Math.max(1, sc), out = [];
  for (let o = 0; o < m; o++) {
    const c = (o + 0.5) * sc, lo = Math.max(0, Math.floor(c - 3 * f)), hi = Math.min(n - 1, Math.ceil(c + 3 * f)), idx = [], wt = []; let sum = 0;
    for (let i = lo; i <= hi; i++) { const w = lanczos((i + 0.5 - c) / f); if (w !== 0) { idx.push(i); wt.push(w); sum += w; } }
    out.push({ idx, wt: wt.map((w) => w / sum) });
  }
  return out;
}
export function fitDown(src, sw, sh, bw, bh, w = bw, h = bh) {   // the sw×sh picture fitted into a bw×bh box, bottom-centred in a w×h picture
  if (bw === sw && bh === sh && w === sw && h === sh) return src;
  return fitDownBy(src, sw, sh, Math.min(bw / sw, bh / sh), w, h);
}
export function fitDownBy(src, sw, sh, s, w, h) {   // the sw×sh picture reduced by the factor s, bottom-centred in a w×h picture
  const nw = Math.max(1, Math.round(sw * s)), nh = Math.max(1, Math.round(sh * s)), tx = taps(sw, nw), ty = taps(sh, nh);
  const mid = new Float32Array(nw * sh * 4);
  for (let y = 0; y < sh; y++) for (let x = 0; x < nw; x++) { let r = 0, g = 0, b = 0, a = 0; const t = tx[x];
    for (let k = 0; k < t.idx.length; k++) { const i = (y * sw + t.idx[k]) * 4, al = src[i + 3] / 255, wgt = t.wt[k]; r += src[i] * al * wgt; g += src[i + 1] * al * wgt; b += src[i + 2] * al * wgt; a += al * wgt; }
    const o = (y * nw + x) * 4; mid[o] = r; mid[o + 1] = g; mid[o + 2] = b; mid[o + 3] = a; }
  const out = new Uint8ClampedArray(w * h * 4), ox = (w - nw) >> 1, oy = h - nh;
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { let r = 0, g = 0, b = 0, a = 0; const t = ty[y];
    for (let k = 0; k < t.idx.length; k++) { const i = (t.idx[k] * nw + x) * 4, wgt = t.wt[k]; r += mid[i] * wgt; g += mid[i + 1] * wgt; b += mid[i + 2] * wgt; a += mid[i + 3] * wgt; }
    const px = ox + x, py = oy + y; if (px < 0 || px >= w || py < 0 || py >= h) continue;
    const o = (py * w + px) * 4; a = Math.min(1, Math.max(0, a)); if (a > 0) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; } out[o + 3] = Math.round(a * 255); }
  return out;
}

// A placed 304 x 312 stand reduced by one factor (a factor view's picture for a species with no layered stand), bottom-centred in a w x h picture: { w, h, rgba(), figure }, kept by `key`
const FACTORED = new Map();
export function factorPicture(src, f, [w, h], key = "") {
  if (key && FACTORED.has(key)) return FACTORED.get(key);
  const px = fitDownBy(src.rgba(), src.w, src.h, f, w, h), r = { w, h, rgba: () => px, figure: inkBox(px, w, h) }; if (key) FACTORED.set(key, r); return r;
}
// A young's marked 304 x 312 master drawn at a small place that has no marked file of its size: reduced by AREA AVERAGE
// (premultiplied, the stripes stay crisp), then set into the box her plain small picture fills there (same feet line,
// same figure size, centred on her plain figure).
const overlap = (from, to, at) => {   // the source samples one output sample covers, with the share of each
  const start = (at * from) / to, end = ((at + 1) * from) / to, shares = [];
  for (let near = Math.floor(start); near < Math.min(from, Math.ceil(end)); near++) {
    shares.push([near, (Math.min(end, near + 1) - Math.max(start, near)) / (end - start)]);
  }
  return shares;
};
const premultiplied = (src, count) => {
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const alpha = src[i * 4 + 3] / 255;
    for (let band = 0; band < 3; band++) out[i * 4 + band] = src[i * 4 + band] * alpha;
    out[i * 4 + 3] = alpha;
  }
  return out;
};
const sideways = (pre, fromWide, fromHigh, toWide) => {   // the columns reduced, every row kept
  const out = new Float32Array(toWide * fromHigh * 4);
  for (let row = 0; row < fromHigh; row++) for (let col = 0; col < toWide; col++) {
    for (const [near, share] of overlap(fromWide, toWide, col)) {
      for (let band = 0; band < 4; band++) out[(row * toWide + col) * 4 + band] += pre[(row * fromWide + near) * 4 + band] * share;
    }
  }
  return out;
};
function areaReduce(src, fromWide, fromHigh, toWide, toHigh) {
  const mid = sideways(premultiplied(src, fromWide * fromHigh), fromWide, fromHigh, toWide);
  const out = new Uint8ClampedArray(toWide * toHigh * 4);
  for (let row = 0; row < toHigh; row++) for (let col = 0; col < toWide; col++) {
    const sum = [0, 0, 0, 0], at = (row * toWide + col) * 4;
    for (const [near, share] of overlap(fromHigh, toHigh, row)) {
      for (let band = 0; band < 4; band++) sum[band] += mid[(near * toWide + col) * 4 + band] * share;
    }
    for (let band = 0; band < 3 && sum[3] > 0; band++) out[at + band] = Math.round(sum[band] / sum[3]);
    out[at + 3] = Math.round(sum[3] * 255);
  }
  return out;
}
const MARKED_SMALL = new Map();
const cropped = (px, across, [left, top, wide, high]) => {   // the rows and columns of an ink box, as a picture of their own
  const out = new Uint8ClampedArray(wide * high * 4);
  for (let row = 0; row < high; row++) {
    const from = ((top + row) * across + left) * 4;
    out.set(px.subarray(from, from + wide * 4), row * wide * 4);
  }
  return out;
};
const over = (out, at, src, from) => {   // one source pixel laid over the picture's own, straight alpha
  const top = src[from + 3] / 255, under = out[at + 3] / 255, alpha = top + under * (1 - top);
  for (let band = 0; band < 3; band++) {
    out[at + band] = alpha > 0 ? Math.round((src[from + band] * top + out[at + band] * under * (1 - top)) / alpha) : 0;
  }
  out[at + 3] = Math.round(alpha * 255);
};
// The figure reduced to `high` rows, a row or two taller where the soft top edge would cost a row of the plain figure's height
function reducedFigure(figure, ink, high) {
  let best;
  for (let more = 0; more < 3; more++) {
    const toHigh = high + more, toWide = Math.max(1, Math.round((ink[2] * toHigh) / ink[3]));
    const pixels = areaReduce(figure, ink[2], ink[3], toWide, toHigh), now = inkBox(pixels, toWide, toHigh);
    best = { pixels, toWide, toHigh, now };
    if (now && now[3] === high) break;
  }
  return best;
}
// The marked master's figure only (its ink box down to the feet row: the ground shadow baked below the feet is left out) is reduced
// to the height of her plain twin's figure, set on the plain one's feet row and centred on its figure; the shadow under the feet
// is the plain picture's own (none where the plain picture has none).
export function markedSmallPicture(marked, plain, key) {
  if (MARKED_SMALL.has(key)) return MARKED_SMALL.get(key);
  const ink = inkBox(marked.rgba(), marked.w, marked.h), plainPx = plain.rgba(), box = inkBox(plainPx, plain.w, plain.h);
  const { pixels, toWide, toHigh, now } = reducedFigure(cropped(marked.rgba(), marked.w, ink), ink, box[3]);
  const feet = box[1] + box[3], out = new Uint8ClampedArray(plain.w * plain.h * 4);
  const under = feet * plain.w * 4;   // the plain picture's rows below its feet row are its ground shadow, if it has one
  out.set(plainPx.subarray(under), under);
  const shiftX = Math.round(box[0] + box[2] / 2 - (now[0] + now[2] / 2)), shiftY = feet - (now[1] + now[3]);
  for (let row = 0; row < toHigh; row++) for (let col = 0; col < toWide; col++) {
    const x = col + shiftX, y = row + shiftY;
    if (x >= 0 && x < plain.w && y >= 0 && y < plain.h) over(out, (y * plain.w + x) * 4, pixels, (row * toWide + col) * 4);
  }
  const picture = { ...plain, rgba: () => out, figure: inkBox(out, plain.w, plain.h) };
  MARKED_SMALL.set(key, picture);
  return picture;
}
// The id of a young's coat picture at a small place: her plain small picture's own id, or (a marking whose small file does
// not exist) the id of her marked 304 x 312 master reduced into the plain one's box, made here once.
export function youngSmallId(species, coat, wide, high) {
  const plain = coatMaster(`mibi-juvenile-${species}-${wide}x${high}`, species, coat), big = youngMarkedReduced(species, coat, wide, high);
  if (!big) return plain;
  const id = `${big.replace(/-304x312$/, "")}-${wide}x${high}-reduced`;
  const build = () => markedSmallPicture(assetOf(big), assetOf(plain), id);
  if (!hasAsset(id)) registerAsset({ ...assetEntry(plain), id, status: "derived", file: null, hash: null, slice: null, tile: null, build });
  return id;
}
// The variants the collection's views draw a figure in (the collection v2 design §5, §6), made from its picture's pixels, palette names to RGB by `rgb`: dark (x 0.55), cold (sage mixed in at 12 %), outline (a 1 px silhouette of the
// figure's solid ink, alpha >= 128, in `fog`, nothing inside it). Straight alpha in, straight alpha out.
export function variantPixels(src, w, h, variant, rgb) {
  const out = new Uint8ClampedArray(w * h * 4);
  if (variant === "dark") { for (let i = 0; i < src.length; i += 4) { out[i] = Math.round(src[i] * 0.55); out[i + 1] = Math.round(src[i + 1] * 0.55); out[i + 2] = Math.round(src[i + 2] * 0.55); out[i + 3] = src[i + 3]; } return out; }
  if (variant === "cold") { const [r, g, b] = rgb("sage"); for (let i = 0; i < src.length; i += 4) { out[i] = Math.round(src[i] * 0.88 + r * 0.12); out[i + 1] = Math.round(src[i + 1] * 0.88 + g * 0.12); out[i + 2] = Math.round(src[i + 2] * 0.88 + b * 0.12); out[i + 3] = src[i + 3]; } return out; }
  if (variant === "mirror") {   // a still that goes the other way: her picture turned over, row by row (the walk of a still, home.c)
    for (let row = 0; row < h; row++) for (let col = 0; col < w; col++) {
      const to = (row * w + col) * 4, from = (row * w + (w - 1 - col)) * 4;
      out.set(src.subarray(from, from + 4), to);
    }
    return out;
  }
  if (variant === "ghost") { const [r, g, b] = rgb("frostS"); for (let i = 0; i < src.length; i += 4) if (src[i + 3] >= 128) { out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = 255; } return out; }   // the Cross screen's child to be: the parent's silhouette flat in frost, never a promise (cross.json portrait, ghost)
  if (variant === "outline") { const [r, g, b] = rgb("fog"), on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] >= 128;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y) && (!on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1))) { const o = (y * w + x) * 4; out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255; }
    return out; }
  throw new Error(`no variant ${variant}`);
}
// The art of a stand's looks on the close canvas (304×312): the base with the layers laid on it
function artOf(stand, looks) {
  const [cw, ch] = ART_SIZE.split("x").map(Number), b = PIXELS.get(baseFor(stand, looks)).rgba(), out = new Uint8ClampedArray(b);
  if (out.length !== cw * ch * 4) throw new Error(`stand ${stand.species}: the base is not ${cw}×${ch}`);
  for (const l of layersFor(stand, looks)) {
    const s = PIXELS.get(l.file).rgba(); if (s.length !== out.length) throw new Error(`stand layer ${l.file} is not ${cw}×${ch}`);
    for (let i = 0; i < out.length; i += 4) {
      const sa = s[i + 3]; if (!sa) continue;
      if (l.op === "erase") { out[i + 3] = Math.max(0, out[i + 3] - sa); continue; }
      const da = out[i + 3], oa = sa + da * (255 - sa) / 255;
      if (oa <= 0) continue;
      for (let c = 0; c < 3; c++) out[i + c] = Math.round((s[i + c] * sa + out[i + c] * da * (255 - sa) / 255) / oa);
      out[i + 3] = Math.round(oa);
    }
  }
  return out;
}
// The drawn bbox of a picture, [dx, dy, W, H]: the pixels with ink alpha >= 128, or null when it has none
export function inkBox(px, w, h, alpha = 128, solid = 200) {   // the feet line is the last solid row (alpha >= `solid`): a soft fringe is not ground
  let x0 = w, y0 = h, x1 = -1, y1 = -1, sy = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = px[(y * w + x) * 4 + 3]; if (a >= alpha) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (a >= solid) sy = y; } }
  if (x1 < 0) return null; if (sy >= 0) y1 = sy;
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}
// The shadow laid under the art on a canvas extended below to hold it: the art's rows 0..ch, the shadow's row `feetRow` on the stand's feet row; { px, h } the extended canvas
function withShadow(art, cw, ch, under, shadow) {
  const top = under.standFeet - under.feetRow, rows = Math.max(ch, top + under.size[1]), px = new Uint8ClampedArray(cw * rows * 4);
  const s = shadow.rgba();
  for (let y = 0; y < under.size[1]; y++) for (let x = 0; x < cw; x++) { const i = (y * cw + x) * 4, o = ((top + y) * cw + x) * 4; px.set(s.subarray(i, i + 4), o); }
  for (let i = 0; i < cw * ch * 4; i += 4) {   // the art over the shadow (straight alpha)
    const sa = art[i + 3]; if (!sa) continue;
    const da = px[i + 3], oa = sa + da * (255 - sa) / 255;
    for (let c = 0; c < 3; c++) px[i + c] = Math.round((art[i + c] * sa + px[i + c] * da * (255 - sa) / 255) / oa);
    px[i + 3] = Math.round(oa);
  }
  return { px, h: rows };
}
// The factor the figure is reduced by (never up past the art), and the composed picture with its figure: { w, h, rgba(), figure: [dx, dy, W, H] | null }. The layers are laid on the canvas, the shadow under them on a canvas
// extended below, then the whole is reduced once. The figure is the bbox of the same reduction without the shadow, so it is the figure's own and the shadow never moves it. Kept by the picture's variant.
const COMPOSED = new Map();
export const scaleOf = (stand) => { const [cw, ch] = ART_SIZE.split("x").map(Number); return Math.min(stand.figure[0] / cw, stand.figure[1] / ch); };
function composed(stand, looks) {
  const key = `${stand.stage}:${stand.size.join("x")}|${standVariant(stand, looks).key}`; if (COMPOSED.has(key)) return COMPOSED.get(key);   // the variant's key holds the pose (not the anchor's)
  const [cw, ch] = ART_SIZE.split("x").map(Number), [w, h] = stand.size, [fw, fh] = stand.figure, art = artOf(stand, looks), under = underOf(stand);
  let px, figure;
  if (!under) { px = fitDown(art, cw, ch, fw, fh, w, h); figure = inkBox(px, w, h); }
  else {
    const s = scaleOf(stand), full = withShadow(art, cw, ch, under, PIXELS.get(under.file)), plain = new Uint8ClampedArray(cw * full.h * 4); plain.set(art);   // the same canvas without the shadow
    px = fitDownBy(full.px, cw, full.h, s, w, h); figure = inkBox(fitDownBy(plain, cw, full.h, s, w, h), w, h);
  }
  const r = { w, h, px, figure }; COMPOSED.set(key, r); return r;
}
export function composeStand(stand, looks) { const c = composed(stand, looks); return { w: c.w, h: c.h, rgba: () => c.px, figure: c.figure }; }
// A stand's figure, [dx, dy, W, H] in its picture: the logic process's, part of the stand's cache entry
export const standFigure = (stand, looks) => composed(stand, looks).figure;

// ---- the sleeper's curl at world size ----
// The nap picture (the 96×88 master) reduced by the standing figure's factor for its stage: the view's figure height over the standing slot's (54 / 152 for an adult, 40 / 112 for a juvenile), about 34 × 31, with the curl's own
// shadow under it, reduced by the stand's factor (the same rule as the standing shadow) and its row `feetRow` on the curl's last ink row. The picture is as wide as the curl and its shadow and as tall as both. { w, h, rgba(), figure }.
// the figure height a view draws a stage at (54 adult, 40 juvenile in the world views), or null
export const viewFigureHeight = (stage, view = "home") => SIZES?.views?.[view]?.[stageKey(stage)] ?? null;
export function curlFactor(stage, view, slotH) { const h = SIZES?.views?.[view]?.[stageKey(stage)]; return h ? h / slotH : null; }   // a factor view's curl is the curl master at the factor (viewFactor)
// A layered species' curl at the stand's own scale (the owner's full-size ruling): the composed `curl` pose of the stand, cut to the canvas reduced by the stand's factor (54/288, 40/189), bottom-centred as composeStand draws it; { w, h, rgba() }.
// curlPicture takes it with the factor 1 and lays the curl's shadow under it.
const STAND_CURLS = new Map();
export function curlOfStand(stand, looks) {
  const key = `${stand.stage}:${stand.view}|${standVariant(stand, looks).key}`; if (STAND_CURLS.has(key)) return STAND_CURLS.get(key);
  const c = composeStand(stand, looks), s = scaleOf(stand), [cw, ch] = ART_SIZE.split("x").map(Number), nw = Math.max(1, Math.round(cw * s)), nh = Math.max(1, Math.round(ch * s)), ox = (c.w - nw) >> 1, oy = c.h - nh, px = c.rgba(), out = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < nh; y++) out.set(px.subarray(((oy + y) * c.w + ox) * 4, ((oy + y) * c.w + ox + nw) * 4), y * nw * 4);
  const r = { w: nw, h: nh, rgba: () => out }; STAND_CURLS.set(key, r); return r;
}
const CURLS = new Map();   // kept by the master, the stage, the factor and the view; a different master picture under the same id is a new entry
export function curlPicture(src, species, stage, factor, view = "vivarium", id = "") {
  const key = `${id}|${species}|${stage}|${factor}|${view}`, have = CURLS.get(key); if (id && have && have.src === src) return have.pic;
  const pic = curlBuild(src, species, stage, factor, view); if (id) CURLS.set(key, { src, pic }); return pic;
}
function curlBuild(src, species, stage, factor, view) {   // src: { w, h, rgba() } the nap master; stage as the master is (adult / juvenile)
  const st = stageKey(stage), set = INDEX?.stands?.[species]?.[st], shadowFile = set?.curl?.shadow, shadow = shadowFile && PIXELS.get(shadowFile);
  const nw = Math.max(1, Math.round(src.w * factor)), nh = Math.max(1, Math.round(src.h * factor)), curl = fitDownBy(src.rgba(), src.w, src.h, factor, nw, nh), cb = inkBox(curl, nw, nh);
  if (!cb) return { w: nw, h: nh, rgba: () => curl, figure: null };
  const last = cb[1] + cb[3] - 1;   // the curl's last ink row
  let sp = null, sw = 0, sh = 0, fr = 0;
  if (shadow) { const stand = layeredStand(species, stage, [144, 152], view) ?? layeredStand(species, stage, [104, 112], view); if (stand) {
    const s = scaleOf(stand), [cw] = ART_SIZE.split("x").map(Number); sw = Math.max(1, Math.round(cw * s)); sh = Math.max(1, Math.round(set.curl.size[1] * s)); sp = fitDownBy(shadow.rgba(), cw, set.curl.size[1], s, sw, sh); fr = Math.floor((set.curl.feetRow + 0.5) * s); } }
  const top = sp ? last - fr : 0, y0 = Math.min(0, top), y1 = Math.max(nh, sp ? top + sh : nh), pw = Math.max(nw, sw), ph = y1 - y0, out = new Uint8ClampedArray(pw * ph * 4);
  if (sp) for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const i = (y * sw + x) * 4, o = ((top - y0 + y) * pw + ((pw - sw) >> 1) + x) * 4; out.set(sp.subarray(i, i + 4), o); }
  const ox = (pw - nw) >> 1, oy = -y0;
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    const i = (y * nw + x) * 4, o = ((oy + y) * pw + ox + x) * 4, sa = curl[i + 3]; if (!sa) continue;
    const da = out[o + 3], oa = sa + da * (255 - sa) / 255;
    for (let c = 0; c < 3; c++) out[o + c] = Math.round((curl[i + c] * sa + out[o + c] * da * (255 - sa) / 255) / oa);
    out[o + 3] = Math.round(oa);
  }
  const figure = [cb[0] + ox, cb[1] + oy, cb[2], cb[3]];
  return { w: pw, h: ph, rgba: () => out, figure };
}

// The picture resampled to nw x nh (Lanczos 3, premultiplied alpha, either way): the logic process's one resampler, for the pictures that are rendered at a size the art was not cut at (T-20261016-222: the capsule's pod). Returns straight-alpha RGBA.
export function resample(src, sw, sh, nw, nh) {
  if (nw === sw && nh === sh) return new Uint8ClampedArray(src);
  const tx = taps(sw, nw), ty = taps(sh, nh), mid = new Float32Array(nw * sh * 4);
  for (let y = 0; y < sh; y++) for (let x = 0; x < nw; x++) { let r = 0, g = 0, b = 0, a = 0; const t = tx[x];
    for (let k = 0; k < t.idx.length; k++) { const i = (y * sw + t.idx[k]) * 4, al = src[i + 3] / 255, wgt = t.wt[k]; r += src[i] * al * wgt; g += src[i + 1] * al * wgt; b += src[i + 2] * al * wgt; a += al * wgt; }
    const o = (y * nw + x) * 4; mid[o] = r; mid[o + 1] = g; mid[o + 2] = b; mid[o + 3] = a; }
  const out = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { let r = 0, g = 0, b = 0, a = 0; const t = ty[y];
    for (let k = 0; k < t.idx.length; k++) { const i = (t.idx[k] * nw + x) * 4, wgt = t.wt[k]; r += mid[i] * wgt; g += mid[i + 1] * wgt; b += mid[i + 2] * wgt; a += mid[i + 3] * wgt; }
    const o = (y * nw + x) * 4; a = Math.min(1, Math.max(0, a)); if (a > 0) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; } out[o + 3] = Math.round(a * 255); }
  return out;
}

// The room's 544 x 408 painting scaled to cover a window: once for a painting and a size, shared by her page's stage and her chapter's room
const COVERED = new WeakMap();
export function roomCovered(painting, width, height) {
  const scale = Math.max(width / 544, height / 408), bw = Math.round(544 * scale), bh = Math.round(408 * scale), key = `${bw}x${bh}`;
  if (!COVERED.has(painting)) COVERED.set(painting, new Map());
  const sizes = COVERED.get(painting);
  if (!sizes.has(key)) sizes.set(key, { sc: resample(painting, 544, 408, bw, bh), bw, bh });
  return sizes.get(key);
}
