// The foot's middle at rest (first-hour-1, piece 1): one line of what is next, the nearest first, parts joined by " · ", never empty.
// Pure: reads the save, the clock the caller passes and the words of frame.json idle.strings.rest; the room's own timers, none new.
//   a portrait come (first, "{Name}'s portrait has come"), a feature being built, a pod growing,
//   a young one growing up (each with its time left), then "an expedition to another place brings Energy";
//   parts are dropped from the end until the line fits `fits` (text => bool); the first part stays whatever its width.
import * as S from "./state.mjs";
import * as F from "./features.mjs";
import * as N from "./nursery.mjs";
import { leftWords } from "./age-words.mjs";
import { fill } from "./views/words.mjs";
import { readyPortraitName } from "./sitting.mjs";

// The timed parts, nearest end first: [{ ms, text }].
export function timedParts(st, settings, now, words) {
  const parts = [];
  for (const feat of F.featuresOf(st)) {
    if (F.isDone(feat, now) || !F.kindOf(feat.kind)) continue;
    const ms = F.msLeft(feat, now), feature = F.kindOf(feat.kind).name.toLowerCase();
    parts.push({ ms, text: fill(words.feature, { feature, time: leftWords(ms) }) });
  }
  const minutes = N.soonest(st, settings, now);
  if (minutes !== null) parts.push({ ms: minutes * 60000, text: fill(words.pod, { time: leftWords(minutes * 60000) }) });
  for (const mibi of st.mibis) {
    if (mibi.released || !(mibi.growAt > now) || mibi.grownTurn != null) continue;
    const ms = mibi.growAt - now; parts.push({ ms, text: fill(words.grown, { Name: S.cap(mibi.name), time: leftWords(ms) }) });
  }
  return parts.sort((one, other) => one.ms - other.ms);
}
// Her page is full: someone lives here and each living mibi's own page is complete:
// every chapter not still sealed read, every trait of it known whole.
const pageComplete = (mibi, settings) => {
  const fr = S.frameFor(mibi); if (!fr) return false;
  const read = S.pageRead(mibi);
  const known = (ch) => read.includes(ch.id) && ch.traits.every((t) => S.pageKnown(mibi, t) >= 1);
  return fr.chapters.every((ch) => S.shutSealed(ch, settings) || known(ch));
};
export const pagesFull = (st, settings) => {
  const living = st.mibis.filter((mibi) => !mibi.released);
  return living.length > 0 && living.every((mibi) => pageComplete(mibi, settings));
};
export function restLine(st, settings, now, words, fits = () => true) {
  const timed = timedParts(st, settings, now, words).map((part) => part.text);
  const came = readyPortraitName(st, settings, now);   // a portrait waits to be kept: it is the first part, the parts after it lower case
  if (!came && !timed.length && pagesFull(st, settings)) return words.full;
  const first = came ? [fill(words.portrait, { Name: S.cap(came) })] : [];
  const parts = [...first, ...timed, words.walk], text = (list) => S.cap(list.join(words.join));
  while (parts.length > 1 && !fits(text(parts))) parts.pop();
  return text(parts);
}
