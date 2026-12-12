// The Station resting on your land (land-rest-1; Settings: "The Station rests on"): the close view with nothing on it, drifting from mibi to mibi.
// It is Idle with another picture: ui.idle is true (so nothing is watched, no clock runs, no key but the wake is read) and ui.landRest holds what the
// picture needs. It has its own pods state and its own host view of it (never ui.pods): the player's screens are not touched, so the wake only
// ends the rest and the screen the player was on is there. Her walk is land.mjs walkTick; her watch (watchHer) is not called: the player is away.
import * as S from "../state.mjs";
import { createFocus } from "../../../ui/focus.mjs";
import { startFollow, walkTick, mibisHere, asleepOnLand } from "./land.mjs";

const specOf = (host) => host.specs.pods.regions.page.land.rest;

// Rest on the land when the player chose it and somebody lives there; else null (a room, as today).
export function openRest(host) {
  if (host.settings.restOn !== "land" || !S.tuckedAway(host.st).length) return null;
  const pods = { view: "land", cur: null, ci: 0, cmp: null, sort: "use", chips: [], word: null, first: 0, recent: [], page: null, diary: null, bare: true, follow: null, landRing: null, focus: createFocus({}, null) };
  const view = Object.create(host); view.ui = { screen: "pods", pods };   // the host as the land's walk sees it: its pods state is this one
  const rest = { host: view, pods, left: specOf(host).stayMs };
  const first = order(view).find((one) => !asleepOnLand(view, one)) ?? order(view)[0];
  if (!first) return null;
  startFollow(view, first);
  return rest;
}

// The land from left to right (then back to front, then id): the way round.
const order = (host) => [...mibisHere(host)].sort((one, two) => one.x - two.x || one.y - two.y || one.id - two.id);

// The next one after `id` going round: an awake one while any is awake, else a sleeper.
function nextAfter(host, id) {
  const all = order(host), awake = all.filter((one) => !asleepOnLand(host, one)), pool = awake.length ? awake : all;
  const at = all.findIndex((one) => one.id === id);
  for (let k = 1; k <= all.length; k++) { const one = all[(at + k) % all.length]; if (pool.includes(one)) return one; }
  return null;
}

// Once a frame while resting: she walks, and after stayMs the view goes on to the next one by the game's soft change.
// A picture not in yet throws MasterPending: core.mjs tick fetches the file and the next frame goes on.
export function restTick(host, dt) {
  const rest = host.ui.landRest; if (!host.ui.idle || !rest) return;
  walkTick(rest.host, rest.pods, dt);
  rest.left -= Math.min(dt, 500);
  if (rest.left > 0) return;
  rest.left = specOf(host).stayMs;
  const next = nextAfter(rest.host, rest.pods.follow.id);
  if (!next || next.id === rest.pods.follow.id) return;
  startFollow(rest.host, next);
  host.play({ kind: "dither", target: "stage", ms: specOf(host).changeMs, hold: 0 });
}
