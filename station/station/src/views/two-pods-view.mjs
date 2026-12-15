// The Two pods button of the pairing screen: what it says, where, and the words under it once it is chosen. The rule is state.mjs's (pairPod with two pods).
import * as S from "../state.mjs";
import { fill } from "./words.mjs";
import { measureRole } from "../../../ui/specs/measure.mjs";

// The screen's own words for a line that names what is short or refused ("Needs 1 Essence more").
export const sayShort = (strings, line) => S.cap(line.replace(/⚡ (\d+)/, (_, n) => fill(strings.shortEnergy, { n })).replace(/❀ (\d+)/, (_, n) => fill(strings.shortEssence, { n })));
const shortWords = (st, strings, cost) => sayShort(strings, S.shortText(st, cost.e, cost.d, cost.s));

// The button's word, centred by its measured width: it is left-aligned type, so the run draws ❀ as the top bar's picture (centred type is plain).
function wordAt(word, zone, model) {
  const bare = word.replace(/[⚡❀] ?/g, ""), signs = (word.match(/[⚡❀]/g) ?? []).length;
  const wide = measureRole(model.metrics, model.frameSpec, zone.role)(bare) + signs * zone.sign;
  return { word, left: zone.rect[0] + Math.round((zone.rect[2] - wide) / 2), base: zone.rect[1] + zone.baseline, role: zone.role };
}

// Offered where Pair them is (the caller). ↓ or a tap chooses it. pair: { first, second, chosen, now }; text: its word and place; rest: the line under it once chosen; pods: what ✓ pairs with.
export function twoPods(model, zone, strings, pair) {
  const { st, settings } = model, { chosen, now } = pair;
  const one = S.crossCost(settings, 1), both = S.crossCost(settings, 2), short = !S.canPay(st, both.e, both.d, both.s);
  const word = short
    ? (both.s > st.s ? fill(strings.twoShort, { more: both.s - st.s }) : shortWords(st, strings, both))
    : fill(strings.two, { more: both.s - one.s });
  const rest = chosen ? fill(strings.twoRest, { minutes: S.restAfterPairing(st, pair.first, pair.second, 2, now) }) : "";
  return { chosen, label: wordAt(word, zone, model), rest, rect: [...zone.rect, zone.radius], area: { id: "two", rect: zone.rect }, pods: chosen ? 2 : 1 };
}
