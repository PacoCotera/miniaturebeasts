// Who on your land is asleep: the Station time puts a mibi to sleep by the rule rooms use. The counting of her followed minutes
// (intents/land.mjs), the close view and the whole view all read this one answer.
import * as S from "../state.mjs";
import { restOf, hash as seedOf } from "./home-props.mjs";

// { <id>: true } for each sleeper, by restOf over everyone tucked away.
export function asleepIds(st, settings, time, rules) {
  if (!rules || time == null) return {};
  const here = S.tuckedAway(st).map((one) => (
    { id: String(one.id), seed: seedOf(one.id), species: S.speciesOf(one), stage: S.mibiStage(st, one, settings) }));
  const rest = restOf(here, time, rules);
  return Object.fromEntries(Object.keys(rest).filter((id) => rest[id] === "asleep").map((id) => [id, true]));
}

// The same for a page model (`st` the land to ask about; the model's own by default).
export const asleepOf = (model, st = model.st) => asleepIds(st, model.settings, model.time, model.restRules);
