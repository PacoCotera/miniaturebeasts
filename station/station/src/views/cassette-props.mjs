// The cassette's parts of the nursery's pages (cassettes-pods-1, cassettes-shelf-1): the words and picture on a pod's page for the cassette in
// its slot, and the bars and cards of a cassette's own page. Pure functions of the props the pages hold.
import * as S from "../state.mjs";
import { fill } from "./words.mjs";
import { carriesOf } from "../cassette-shelf.mjs";
import { essenceOf } from "../cassette-use.mjs";
import { scaleEnds } from "../trait-shapes.mjs";
import { squareOf, roundOf, reachChipOf } from "../trait-crops.mjs";

// The width of a short line in the 16 px words (Inter): narrow letters and marks, wide ones, the rest; enough to set a note right after it.
const NARROW = new Set("ijlt:;,.'!| fr"), WIDE = new Set("mwMW");
export const lineWidth = (line, rest = 11) => [...line].reduce(
  (sum, ch) => sum + (NARROW.has(ch) ? 5 : WIDE.has(ch) ? 14.5 : /[A-Z]/.test(ch) ? 11.5 : rest), 0
);

// A pod's page, a cassette in the slot (a found pod's; picture 5). put: { text, Cz (the page's cassette block), G (the page), Sg, Sw, free, when, cname }.
// What it makes certain, and what it takes and leaves:
export function carryWords(put, held) {
  const { text, Cz, Sw } = put;
  text(fill(Sw.head, { NAME: put.cname.toUpperCase() }), Cz.head.x, Cz.head.baseline, Cz.head.role, "l");
  carriesOf(held).forEach((look, i) => {
    const line = fill(Sw.look, { Trait: look.trait.name, word: look.word }), base = Cz.lines.top + i * Cz.lines.pitch;
    text(line, Cz.lines.x, base, Cz.lines.role, "l");
    text(Sw.certain, Cz.lines.x + Math.round(lineWidth(line)) + Cz.lines.gap, base, Cz.lines.noteRole, "l");
  });
  text(Sw.takes, Cz.says.x, Cz.says.top, Cz.says.role, "l"); text(Sw.stays, Cz.says.x, Cz.says.top + Cz.says.pitch, Cz.says.role, "l");
}

// The one act, and what it costs: a capsule and time, nothing else (with a cassette: the Essence its copies use).
export function costWords(put, held) {
  const { text, page, Sg, Sw, free, when } = put, say = page.say;
  if (held) {
    text(free ? fill(Sw.ready, { when }) : Sg.noCapsule, say.x, say.baseline, say.role, "l");
    text(fill(Sw.essence, { n: essenceOf(held) }), say.x, say.baseline + say.pitch, say.role, "l");
    return;
  }
  text(free ? Sg.capsule : Sg.noCapsule, say.x, say.baseline, say.role, "l");
  if (free) text(fill(Sg.ready, { when }), say.x, say.baseline + say.pitch, say.role, "l");
}

// The slot button's words: whose cassette it is, and that it is in the slot.
export function slotWords(put) {
  const { text, Cz, Sw } = put, slot = Cz.slot;
  text(fill(Sw.slotName, { Name: put.cname }), slot.nameX, slot.rect[1] + slot.nameBase, slot.nameRole, "l");
  text(Sw.inSlot, slot.nameX, slot.rect[1] + slot.subBase, slot.subRole, "l");
}

// The small case's picture: a window on the signed painting of the case, the rare one's for the rare cassette.
export const caseIcon = (icon, rare) => ({ id: rare ? icon.rareId : icon.id, window: icon.window });

// The cassette's part of the pod page's picture: its small icon, the one standing beside the pod, and the slot button.
export function slotPic(spec, Cz, act, rare = false) {
  const icon = spec.regions.page.nursery.shelf.cassettes.icon, slot = Cz.slot;
  return {
    icon: caseIcon(icon, rare), beside: { ...Cz.beside, ...(rare ? { id: Cz.beside.rareId } : {}) },
    slot: {
      rect: slot.rect, radius: slot.radius, border: slot.border,
      iconAt: [slot.icon.x, slot.rect[1] + slot.icon.dy, slot.icon.d, slot.icon.radius], ring: act === "slot"
    }
  };
}

// One scale the cassette carries, on the page: its name, the two ends, and the bar with the blue mark and the small cassette above it.
function carriedBar(look, y, scene) {
  const { text, blocks } = scene, cy = y + blocks.bar.cy, [low, high] = scaleEnds(look.trait).ends;
  const cx = Math.round(blocks.bar.x + S.clamp(look.at ?? 0, 0, 1) * blocks.bar.w), mark = blocks.bar.mark;
  text(look.trait.name, blocks.labelX, cy + 6, blocks.labelRole, "l");
  text(low, blocks.bar.x, cy + blocks.ends.dy, blocks.ends.role, "l");
  text(high, blocks.bar.x + blocks.bar.w, cy + blocks.ends.dy, blocks.ends.role, "r");
  return {
    x: blocks.bar.x, y: cy - blocks.bar.h / 2, w: blocks.bar.w, h: blocks.bar.h,
    mark: { cx, w: mark.w, h: mark.h, y: cy - mark.h / 2, icon: [cx - mark.icon.d / 2, cy + mark.iconDy, mark.icon.d, mark.icon.radius] }
  };
}

// One set the cassette carries: its name and the kind's cards, the one it carries with a blue rim and the small cassette.
function carriedCards(look, y, scene) {
  const { text, blocks, species } = scene, spec = blocks.cards, top = y + spec.dy;
  text(look.trait.name, blocks.labelX, top + spec.labelBase, blocks.labelRole, "l");
  return (look.trait.looks ?? []).map((word, at) => {
    const x = spec.x0 + at * spec.pitch, art = squareOf(species, look.trait.id, word), carried = word === look.word;
    text(word, x - 6, top + spec.nameBase, carried ? blocks.nameRole : "glass.quiet", "c", spec.d + 12);
    // a look with no picture draws no square: its word keeps the blue rim and the small cassette
    const word0 = art ? null : { x: x - 7, y: top + spec.nameBase - 17, w: spec.d + 14, h: 23 };
    return {
      id: art?.master ?? null, crop: art?.window ?? null, x, y: top, d: spec.d, carried, ...(word0 ? { bare: word0 } : {}),
      icon: [x + spec.d - 8, word0 ? word0.y - 10 : top - 14, spec.icon.d, spec.icon.radius]
    };
  });
}

// A scale with room past its high end, and a copy there (the rare cassette's Signature size, picture 9a): the name
// and the look on the first line, a row of round faces over the bar (small, middle, big, then the far end's own),
// the bar reaching to the farthest copy, a notch where the kind's own range ends with the stretch past it tinted,
// the blue mark at the far end, and the ends' words under it.
function carriedReach(look, y, scene) {
  const { text, blocks, species } = scene, reachSpec = blocks.reach, [low, high] = scaleEnds(look.trait).ends;
  // the bar and its blue mark are a scale's own (carriedBar) on the reach block's longer bar, the mark at the far end
  const long = { ...blocks, bar: { ...blocks.bar, ...reachSpec.bar, cy: reachSpec.bar.dy } };
  const base = carriedBar({ ...look, at: Math.min(look.reach, look.far) / look.far }, y, { ...scene, text: () => {}, blocks: long });
  const end = base.x + base.w, notch = Math.round(base.x + base.w / look.far), cy = y + reachSpec.bar.dy;
  text(`${look.trait.name}: ${look.word}`, blocks.labelX, y + reachSpec.labelBase, blocks.labelRole, "l");
  text(low, base.x, cy + reachSpec.ends.dy, reachSpec.ends.role, "c");
  text(high, notch, cy + reachSpec.ends.dy, reachSpec.ends.role, "c");
  text(look.word, end, cy + reachSpec.ends.dy, reachSpec.farRole, "c");
  const round = roundOf(species, look.trait.id), far = reachChipOf(species, look.trait.id);
  const ids = round && far ? [round[0], round[1], round[2], far] : [], xs = [base.x, Math.round((base.x + notch) / 2), notch, end];
  return { ...base, reach: { notch, faces: ids.map((id, at) => ({ id, cx: xs[at], top: y + reachSpec.face.dy, size: reachSpec.face.d })) } };
}

// What the cassette carries, one block per look in the kind's order: the bars, the cards, and where the next block starts.
export function carriedBlocks(row, scene) {
  const bars = [], cards = [], blocks = scene.blocks;
  let y = blocks.top;
  for (const look of carriesOf(row.row).sort((first, second) => first.index - second.index)) {
    if (look.shape === "scale" && look.reach && look.far) { bars.push(carriedReach(look, y, scene)); y += blocks.reach.scale; }
    else if (look.shape === "scale") { bars.push(carriedBar(look, y, scene)); y += blocks.scale; }
    else { cards.push(...carriedCards(look, y, scene)); y += blocks.set; }
  }
  return { bars, cards, y };
}

// A pod of your own pair holding a cassette (pictures 6a and 6b): the cassette's line, whose copy gives way and the way to change it (the
// arrows are drawn in the picture, at the place returned), and the one line of what the capsule takes. -> { x, y, size } of the arrows.
export function ownWords(put, held, lean, So) {
  const { text, Cz, page, Sg, Sw, free, when } = put, G = page.own, many = lean.looks.length > 1, names = lean.names;
  // the looks on a bar are named here; the others have their own line below, so the head only counts the copies
  const barred = lean.looks.filter((look) => !lean.lines.includes(look));
  const words = barred.map((look) => `${look.trait.name.toLowerCase()}, ${look.word}`).join("; ");
  const head = words ? `${fill(So.head, { Name: put.cname, words })}, ` : `${fill(So.headBare, { Name: put.cname })}: `;
  text(head + (many ? So.many : So.one), G.x, G.head, Cz.lines.noteRole, "l");
  const gives = names[lean.at], place = many
    ? fill(So.inPlaceMany, { Parent: S.cap(gives) })
    : fill(So.inPlace, { Parent: S.cap(gives), trait: lean.looks[0].trait.name.toLowerCase() });
  text(place, G.x, G.place, G.role, "l");
  const arrows = { x: G.x + Math.round(lineWidth(place, 9)) + G.arrowGap, y: G.place - G.arrowUp, size: G.arrowSize };
  text(So.other, arrows.x + G.arrowSpan, G.place, G.role, "l");
  const other = S.cap(names[1 - lean.at]), below = lean.lines.length * G.lineGap;
  lean.lines.forEach((look, at) => text(leanLine(So, G, look, other), G.x, G.place + (at + 1) * G.lineGap, G.role, "l"));
  text(free ? fill(So.ready, { when, n: essenceOf(held) }) : Sg.noCapsule, G.x, G.say + below, G.sayRole, "l");
  return arrows;
}

// One look with no bar on the page, what her two copies will be with this lean: the cassette's copy, then the copy or copies of the other
// parent (one word when both are alike); the short form when the long one does not fit the page.
function leanLine(So, G, look, Parent) {
  const parts = { Trait: look.trait.name, word: look.word, Parent, copies: look.stays.join(So.or) };
  const long = fill(So.look, parts);
  return lineWidth(long, 9) <= G.lineW ? long : fill(So.lookShort, parts);
}
