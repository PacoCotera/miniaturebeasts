// The Vivarium as props (the collection v2 design; vivarium.json): pure selectors from the state, the Vivarium's UI (UI.viv) and the presentation to the props of the face's one screen with three fields. Props name *what*, never *where*:
// ids, strings, states, seeds, flags and the focus targets by id; no rectangle, no measure, no layout rule (the words place everything from vivarium.json and rooms.json). The output is plain JSON:
// { props (state, view, regions, focus), line (the bottom line, for the frame), requests (the pictures the host makes ready before the props), top, nav }. `nav` is not sent: the card's mibi and the plates, for intents/vivarium.mjs.
// Runs in Node, tested there (tests/vivarium-props.test.mjs); the shape is vivarium.props.json.
//   m: { st, sv, settings, docked, light, focus (the ring: a target id, or null for the way in), seen (the mibi last seen up close), pin (a mibi shown in its room), last (the mibi the card showed last), view ("room"), time, now, restRules, rules, arrived, motionSets }
import { landWord } from "../land.mjs";
import * as S from "../state.mjs";
import { livingOf, upNow, mibiReq, mibiRequest, mibiVariantReq, figureOf } from "./home-props.mjs";
import { roomRegion, roomData, roomName, withLight } from "./room-props.mjs";
import { frameOf, restLowOf } from "../genome.mjs";
import { ownLooks } from "../looks.mjs";
import { menuLooks } from "../look-words.mjs";
import { fill } from "./words.mjs";
import { podPlateWords } from "./goal-words.mjs";
import { growIn } from "../age-words.mjs";
import { measureRole } from "../../../ui/specs/measure.mjs";
import * as F from "../features.mjs";
import { footOf, spotsOf, roomClosed, SPEC as FEAT } from "../features.mjs";
import * as C from "../care.mjs";
import { callersOf, lineFor as callLine, subjectOf as callSubject } from "../call.mjs";
import { req as reqOf, slot as slotOf, ph as phOf } from "./requests.mjs";

const sizeOf = (id) => id.match(/-(\d+)x(\d+)$/).slice(1).map(Number);
const living = (st) => st.mibis.filter((m) => !m.released);
// the mibi a target names (resident.<id>), or null
export const idOf = (t) => { const r = /^resident\.(\d+)$/.exec(t ?? ""); return r ? +r[1] : null; };
// Where a mibi is: "room" (present in a room), "carried" (with the Companion, its place kept), "store" (tucked away: on your land)
export function whereOf(st, sv, m) {
  if (S.inStore(m)) return "store";
  if (S.isCarried(st, sv, m)) return "carried";
  return "room";
}
// The mibis on your land in the order they went in
export const store = (st) => S.tuckedAway(st);
// One mark a mibi, the first that applies (§6): the master id or null. The Companion's two only in the house view.
export function markOf(st, sv, m, settings, house = false) {
  const w = whereOf(st, sv, m);
  if (w === "carried") return house ? (S.docked(st) ? "companionDocked" : "companionAway") : null;
  if (w === "store") return null;   // tucked away: no mark on the figure; the cold mark heads the chip and the band
  if (m.bonded) return "bonded";
  if (S.mibiStage(st, m, settings) === "elder") return "elder";
  return null;
}
// The looks line (§2): the looks on which it differs from the player's other mibis of its species (housed, carried and tucked away), in trait order, at most three; "your only {Species}" for a singleton; nothing for a twin
// What her kind likes under her picture: "Likes rock ✓ · path · grass ✓ · shore" (the ones her room has are ticked);
// "" for a mibi tucked away.
export function likesLine(st, m, Sg, now) {
  if (S.inStore(m)) return "";
  const words = F.likesOf(st, m, now).map((like) => (F.CARD_WORD[like.word] ?? like.word) + (like.has ? Sg.card.tick : ""));
  return fill(Sg.card.likes, { list: words.join(" \u00b7 ") });
}
// The card under her name, in the room and in the all-mibis list, names her marking and her eyes (editorial 12-24): "plain coat · amber eyes", always both.
const MENU_TRAITS = ["markings", "iris"];
export function looksLine(st, m, Sg) {
  const sp = S.speciesOf(m), fr = frameOf(sp), kin = living(st).filter((x) => S.speciesOf(x) === sp);
  if (kin.length < 2) return [fill(Sg.card.only, { Species: S.spName(m) })];
  const mine = ownLooks(fr, m);
  return menuLooks(sp, mine, MENU_TRAITS);
}
// The partners of `a` for the partner pick: every other mibi of the player with the reason one is not; the eligible ones ranked by kinship, furthest first
export function partnersOf(st, sv, a, settings) {
  const out = [];
  for (const m of living(st)) {
    if (m.id === a.id) continue;
    const w = whereOf(st, sv, m), stage = S.mibiStage(st, m, settings);
    const why = S.speciesOf(m) !== S.speciesOf(a) ? "kind" : w === "store" ? "tucked" : w === "carried" ? "out" : stage === "juvenile" ? "young" : null;
    const fam = !why || why === "young" || why === "tucked" || why === "out" ? S.directKinOf(st, a, m) : null;   // family comes before any wait: waiting will not help
    out.push({ m, why: fam ? "family" : why, rel: fam ? fam.rel : null, k: why || fam ? null : S.kinshipOf(st, a, m) });
  }
  return { all: out, ranked: out.filter((p) => !p.why).sort((x, y) => x.k - y.k || x.m.id - y.m.id) };
}
// The rest in the pairing screen's own words, "rests · n expeditions" ("" when rested): n is how far the next pairing time is
export const restWords = (st, W, m) => (S.rests(m) ? fill(W.resting, { n: S.pairTimeAway(st) }) : "");
// turns until a young one grows up (null when it does not)
export const youngTurns = (st, m, settings) => { const aT = settings.adultTurns ?? S.JUVENILE_TURNS; return m.bonded && m.grownTurn == null ? null : Math.max(1, (m.born | 0) + aT - S.stageTurn(st, m)); };
// the words for it: the real time left on the clock ("in 2 hours", "soon"), or turns for a mibi with no clock; null when it does not grow up
export const youngWhen = (st, m, settings) => { if (m.bonded && m.grownTurn == null) return null; if (m.growAt > 0) return growIn(Math.max(0, m.growAt - Date.now())); const n = youngTurns(st, m, settings); return "in " + n + (n === 1 ? " turn" : " turns"); };

// What holds a pick up (✓ on a mibi, §3): the message plate's { held, why, plate } for a traveller or one on your land (whose pick up is its Bring back), else null. The card has no Move plate (the sign-off of the build: five plates)
export function pickHeld(st, sv, m, settings, Sg, docked) {
  if (S.inStore(m)) { const p = platesOf(st, sv, m, settings, Sg, docked).find((x) => x.act === "bringOut"); return p && p.held ? p : null; }
  const W = Sg.why, w = whereOf(st, sv, m);
  if (w === "carried") return { held: true, why: W.onboard, plate: "onboard" };
  return null;
}
// A held plate of the words `why` under the plate key (the same as platesOf's, for the functions that stand outside it).
const heldPlate = (st, why, plate) => ({ held: true, why: landWord(st, why), plate });
// Why Pair is held when she is grown and at home: no other of her kind, only family, or the others of her kind not pickable now.
// When every one of them is young the notes name the one who grows up first ({ plate: "young", by: { name, when } });
// the pill keeps "None of her kind can pair now". null: a partner can be picked.
function breedBlock(st, sv, mibi, settings, W) {
  const { all, ranked } = partnersOf(st, sv, mibi, settings), mates = all.filter((partner) => partner.why !== "kind");
  if (!mates.length) return heldPlate(st, W.breedOne, "one");
  if (ranked.length) return null;
  if (all.every((partner) => partner.why === "kind" || partner.why === "family")) return heldPlate(st, W.breedFamily, "family");
  const by = mates.every((partner) => partner.why === "young") ? firstToGrow(st, mates, settings) : null;
  return { ...heldPlate(st, W.breedNone, "none"), ...(by ? { plate: "young", by } : {}) };
}
// The young partner who grows up first, { name, when } (the clock's time, else turns); null when none of them grows up
function firstToGrow(st, mates, settings) {
  const left = (kid) => (kid.growAt > 0 ? kid.growAt - Date.now() : Infinity);
  const sooner = (first, second) => left(first) - left(second) || youngTurns(st, first, settings) - youngTurns(st, second, settings);
  const kids = mates.map((partner) => partner.m).filter((kid) => youngWhen(st, kid, settings) != null).sort(sooner);
  return kids.length ? { name: kids[0].name, when: youngWhen(st, kids[0], settings) } : null;
}
// The card's five plates (§2 with the build's sign-off: Look · Take along / Bring home · Tuck away / Bring out · Breed · Return; manager-props plates as built): { id, act, verb, price, held, why, plate (the message plate's key when held) }
export function platesOf(st, sv, m, settings, Sg, docked) {
  const W = Sg.why, P = Sg.plate, w = whereOf(st, sv, m), stage = S.mibiStage(st, m, settings), Room = m.room != null ? S.roomName(st, m.room) : "";
  const held = (why, plate) => ({ held: true, why: landWord(st, why), plate });
  const onboard = held(W.onboard, "onboard"), tucked = held(W.tucked, "tucked"), out = [];
  out.push({ act: "look", verb: P.look, price: "", held: false, why: "" });
  out.push({ act: "moveTo", verb: P.moveTo, price: "", ...(w === "carried" ? onboard : w === "store" ? tucked : { held: false, why: "" }) });   // Move to: the room list
  { const proj = S.projectCarried(st, sv);
    if (w === "carried") out.push({ act: "bringHome", verb: P.bringhome, price: "", ...(docked ? { held: false, why: fill(W.home, { Room }) } : held(W.homeAway, "away")) });
    else { let h = null; if (w === "store") h = tucked; else if (!docked) h = held(W.takeOut, "out"); else if (proj.length >= S.CARRY_MAX) h = held(W.takeFull, "take");
      out.push({ act: "takeAlong", verb: P.takealong, price: "", ...(h ?? { held: false, why: fill(W.take, { k: proj.length + 1 }) }) }); } }
  if (w === "store") {
    const b = S.bringOutBlock(st, sv, m, null, settings), four = S.roomPrice(st, settings) == null;
    const h = !b ? null : held(four ? W.noPlace4 : W.noPlace, four ? "noPlace4" : "noPlace");
    out.push({ act: "bringOut", verb: P.out, price: "", ...(h ?? { held: false, why: W.out }) });
  } else {
    const b = S.tuckBlock(st, sv, m);
    const h = !b ? null : b.key === "carried" ? onboard : b.key === "last" ? held(W.last, "last") : tucked;
    out.push({ act: "tuckAway", verb: landWord(st, P.tuck), price: "", ...(h ?? { held: false, why: W.tuck }) });
  }
  { let h = null; const nY = youngWhen(st, m, settings);
    if (w === "carried") h = held(Sg.why.partnerOut, "onboard"); else if (w === "store") h = tucked;
    else if (stage === "juvenile") h = held(nY == null ? W.breedYoung.split(" · ")[0] : fill(W.breedYoung, { when: nY }), "young");
    else h = breedBlock(st, sv, m, settings, W);
    out.push({ act: "breed", verb: P.breed, price: restWords(st, W, m), ...(h ?? { held: false, why: "" }) }); }   // a rest is shown on the plate, never held: pairing says it again at Pair them
  { const b = S.returnMibiBlock(st, sv, m); let h = null;
    if (w === "store") h = tucked; else if (b === "a bonded mibi stays") h = held(W.returnBond, "bond"); else if (b === "your last mibi at home stays") h = held(W.last, "last"); else if (b) h = onboard;
    out.push({ act: "return", verb: P.return, price: "", ...(h ?? { held: false, why: "" }) }); }
  return withWarm(out, st, m, settings, Sg).map((p, k) => ({ id: "plate." + k, ...p }));
}
// Warm her nest stands before Return on a young one's card; held short of Energy (the foot says so)
const withWarm = (out, st, mibi, settings, Sg) => {
  if (!S.warmable(st, mibi, settings)) return out;
  const warm = { act: "warm", verb: Sg.plate.warm, price: Sg.warm.price, held: st.e < S.WARM_ENERGY, why: "" };
  return [...out.slice(0, -1), warm, out[out.length - 1]];
};
// The ring keeps Warm her nest by name: plates are listed by place, so when she grows up by herself (no press)
// the plate goes and Return slides into its place. Then the ring goes to the card's first plate (Look), never to Return.
export const ringByName = (viv, build) => {
  const field = build(), plates = field.nav.plates ?? [], on = plates.find((plate) => plate.id === viv.f), was = viv.ringPlate;
  viv.ringPlate = on ? { id: on.id, act: on.act } : null;
  if (!on || was?.id !== viv.f || was.act !== "warm" || plates.some((plate) => plate.act === "warm")) return field;
  viv.warmed = null; viv.f = plates[0].id; viv.ringPlate = { id: plates[0].id, act: plates[0].act }; return build();
};
const firstLive = (plates) => (plates.find((p) => !p.held) ?? plates[0])?.id ?? null;   // the card reach rule: ▼ from a mibi lands on its first live plate (Look)

// The state line of the card (§2, §6): its one state's words, or "" (an adult with nothing to report has no line)
// An elder's state: "Elder", then how deep her family runs on a line of its own ("7 generations below"); none to say, none said
function elderWords(st, mibi, settings, words) {
  const count = S.generationsBelow(st, mibi, settings);
  return count < 1 ? words.elder : words.elder + "\n" + (count === 1 ? words.belowOne : fill(words.below, { count }));
}
// A mibi of lower vigour at home says so in the card's head, under the state words (the plates stay where they are); one away, carried or tucked is as active as today and says nothing
const vigourLine = (st, sv, m, Sg) => !!Sg.state.vigourLower && whereOf(st, sv, m) === "room" && restLowOf(m) > 0;
// The Loika, the Tuikis and the Untuva help when they walk with him, and a lower vigour weakens that help (owner 2026-12-22 12:27);
// the card says so for them. The other kinds keep the plain line.
const HELPING_SP = [0, 1, 2];
const vigourWords = (mibi, Sg) => (HELPING_SP.includes(mibi.sp) && Sg.state.vigourLowerHelp) || Sg.state.vigourLower;
// A young one's one line, the same on the list card and the room card: "young \u00b7 grows up in 2 hours" (just "young" when no time is known)
function youngWords(st, mibi, settings, words) {
  const when = youngWhen(st, mibi, settings);
  return when == null ? words.young[0].split(" \u00b7 ")[0] : fill(words.young.join(" "), { when });
}
// The room card draws a state with parts on one strip under the portrait (the face joins the parts with " \u00b7 "): the young line goes there in its two parts
export function stateStrip(st, sv, mibi, settings, Sg) {
  const said = stateWords(st, sv, mibi, settings, Sg);
  return said === youngWords(st, mibi, settings, Sg.state) ? said.split(" \u00b7 ").join("\n") : said;
}
export function stateWords(st, sv, m, settings, Sg) {
  const key = markOf(st, sv, m, settings, true), T = Sg.state;
  // the turn as the top bar counts it (the rules count from 0)
  // an elder tucked away says what she is
  if (S.inStore(m)) return S.mibiStage(st, m, settings) === "elder" ? elderWords(st, m, settings, T)
    : landWord(st, fill(T.tucked, { n: (m.tucked.turn | 0) + 1 }));
  if (key === "companionAway") return T.away; if (key === "companionDocked") return T.docked;
  if (key === "bonded") return T.bonded; if (key === "elder") return elderWords(st, m, settings, T);
  if (S.mibiStage(st, m, settings) === "juvenile") return youngWords(st, m, settings, T);   // young: when she grows up
  return "";
}

export function vivariumBuild(m, spec, frame, home, pods) {
  const { st, sv, settings } = m, requests = [], req = reqOf(requests), R = spec.regions, Sg = spec.strings, docked = !!m.docked, light = m.light ?? "day";
  const slot = slotOf(req, "its master (the collection v2 design)"), ph = phOf(req, "its master (the collection v2 design)");
  const nRooms = S.roomCount(st, settings), shown = Math.max(0, Math.min(st.face?.room ?? 0, nRooms - 1)), view = "room";
  const all = living(st), tuckedList = S.tuckedAway(st);
  const markPic = (key) => (key ? slot(R.marks.masters[key], [16, 16]) : "");
  const pic = (mb, size, v) => mibiReq(req, st, mb, size, settings, light, v);
  const variant = (mb, size, v, kind) => mibiVariantReq(req, mibiRequest(st, mb, size, settings, light, v), kind);
  const W96 = R.resident.adult, C144 = R.card.picture;
  const targets = [], resolve = {}, regions = {};
  const add = (id, group, extra = {}) => { targets.push({ id, group, ...extra }); };

  // ---- the field: the room shown, alive ----
  const state = S.inRoom(st, shown).length ? "rest" : "empty";
  const pin = m.pin != null ? String(m.pin) : m.seen != null ? String(m.seen) : null;   // rules.show.pin: the one brought in, the one last seen up close; the room shows it while it is
  const careOn = m.care && C.isOn(m.care, m.now ?? Date.now()) ? m.care : null;
  const lw = livingOf({ view: "vivarium", st, sv, settings, docked, light, room: shown, time: m.time, now: m.now, restRules: m.restRules, rules: m.rules, ui: { focus: pin }, arrived: m.arrived, motionSets: m.motionSets, care: careOn }, R, req, ph, frame.light);
  const order = new Map(S.inRoom(st, shown).map((mb, i) => [String(mb.id), i]));
  const residents = lw.residents.slice().sort((a, b) => order.get(a.id) - order.get(b.id));
  const marked = (one) => {   // the disc on her figure, and an elder's family mark in her name tag
    const mb = S.mibiById(st, +one.id), key = markOf(st, sv, mb, settings);
    if (key && key !== "elder") one.mark = markPic(key);   // an elder has no disc on her figure
    if (S.mibiStage(st, mb, settings) === "elder") one.tagMark = markPic("elder");
  };
  residents.forEach(marked);
  lw.sleepers.forEach(marked);
  const region = roomRegion(req, shown, light), rd = roomData(shown);
  regions["window"] = { picture: region.base, edge: { crop: rd.crop, painting: [1024, 568], keep: (rd.keep ?? []).map((k) => ({ id: k.id, form: k.box, ...(k.leaves ? { leaves: k.leaves } : {}) })), joins: (rd.joins ?? []).map((j, i) => ({ id: `${region.id}-join-${i}`, form: j.rect, ...(j.leaves ? { leaves: j.leaves } : {}) })) } };
  const roomFeatures = F.regionOf(slot, st, shown, light, m.now ?? Date.now());
  const rings = m.feat ? { rings: F.ringsOf(st, shown, m.feat.spot) } : {};
  const built = roomFeatures.items.filter((item) => item.state === "built");
  for (const item of built) item.callers = callersOf(st, residents, item.kind, m.wading);   // who could come when called
  regions.room = { ...region, features: roomFeatures, ...rings, ...(m.call ? { call: m.call } : {}) };
  regions.residents = residents; if (lw.travel) regions.travel = lw.travel; if (lw.bed) regions.bed = lw.bed;
  regions.drops = { items: [] };
  const present = [...residents.filter((p) => p.shown !== false).map((p) => +p.id), ...lw.sleepers.map((p) => +p.id)];
  for (const mb of S.inRoom(st, shown)) if (present.includes(mb.id)) add("resident." + mb.id, "resident");
  if (!m.feat) for (const item of built) add("feature." + item.spot, "resident");   // a built feature takes the ring among the residents

  // ---- the chip row ----
  const chips = [];
  for (let i = 0; i < nRooms; i++) { const n = S.inRoom(st, i).length, c = roomData(i).chip; chips.push({ id: String(i), kind: "room", name: S.roomName(st, i), count: n >= S.ROOM ? Sg.chip.full : fill(Sg.chip.count, { a: n }), full: n >= S.ROOM, lit: i === shown, picture: c && sizeOf(c).join("x") === "128x32" ? slot(withLight(c, light), [128, 32]) : "" }); }
  if ((st.tuckSeq | 0) > 0) chips.push({ id: "land", kind: "land", name: landWord(st, Sg.chip.tucked), count: String(S.tuckedAway(st).length), full: false, lit: false, picture: "" });   // the door to your land: once anything was ever tucked away, before Add a room
  if (nRooms < S.ROOM_THEMES.length && S.canAddRoom(st, settings)) { const p = S.roomPrice(st, settings); chips.push({ id: "new", kind: "new", name: S.roomAddWord(p, Sg.chip), count: p == null ? "" : S.roomPriceText(p), full: false, lit: false, picture: "" }); }
  regions.rooms = { items: chips };
  chips.forEach((c, i) => add("room." + c.id, "room", { index: i }));

  // ---- the ring ----
  const has = (id) => targets.some((t) => t.id === id);
  const targetOf = (id) => (id != null && has("resident." + id) ? "resident." + id : null);
  const lit = "room." + String(shown);
  const firstMibi = targets.find((t) => idOf(t.id) != null)?.id ?? null;
  const ring = { items: roomFeatures.items, call: m.call, who: m.who, cant: m.cant, wading: m.wading, now: m.now ?? Date.now() };
  const ringedAt = /^feature\.(\d+)$/.exec(m.focus && has(m.focus) ? m.focus : "");   // the ring is on a built feature: the card shows the one its line speaks of
  const focusId = idOf(m.focus), cardFrom = (f) => idOf(f) ?? (/^plate\./.test(f ?? "") && m.last != null ? m.last : null);
  let cur = null;
  if (m.focus && (has(m.focus) || /^plate\./.test(m.focus))) cur = m.focus;
  else if (focusId != null) cur = targetOf(focusId);
  if (!cur && m.focus == null && m.seen != null) cur = targetOf(m.seen);
  if (!cur && !all.length) cur = "plate.nursery";
  if (!cur) cur = state === "empty" ? lit : firstMibi ?? lit;

  // ---- the card ----
  // the card keeps the last mibi seen: the one under the ring, else the last the card showed, else the one last seen up close, else the first of the house (the card is never blank while there is a mibi)
  const cid = cardFrom(cur) ?? (ringedAt ? callSubject(st, +ringedAt[1], ring)?.id ?? null : null), entryMibi = idOf((m.seen != null ? targetOf(m.seen) : null) ?? firstMibi), byId = (id) => { const x = id != null ? S.mibiById(st, id) : null; return x && !x.released ? x : null; };
  const houseFirst = () => { for (let i = 0; i < nRooms; i++) { const r = S.inRoom(st, i).slice().sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0)); if (r.length) return r[0]; } return tuckedList[0] ?? all[0] ?? null; };
  // on a room's tab the card is of a mibi of that room only: one in it, else one tucked away from it, else none
  const inHere = (x) => x && (x.room === shown || (S.inStore(x) && x.tucked.from === shown)), onTab = /^room\./.test(cur ?? "");
  const here = (x) => (inHere(x) ? x : null);
  const cmb = cid != null ? byId(cid)
    : onTab ? here(byId(m.last)) ?? here(byId(entryMibi)) ?? here(byId(m.seen)) ?? S.inRoom(st, shown)[0] ?? tuckedList.find(inHere) ?? null
    : byId(m.last) ?? byId(entryMibi) ?? byId(m.seen) ?? houseFirst();
  let card, plates = [];
  if (!all.length) {
    const nverb = podPlateWords(st, sv, settings, docked, frame) ?? Sg.plate.nursery;   // a pod on the shelf or growing: the foot's own line
    card = { state: "empty", name: Sg.card.empty, looks: [], mark: "", words: "", picture: "", plates: [{ id: "plate.nursery", verb: nverb, price: "", held: false }], why: Sg.why.nursery };
    plates = [{ id: "plate.nursery", act: "nursery", verb: nverb, price: "", held: false, why: Sg.why.nursery }];
  } else if (cmb) {
    plates = platesOf(st, sv, cmb, settings, Sg, docked);
    const mk = S.inStore(cmb) ? (S.mibiStage(st, cmb, settings) === "elder" ? "elder" : "tucked") : markOf(st, sv, cmb, settings, true);
    card = { state: "mibi", id: String(cmb.id), name: cmb.name, looks: looksLine(st, cmb, Sg), likes: likesLine(st, cmb, Sg, m.now ?? Date.now()), mark: markPic(mk), words: stateStrip(st, sv, cmb, settings, Sg), ...(vigourLine(st, sv, cmb, Sg) ? { vigour: vigourWords(cmb, Sg) } : {}), picture: pic(cmb, C144, "vivariumCard"), figure: figureOf(st, cmb, C144, settings, "vivariumCard") ?? [0, 0, C144[0], C144[1]],
      plates: plates.map((p) => ({ id: p.id, verb: p.verb, price: p.price, held: p.held })), why: "" };
  } else card = { state: "none", name: onTab ? fill(Sg.wall.emptyRoom, { room: S.roomName(st, shown) }) : "", looks: [], mark: "", words: "", picture: "", plates: [], why: "" };
  regions.card = card;
  for (const p of card.plates) add(p.id, "plate", { index: +p.id.slice(6) || 0 });
  if (cur && /^plate\./.test(cur) && !has(cur)) cur = firstLive(plates) ?? lit;

  // ---- Add a feature: the spot choice and its one panel row replace the room's ring and card while it is open.
  // The pad walks the spots first, then the row. ----
  let featLine = null;
  if (m.feat) {
    const strings = F.SPEC.strings, kinds = F.kindsOf(st, shown), spots = F.spotsOf(st, shown), pick = m.feat.spot ?? 0;
    targets.length = 0;
    spots.forEach((_, i) => add("spot." + i, "spot", { index: i }));
    kinds.forEach((kind, i) => add("feat." + kind, "feat", { index: i }));
    cur = targets.some((entry) => entry.id === m.focus) ? m.focus : "spot." + pick;
    resolve["spot.picked"] = "spot." + pick; resolve["feat.first"] = "feat." + kinds[0];
    const words = fill(strings.sub, { Room: S.roomName(st, shown), spot: pick + 1, total: spots.length, has: F.roomHas(st, shown) });
    card = { state: "feature", name: strings.title, looks: [], mark: "", words, picture: "", plates: [], why: "",
      rows: featureRows({ st, settings, shown, all, pic, slot }, pick) };
    regions.card = card; plates = [];
    featLine = featureLine({ st, settings },{ shown, pick, cur });
  }
  // ---- the selectors ----
  resolve["plate.first"] = firstLive(plates) ?? "";
  resolve["room.lit"] = lit;
  resolve["card.of"] = (card.id ? targetOf(+card.id) || firstMibi : null) || resolve["plate.first"] || lit;   // the card's mibi where she stands in this room, else the room's first mibi, else the card's first live plate (a mibi tucked away: Bring back; no mibi at all: the nursery's)
  resolve["card.back"] = card.id != null ? resolve["card.of"] : lit;   // ◀ ▲ from a plate: its mibi; the empty card: the lit chip
  const nav = { targets, plates, lit };

  // ---- the bottom line and the why line ----
  const p0 = plates.find((x) => x.id === cur);
  card.why = (p0 ? p0.why : null) ?? card.why ?? "";
  // a held plate that says what the strip under the portrait says (young · grows up in 2 hours) says it once
  if (card.why && card.why === String(card.words ?? "").split("\n").join(" \u00b7 ")) card.why = "";
  const ringed = /^feature\.(\d+)$/.exec(cur ?? "");   // the ring is on a built feature: its own line (call.mjs)
  const line = featLine ?? (ringed ? callLine({ ok: null, subject: "", back: "", need: null }, st, +ringed[1], ring)
    : lineOf({ st, sv, settings, Sg, spec, cur, plates, card, pods, wading: m.wading, care: careOn, frame, now: m.now ?? Date.now() }));
  if (p0?.act === "warm") {
    line.subject = warmFoot({ metrics: m.metrics, frame, warmed: m.warmed, st }, S.mibiById(st, +card.id), Sg, p0);
  }
  if (!line.subject && !featLine) line.subject = grewWords(st, settings, shown, Sg);   // a young one grew up here
  // somebody is up in the evening, in this room or another: the foot says so, no more
  if (!line.subject && !featLine && m.time != null && m.restRules) {
    const up = upNow({ st, sv, settings }, m.time, m.restRules, careOn?.id ?? null), who = up && S.mibiById(st, +up.id);
    if (who) line.subject = fill(up.round ? Sg.lookingRound : Sg.stillUp, { Name: S.cap(who.name) });
  }
  const careHere = careOn && careOn.room === shown && (ringed || idOf(cur) != null);   // the moment lasts: ✓ Be with her
  if (!featLine && careHere) C.offerLine(line, S.mibiById(st, +careOn.id), careOn);
  const props = { state, view, regions, focus: { cur, targets: targets.map(({ id, group, index }) => ({ id, group, ...(index != null ? { index } : {}) })), resolve } };
  return { props, line, requests, top: {}, nav: { ...nav, cur, card: card.id != null ? +card.id : null } };
}

// The foot's words for the one in this room who grew up (state.grewIn); "" for none.
function grewWords(st, settings, room, Sg) {
  const one = S.grewIn(st, room, settings);
  return one ? fill(Sg.grewUp, { name: one.name }) : "";
}
// The Add a feature card's rows: one per kind, with the small face of each mibi that has a doing there (one of the player's own).
// `ctx` = { st, settings, shown, all, pic, slot }.
function featureRows(ctx, pick) {
  const { st, settings, shown, all, pic, slot } = ctx;
  const facesOf = (kind) => F.kindOf(kind).faces
    .map((species) => all.find((one) => S.speciesOf(one) === species)).filter(Boolean).map((one) => pic(one, [26, 27], "vivariumFace26"));
  return F.kindsOf(st, shown).map((kind) => {
    const words = F.buildWords(st, settings, kind);
    return { id: "feat." + kind, name: words.name, likes: F.kindOf(kind).likes, price: words.price, time: words.rowTime,
      picture: slot("feature-" + kind + "-52x52", [52, 52]), faces: facesOf(kind), dim: !!F.buildBlock(st, settings, shown, pick, kind) };
  });
}
// The bottom line while the Add a feature choice is open: on a spot, the spot line; on the row, its price and time (short of
// Energy: dimmed, with what is missing). `rules` = { st, settings }, `at` = { shown, pick, cur }.
function featureLine(rules, at) {
  const { st, settings } = rules, kind = /^feat\.(\w+)$/.exec(at.cur)?.[1];
  if (at.cur.startsWith("spot.")) return { ok: F.SPEC.strings.pick, subject: "", back: "", need: null };
  const words = F.buildWords(st, settings, kind), block = F.buildBlock(st, settings, at.shown, at.pick, kind);
  const line = { ok: words.ok, subject: "", back: "", need: words.time, price: words.price };
  if (block && (block.key === "full" || block.key === "once")) { line.dim = true; line.need = F.SPEC.strings[block.key]; }
  if (block && block.key === "short") {
    const price = F.priceOf(st, settings, kind), icons = S.shortIcons(st, price, 0, 0);
    line.dim = true; line.short = icons; line.need = S.shortText(st, price, 0, 0);   // Energy alone is short
  }
  return line;
}
// The ring is on the shown room's own tab and the room has a spot: ✓ opens Add a feature.
const onFeatureTab = (st, cur) => cur === "room." + (st.face?.room ?? 0) && spotsOf(st, st.face?.room ?? 0).length > 0;
// The foot on the room's own tab: Add a feature, or in a full room the words that it is full and no way in.
const featTabFoot = (st) => {
  const why = roomClosed(st, st.face?.room ?? 0);
  return why ? { subject: FEAT.strings[why] } : { ok: FEAT.strings.title };
};
// While she does a feature's behaviour: "<Name> · wading in the pool" where the line says what she is doing ("" for anyone else).
const wadingFoot = (mibi, wading) => {
  const at = mibi && (wading ?? []).find((one) => String(one.id) === String(mibi.id));
  return at ? footOf(mibi, at.kind, at.idx) : "";
};
// Ring on a mibi or her card, she doing nothing: a ready pod is said in the middle (as the rest view says it), not the aim.
// After it, a ready feature that none of the room has used yet.
function readySaid(line, { st, sv, settings, frame, now }) {
  if (!line.subject && S.needKey(st, sv, settings)?.key === "budReady") line.subject = frame.idle.strings.budReady;
  const kind = line.subject ? null : F.readyUnused(st, st.face?.room ?? 0, now);
  if (kind) line.subject = F.readyWords(kind);
  return line;
}
// a room tab not shown: ✓ shows its room, the foot names it
const tabFoot = (st, cur, foot) => {
  const tab = /^room\.(\d)$/.exec(cur ?? "");
  return tab && +tab[1] !== (st.face?.room ?? 0) ? { ok: fill(foot.open, { name: S.roomName(st, +tab[1]) }) } : {};
};
// The bottom line (vivarium.json bottomLine): ✓ names its act with the name; no context line; no ← word: in the room ← does nothing
// The foot's middle while the ring is on Warm her nest: what the press does, what it did, or what it needs.
// The longer words fall back to the shorter when the name cuts in the foot.
export function warmFoot({ metrics, frame, warmed, st }, mibi, Sg, plate) {
  const words = Sg.warm, name = mibi.name, left = Math.max(0, mibi.growAt - Date.now());
  if (warmed !== mibi.id) return plate.held ? S.shortText(st, S.WARM_ENERGY, 0, 0) : fill(left <= S.WARM_MS ? words.now : words.sooner, { name });
  const when = growIn(left), role = frame?.regions?.subject, long = fill(words.warmed, { name, when });
  return metrics && role && measureRole(metrics, frame, role.role)(long) > role.rect[2] ? fill(words.warmedCut, { name, when }) : long;
}
function lineOf({ st, sv, settings, Sg, cur, plates, card, pods, wading, care, frame, now }) {
  const rules = { st, sv, settings, frame, now };
  const F = Sg.foot, line = { ok: null, subject: "", back: "", need: null };
  if (cur === "room.new") {
    const p = S.roomPrice(st, settings), block = S.addRoomBlock(st, settings);
    line.ok = Sg.newRoom.action; line.price = S.roomPriceText(p);
    if (block) {
      const icons = S.shortIcons(st, p, 0, 0);
      line.dim = true; line.short = icons; line.need = S.shortText(st, p, 0, 0);
    }
    return line;
  }
  if (cur === "room.land") { line.ok = fill(F.open, { name: landWord(st, Sg.chip.tucked) }); return line; }
  if (onFeatureTab(st, cur)) return Object.assign(line, featTabFoot(st));   // a room with no spot has nothing to add
  if (/^room\./.test(cur ?? "")) return Object.assign(line, tabFoot(st, cur, F));
  if (cur === "plate.nursery") { line.ok = F.plate.nursery; return line; }
  const p = plates.find((x) => x.id === cur);
  if (p) { if (p.held) return line; const key = { look: "look", moveTo: "moveTo", takeAlong: "takealong", bringHome: "bringhome", tuckAway: "tuck", bringOut: "out", breed: "breed", warm: "warm", return: "return" }[p.act]; line.ok = landWord(st, fill(F.plate[p.free ? key + "Free" : key], { name: card.name, p: priceFig(p.price) })); return readySaid(line, rules); }
  const o = S.mibiById(st, idOf(cur)); if (o && !pickHeld(st, sv, o, settings, Sg, S.docked(st))) line.ok = fill(F.lookCloser, { name: o.name });   // held (a traveller): no ✓, the message plate
  line.subject = wadingFoot(o, wading);
  C.offerLine(line, o, care);   // the ring is on her: ✓ Be with her
  return readySaid(line, rules);
}
const priceFig = (s) => String(s ?? "").replace(/[^0-9]/g, "");
