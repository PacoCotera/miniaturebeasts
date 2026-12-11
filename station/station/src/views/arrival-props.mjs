// The arrival in the Nursery as props (picture 8): the strip of what else came home, the arriving pods in a row with the ring on one,
// and under them the ringed pod's card. Pure selectors; the words go out through `put.text`, the picture parts come back for the
// nursery stage (nursery-pictures.mjs: `arrival`). The card draws what the pod page's data says (arrival-card.mjs);
// nothing is computed here but places.
import * as S from "../state.mjs";
import { frameOf } from "../genome.mjs";
import { squareOf } from "../trait-crops.mjs";
import { cardOf, arrivingPods, seenRange } from "../arrival-card.mjs";
import { tallyThings } from "../arrival.mjs";
import { fill, spell } from "./words.mjs";
import { goalReach } from "../goal-rows.mjs";
import { newTagOf } from "./new-tag.mjs";

const CURRENCIES = ["energy", "data", "essence"];

// The strip at the top right: the three currencies in the top bar's own signs with their counts, a sample in words (it has no sign).
function stripOf(arrival, region, put) {
  const strip = region.arrival.strip, perChar = region.chars.M18, tally = arrival.tally;
  const parts = CURRENCIES.filter((name) => tally[name]).map((name) => ({ name, text: String(tally[name]) }));
  const sample = tallyThings({ samples: tally.samples })[0];
  if (sample) parts.push({ name: null, text: sample });
  if (!parts.length) return null;
  const widthOf = (part) => (part.name ? strip.icon + strip.gap : 0) + Math.round(part.text.length * perChar);
  const total = parts.reduce((sum, part) => sum + widthOf(part), 2 * strip.pad + strip.between * (parts.length - 1));
  const left = strip.right - total, icons = [];
  let at = left + strip.pad;
  for (const part of parts) {
    if (part.name) {
      const top = strip.y + Math.round((strip.h - strip.icon) / 2);
      icons.push({ id: `icon:${part.name}:${strip.icon}`, left: at, top, size: strip.icon });
      at += strip.icon + strip.gap;
    }
    put.text(part.text, at, strip.baseline, strip.role, "l");
    at += Math.round(part.text.length * perChar) + strip.between;
  }
  return { pill: [left, strip.y, total, strip.h, strip.radius], icons };
}

// The pods in a row, the ring on the pod at `at`; the row starts at `first`, which the intent keeps so the ring is in view.
function podsOf(st, arrival, region, put) {
  const row = region.arrival.pods, pods = arrivingPods(st, arrival), shown = pods.slice(arrival.first, arrival.first + row.visible);
  const left = Math.round((region.arrival.width - shown.length * row.pitch) / 2 + (row.pitch - row.w) / 2);
  const height = Math.round((row.w * 176) / 144);
  const stand = shown.map((pod, at) => ({ id: put.podId(S.speciesOf(pod)), left: left + at * row.pitch, width: row.w, foot: row.foot }));
  const ringed = stand[arrival.at - arrival.first], pad = row.ring.pad;
  const ring = ringed ? [ringed.left - pad, row.foot - height - pad, row.w + 2 * pad, height + 2 * pad, row.ring.radius] : null;
  return { stand, ring, count: pods.length };
}

// The scale the Companion saw: its bar with the dashed stretch and the word under it.
function scaleOf(scale, wide, region, Sg, put) {
  const spec = region.arrival.scale, width = wide ? spec.wide : spec.w, [from, to] = seenRange(scale.at);
  const start = Math.round(spec.x + from * width), end = Math.round(spec.x + to * width);
  const room = Math.max(end - start, Math.round(scale.word.length * spec.word.perChar));   // text(.., "c", w) centres in the box at its x
  put.text(fill(Sg.scaleOf, { name: scale.name }), spec.x, spec.label.baseline, spec.label.role, "l");
  put.text(scale.word, Math.round((start + end) / 2 - room / 2), spec.word.baseline, spec.word.role, "c", room);
  return { bar: [spec.x, spec.bar.cy - spec.bar.h / 2, width, spec.bar.h], seen: [start, end] };
}

// The set's cards, the seen one dashed white and named; the others dim. A look with no signed card is an empty square.
function cardsOf(species, set, scaled, region, Sg, put) {
  const spec = region.arrival.cards, left = scaled ? spec.x : region.arrival.scale.x, count = set.looks.length;
  const pitch = Math.min(spec.pitch, Math.floor((spec.right - left) / count)), size = Math.min(spec.d, pitch - spec.gap);
  put.text(fill(Sg.setOf, { name: set.name, count: spell(count) }), left, spec.label.baseline, spec.label.role, "l");
  return set.looks.map((look, at) => {
    const card = squareOf(species, set.trait, look), across = left + at * pitch, seen = look === set.word;
    if (seen) put.text(look, across - spec.gap, spec.name.baseline, spec.name.role, "c", size + 2 * spec.gap);
    return { id: card?.master ?? null, crop: card?.window ?? null, at: [across, spec.y, size], seen };
  });
}

// What a pod's origin says in words: its title and where it was left. A pod that can carry the player's aim shows the aim's small mark
// after the title, as the shelf row does; the place moves over for it.
// -> the mark { id, x, y } or null
function titleOf(st, card, region, Sg, put) {
  const row = card.row, spec = region.arrival.title, where = S.PLACE_WORD[row.place] ?? "wild";
  const kind = S.cap(frameOf(row.species)?.species.name ?? "");
  const title = row.kind !== "wild" ? row.title : row.nm ? fill(Sg.namedPod, { name: S.cap(row.nm) }) : fill(Sg.aPod, { Kind: kind });
  put.text(title, spec.x, spec.baseline, spec.role, "l");
  const after = spec.x + Math.round(title.length * region.chars.M18) + spec.gap, flag = goalReach(st, row) ? spec.mark : null;
  const mark = flag ? { id: flag.id, x: after, y: spec.baseline + flag.dy } : null;
  const placeAt = after + (flag ? flag.w + spec.gap : 0), place = region.arrival.place;
  if (row.kind === "wild") put.text(fill(row.nm ? Sg.leftAt : Sg.leftBy, { place: where }), placeAt, place.baseline, place.role, "l");
  return mark;
}

// The seen words the pictures do not draw, the pod page's own "Also: ..." at the right of the new-to-you line: as many whole words as fit.
function restLine(words, left, region, put) {
  const spec = region.arrival.fresh, line = (count) => fill(put.also, { words: words.slice(0, count).join(", ") });
  let count = words.length;
  while (count > 0 && left + line(count).length * spec.perChar > spec.right) count--;
  if (count) put.text(line(count), spec.right, spec.baseline, spec.restRole, "r");
}

// The gold pill of a look new to you, in the shelf's own tag (the naming and the geometry are the shelf's), at the card's line.
// -> its box [x, y, w, h], or null when the pod brings nothing new
function freshPill(look, region, Sg, put) {
  if (!look) return null;
  const tag = region.shelf.tag, at = region.arrival.fresh, { text, width } = newTagOf(Sg, tag, look), y = at.baseline - tag.baseline;
  put.text(text, at.x, at.baseline, tag.role, "c", width);
  return [at.x, y, width, tag.h];
}

// The ringed pod's card: title and place, the head, the seen scale and set, and the pill of the look new to you.
function cardView(st, arrival, region, Sg, put) {
  const pod = arrivingPods(st, arrival)[arrival.at], card = pod && cardOf(st, pod);
  if (!card) return { scale: null, cards: [], goal: null, fresh: null };
  const head = region.arrival.head, spec = region.arrival.fresh;
  const goal = titleOf(st, card, region, Sg, put);
  put.text(Sg.seenHead, head.x, head.baseline, head.role, "l");
  const fresh = freshPill(card.fresh, region, Sg, put);
  if (card.rest.length) restLine(card.rest, spec.x + (fresh ? fresh[2] : 0) + spec.gap, region, put);
  const scale = card.scale && scaleOf(card.scale, !card.set, region, Sg, put);
  return { scale, goal, fresh, cards: card.set ? cardsOf(card.row.species, card.set, !!card.scale, region, Sg, put) : [] };
}

// -> the parts of the nursery stage the arrival draws, and "1 of 2" when more than one pod came
export function arrivalView(st, arrival, region, Sg, put) {
  const pods = podsOf(st, arrival, region, put), card = cardView(st, arrival, region, Sg, put), count = region.arrival.count;
  if (pods.count > 1) put.text(fill(Sg.podOf, { at: arrival.at + 1, count: pods.count }), count.right, count.baseline, count.role, "r");
  return { strip: stripOf(arrival, region, put), pods: pods.stand, ring: pods.ring, ...card, pad: pods.count > 1 ? count.pad : null };
}
