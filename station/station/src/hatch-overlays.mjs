// The overlays over the hatch screen and her page's namer, split off host.mjs: her hatch card, her capsule on the name screen after a hatch, and her rename.
import { G, UI, SPECS, mibiById } from "./game.mjs";
import * as S from "./state.mjs";
import { hatchcardBuild } from "./views/hatchcard-props.mjs";
import { namerBuild, withNamer } from "./views/namer-props.mjs";

// The hatch screen: the young up close (resident, meet ribbon), with her hatch card, namer or placer over it as an overlay. Returns null with no mibi housed.
export function hatchcardOver(body) {
  const hatched = mibiById(UI.hab.hatchcard.id);
  if (!hatched || !S.inCapsule(G.st, hatched)) { UI.hab.hatchcard = null; return; }
  const card = hatchcardBuild({ st: G.st, settings: G.settings, mibi: hatched, goalLook: SPECS.pods.strings.goal.look }, SPECS.hatchcard);
  body.props.overlay = card.overlay; body.line = card.line; body.requests = [...body.requests, ...card.requests];
}
// ---- One mibi up close ----
// The name screen after a hatch: her capsule as the hatch card shows it, not a room, and no strips (frame E of the drawing)
export function capsuleNamer(body, nb, who) {
  const card = hatchcardBuild({ st: G.st, settings: G.settings, mibi: who, goalLook: SPECS.pods.strings.goal.look }, SPECS.hatchcard);
  nb.overlay.regions.capsule = card.overlay.regions.capsule; nb.requests.push(...card.requests); body.props.regions.capsuleOnly = true;
}
// Her namer over her page (a rename), or the land's; a namer for a mibi who has gone is dropped.
export function podsNamer(body, p) {
  if (!p.namer) return body;
  const land = p.namer.mode === "land", who = land ? null : mibiById(p.namer.id);
  if (!land && !who) { p.namer = null; return body; }
  return withNamer(body, namerBuild({ st: G.st, mibi: who, ui: p.namer }, SPECS.namer));
}
// The name screen over the hatch screen: her namer, with her capsule in the room's place for a meet.
export function namerOver(body, n, who) {
  const nb = namerBuild({ st: G.st, mibi: who, ui: n }, SPECS.namer);
  if (n.mode === "meet" && S.inCapsule(G.st, who)) capsuleNamer(body, nb, who);
  body.props.overlay = nb.overlay; body.line = nb.line; body.requests = [...body.requests, ...nb.requests];
}
