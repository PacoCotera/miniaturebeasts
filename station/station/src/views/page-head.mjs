// Her page's head: what she can spend (owner note 245, "show how many resources you have at hand"), under the pill that opens her board.
// The three counters the Vivarium shows, always; a kind with a care sample (care.json) shows how many she keeps
// after them, in the sample's own glyph. A count of nothing is dimmed (what she cannot pay). The chip is interface drawn in the stage picture (reading-pictures.mjs);
// its figures are the face's text (page_screen.c), laid out by the same sums: pods.json regions.page.wide.hand.
import * as C from "../care.mjs";
import * as S from "../state.mjs";
import { measureRole } from "../../../ui/specs/measure.mjs";

const COUNTERS = [["energy", "e"], ["data", "d"], ["essence", "s"]];
const heldOf = (spec, mibi, st) => {
  const counters = COUNTERS.map(([name, key]) => ({ id: `icon:${name}:${spec.icon}`, glyph: false, count: st[key] | 0 }));
  const kind = C.kindOf(mibi);
  return kind ? [...counters, { id: kind.glyph, glyph: true, count: S.lensSamples(mibi) }] : counters;
};
// -> { picture: what the stage draws (the chip's box, the picture of each count at its place), words: what the face writes }
export function handOf(model, spec, mibi) {
  const held = heldOf(spec, mibi, model.st), size = (one) => (one.glyph ? spec.glyph : spec.icon);
  const roleOf = (one) => (one.count === 0 ? spec.dimRole : spec.role);
  const figureW = (one) => measureRole(model.metrics, model.frameSpec, roleOf(one))(String(one.count));
  const slot = (one) => size(one) + spec.iconGap + figureW(one);   // the face measures each figure by its role the same way (page_screen.c)
  const width = 2 * spec.pad + held.reduce((sum, one) => sum + slot(one), 0) + spec.between * (held.length - 1);
  let left = spec.right - width + spec.pad;
  const items = held.map((one) => {
    const item = { id: one.id, px: size(one), x: left, y: spec.y + Math.round((spec.h - size(one)) / 2), dim: one.count === 0 };
    left += slot(one) + spec.between;
    return item;
  });
  return {
    picture: { rect: [spec.right - width, spec.y, width, spec.h], radius: spec.h / 2, items },
    words: { items: held.map((one) => ({ text: String(one.count), dim: one.count === 0, glyph: one.glyph })) },
  };
}
