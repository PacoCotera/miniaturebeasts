// The crops of the seven kinds after the Loika (the art director's order, bus fc9d56): the same cut as the Loika's in
// trait-crops.mjs, nothing painted. Each kind's masters are its signed 304 x 312 stands (ui/assets/masters/provenance.json):
// the nine Tint x Shade coats, and the between-between coat with each marking's layout. For these kinds the painted stand
// (mibi-adult-SNN-304x312) IS the between-between coat (stands.mjs PAINTED_COAT), so it is the middle of both scales;
// between-dark is a master of its own.
// A master that is not signed for a kind is left out, and what had it keeps its word alone: no Tint ends for the Untuva
// (no redder or yellower coat); no redder end for the Tuliko; no saddle card for the Tuliko (no lay-saddle).
// The look the painted stand itself shows has no layout file of its own (it is the stand): the Tuikis', Rupar's and Peplos' spotted
// and the Wickle's plain (STAND_LOOK), cut from the painted stand at the same window as the other cards (owner note 245, art 12-25).
// Windows (x, y, width, height of the 304 x 312 master): `coat` is one square of a clean stretch of flank (the same for all
// nine coats), `mark` the one square of the flank that every marking card of the kind is cut at;
// `wide` (optional): the 92 x 32 card's own window where a square's middle strip would miss the marking
// (Tuikis, Peplos, Wickle, Tuliko: the widest strip where the marking lives).
const painted = (kind) => `mibi-adult-${kind}-304x312`;
const coatOf = (kind, tint, shade) => {
  if (tint === "between" && shade === "between") return painted(kind);
  return `mibi-adult-${kind}-${tint}-${shade}-304x312`;
};
const layOf = (kind, layout) => `mibi-adult-${kind}-between-between-lay-${layout}-304x312`;
const LAYOUT_OF_LOOK = { plain: "plain", spotted: "spots", saddle: "saddle", shaded: "gradient", bands: "bands", patches: "patches" };
// per kind: the coat window, the marking window, whether the redder and the yellower coat are signed, the looks with no layout
// the look the painted stand itself shows, which has no layout file: its card is cut from the stand
const STAND_LOOK = { S03: "spotted", S08: "spotted", S12: "spotted", S17: "plain" };
const KINDS = {
  S02: { coat: [50, 130, 110, 110], mark: [32, 72, 115, 115], hasTint: [false, false], noLook: [] },
  S03: { coat: [95, 150, 100, 100], mark: [10, 70, 200, 200], wide: [10, 125, 240, 83], hasTint: [true, true], noLook: [] },
  S07: { coat: [65, 140, 90, 90], mark: [48, 128, 115, 115], hasTint: [true, true], noLook: [] },
  S08: { coat: [70, 125, 105, 105], mark: [56, 84, 115, 115], hasTint: [true, true], noLook: [] },
  S12: { coat: [100, 160, 90, 90], mark: [55, 105, 170, 170], wide: [40, 112, 210, 73], hasTint: [true, true], noLook: [] },
  S17: { coat: [95, 195, 80, 80], mark: [70, 150, 160, 160], wide: [72, 172, 172, 60], hasTint: [true, true], noLook: [] },
  S20: { coat: [80, 150, 90, 90], mark: [55, 120, 150, 150], wide: [50, 178, 190, 66], hasTint: [false, true], noLook: ["saddle"] },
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
  for (const [look, layout] of Object.entries(LAYOUT_OF_LOOK)) {
    if (!spec.noLook.includes(look)) masters[look] = STAND_LOOK[kind] === look ? painted(kind) : layOf(kind, layout);
  }
  const wide = spec.wide ?? [x, y + Math.round(height * 0.16), width, Math.round(height * 0.68)];
  const card = { window: wide, windows: {}, masters, square: spec.mark, squares: {}, kind: { window: spec.mark, flip: [] } };
  return { ...crops, cards: { markings: card } };
}
export const MORE_CROPS = Object.fromEntries(Object.entries(KINDS).map(([kind, spec]) => [kind, cropsOf(kind, spec)]));
