// The nursery's pictures (station step 5; the accepted walk-4 pictures 9a, 9b and 10), composed once by id and sent to the face as ONE picture each, as her page's are (reading-pictures.mjs): the face draws them 1:1 and the
// words come over them from the props (page.scale.texts). The art is the game's own, only placed: the capsule's 145 x 224 layers (interior, glass, shell, the lit bar clipped to the progress, the door), the sealed pod, the
// cabinet strip's wooden board, the capsule room's backdrop, the faces of the parents. The marks (rings, pills, the plank of a row, the keys) are interface drawn by code. Pure: the same request gives the same bytes.
// nursery: { size (the wide form's stage), left: [x, y, w, h] (the wall), panel: { ground }, chip: [x, y, w, h]
// | null (the order chip), caps: [{ x, y, w, h, layers, state, progress, bar: [x0, x1], pod: { id, w, cx, foot
// } | null, ring, badge: [x, y, w, h, tone] }], rows: [{ x, y, w, h, radius, ring, isNew, tag: [x, y, w, h],
//             goal ({ id, x, y }: the breeding goal's mark, or null), wood: [x, y, w], pods: [{ id, x, w, foot }], faces: [{ id, x, y, d }] }], keys: { pad: [x, y, w, h] | null } }
// podpage: { size (the wide form's stage), left: [x, y, w, h] (the wall), panel: { ground }, shelfTop,
// goal ({ id, x, y } | null), pod: { id, w, cx, foot }, faces: [{ id, x, y, d }], bars, cards (a pair
// pod's, as pairing's), ring: [x, y, w, h, radius] | null, letgo: [x, y, w, h, radius], letgoRing }
import { cropOf, signedMark, seenStretch, Pane, pixels as masterPixels, paintPage, rrectSd, sprite, discClip, PAGE_ORANGE, PAGE_INK, PAGE_GOLD, PAGE_CREAM } from "./reading-pictures.mjs";
import { assetEntry, asset as assetOf } from "../../ui/assets.mjs";
import { cropPixels, CHIP_WINDOW } from "./trait-crops.mjs";
import { resample } from "./layered-stand.mjs";

// a master's pixels, or a built picture's (the pod: registered by the same props, made by pictures.mjs); null when it is neither
const pixels = (id) => { const e = assetEntry(id); if (!e || e.status === "empty") return null; return e.file ? masterPixels(id) : assetOf(id)?.rgba?.() ?? null; };

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const CREAM = [239 / 255, 233 / 255, 220 / 255], INK = [14 / 255, 17 / 255, 24 / 255], FLAT = [27 / 255, 32 / 255, 42 / 255];

// the capsule room's backdrop covering a w x h area at the top left (the room's own painting, centred across), else the flat ground
function backdrop(out, h, w0 = out.w, ground = FLAT) {
  const bg = pixels("capsule-room-day-1024x522");
  for (let i = 0; i < out.w * out.h; i++) { out.c.set(ground, i * 3); out.a[i] = 1; }
  if (!bg) return;
  const w = Math.max(w0, Math.round((h * 1024) / 522));
  sprite(out, bg, 1024, 522, Math.round((w0 - w) / 2), 0, w, { clip: (x, y) => (y < h && x < w0 ? 1 : 0) });
}
function pill(out, [x, y, w, h, r], col = PAGE_INK, a = 0.84) { paintPage(out, x - 1, y - 1, x + w + 1, y + h + 1, (px, py) => [col, a * clamp01(0.5 - rrectSd(px, py, x, y, w, h, r ?? h / 2))]); }
function ring(out, [x, y, w, h, r], border, col = PAGE_ORANGE) {   // a rounded frame (border wide) with a faint fill and a soft halo
  paintPage(out, x - 12, y - 12, x + w + 12, y + h + 12, (px, py) => { const sd = rrectSd(px, py, x, y, w, h, r); if (sd > 8) return null;
    if (sd <= -border) return [col, 0.1 * clamp01(0.5 - sd)]; if (sd <= 0.5) return [col, clamp01(0.5 - sd) * clamp01(sd + border + 0.5)];
    return [col, 0.3 * clamp01(1 - sd / 8)]; });
}
function face(out, f) { const px = pixels(f.id), cx = f.x + f.d / 2, cy = f.y + f.d / 2;
  paintPage(out, f.x - 3, f.y - 3, f.x + f.d + 3, f.y + f.d + 3, (x, y) => [CREAM, 0.95 * clamp01(f.d / 2 + 2.5 - Math.hypot(x - cx, y - cy))]);
  if (px) sprite(out, px, 64, 64, f.x, f.y, f.d, { clip: discClip(cx, cy, f.d / 2 - 1.5) }); else paintPage(out, f.x, f.y, f.x + f.d, f.y + f.d, (x, y) => [FLAT, clamp01(f.d / 2 - 1.5 - Math.hypot(x - cx, y - cy))]); }
// a plank of the cabinet strip's wooden board: `rows` source-scaled rows of it, w wide, its top at y
function plank(out, x, y, w, rows = 12) { const px = pixels("cabinet-strip-672x228"), k = w / 672;
  if (px) sprite(out, px, 672, 228, x, y - Math.round(30 * k), w, { clip: (X, Y) => (Y >= y && Y < y + rows ? clamp01(Math.min(Y - y + 1, y + rows - Y)) : 0) });
  else paintPage(out, x, y, x + w, y + rows, () => [[0.52, 0.32, 0.2], 1]); }
// the blue key's colours: the room key's own (keys.css .room.research: river to sea, a deep rim)
const RIVER = [0x30 / 255, 0x84 / 255, 0xd8 / 255], SEA = [0x1e / 255, 0x51 / 255, 0x96 / 255], DEEP = [0x14 / 255, 0x26 / 255, 0x50 / 255];
// the blue key (the room key's own colours and the shipped key mark, as the key tray draws it)
function blueKey(out, box) {
  if (!box) return;
  const [left, top, width, height] = box, rad = height * 0.26, size = height >= 30 ? 24 : 16, mark = pixels(`shell-key-pods-${size}`);
  paintPage(out, left - 1, top - 1, left + width + 1, top + height + 1, (col, row) => {
    const edge = rrectSd(col, row, left, top, width, height, rad), cover = clamp01(0.5 - edge), along = clamp01((col - left + row - top) / (width + height));
    return cover <= 0 ? null : edge > -1.5 ? [DEEP, cover] : [RIVER.map((from, i) => from + (SEA[i] - from) * along), cover]; });
  if (mark) sprite(out, mark, size, size, Math.round(left + (width - size) / 2), Math.round(top + (height - size) / 2), size);
}
export function keys(out, K) {
  blueKey(out, K.blue);
  if (K.pad) { const [x, y, w, h] = K.pad, rad = h * 0.27;
    paintPage(out, x - 1, y - 1, x + w + 1, y + h + 1, (px, py) => { const sd = rrectSd(px, py, x, y, w, h, rad), a = clamp01(0.5 - sd); return a <= 0 ? null : sd > -1.5 ? [[1, 1, 1], 0.3 * a] : [[43 / 255, 49 / 255, 64 / 255], a]; });
    const cx = x + w / 2, cy = y + h / 2; paintPage(out, cx - 9, cy - 6, cx + 9, cy + 6, (px, py) => { const u = px - cx, v = Math.abs(py - cy); const l = u < -1 && u > -8 && v < ((u + 8) / 7) * 4.5, r = u > 1 && u < 8 && v < ((8 - u) / 7) * 4.5; return l || r ? [[244 / 255, 239 / 255, 226 / 255], 1] : null; }); }
  if (K.ok) { const [x, y, w, h] = K.ok, cx = x + w / 2, cy = y + h / 2, a = [cx - 6.5, cy + 0.5], b = [cx - 2, cy + 5], c = [cx + 7, cy - 5];
    paintPage(out, x - 1, y - 1, x + w + 1, y + h + 1, (px, py) => [PAGE_ORANGE, clamp01(w / 2 + 0.5 - Math.hypot(px - cx, py - cy))]);
    paintPage(out, cx - 10, cy - 10, cx + 10, cy + 10, (px, py) => [[1, 1, 1], clamp01(1.7 - Math.min(segDist2(px, py, a, b), segDist2(px, py, b, c)))]); } }
const segDist2 = (px, py, [x1, y1], [x2, y2]) => { const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / L)); return Math.hypot(px - x1 - t * dx, py - y1 - t * dy); };

// The nursery and the arrival, the wide form (r.size the screen above the foot line): the wall and the capsules on the left (r.left),
// the panel's ground on the right (r.panel), the shelf's rows or the arrival's card on it.
// the order chip: a button 48 tall (a 7 % fill, a 1.5 px edge), the pad's sign is drawn in it with the keys
function orderChip(out, [x, y, w, h]) {
  const cover = (px, py) => {
    const sd = rrectSd(px, py, x, y, w, h, 12), a = clamp01(0.5 - sd);
    return a <= 0 ? null : [[1, 1, 1], (sd > -1.5 ? 0.2 : 0.07) * a];
  };
  paintPage(out, x - 1, y - 1, x + w + 1, y + h + 1, cover);
}
// a shelf row's frame: the ring on the one the ring stands on, else a faint plate
function rowFrame(out, wid) {
  if (wid.ring) ring(out, [wid.x, wid.y, wid.w, wid.h, wid.radius], wid.ringBorder ?? 2.5);
  else paintPage(
    out, wid.x, wid.y, wid.x + wid.w, wid.y + wid.h, (px, py) => [[1, 1, 1], 0.04 * clamp01(0.5 - rrectSd(px, py, wid.x, wid.y, wid.w, wid.h, wid.radius))]
  );
}
// The cassette written into a growing capsule: the pill under the minutes, with the small cassette in it (picture 7).
function markPicture(out, mark) {
  const [mx, my, mw, mh] = mark.rect;
  pill(out, [mx, my, mw, mh, mh / 2], PAGE_INK, 0.8);
  paintedIcon(out, mark.icon, mark.iconAt);
}
// A dimmed row: the panel's ground over it. veil(row, dim)
const veilOf = (out, ground) => (wid, dim) => paintPage(
  out, wid.x, wid.y, wid.x + wid.w, wid.y + wid.h,
  (px, py) => [ground.map((val) => val / 255), dim * clamp01(0.5 - rrectSd(px, py, wid.x, wid.y, wid.w, wid.h, wid.radius))]
);
// A row of the Cassettes block (cassettes-shelf-1): the row's frame and the small cassette, a window on the signed painting.
function cassetteRowPicture(out, row, veil) {
  rowFrame(out, row);
  paintedIcon(out, row.icon, [row.icon.x, row.icon.y, row.icon.d, row.icon.radius]);
  if (row.dim) veil(row, row.dim);
}
// A pod row of the shelf: the ring when the cassette in hand can go in it, the frame, the plank, the pods, the parents' faces, the goal and the tag.
function podRowPicture(out, row, veil) {
  if (row.mark === "take") ring(out, [row.x, row.y, row.w, row.h, row.radius], 2, CASSETTE_BLUE);   // the cassette in hand: this pod can take it
  rowFrame(out, row);
  if (row.wood) plank(out, row.wood[0], row.wood[1], row.wood[2]);
  for (const p of row.pods) { const px = pixels(p.id); if (px) sprite(out, px, 144, 176, p.x, Math.round(p.foot - (p.w * 176) / 144), p.w); }
  for (const f of row.faces ?? []) face(out, f);
  if (row.goal) signedMark(out, row.goal);
  if (row.tag) { const [x, y, tw, th] = row.tag; paintPage(out, x - 1, y - 1, x + tw + 1, y + th + 1, (px, py) => [PAGE_GOLD, clamp01(0.5 - rrectSd(px, py, x, y, tw, th, th / 2))]); }
  if (row.dim) veil(row, row.dim);
}
export function nurseryPicture(r) {
  const [W, H] = r.size, [, , LW, LH] = r.left, out = new Pane(W, H);
  backdrop(out, LH, LW, r.panel.ground.map((v) => v / 255));
  paintPage(out, 0, 0, LW, 90, (x, y) => [INK, 0.5 * (1 - y / 90)]);   // the title reads over the painting
  paintPage(out, 0, LH - 90, LW, LH, (x, y) => [INK, clamp01((y - (LH - 90)) / 90) * 0.92]);   // the painting darkens to the foot line
  for (const c of r.caps) {
    const L = c.layers, at = (id, o = {}) => { const px = pixels(id); if (px) sprite(out, px, c.w, c.h, c.x, c.y, c.w, o); };
    at(L.interior);
    if (c.pod) { const px = pixels(c.pod.id); if (px) sprite(out, px, 144, 176, Math.round(c.x + c.pod.cx - c.pod.w / 2), Math.round(c.y + c.pod.foot - (c.pod.w * 176) / 144), c.pod.w); }
    if (c.young) standing(out, { ...c.young, x: c.x + c.young.x, y: c.y + c.young.y });
    if (c.mark) paintedIcon(out, c.mark.icon, c.mark.glass);   // the cassette that was written, in the glass beside the pod (picture 7)
    at(L.glass);
    at(L.shell);
    if (c.state === "growing" || c.state === "ready") { const x1 = c.bar[0] + Math.max(1, Math.round((c.bar[1] - c.bar[0]) * c.progress));   // from its first pixel, as the Incubator's bar (owner #18: a growing pod shows it grows)
    at(L.bar, { clip: (X) => (X - c.x < x1 ? 1 : 0) }); }
    if (c.ring) ring(out, c.ring, r.ringBorder ?? 3);
    if (c.mark) markPicture(out, c.mark);
    if (c.badge) { const [x, y, w, h, tone] = c.badge; pill(out, [x, y, w, h, h / 2], PAGE_INK, tone === "ready" ? 0.92 : 0.8); if (tone === "ready") paintPage(out, x, y, x + w, y + h, (px, py) => { const sd = rrectSd(px, py, x, y, w, h, h / 2); return sd > -1.5 ? [PAGE_GOLD, clamp01(0.5 - sd)] : null; }); }
  }
  const veil = veilOf(out, r.panel.ground);
  // a dimmed row: the panel's ground over it
  for (const w of r.rows) podRowPicture(out, w, veil);
  for (const row of r.cassettes ?? []) cassetteRowPicture(out, row, veil);
  if (r.chip) { orderChip(out, r.chip); if (r.chipRing) ring(out, [...r.chip, 12], r.ringBorder ?? 2.5); }
  if (r.arrival) arrivalPicture(out, r.arrival);
  keys(out, r.keys);
  return out.rgba();
}

// The pairing screen's stage (station step 8-5, round 2; the accepted walk-4 picture 6): the two picks and the four example young STANDING (the game's signed per-coat stands, placed; a kind with no stand shows its
// face disc), a name pill under the other parent (the first parent's name is plain), the gold "new to you" tags, where the young can land (a bar a blend with the green range and the parents' marks; a card a marking, the ones a young cannot wear dimmed, the
// parents' marks on the ones they wear, a gold "new" tag). The words come over it from the props. The art is the game's own, only placed; the pills, bars and cards are interface drawn by code.
//   pairing: { size, left: [x, y, w, h], panel: { ground }, frame: [x, y, w, h, radius] | null, stands: [{ id, x, y, w, h, disc, tag: [x, y, w, h] | null }], names: [[x, y, w, h, radius]], arrows: [[x, y, w, h, radius]], bars: [{ x, y, w, h, range: [x0, x1] | null, marks: [{ id, cx }], d }],
//              cards: [{ id, x, y, d, dim, marks: [id], tag: [x, y, w, h] | null, mark: d,
//                       goal: { id, x, y } | null }] }
function standing(out, s) {
  if (s.disc) { face(out, { id: s.id, x: s.x + Math.round((s.w - s.h) / 2), y: s.y, d: s.h }); return; }
  const px = pixels(s.id);
  if (px) { paintPage(out, s.x + 6, s.y + s.h - 9, s.x + s.w - 6, s.y + s.h + 3, (x, y) => { const t = Math.hypot((x - (s.x + s.w / 2)) / (s.w * 0.4), (y - (s.y + s.h - 3)) / 6); return t < 1 ? [[0.03, 0.03, 0.04], 0.4 * (1 - t) * (1 - t)] : null; });   // a soft shadow under the feet
    sprite(out, px, s.sw ?? 96, s.sh ?? 88, s.x, s.y, s.w); }
}
function tag(out, [x, y, w, h]) { paintPage(out, x - 1, y - 1, x + w + 1, y + h + 1, (px, py) => [PAGE_GOLD, clamp01(0.5 - rrectSd(px, py, x, y, w, h, h / 2))]); }
// Where the young can land (the pairing screen's stage and a pod's page): the stretches (bars) and the marking cards of landView.
// The faint track of a bar.
function track(out, left, top, width, height) {
  paintPage(out, left - 1, top - 1, left + width + 1, top + height + 1, (px, py) => [[1, 1, 1], 0.14 * clamp01(0.5 - rrectSd(px, py, left, top, width, height, height / 2))]);
}
const GREEN = [0.45, 0.8, 0.5];
const SLIVER = 4;   // green left showing beside a face, in px, that still counts as hidden
// Whether the parents' faces together cover the landing part (up to a sliver at either end)
function covered(stretch) {
  const reach = stretch.d / 2 + SLIVER;
  let at = stretch.range[0];
  for (const mark of [...stretch.marks].sort((left, right) => left.cx - right.cx)) if (mark.cx - reach <= at) at = Math.max(at, mark.cx + reach);
  return at >= stretch.range[1];
}
// Where the young can land: the green stretch; and when the parents' faces cover it all, a green ring
// round it, the way a marking card is ringed (the faces sit inside the ring)
function greenRange(out, stretch) {
  const [x0, x1] = stretch.range, { y } = stretch, height = stretch.h, width = Math.max(2, x1 - x0);
  const cover = (px, py) => 0.85 * clamp01(0.5 - rrectSd(px, py, x0, y, width, height, height / 2));
  paintPage(out, x0 - 1, y - 1, x0 + width + 1, y + height + 1, (px, py) => [GREEN, cover(px, py)]);
  if (!covered(stretch)) return;
  const across = stretch.d + 12, along = Math.max(stretch.d, width) + 12, mid = [(x0 + x1) / 2, y + height / 2];
  ring(out, [mid[0] - along / 2, mid[1] - across / 2, along, across, across / 2], 2, GREEN);
}
// A cassette's look on a stretch (cassettes-own-1; pictures 6a and 6b): the blue mark of its copy with the small cassette above it, and
// where her young can land: one place as a green ring, else the green bar. cass: { icon, mark: { w, h, icon: { dy, d, radius } }, ring: { d, border } }
function cassetteMark(out, stretch, cass) {
  const cx = stretch.blue, mid = stretch.y + stretch.h / 2, { mark } = cass, top = Math.round(mid - mark.h / 2);
  paintPage(out, cx - mark.w, top - 1, cx + mark.w, top + mark.h + 1, (px, py) => [CASSETTE_BLUE, clamp01(0.5 - rrectSd(px, py, cx - mark.w / 2, top, mark.w, mark.h, mark.w / 2))]);
  paintedIcon(out, cass.icon, [cx - mark.icon.d / 2, top + mark.icon.dy, mark.icon.d, mark.icon.radius]);
}
function stretchPicture(out, stretch, cass = null) {
  track(out, stretch.x, stretch.y, stretch.w, stretch.h);
  const own = cass && stretch.blue !== undefined;
  if (own && stretch.single) {
    const { d: diameter, border } = cass.ring, at = (stretch.range[0] + stretch.range[1]) / 2, mid = stretch.y + stretch.h / 2;
    ring(out, [at - diameter / 2, mid - diameter / 2, diameter, diameter, diameter / 2], border, GREEN);
  } else if (stretch.range) greenRange(out, stretch);
  for (const m of stretch.marks) face(out, { id: m.id, x: Math.round(m.cx - stretch.d / 2), y: Math.round(stretch.y + stretch.h / 2 - stretch.d / 2), d: stretch.d });
  if (own) cassetteMark(out, stretch, cass);
}
// A card the Companion saw on a parent from afar: a rim of cream dashes (the board's dashed white).
function seenRim(out, x, y, size) {
  const cx = x + size / 2, cy = y + size / 2, round = 4 * size;
  paintPage(out, x - 2, y - 2, x + size + 2, y + size + 2, (px, py) => {
    const sd = rrectSd(px, py, x, y, size, size, 8), along = ((Math.atan2(py - cy, px - cx) + Math.PI) / (2 * Math.PI)) * round;
    return sd > -2 && sd <= 0.5 && along % 10 < 6 ? [PAGE_CREAM, 0.95 * clamp01(0.5 - sd)] : null;
  });
}
// What sits on a card's corner: the parents' faces on the markings they wear, the goal's mark on the look he aims for.
function cardMarks(out, card, x, y, d) {
  card.marks.forEach((id, i) => face(out, { id, x: x + d - 12 - i * 12, y: y - 7, d: card.mark }));
  if (card.goal) signedMark(out, card.goal);
}
function cardPicture(out, card) {
  const dim = card.dim ? 0.4 : 1, [x, y, d] = card.at ?? [card.x, card.y, card.d];   // an arrival card says where it stands as `at`
  paintPage(out, x - 1, y - 1, x + d + 1, y + d + 1, (px, py) => [[1, 1, 1], 0.12 * clamp01(0.5 - rrectSd(px, py, x, y, d, d, 8))]);
  if (card.seen) seenRim(out, x, y, d);
  else if (!card.dim) ring(out, [x, y, d, d, 8], 2, [0.45, 0.8, 0.5]);
  // station step 8-7 (AD 14:48): the signed SQUARE page card her page uses (page-card-markings-<marking>-66x66: the square window of the lay master) fills the card inside a 2 lp rim, whole at full strength;
  // a marking the pair cannot give is dimmed, as the accepted pairing picture draws it (dashes mean other things)
  if (card.crop) { const i = d - 4, cr = cropOf(card.id, card.crop, i, i); if (cr) sprite(out, cr.rgba, i, i, x + 2, y + 2, i, { clip: (px, py) => dim * clamp01(0.5 - rrectSd(px, py, x + 2, y + 2, i, i, 6)) }); }
  else { const px = card.id && pixels(card.id); if (px) sprite(out, px, 48, 48, x + Math.round((d - 40) / 2), y + Math.round((d - 40) / 2), 40, { clip: () => dim }); }
  cardMarks(out, card, x, y, d);
  if (card.tag) tag(out, card.tag);
}
// The aim's small mark after the title and the gold pill of a look new to you
function arrivalMarks(out, arrival) {
  signedMark(out, arrival.goal);
  if (arrival.fresh) tag(out, arrival.fresh);
}
// The scale the Companion saw: its bar and the stretch it saw dashed
function seenScalePicture(out, scale) {
  const [left, top, width, height] = scale.bar;
  track(out, left, top, width, height);
  seenStretch(out, scale.seen[0], scale.seen[1], top, height);
}
// The arrival's parts (arrival-props.mjs): the strip's signs, the pods in a row with the ring on one,
// the seen scale and the seen set.
function arrivalPicture(out, arrival) {
  for (const icon of arrival.strip?.icons ?? []) {
    const rgba = pixels(icon.id);
    if (rgba) sprite(out, rgba, icon.size, icon.size, icon.left, icon.top, icon.size);
  }
  for (const pod of arrival.pods) {
    const rgba = pixels(pod.id);
    if (rgba) sprite(out, rgba, 144, 176, pod.left, Math.round(pod.foot - (pod.width * 176) / 144), pod.width);
  }
  if (arrival.ring) ring(out, arrival.ring, 2.5);
  arrivalMarks(out, arrival);
  if (arrival.scale) seenScalePicture(out, arrival.scale);
  for (const card of arrival.cards) cardPicture(out, { ...card, dim: !card.seen, marks: [], mark: 0, tag: null });
}
function landPictures(out, r) {
  const cass = r.lean && r.cassette ? { icon: r.cassette.icon, mark: r.lean.mark, ring: r.lean.green } : null;
  for (const stretch of r.bars) stretchPicture(out, stretch, cass);
  for (const card of r.cards) cardPicture(out, card);
}
// The Two pods button's soft wash, and its ring when chosen.
function twoPicture(out, pic) {
  if (!pic.two) return;
  pill(out, pic.two, [1, 1, 1], 0.07);
  if (pic.twoRing) ring(out, pic.two, 2);
}
export function pairingPicture(r) {
  const [W, H] = r.size, [, , LW, LH] = r.left, out = new Pane(W, H);
  backdrop(out, LH, LW, r.panel.ground.map((channel) => channel / 255));   // the room at the left, the panel's ground at the right
  paintPage(out, 0, 0, LW, 76, (x, y) => [INK, 0.5 * (1 - y / 76)]);
  paintPage(out, 0, 170, LW, H, (x, y) => [INK, clamp01((y - 170) / 40) * 0.97]);
  for (const s of r.stands) { standing(out, s); if (s.tag) tag(out, s.tag); }
  if (r.frame) ring(out, r.frame, 2, [1, 1, 1]);   // the other parent's target: her picture, her name and the arrows
  for (const n of r.names) pill(out, n);
  for (const arrow of r.arrows ?? []) pill(out, arrow);
  for (const n of r.plates ?? []) pill(out, n);   // the copies lines' own dark plate under the other parent's name
  twoPicture(out, r);
  landPictures(out, r);
  return out.rgba();
}

// The cassette on the pod's page (design 12-11, art's ruling): the signed cut-out standing on the
// wood beside the pod, its base on the pod's ground line, about half the pod's height and never over maxH,
// its shadow under it. Both are reduced once to the size they are drawn
// at. B: pods.json cassette.beside; pod: { cx, foot, w } as the pod is placed.
const caseCuts = new Map();
function standingCase(out, beside, pod) {
  const podH = Math.round((pod.w * 176) / 144),
    high = Math.min(beside.maxH, Math.round(podH * beside.half)),
    cut = assetEntry(beside.id),
    shade = assetEntry(beside.shadow);
  if (!cut || cut.status === "empty") return;
  const wide = Math.round((high * cut.w) / cut.h),
    reduced = (id, en, dw, dh) => {
      const key = `${id}:${dw}x${dh}`;
      let shot = caseCuts.get(key);
      if (!shot) {
        const px = pixels(id);
        if (!px) return null;
        shot = cropPixels({ ...en, rgba: px }, [0, 0, en.w, en.h], dw, dh, resample);
        caseCuts.set(key, shot);
      } return shot;
    };
  if (shade && shade.status !== "empty") {
    const shadeW = Math.round(wide * beside.shadowK), shadeH = Math.max(2, Math.round((shadeW * shade.h) / shade.w));
    const shot = reduced(beside.shadow, shade, shadeW, shadeH);
    if (shot) sprite(out, shot.rgba, shadeW, shadeH, Math.round(beside.cx - shadeW / 2), pod.foot - Math.round(shadeH / 2), shadeW);
  }
  const shot = reduced(beside.id, cut, wide, high);
  if (shot) sprite(out, shot.rgba, wide, high, Math.round(beside.cx - wide / 2), pod.foot - high, wide);
}
// A cassette in the slot (cassettes-slot-1; picture 5): the small cassette beside the pod, the slot button with whose cassette it is.
function slotPicture(out, pic) {
  const held = pic.cassette;
  if (!held) return;
  const [sx, sy, sw, sh] = held.slot.rect;
  standingCase(out, held.beside, pic.pod);
  paintPage(
    out, sx - 1, sy - 1, sx + sw + 1, sy + sh + 1,
    (px, py) => [[1, 1, 1], 0.07 * clamp01(0.5 - rrectSd(px, py, sx, sy, sw, sh, held.slot.radius))]
  );
  paintedIcon(out, held.icon, held.slot.iconAt);
  if (held.slot.ring) ring(out, [sx, sy, sw, sh, held.slot.radius], held.slot.border);
}
// The lean on a pod of your own pair (6a, 6b): the blue ring on the face of the parent whose copy gives way, and the two small arrows
// (left and right) that lean it. lean: { ring: [x, y, w, h, radius] | null, arrows: { x, y, size } }
function leanPicture(out, lean) {
  if (lean.ring) ring(out, lean.ring, lean.border, CASSETTE_BLUE);
  const { x: left, y: mid, size } = lean.arrows, half = size / 2;
  const triangle = (cx, dir) => paintPage(out, cx - half - 1, mid - half - 1, cx + half + 1, mid + half + 1, (px, py) => {
    const along = dir * (px - cx) / half, across = Math.abs(py - mid) / half;   // along: 1 at the tip, -1 at the base
    return [CREAM, clamp01(0.5 + ((1 - along) / 2 - across) * half) * clamp01(0.5 + (1 - Math.abs(along)) * half)];
  });
  triangle(left + half, -1); triangle(left + size + 4 + half, 1);
}
// The wooden board across the wall, under the pod, fading into the ink below.
function boardPicture(out, pic, LW, LH) {
  const top = pic.shelfTop - 30, px = pixels("cabinet-strip-672x228");
  if (px) sprite(out, px, 672, 228, 0, top, LW, { clip: (X, Y) => (X < LW ? clamp01(Math.min(Y - top + 1, 1)) : 0) });
  else paintPage(out, 0, top, LW, top + 60, () => [[0.52, 0.32, 0.2], 1]);
  paintPage(out, 0, pic.shelfTop + 30, LW, LH, (x, y) => [INK, clamp01((y - (pic.shelfTop + 30)) / 60) * 0.98]);
}
// The pod on the board, with its soft shadow.
function podSprite(out, pic) {
  const px = pixels(pic.pod.id); if (!px) return;
  const w = pic.pod.w, h = Math.round((w * 176) / 144);
  const shadow = (x, y) => {
    const t = Math.hypot((x - pic.pod.cx) / (w * 0.6), (y - (pic.pod.foot + 3)) / 12);
    return t < 1 ? [[0.05, 0.03, 0.02], 0.45 * (1 - t) * (1 - t)] : null;
  };
  paintPage(out, pic.pod.cx - w * 0.6, pic.pod.foot - 10, pic.pod.cx + w * 0.6, pic.pod.foot + 16, shadow);
  sprite(out, px, 144, 176, Math.round(pic.pod.cx - w / 2), pic.pod.foot - h, w);
}
// The Let it go button's soft wash, and its ring when lit.
function letgoPicture(out, pic) {
  if (!pic.letgo) return;
  const [x, y, w, h, rad] = pic.letgo;
  paintPage(out, x - 1, y - 1, x + w + 1, y + h + 1, (px, py) => [[1, 1, 1], 0.07 * clamp01(0.5 - rrectSd(px, py, x, y, w, h, rad))]);
  if (pic.letgoRing) ring(out, pic.letgo, 2);
}
export function podPagePicture(r) {
  const [W, H] = r.size, [, , LW, LH] = r.left, out = new Pane(W, H);
  backdrop(out, LH, LW, r.panel.ground.map((channel) => channel / 255));   // the wall at the left, the panel's ground at the right
  boardPicture(out, r, LW, LH);
  podSprite(out, r);
  signedMark(out, r.goal);
  for (const f of r.faces ?? []) face(out, f);
  if (r.ring) ring(out, r.ring, 2.5);
  landPictures(out, r);
  if (r.lean) leanPicture(out, r.lean);
  slotPicture(out, r);
  letgoPicture(out, r);
  return out.rgba();
}

// A cassette's page (cassettes-shelf-1; the accepted cassettes picture 4): the signed
// painting of the case on its shelf, used whole and cropped to the wall (r.art: the master, its size,
// the width it is drawn at and how much of its left edge is dropped), and on the panel what it
// carries: a scale a bar with the cassette's blue mark and a small cassette above it, a set the
// kind's cards with a blue rim and the small cassette on the one it
// carries. The bars and cards are readings. The words come over it from the props.
// cassettepage: { size, left, panel: { ground }, art: { id, w, scaled, crop }, icon: { id, size }, bars: [{ x, y,
// w, h, mark: { cx, w, h, y, icon: [x, y, size] } }], cards: [{ id, crop, x, y, d, carried, icon: [x, y, size] }] }
const CASSETTE_BLUE = [0.55, 0.8, 0.95];
// The small cassette on the Station (art's ruling, 12-11): a window of the signed
// painting of the case, as the trait pictures cut theirs, reduced once to the icon's size and
// drawn with the rows' corner radius. icon: { id, window: [x, y, w, h] }; at: [x, y, d, radius].
const iconCuts = new Map();
export function paintedIcon(out, icon, [x, y, size, radius]) {
  const key = `${icon.id}:${icon.window}:${size}`; let cut = iconCuts.get(key);
  if (!cut) {
    const en = assetEntry(icon.id), px = en && en.status !== "empty" ? pixels(icon.id) : null; if (!px) return;
    cut = cropPixels({ ...en, rgba: px }, icon.window, size, size, resample); iconCuts.set(key, cut);
  }
  sprite(out, cut.rgba, size, size, x, y, size, { clip: (px, py) => clamp01(0.5 - rrectSd(px, py, x, y, size, size, radius)) });
}
// The far end of a scale that reaches past the kind's own range (the rare cassette's, picture 9a): the row of round
// faces over the bar (each
// the square window of a signed 128 x 160 chip, in a dark disc with a faint rim), the stretch past the notch
// tinted blue and the notch itself.
const FACE_GROUND = [20 / 255, 25 / 255, 34 / 255];
function reachFaces(out, reach) {
  for (const face of reach.faces) {
    const px = pixels(face.id), [wx, wy, ww] = CHIP_WINDOW, rad = face.size / 2, cy = face.top + rad;
    const box = [face.cx - rad - 1, cy - rad - 1, face.cx + rad + 1, cy + rad + 1], away = (at, to) => Math.hypot(at - face.cx, to - cy);
    paintPage(out, ...box, (px1, py1) => [FACE_GROUND, clamp01(rad + 0.5 - away(px1, py1))]);
    if (px) {
      const sq = cropPixels({ ...assetEntry(face.id), rgba: px }, [wx, wy, ww, ww], ww, ww, (value) => value);
      sprite(out, sq.rgba, ww, ww, face.cx - rad + 1, cy - rad + 1, face.size - 2, { clip: discClip(face.cx, cy, rad - 1) });
    }
    paintPage(out, ...box, (px1, py1) => { const far = away(px1, py1); return far <= rad && far > rad - 1.5 ? [[1, 1, 1], 0.28] : null; });
  }
}
function reachStretch(out, bar, reach) {
  const end = bar.x + bar.w, notch = reach.notch;
  const cover = (px, py) => 0.35 * clamp01(0.5 - rrectSd(px, py, notch, bar.y, end - notch, bar.h, bar.h / 2));
  paintPage(out, notch, bar.y - 1, end + 1, bar.y + bar.h + 1, (px, py) => [CASSETTE_BLUE, cover(px, py)]);
  const tick = (px, py) => 0.95 * clamp01(0.5 - rrectSd(px, py, notch - 1, bar.y - 5, 2, bar.h + 10, 1));
  paintPage(out, notch - 2, bar.y - 6, notch + 2, bar.y + bar.h + 6, (px, py) => [[1, 1, 1], tick(px, py)]);
}
export function cassettePagePicture(pic) {
  const [wide, tall] = pic.size, [, , LW] = pic.left, out = new Pane(wide, tall), ground = pic.panel.ground.map((val) => val / 255);
  for (let i = 0; i < wide * tall; i++) { out.c.set(ground, i * 3); out.a[i] = 1; }
  const art = pixels(pic.art.id);
  if (art) sprite(out, art, pic.art.w, pic.art.w, -pic.art.crop, 0, pic.art.scaled, { clip: (x) => (x < LW ? 1 : 0) });
  for (const bar of pic.bars) cassetteBar(out, bar, pic.icon);
  for (const card of pic.cards) cassetteCard(out, card, pic.icon);
  return out.rgba();
}
// One scale the cassette carries: the faint track (with the faces and the stretch past the notch where the scale
// reaches), the blue mark and the small case.
function cassetteBar(out, bar, icon) {
  if (bar.reach) reachFaces(out, bar.reach);
  track(out, bar.x, bar.y, bar.w, bar.h);
  if (bar.reach) reachStretch(out, bar, bar.reach);
  const mark = bar.mark;
  paintPage(
    out, mark.cx - mark.w, mark.y - 1, mark.cx + mark.w, mark.y + mark.h + 1,
    (px, py) => [CASSETTE_BLUE, clamp01(0.5 - rrectSd(px, py, mark.cx - mark.w / 2, mark.y, mark.w, mark.h, mark.w / 2))]
  );
  paintedIcon(out, icon, mark.icon);
}
// One card of a set: its square, the look's picture, and the blue rim with the small case on the one it carries.
function cassetteCard(out, card, icon) {
  if (card.bare) {   // no picture: no square, the word's own rim
    const bare = card.bare;
    if (card.carried) { ring(out, [bare.x, bare.y, bare.w, bare.h, 8], 2, CASSETTE_BLUE); paintedIcon(out, icon, card.icon); }
    return;
  }
  const { x, y, d: size } = card, i = size - 4;
  const square = (px, py) => 0.12 * clamp01(0.5 - rrectSd(px, py, x, y, size, size, 8));
  paintPage(out, x - 1, y - 1, x + size + 1, y + size + 1, (px, py) => [[1, 1, 1], square(px, py)]);
  const cr = card.id ? cropOf(card.id, card.crop, i, i) : null;
  if (cr) sprite(out, cr.rgba, i, i, x + 2, y + 2, i, { clip: (px, py) => clamp01(0.5 - rrectSd(px, py, x + 2, y + 2, i, i, 6)) });
  if (card.carried) { ring(out, [x, y, size, size, 8], 2, CASSETTE_BLUE); paintedIcon(out, icon, card.icon); }
}
