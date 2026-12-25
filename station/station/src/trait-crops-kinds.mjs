// The crops of the seven kinds after the Loika (station-coat-crops-1; the art director's order, bus fc9d56): the same cut as the Loika's in trait-crops.mjs, nothing painted. Each kind's masters are its
// signed 304 x 312 stands (ui/assets/masters/provenance.json): the nine Tint x Shade coats and the between-between coat with each marking's layout. For these kinds the painted stand (mibi-adult-SNN-304x312)
// IS the between-between coat (stands.mjs PAINTED_COAT), so it is the middle of both scales; between-dark is a master of its own.
// A master that is not signed for a kind is left out, and what had it keeps its word alone: no Tint ends for the Untuva (no redder or yellower coat); the Tuliko has no redder coat;
// no spotted card for the Tuikis, Rupar and Peplos (no lay-spots); no plain card for the Wickle (no lay-plain); no saddle card for the Tuliko (no lay-saddle).
// Windows (x, y, w, h of the 304 x 312 master): `coat` is one square of a clean stretch of flank (the same for all nine coats), `mark` the one square of the flank every marking card of the kind is cut at.
const BASE = (sid) => `mibi-adult-${sid}-304x312`;
const COAT = (sid, t, s) => (t === "between" && s === "between" ? BASE(sid) : `mibi-adult-${sid}-${t}-${s}-304x312`);
const LAY = (sid, l) => `mibi-adult-${sid}-between-between-lay-${l}-304x312`;
const LOOK_LAY = { plain: "lay-plain", spotted: "lay-spots", saddle: "lay-saddle", shaded: "lay-gradient", bands: "lay-bands", patches: "lay-patches" };
// per kind: coat window, marking window, the Tint ends that have a master (redder, yellower), the looks with none
const KINDS = {
  S02: { coat: [50, 130, 110, 110], mark: [15, 55, 135, 135], hue: [false, false], noLook: [] },
  S03: { coat: [95, 150, 100, 100], mark: [40, 125, 140, 140], hue: [true, true], noLook: ["spotted"] },
  S07: { coat: [40, 120, 100, 100], mark: [25, 80, 135, 135], hue: [true, true], noLook: [] },
  S08: { coat: [70, 125, 105, 105], mark: [30, 70, 160, 160], hue: [true, true], noLook: ["spotted"] },
  S12: { coat: [75, 150, 100, 100], mark: [70, 115, 120, 120], hue: [true, true], noLook: ["spotted"] },
  S17: { coat: [80, 190, 85, 85], mark: [60, 130, 100, 100], hue: [true, true], noLook: ["plain"] },
  S20: { coat: [70, 125, 100, 100], mark: [55, 100, 140, 140], hue: [false, true], noLook: ["saddle"] },
};
function cropsOf(sid, k) {
  const [redder, yellower] = k.hue, hue = (t, s) => (t === "redder" ? redder : yellower) ? COAT(sid, t, s) : null;
  const hueEnds = (s) => [hue("redder", s), COAT(sid, "between", s), hue("yellower", s)];
  const out = {};
  if (redder || yellower) {
    // Tint: the ends are the between-shade coat; the round portraits are the whole master (the painted stand is the between shade)
    out.ends = { "body-hue": { window: k.coat, masters: hueEnds("between") } };
    out.round = { "body-hue": hueEnds("between") };
  }
  out.ends = { ...out.ends, "body-value": { window: k.coat, masters: [COAT(sid, "between", "dark"), BASE(sid), COAT(sid, "between", "light")] } };
  out.round = { ...out.round, "body-value": [COAT(sid, "between", "dark"), BASE(sid), COAT(sid, "between", "light")] };
  const [x, y, w, h] = k.mark, wide = [x, y + Math.round(h * 0.16), w, Math.round(h * 0.68)], masters = {};
  for (const [look, lay] of Object.entries(LOOK_LAY)) if (!k.noLook.includes(look)) masters[look] = LAY(sid, lay.slice(4));
  return { ...out, cards: { markings: { window: wide, windows: {}, masters, square: k.mark, squares: {}, kind: { window: k.mark, flip: [] } } } };
}
export const MORE_CROPS = Object.fromEntries(Object.entries(KINDS).map(([sid, k]) => [sid, cropsOf(sid, k)]));
