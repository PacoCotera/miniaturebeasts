// What the watch says (a host rule, not an event): the mibi up close on her page, the ring anywhere on it, is watched while the face is awake; the first habit she has not been seen doing is recorded at 60 s, with +1 Data and the plate.
// While a watch is on and has still to pay, the shown screen counts as being there: the Station does not go to rest until it has paid.
import { watchFrame, watchPending } from "../trickle.mjs";
import * as S from "../state.mjs";

const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => (k in o ? o[k] : "{" + k + "}"));
// Her page, the ring anywhere on it (picture, rows, Portrait, Rename), nothing open over it: the mibi watched, else null.
const watchedId = (h) => {
  const p = h.ui.pods;
  return h.ui.screen === "pods" && p.page != null && p.at === "rail" && !p.namer ? p.page : null;
};
const input = (h, dt) => ({ st: h.st, sv: h.sv, settings: h.settings, screen: watchedId(h) != null ? "page" : h.ui.screen, idle: h.ui.idle, habId: watchedId(h), dt });
export function watchHolds(host) { return watchPending(input(host, 0)); }
// The words of a finished watch (the same in a room and on your land), or null: a habit with no words shows no plate (it is still recorded, the tick counts); the day's one with no new habit is still said.
export function watchSaid(host, mibi, result) {
  const habit = result.habit ? host.specs.habitat.strings.watchHabits[result.habit] : null;
  if (habit) return fill(host.specs.habitat.strings.watchPlate, { name: mibi.name, habit });
  return result.earned ? fill(host.specs.habitat.strings.watchPaid, { name: mibi.name }) : null;
}
// The foot of her page says what the watch noted, for a few seconds, then goes back to what it shows (ui-watch-noted-1).
function noteOnFoot(host, mibi, habit) {
  const note = { id: mibi.id, text: fill(host.specs.habitat.strings.watchNoted, { habit }) };
  host.ui.hab.noted = note;
  host.at(host.specs.habitat.events.moment.heart?.notedShowMs ?? 4000, () => { if (host.ui.hab.noted === note) host.ui.hab.noted = null; });
}
export function watch(h, dt) {
  const id = watchedId(h), m = id != null ? S.mibiById(h.st, id) : null;
  const w = watchFrame(input(h, dt));
  if (!w || !m) return null;
  const said = watchSaid(h, m, w); if (said) h.say(said);
  const habit = w.habit ? h.specs.habitat.strings.watchHabits[w.habit] : null;
  if (habit) noteOnFoot(h, m, habit);
  if (w.earned || w.habit) h.save();
  return w;
}
