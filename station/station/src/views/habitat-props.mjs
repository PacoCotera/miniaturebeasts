// The hatch's up-close screen as props (habitat.json), and the rules of her page's Portrait button (modulesOf): pure selectors from the state, the focus and the presentation to the props of the face's Habitat words. Props name *what*, never *where*: ids, strings, states,
// counts, flags and the focus targets by id; no rectangle, no measure, no layout rule, no colour (the words place everything from habitat.json). The output is plain JSON:
// { props (state, regions, focus), line (the bottom line, for the frame), requests (the pictures the host makes ready before the props) }.
// Runs in Node, tested there (tests/habitat-props.test.mjs); the shape is habitat.props.json.
//   m: { st, sv, settings, docked, light, focus (the ring: a target id, or null for the way in), habId (the mibi up close), meetId (the new mibi whose meet is on), offline }
//   sittingSpec: sitting.json, for the Portrait module's ✓ strings.lookPortrait (the portrait, offered while its picture is held)
import { landWord } from "../land.mjs";
import { leftWords } from "../age-words.mjs";
import * as S from "../state.mjs";
import * as T from "../sitting.mjs";
import { habitatShown } from "../trickle.mjs";
import { mibiReq, movingProp, restHere } from "./home-props.mjs";
const hash = (n) => (Math.imul(n + 1, 2654435761) >>> 0) % 65521;   // the residents' seed (home-props.mjs)
import { habitsOf, placesOf } from "../state.mjs";
import { doorOpen } from "../nav.mjs";
import { fill, spell, capLine } from "./words.mjs";
import { req as reqOf, slot as slotOf } from "./requests.mjs";
import { portraitKnown } from "./sitting-props.mjs";
import { roomIds, nearOf } from "./room-props.mjs";

// The species' face (the top bar's mark, frame.json regions.marks.face), docked or dimmed.
const faceId = (frame, mb, away) => (away ? frame.regions.marks.face.away : frame.regions.marks.face.docked).replace("{mibi}", S.spName(mb).toLowerCase());

// The four modules of one mibi up close and which of them are held (the house rule, the rooms screens 2b; habitat.json notes.houseRule): from the rules alone, so the props and the intent that plays a held verb's plate say the same thing.
// `rows.<module>` is null while the module is live, else { ok (the verb, dimmed), subject (the reason, six words or fewer), plate (the lines ✓ plays), drawn (the module is drawn held before it is focused) }.
// The reason's plate is signed for Wild (the rooms words C12b to d) and for a carried mibi (habitat.json travellerPlate); Cross, Portrait and the Companion have no signed plate words yet and say the reason itself, capitalised (owed to the copywriter).
// Is she resting now (the household's stagger, vivarium.json rules.rest)? `time` is the Station time (seconds of the day).
export function restingNow(st, sv, settings, time, rules, mibi) {
  const here = S.homeMibis(st, sv);
  return restHere({ st, sv, settings }, time, rules, here)[String(mibi.id)] === "asleep";
}
// Her page's foot while her portrait waits: her name and the time left on her crate's own timer;
// none left (the painting is late): the words alone.
function portraitWay(model, shown, Sg) {
  const crate = model.st.sittingCrates.find((one) => one.id === shown.portrait.crate);
  const ms = crate ? T.crateLeftMs(crate, model.settings, model.now ?? Date.now()) : 0;
  return ms > 0 ? fill(Sg.portraitOnWayTimed, { Name: S.cap(shown.name), time: leftWords(ms) }) : Sg.portraitOnWay;
}
export function modulesOf(m, shown, Sg, sittingSpec = null) {
  const { st, sv, settings } = m, docked = !!m.docked, where = docked ? "docked" : "away", travel = Sg.travellerContext[where], named = { name: shown.name };
  const out = S.isCarried(st, sv, shown), stage = S.mibiStage(st, shown, settings), plateT = Sg.travellerPlate[where].map((l) => fill(l, named));
  const proj = S.projectCarried(st, sv), pend = S.pendingCarry(st, sv), rows = { door: null, portrait: null, cross: null, wild: null };
  const held = (ok, subject, plate, extra = {}) => ({ ok, subject, plate, drawn: true, ...extra });
  // the Companion: Bring is live only while docked (the owner, R4b); a full set holds Take
  const dKind = pend.find((r) => r.id === shown.id)?.op ?? (proj.includes(shown.id) ? "bring" : proj.length >= 3 ? "full" : "take");
  if (dKind === "bring" && !docked && out) rows.door = held(fill(Sg.bring, named), travel, plateT, { drawn: false });   // held like the rest, the module drawn as it was
  else if (dKind === "full") rows.door = held(fill(Sg.take, named), Sg.full, [capLine(Sg.full)]);
  // Portrait
  const pst = shown.portrait ? (shown.portrait.state === "delivered" ? "portrayed" : "painting") : st.sitting ? "held" : "none";
  const sitting = pst === "held" && !out && habitsOf(shown).length && placesOf(shown).length;
  const open = pst === "painting" && !out && !!shown.portrait.crate && T.readyCrates(st, settings, m.now ?? Date.now()).some((c) => c.id === shown.portrait.crate);   // her crate is ready: ✓ opens it here (the Bay is gone)
  const look = pst === "portrayed" && portraitKnown(shown) && doorOpen("sitting") && !out && !!sittingSpec?.strings?.lookPortrait;   // portrayed (its picture is made when asked for): ✓ opens the sitting's state portrait
  const noSit = pst === "none" ? (st.welcomeGiven ? { why: Sg.noSittingResearch, plate: Sg.noSittingResearchPlate } : { why: Sg.noSittingWalk, plate: Sg.noSittingWalkPlate.map((l) => fill(l, named)) }) : null;   // dead ends B5: how a sitting is earned, nearest way first (a walk home before the welcome sitting, research after it)
  const sleeping = m.time != null && !!m.restRules && restingNow(st, sv, settings, m.time, m.restRules, shown);
  const why = pst === "none" ? noSit.why : pst === "painting" ? portraitWay(m, shown, Sg) : pst === "portrayed" ? Sg.portrayed : out ? null : !habitsOf(shown).length ? (sleeping ? Sg.noPoseAsleep : Sg.noPose) : !placesOf(shown).length ? Sg.noPlace : !doorOpen("sitting") ? Sg.shut.portrait : null;
  if (!look && !open) { if (out) rows.portrait = held(fill(Sg.portray, named), travel, plateT); else if (why) rows.portrait = held(fill(Sg.portray, named), why, noSit ? noSit.plate : [capLine(why)]); }   // a carried mibi's card is held by heldRule whatever else holds it
  // Cross: one face a partner, an adult or an elder of its species; a partner out with the Companion while it is away is dimmed
  const partners = S.isAdult(st, shown, settings) ? S.crossPartners(st, sv, shown, settings) : [], pickable = partners.filter((p) => !p.away);   // a carried partner is kept in the list marked away (dimmed, never picked)
  const crossState = stage === "juvenile" ? "young" : out ? "out" : !partners.length ? "alone" : !pickable.length ? "away" : !pickable.some((p) => !p.family) ? "kin" : "adult";   // kin (dead ends B3): every partner at home is direct family, so Cross has no one to open on (held like alone)
  const crossWhy = out ? travel : crossState === "young" ? Sg.crossLater : crossState === "alone" ? fill(Sg.noPartner, { Species: S.spName(shown) }) : crossState === "away" ? Sg.crossAway : crossState === "kin" ? fill(Sg.allFamily, { Species: S.spName(shown) }) : null;
  const kinPlate = crossState === "kin" ? [fill(Sg.allFamilyPlate[0], { ...named, Species: S.spName(shown) }), fill(st.tray.some((q) => q.idd && S.speciesOf(q) === S.speciesOf(shown)) ? Sg.allFamilyPod : Sg.allFamilyPlate[1], { ...named, Art: S.art(S.spName(shown), true), Species: S.spName(shown) })] : null;   // the second line names the pod at home when there is one (Pods already says "a partner for {name}")
  if (crossWhy) rows.cross = held(fill(Sg.cross, named), crossWhy, out ? plateT : kinPlate ?? [capLine(crossWhy)]);
  // Wild: in the order of the rule (state.returnMibiBlock): bonded, with you, going at the next dock; a young mibi is not held (the rooms words C12a)
  const wildBlock = S.returnMibiBlock(st, sv, shown), price = "";   // a release pays nothing (owner 2026-10-28 23:16)
  if (wildBlock === "a bonded mibi stays") rows.wild = held(fill(Sg.wild, named), Sg.wildBlocks.bonded, Sg.wildPlates.bonded.map((l) => fill(l, named)), { price });
  else if (wildBlock === "already with you") rows.wild = held(fill(Sg.wild, named), Sg.wildBlocks.withYou[where], plateT, { price });
  else if (wildBlock) { const k = wildBlock === "your last mibi at home stays" ? "last" : wildBlock.startsWith("on your land") ? "tucked" : "waiting";   // the put-away rules: the last at home stays; on your land, it cannot be returned
    const plates = Sg.wildPlates[k].map((l) => landWord(st, fill(l, named)));
    rows.wild = held(fill(Sg.wild, named), landWord(st, Sg.wildBlocks[k]), plates, { price }); }
  return { out, stage, dKind, pst, noSit: !!noSit, sitting, look, open, partners, pickable, crossState, wildBlock, rows };
}

export function habitatBuild(m, spec, frame, home) {
  const { st, sv, settings } = m, requests = [], req = reqOf(requests), R = spec.regions, Sg = spec.strings;
  const shown = habitatShown(st, sv, m.habId); if (!shown) return null;
  const slot = slotOf(req, "its master (habitat.json masters)");
  const meet = m.meetId != null && String(m.meetId) === String(shown.id), state = meet ? "meet" : "rest";
  const stage = S.mibiStage(st, shown, settings), stageWord = home.strings.stages[stage] ?? stage, species = S.spName(shown), sid = String(shown.id);
  const regions = {};
  regions.stage = { room: [slot("room-vivarium-stage-habitat", R.stage.rect.slice(2), "the up-close stage master")] };
  const roomOf = shown.room ?? st.face?.room ?? 0, near = nearOf(req, roomOf, m.light);   // the room of the mibi up close: its near view of the light (544 × 408)
  regions.glass = { picture: near };
  regions.room = { id: roomIds(roomOf, m.light).id, base: near, pieces: {} };   // the near view is the room's picture here; the pieces stand in the painting, not up close
  regions.resident = { id: sid, name: shown.name, stage, picture: mibiReq(req, st, shown, R.resident.rect.slice(2), settings, m.light, "habitat", "anchor"), waiting: false, out: "", seed: hash(shown.id) };   // its seed (the tick's phase), its moving set (the close atlas and its shadow) and its rest by the household's stagger
  const mv = movingProp(shown, stage, req, m, ["close", "closeShadow"]);
  if (mv) regions.resident.moving = { set: mv.set, close: mv.close, shadow: mv.closeShadow };
  if (m.time != null && m.restRules) { const here = S.homeMibis(st, sv); regions.resident.rest = restHere(m, m.time, m.restRules, here)[sid] ?? "awake"; }
  regions.nameTag = { text: shown.name };
  regions.meetRibbon = { text: meet ? fill(Sg.meet, { name: shown.name }) : "" };
  const focus = { cur: "resident", targets: [{ id: "resident", group: "resident", enabled: true }], resolve: {} };
  const a = S.aAn(stageWord).split(" ")[0], words = { a, stage: stageWord, species }, contextOf = shown.bonded ? fill(Sg.residentContextBonded, words) : fill(Sg.residentContext, words);
  const line = { ok: fill(Sg.name, { name: shown.name }), subject: contextOf, back: Sg.back, need: null };   // ✓ names her (the meet) or opens her hatch card; ← Vivarium
  const top = S.roomCount(st, settings) >= 2 ? { readout: { text: S.roomName(st, roomOf), mark: null } } : {};   // the crumb, as the Vivarium's whole: the room of the mibi up close
  return { props: { state, regions, focus }, line, requests, shown, top };
}
