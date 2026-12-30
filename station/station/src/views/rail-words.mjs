// The line at the right of a chapter's row on her page: "watch her", "to see", what was found, or "seen"; cut to the room the row leaves.
// What was found is cut by whole words from the end, never in the middle of one, and keeps a gap before the row's edge;
// anything else is cut the usual way (clipTo).
import { clipTo } from "../../../ui/specs/measure.mjs";
import * as S from "../state.mjs";
import { restingNow } from "./habitat-props.mjs";
import { skipWord, lookText, SIGNATURE_COUNT, BROW_TASSELS } from "../look-words.mjs";

function wholeWords(measure, found, tail, room) {
  const words = found.split(", "), text = () => words.join(", ") + tail;
  while (words.length > 1 && measure(text()) > room) words.pop();
  return measure(text()) > room ? clipTo(measure, text(), room) : text();
}
// How many times a chapter has been seen: the least-seen trait of one about what she does; a chapter about her body is whole.
export function sightsIn(mibi, chapter) {
  if (!chapter.traits.every((trait) => trait.nature === "doing")) return S.PAGE_SIGHTS;
  return Math.min(...chapter.traits.map((trait) => Math.round(S.pageKnown(mibi, trait) * S.PAGE_SIGHTS)));
}
// Asleep now: "watch her" then says to come by day
export const asleepNow = (model, mibi) => model.time != null && !!model.restRules
  && restingNow(model.st, model.sv, model.settings, model.time, model.restRules, mibi);
// at: { doings: a chapter of what she does, left: traits still to see, found: her looks as words ("" for none),
//       sights: times seen (sightsIn; 1 reads "seen once", as the board does), tail: the care sample's words, room, gap }
export function railSub(measure, Sg, at) {
  if (at.doings) {
    const watch = at.asleep ? Sg.railAsleep : at.sights === 1 ? Sg.boardSeenOnce : Sg.railWatch;
    return clipTo(measure, (at.left ? watch : Sg.railDone) + at.tail, at.room);
  }
  if (at.left) return clipTo(measure, Sg.railToSee + at.tail, at.room);
  return at.found ? wholeWords(measure, at.found, at.tail, at.room - at.gap) : clipTo(measure, Sg.railSeen + at.tail, at.room);
}
// What was found in a seen chapter: her own looks of it as her chapter names them, one word a set trait (a scale has no word).
// A trait whose look is its absence (off, none) and a look with no plain word ("" from wordOf) add nothing to the row.
// shownOf(trait) is the page's model of the trait, wordOf(look, trait) the look as a word.
const absent = (word) => word === "off" || word === "none";
export const foundWords = (chapter, shownOf, wordOf) => chapter.traits.flatMap((trait) => {
  const shown = shownOf(trait), look = shown.shape === "scale" ? null : shown.looks.find((one) => one.shows)?.look;
  if (look == null || skipWord(String(look)) || absent(String(look))) return [];
  const word = wordOf(String(look), trait);
  return word ? [word] : [];
}).join(", ");

// A look as a row's found word: the signature count in its noun ("3 leaves")
// and the brow tassels as "tassels" ("off" is left out above); any other bare number has no word and is left out.
export const foundWord = (species) => (look, trait) => {
  if (trait.id === SIGNATURE_COUNT || trait.id === BROW_TASSELS) return lookText(species, trait.id, look, false, trait.name);
  return /^\d+$/.test(look) ? "" : look;
};
