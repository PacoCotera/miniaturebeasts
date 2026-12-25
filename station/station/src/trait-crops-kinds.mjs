// The crops of the seven kinds after the Loika (the art director's order, bus fc9d56): the same cut as the Loika's in
// trait-crops.mjs, nothing painted. Each kind's masters are its signed 304 x 312 stands (ui/assets/masters/provenance.json):
// the nine Tint x Shade coats, and the between-between coat with each marking's layout. For these kinds the painted stand
// (mibi-adult-SNN-304x312) IS the between-between coat (stands.mjs PAINTED_COAT), so it is the middle of both scales;
// between-dark is a master of its own.
// A master that is not signed for a kind is left out, and what had it keeps its word alone: no Tint ends for the Untuva
// (no redder or yellower coat); no redder end for the Tuliko; no spotted card for the Tuikis, Rupar and Peplos (no lay-spots);
// no plain card for the Wickle (no lay-plain); no saddle card for the Tuliko (no lay-saddle).
// Windows (x, y, width, height of the 304 x 312 master): `coat` is one square of a clean stretch of flank (the same for all
// nine coats), `mark` the one square of the flank that every marking card of the kind is cut at.
const painted = (kind) => `mibi-adult-${kind}-304x312`;
const coatOf = (kind, tint, shade) => {
  if (tint === "between" && shade === "between") return painted(kind);
  return `mibi-adult-${kind}-${tint}-${shade}-304x312`;
};
const layOf = (kind, layout) => `mibi-adult-${kind}-between-between-lay-${layout}-304x312`;
const LAYOUT_OF_LOOK = { plain: "plain", spotted: "spots", saddle: "saddle", shaded: "gradient", bands: "bands", patches: "patches" };
// per kind: the coat window, the marking window, whether the redder and the yellower coat are signed, the looks with no layout
const KINDS = {
  S02: { coat: [50, 130, 110, 110], mark: [15, 55, 135, 135], hasTint: [false, false], noLook: [] },
  S03: { coat: [95, 150, 100, 100], mark: [40, 125, 140, 140], hasTint: [true, true], noLook: ["spotted"] },
  S07: { coat: [40, 120, 100, 100], mark: [25, 80, 135, 135], hasTint: [true, true], noLook: [] },
  S08: { coat: [70, 125, 105, 105], mark: [30, 70, 160, 160], hasTint: [true, true], noLook: ["spotted"] },
  S12: { coat: [75, 150, 100, 100], mark: [70, 115, 120, 120], hasTint: [true, true], noLook: ["spotted"] },
  S17: { coat: [80, 190, 85, 85], mark: [60, 130, 100, 100], hasTint: [true, true], noLook: ["plain"] },
  S20: { coat: [70, 125, 100, 100], mark: [55, 100, 140, 140], hasTint: [false, true], noLook: ["saddle"] },
};
function cropsOf(kind, spec) {
  const [hasRedder, hasYellower] = spec.hasTint, crops = { ends: {}, round: {} };
  const tintEnds = (shade) => [
    hasRedder ? coatOf(kind, "redder", shade) : null, coatOf(kind, "between", shade), hasYellower ? coatOf(kind, "yellower", shade) : null,
  ];
  // Tint: the ends are the between-shade coat; the round portraits are the whole master (the painted stand is the between shade)
  if (hasRedder || hasYellower) {
    crops.ends["body-hue"] = { window: spec.coat, masters: tintEnds("between") };
    crops.round["body-hue"] = tintEnds("between");
  }
  const shadeEnds = [coatOf(kind, "between", "dark"), painted(kind), coatOf(kind, "between", "light")];
  crops.ends["body-value"] = { window: spec.coat, masters: shadeEnds };
  crops.round["body-value"] = shadeEnds;
  const [x, y, width, height] = spec.mark, masters = {};
  for (const [look, layout] of Object.entries(LAYOUT_OF_LOOK)) if (!spec.noLook.includes(look)) masters[look] = layOf(kind, layout);
  const wide = [x, y + Math.round(height * 0.16), width, Math.round(height * 0.68)];
  const card = { window: wide, windows: {}, masters, square: spec.mark, squares: {}, kind: { window: spec.mark, flip: [] } };
  return { ...crops, cards: { markings: card } };
}
export const MORE_CROPS = Object.fromEntries(Object.entries(KINDS).map(([kind, spec]) => [kind, cropsOf(kind, spec)]));
