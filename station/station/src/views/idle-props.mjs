// The Idle props (frame.json `idle`): pure selectors from the state to the props of Idle's composition, the whole 1024×600 with no frame. Props name *what*, never *where*: the people of the living window (the
// residents at home, each a seed; the bed and the resters on it), the painting's slot and the one line; no rectangle, no measure, no layout rule, no colour (the face reads those from frame.json `idle`). Plain JSON:
// { props (idle: true, regions, frame.idle.line), requests }. Runs in Node, tested there (tests/idle-props.test.mjs); the shape is idle.props.json.
//   m: { st, sv, settings, docked }; spec: frame.json
import * as S from "../state.mjs";
import { livingOf } from "./home-props.mjs";
import { fill, spell } from "./words.mjs";
import { measureRole } from "../../../ui/specs/measure.mjs";
import * as N from "../nursery.mjs";
import { awayNews, roundLine } from "../away.mjs";
import { req as reqOf, ph as phOf } from "./requests.mjs";
import { footOf } from "../features.mjs";
import { roomRegion, shownRoom } from "./room-props.mjs";


// The line (frame.json idle.strings): the words of the one fact the rule gives (S.idleKey); none, empty. More than three crates read without a count; one mibi out is named, two or three are counted.
// While you were away (away.mjs): after today's line, the news since the last touch, one at a time, round again.
// m.idleAt is when Idle began; with none, today's line alone as before.
// While a resident does something at a feature in the ten minutes he is watching (m.wading): "{Name} · threading the reeds".
export function idleLine(model, spec) {
  const doing = (model.wading ?? []).map((one) => footOf(S.mibiById(model.st, +one.id), one.kind, one.idx)).find(Boolean);
  if (doing) return doing;
  const today = todayLine(model, spec), away = spec.strings.away, now = model.now ?? Date.now();
  // the foot line's rect: a news line wider than it is left out
  const line = model.metrics && model.frameSpec ? model.frameSpec.idle.regions.line : null;
  const measure = line ? measureRole(model.metrics, model.frameSpec, "body") : null;
  if (!away || !model.idleAt) return today;
  return roundLine(today, awayNews(model.st, away, now, measure, line?.rect[2] ?? 0), away, model.idleAt, now);
}
function todayLine(m, I) {
  const T = I.strings, k = S.idleKey(m.st, m.sv, m.settings); if (!k) return T.none;
  if (k.key === "crates") return k.n > 3 ? T.crates.many : T.crates[k.n];
  // the soonest growing capsule's minutes left, the capsule's own words ("N
  // min"); the same here or away: it is the capsule's own clock (owner #18)
  if (k.key === "budGrowing") { const n = N.soonest(m.st, m.settings, m.now ?? Date.now());
    return n !== null ? fill(T.budGrowing, { n: Math.max(1, n) }) : T.budGrowing.replace(/ · \{n\} min/, "");
  }
  if (k.key === "out") return k.n === 1 ? fill(T.out["1"], { name: k.name }) : T.out[String(Math.min(k.n, 3))];
  return T[k.key];
}

export function idleBuild(m, frame, metrics = null) {   // metrics: the face's, to measure the foot line (away.mjs)
  const I = frame.idle, R = I.regions, requests = [], req = reqOf(requests);
  const ph = phOf(req, "its master (station-layouts.md, Placeholders on Idle)");
  const room = shownRoom(m.st, m.meet ?? null), lw = livingOf({ ...m, view: "idle", room, ui: { meet: m.meet ?? null } }, R, req, ph, frame.light);
  const region = roomRegion(req, room, m.light, { st: m.st, now: m.now }), vivarium = { picture: region.base };   // the room's painting of the light: the picture Idle shows whole and the Vivarium's whole shows rows 120 to 560 of; one request for both, so a light's painting is on the face once
  return { props: { idle: true, regions: { vivarium, room: region, residents: lw.residents, ...(lw.travel ? { travel: lw.travel } : {}), ...(lw.bed ? { bed: lw.bed } : {}) }, frame: { idle: { line: idleLine({ ...m, metrics, frameSpec: frame }, I) } } }, requests };
}
