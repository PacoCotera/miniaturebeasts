// The Station's loop, shared by the page (main.mjs) and the headless harness (prototypes/playtest): the boot of the spec files, the masters and the face, what the face says (pump),
// the screen's props when they changed (syncProps), a frame (render, tick) and a key (act). Nothing here touches the DOM, a canvas or the network: the page passes what it owns
// through `hooks` (the Caddy's wake and flush, the copy onto its canvas, the timer of the Library's warm, the Dock pressed elsewhere). Rules are in state.mjs, the key's rule call
// in intents/*, the props in host.mjs.
import { PALETTE, clock, motion } from "./pixels.mjs";
import { ICON } from "./art.mjs";
import { G, FX, UI, SPECS, IDLE_MS, readStored, stationSeconds, loadSettings, LAYER, msg } from "./game.mjs";
import * as S from "./state.mjs";
import { fill } from "./views/words.mjs";
import { namerOf } from "./views/namer-props.mjs";
import { intent as namerIntent, typeText as namerTypeText } from "./intents/namer.mjs";
import { lightOf } from "./views/home-props.mjs";
import { stepOfKey } from "./light-curve.mjs";
import { useCurve } from "./light-grade.mjs";
import { warmLibrary } from "./views/specimen-props.mjs";
import { setMoving } from "./moving.mjs";
import { setRooms } from "./views/room-props.mjs";
import { sceneTick } from "./motion-scene.mjs";
import { setFrames, frameOf } from "./genome.mjs";
import { watch as watchHabitat, watchHolds } from "./intents/watch.mjs";
import { touch as careTouchOn } from "./intents/care.mjs";
import { followTick, closeHolds as landCloseHolds } from "./intents/land.mjs";
import { restTick } from "./intents/land-rest.mjs";
import { LandPending, loadLand } from "./land-files.mjs";
import { loadMasters, ensureRoom, ensureMasters, aheadMasters, screenGroup, setRoomLight, mastersOnDemand } from "./masters.mjs";
import { setStandSizes } from "./layered-stand.mjs";
import { bootFace } from "./face-lvgl.mjs";
import * as frameIntents from "./intents/frame.mjs";
import * as arrival from "./intents/arrival.mjs";
import { roomTop } from "./nav.mjs";
import { createHost, onFaceMessage, screenProps, topValues, frameIds as frameMarkIds, idleMarkIds, pinned, picture, setEnv, setMetrics } from "./host.mjs";
import { lightIds, shownRoomNow, roomsPending } from "./room-wanted.mjs";
import { warmLibraryNext } from "./pictures.mjs";
import { registerAsset, probe, MasterPending } from "../../ui/assets.mjs";
// The spec files are imported, not fetched: the Vite build bundles them into the page's chunks (no round trip each), the harness and the tests read them from disk. Each boot takes its own copy.
import frameSpec from "../../ui/specs/station/frame.json" with { type: "json" };
import podsSpec from "../../ui/specs/station/pods.json" with { type: "json" };
import homeSpec from "../../ui/specs/station/home.json" with { type: "json" };
import cargoSpec from "../../ui/specs/station/cargo.json" with { type: "json" };
import incubatorSpec from "../../ui/specs/station/incubator.json" with { type: "json" };
import vivariumSpec from "../../ui/specs/station/vivarium.json" with { type: "json" };
import featuresSpec from "../../ui/specs/station/features.json" with { type: "json" };
import habitatSpec from "../../ui/specs/station/habitat.json" with { type: "json" };
import namerSpec from "../../ui/specs/station/namer.json" with { type: "json" };
import placerSpec from "../../ui/specs/station/placer.json" with { type: "json" };
import hatchcardSpec from "../../ui/specs/station/hatchcard.json" with { type: "json" };
import panelSpec from "../../ui/specs/station/panel.json" with { type: "json" };
import librarySpec from "../../ui/specs/station/library.json" with { type: "json" };
import benchSpec from "../../ui/specs/station/bench.json" with { type: "json" };
import sittingSpec from "../../ui/specs/station/sitting.json" with { type: "json" };
import settingsSpec from "../../ui/specs/station/settings.json" with { type: "json" };
import crateSpec from "../../ui/specs/station/crate.json" with { type: "json" };
import mapSpec from "../../ui/specs/station/map.json" with { type: "json" };
import roomsSpecJson from "../../ui/specs/station/rooms.json" with { type: "json" };
import movingIndexJson from "../../ui/specs/station/moving/index.json" with { type: "json" };
import standSizesJson from "../../ui/specs/station/stand-sizes.json" with { type: "json" };
import { PROTOTYPES } from "../../ui/site-base.mjs";

// What the page (or the harness) owns. wake: the Caddy's wake at a wake intent or a Dock on Idle; afterSave: after each save the host makes; present: the face's redrawn rectangles onto the screen;
// defer: the Library's warm, a moment after the props that asked for it; log: the warm's timings; dockElsewhere: the play page's Dock pressed while another device had the keys (read once, then cleared).
export const hooks = { wake: () => {}, afterSave: () => {}, present: () => {}, defer: (fn) => setTimeout(fn, 30), log: (s) => console.log(s), dockElsewhere: () => false };
// The loop's state, read by the page's test hooks and the harness: the face, the host, the face's last log, the last props sent (JSON), and what the face and the frames said.
export const CORE = { face: null, host: null, lastLog: null, lastProps: null, held: false, lastOwed: [], lastSent: [], open: new Map(), propsFrame: 0, renderErrors: [], said: [], faceErrors: [] };
let lastRoom = null, msgSent = -1, lastLight = null, litHeld = new Set(), movingHeld = new Set(), movingPrev = new Set(), sitHeld = new Set();   // lastLight: the light of the props the face has, so the old light's paintings can be dropped

// --- the frames, fetched beside the page (the sandbox publishes prototypes/* side by side) ---
export async function loadFrames() {
  const base = new URL("species/frames/language/", PROTOTYPES);
  const index = await (await fetch(new URL("index.json", base))).json();
  const frames = await Promise.all(index.species.map((s) => fetch(new URL(s.file, base)).then((r) => r.json())));
  setFrames(frames);
  return { catalogue: index.catalogue, n: frames.length };
}
const rgbOfName = (name) => { const hex = PALETTE.find(([n]) => n === name)?.[1]; if (!hex) throw new Error("no palette colour " + name); return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); };
// The spec files the face takes (frame, pods, home, cargo, incubator, vivarium, habitat, namer, placer, hatchcard, library, bench, sitting, settings, map and crate), the signed masters and the generated stand-ins; the pictures are made from them when a screen asks.
// Every fetch starts at once and follows the server's headers (no-cache plus ETag: a revalidation, a 304 when nothing changed): the specs, the moving sets, the rooms, metrics, stand sizes, the pod sprites and (once the rooms spec says
// which room is shown) the masters. What must keep an order keeps it in the code after the fetches: the specs are set in their list order (the face is sent them in that order), and the pod sprites register after the masters placed theirs.
const SPEC_KEYS = ["frame", "pods", "home", "cargo", "incubator", "vivarium", "habitat", "namer", "placer", "hatchcard", "panel", "library",
  "bench", "sitting", "settings", "map", "crate", "features"], SPEC_JSON = { frame: frameSpec, pods: podsSpec, home: homeSpec,
  cargo: cargoSpec, incubator: incubatorSpec, vivarium: vivariumSpec, habitat: habitatSpec, namer: namerSpec, placer: placerSpec,
  hatchcard: hatchcardSpec, panel: panelSpec, library: librarySpec, bench: benchSpec, sitting: sittingSpec, settings: settingsSpec,
  map: mapSpec, crate: crateSpec, features: featuresSpec };
const lightNow = (frame) => G.settings.light ?? lightOf(stationSeconds(), frame.light.curve).key;   // the light on: a painting name or a step key of the curve, as the host takes it (createHost's `light`)
export async function bootAssets({ test = false, onProgress = null } = {}) {   // onProgress(done, total): the boot pictures' bytes placed, for the page's load bar
  const getJSON = async (u) => (await fetch(u)).json();
  const spec = (f) => getJSON(new URL("ui/specs/station/" + f, PROTOTYPES));   // only the moving sets (none today): their names are data
  const rooms = Promise.resolve(structuredClone(roomsSpecJson));   // the four rooms (the rooms design), generated by place-masters --rooms and merged as `moving` is: one spec on the face, which checks it whole (room_load)
  const groups = getJSON(new URL("ui/assets/masters/groups.json", PROTOTYPES)).catch(() => null);   // which masters each screen uses (the station journey records it): without it every master loads at boot
  const specs = Promise.resolve(SPEC_KEYS.map((k) => structuredClone(SPEC_JSON[k])));
  const paintingsOf = (frame) => { const k = lightNow(frame), s = stepOfKey(k, frame.light.curve); return s ? Object.keys(s.mix) : [k]; };   // the signed paintings the light now on is mixed from: what the loader fetches
  // on demand the shown room needs only the light now on, so the boot waits for the frame spec and the settings before it picks the room's pictures (the settings are read again by the page's own loadSettings)
  const bootLight = Promise.all([specs, groups]).then(([s, g]) => { if (!g || test) return null; loadSettings(); return paintingsOf(s[0]); });
  // the signed masters take their stand-ins' ids before any screen registers them
  const masters = Promise.all([rooms, groups, bootLight]).then(([r, g, light]) => loadMasters(new URL("ui/assets/masters/", PROTOTYPES),
    { all: test, order: r.order, room: readStored()?.st?.face?.room ?? 0, groups: g, light, onProgress }));
  const moving = Promise.resolve(structuredClone(movingIndexJson)).then(async (ix) => Object.fromEntries(await Promise.all(ix.sets.map(async (id) => [id, await spec(`moving/${id}.json`)]))));   // the moving sets: one file a species, one spec on the face
  const metrics = getJSON(new URL("../../face/dist/metrics.json", import.meta.url));   // the face's Inter metrics: Level 2 measures its bottom-line ladders with them (ui/specs/measure.mjs)
  const sizes = Promise.resolve(structuredClone(standSizesJson));   // the views' figure boxes (no kind has a layered stand or a stand-looks table: each mibi is drawn from its painted stand)
  const [specList, sets, roomsSpec] = await Promise.all([specs, moving, rooms, masters, metrics, sizes]);
  SPEC_KEYS.forEach((k, i) => { SPECS[k] = specList[i]; });
  SPECS.moving = sets; setMoving(sets);
  SPECS.rooms = roomsSpec; setRooms(roomsSpec);
  useCurve(SPECS.frame.light.curve); setRoomLight(() => paintingsOf(SPECS.frame));   // from here the loader asks the host's own light
  setMetrics(await metrics); setStandSizes(await sizes);
  setEnv({ rgb: rgbOfName });
}
// The icons the text runs inline (⚡ ◆ ❀ ✕ at the 16 px body size) are registered in the manifest as type assets.
for (const name of ["energy", "data", "essence", "cross"]) for (const px of [14, 15, 16]) registerAsset({ id: `icon:${name}:${px}`, w: px, h: px, status: "placeholder", until: "the icon set", build: () => ICON[name](px) });   // 14 and 15: the mibi collection's card lines (vivarium.json)

// --- the face ---
// CORE.open: the events the face has begun and not yet said `done` for, by kind and target; the goldens wait for it to be empty (settled, main.mjs).
const sendEvent = (m) => { if (CORE.face.send(m) < 0) CORE.faceErrors.push(...CORE.face.errors()); else if (m.t === "event") CORE.open.set(m.kind + ":" + m.target, true); };
// The handshake's follow-up: the palette, then the spec files the page loaded, then the pictures the face never drops (the name plates and the rail tab grounds); then the host.
// `face`: a face already booted (the harness's), else the page's WebAssembly face from face/dist.
export async function startFace({ test = false, face = null } = {}) {
  const f = face ?? await bootFace(undefined, { test });
  f.send({ t: "palette", name: "station", colours: PALETTE.map(([n, hexv]) => [n, hexv]) });
  for (const [screen, json] of Object.entries(SPECS)) f.send({ t: "spec", screen, json });
  await ensureMasters(pinned().map((p) => p.id));   // the pictures the face never drops are in before it takes them (a no-op when the masters load whole)
  f.pin(pinned(), picture);
  CORE.face = f;
  CORE.host = createHost({ send: sendEvent, nowMs: () => performance.now(), light: () => lightNow(SPECS.frame), time: stationSeconds, motion, onDock: dockKey, key: (k, phase) => CORE.face.key(k, phase), afterSave: () => hooks.afterSave() });   // a Grow hands its genome to the Caddy at once
  return f;
}
// What the face said since the last call: its intents and its focus become the rules (host.mjs), its errors are kept, its log is the checks'.
export function pump() {
  for (let m; (m = CORE.face.poll());) {
    if (m.t === "done") CORE.open.delete(m.kind + ":" + m.target);
    if (m.t === "error") { CORE.faceErrors.push(m.what); console.error("face: " + m.what); }
    else if (m.t === "log") CORE.lastLog = m;
    else { if (m.t === "intent" && m.verb === "wake") { FX.wake = clock.now; hooks.wake(); } if (m.t === "intent" || m.t === "focus") CORE.said.push({ t: m.t, screen: m.screen, target: m.target, ...(m.verb ? { verb: m.verb } : {}) }); onFaceMessage(CORE.host, m); }
  }
}
// The screen's props, when they changed: the pictures first (the face takes a picture once, by id), then the props.
// The Library's specimen is rendered here, never on a sync (build spec 4.2: about a second, and the logic thread answers nothing during it). Home's props show the last specimen (or the starter's empty form) until it is made. It is asked for after the sync
// that found the state wanting it, once the frame is out, and not while an event holds input (an opening's steps are sent first); the first frame at boot asks too.
// The Library's own pictures are made the same way, one a tick (pictures.mjs warmLibraryNext): the Level 1 cells the props asked for. Each one's time and its wait since it was asked are printed.
let warmAt = null;
export const LIB_ENV = { frameOf };
function warmLibraryOne() {
  const made = (w) => { if (w) hooks.log(`# library swap-in ${w.kind} ${w.id}: made in ${w.ms.toFixed(0)} ms, ${w.waited.toFixed(0)} ms after it was asked`); return !!w; };
  if (made(warmLibraryNext(LIB_ENV))) return true;
  return false;
}
function queueWarm() {
  // on the page (masters on demand), not before the first screen's props are out: the warm is about a second of
  // the main thread (four on a phone) and the first draw does not wait for it; test mode keeps its timing
  if (warmAt != null || !G.ready || (mastersOnDemand() && CORE.lastProps == null)) return;
  // The specimen (~0.5 s on a laptop) and the Library's one picture (the boot idle's paper, ~0.75 s) are two ticks, not one task of about 1.3 s that holds the page's input (boot-task-2).
  warmAt = hooks.defer(() => { warmAt = null; const H = CORE.host; if (H && H.holding()) return; try { warmLibrary(G.st, G.settings); } catch (e) { if (!holdOn(e)) CORE.renderErrors.push("specimen: " + e.message); } warmOneAt(); }) ?? 0;
}
let oneAt = null;
function warmOneAt() {
  if (oneAt != null) return;
  oneAt = hooks.defer(() => { oneAt = null; const H = CORE.host; if (H && H.holding()) return; try { warmLibraryOne(); } catch (e) { if (!holdOn(e)) CORE.renderErrors.push("library: " + e.message); } }) ?? 0;
}
const roomAsked = new Set();
// A picture the screen needs whose file has not arrived (MasterPending, ui/assets.mjs): the face keeps what it shows, the file goes to the front of the queue with the rest of the screen's group (one round of requests, not one a picture), and the next frame asks again.
// Anything else thrown is not ours. Test mode loads every master at boot, so there a pending master never happens.
const missed = new Set();
// A picture or file the screen needs has not arrived: the face keeps what it shows, the file is fetched, the next frame asks again (a held key is pressed again when it is in).
const keepError = (err) => { CORE.renderErrors.push(String(err && err.message || err)); console.error(err); };
function holdLand(e) {   // your land's patch or the Companion's frames (land-files.mjs)
  CORE.held = true;
  loadLand(e.id).then(runHeldKey).catch(keepError);
}
function holdMaster(e) {
  CORE.held = true;
  const screen = UI.idle ? "idle" : UI.screen;
  if (!missed.has(e.id)) { missed.add(e.id); hooks.log(`# master ${e.id} was asked for before it arrived (screen ${screen}${screenGroup(screen).includes(e.id) ? "" : ", not in its group"})`); }
  ensureMasters([e.id, ...screenGroup(screen)], { family: true }).then(runHeldKey).catch(keepError);
}
function holdOn(e) {
  const hold = e instanceof LandPending ? holdLand : e instanceof MasterPending ? holdMaster : null;
  if (hold) hold(e);
  return !!hold;
}
export function syncProps() { try { syncPropsNow(); } catch (e) { if (!holdOn(e)) throw e; } if (!CORE.held) waitKey = null; }
// Whether the message's box is up in this frame. A message is counted from the frame after the one that sent it to the face: a room
// not drawn yet (a cold Station, a long frame of pictures) is not drawn with its plate run out; the first frame to send it shows its box.
function messageShown(host) {
  let fresh = false;
  if (FX.msgFrom !== FX.msgAt) {
    if (FX.msgSentAt === FX.msgAt) FX.msgFrom = FX.msgAt = clock.now;
    else { FX.msgSentAt = FX.msgAt; fresh = true; }
  }
  if (msgSent !== FX.msgAt) { msgSent = FX.msgAt; if (FX.msg) host.play({ kind: "plate", target: "msg", ms: FX.msgMs || 4000 }); }
  return !!FX.msg && (fresh || clock.now - FX.msgAt < (FX.msgMs || 4000));
}
function syncPropsNow() {
  const H = CORE.host, FACE = CORE.face;
  CORE.held = false;   // set again below, or by holdOn, while the face keeps the screen it shows for want of pictures
  for (const e of LAYER.presenter.events(topValues())) H.play(e);
  const wait = roomsPending();   // a room that must draw before its pictures are in: ask for them (the front of the queue) and keep the face as it is until they are placed (no stand-in is drawn)
  if (wait.length) { CORE.held = true; for (const r of wait) if (!roomAsked.has(r)) { roomAsked.add(r); ensureRoom(r).then(() => { roomAsked.delete(r); runHeldKey(); }, (e) => { CORE.renderErrors.push(String(e && e.message || e)); console.error(e); }); } return; }
  const msgOn = messageShown(H);
  const p = screenProps(FX.msg, msgOn);
  UI.barOn =!!p.msg?.frame?.top && p.msg.state !== "notBuilt";   // the cog's stop: only where the bar is drawn and built
  if (UI.narrow && p.msg && (p.msg.screen === "home" || p.msg.screen === "cargo" || p.msg.idle === true)) p.msg = { ...p.msg, narrow: true };
  if (UI.windowW && p.msg && (p.msg.idle === true || p.msg.bare === true)) p.msg = { ...p.msg, windowW: UI.windowW, windowH: UI.windowH };   // the phone's window (upright or sideways): the mibis walk inside what it shows   // the play page's upright phone window: Home's narrow form (home.json narrow)
  const key = JSON.stringify(p.msg);
  CORE.lastOwed = p.owed ?? [];   // the current scene's requests that carry an owed habit key (snapshot): read on every sync, as the same props may be asked with or without it
  queueWarm();   // after the props are built, before the early return: a warm that was held waits for the hold, not for a change of props
  if (p.msg?.regions?.residents?.some((res) => res.rest === "asleep")) aheadMasters((light) => `vivarium-near-${light}-544x408`);   // a sleeper in the room: her page shows the night painting, fetched now rather than when it opens (a painting once per light)
  for (const id of p.dropped ?? []) FACE.drop(id);   // a picture a newer one superseded leaves the face (the Library 3 gate's P4)
  if (key === CORE.lastProps && !p.dropped?.length) return;
  if (probe.on) for (const id of [...(UI.idle ? idleMarkIds() : frameMarkIds()), ...p.ids]) probe.on(id);   // test mode: the scene's pictures, whether or not they were built before
  { FACE.beginScene(); CORE.lastSent = []; for (const id of [...(UI.idle ? idleMarkIds() : frameMarkIds()), ...p.ids]) if (FACE.handleOf(id, picture) >= 0) CORE.lastSent.push(id); }   // Idle needs only its own pictures; lastSent: the pictures this scene gave the face (an empty slot gives none)
  if (FACE.props({ ...p.msg, motion: motion() }) < 0) CORE.faceErrors.push(...FACE.errors());
  else { const light = p.light ?? lastLight; const room = shownRoomNow(); if (lastLight && (lastLight !== light || (lastRoom != null && lastRoom !== room))) for (const id of lightIds(lastLight, lastRoom ?? room)) FACE.drop(id); lastRoom = room; if (lastLight && lastLight !== light) for (const id of litHeld) if (!p.ids.includes(id)) { FACE.drop(id); litHeld.delete(id); } for (const id of p.lit ?? []) litHeld.add(id); lastLight = light;   // fix 7: at a light change the graded residents the new props do not name go with the old light
  // one light's pictures in memory, plus one frame of the next
    const now = new Set(p.ids.filter((id) => id.startsWith("moving:"))); for (const id of movingHeld) if (!now.has(id) && !movingPrev.has(id)) { FACE.drop(id); movingHeld.delete(id); } for (const id of now) movingHeld.add(id); movingPrev = now;   // a moving atlas neither these props nor the previous screen's ask for is dropped (architecture.md §3: the main.mjs gap)
    const loads = new Set(SPECS.sitting?.regions?.glass?.backdrops ?? []);   // sitting.json regions.glass.load: the place backdrops the place step loads are dropped on leaving the screen
    if (p.msg.screen === "sitting") { for (const id of p.ids) if (loads.has(id)) sitHeld.add(id); } else { for (const id of sitHeld) if (!p.ids.includes(id)) FACE.drop(id); sitHeld.clear(); } }
  CORE.propsFrame = FACE.frames?.() ?? 0;   // the face frame the props went out at (settled: two frames must follow)
  CORE.lastProps = key;   // set once the props are sent: a throw above leaves it unset, so the next frame tries again (the error is kept)
}
export function render() {
  syncProps(); CORE.face.frame(clock.now); hooks.present(); pump();
}
let errN = 0;
const held = (fn) => { try { fn(); } catch (err) { if (!holdOn(err)) throw err; } };   // a picture or land file not in yet: asked for, the next frame goes on
// A family that reaches seven generations makes an elder (state.settleElders): looked at once a second, and at the first
// frame for one who turned while the Station was away. Each says its one message, one after another.
let eldersAt = -1e9, eldersSaid = [], eldersSaidAt = -1e9;
const ELDER_MSG_MS = 4000;
function watchElders(time) {
  if (G.ready && G.st && time - eldersAt >= 1000) {
    eldersAt = time;
    const turned = S.settleElders(G.st, G.settings, Date.now());
    if (turned.length) CORE.host.save();
    for (const one of turned) eldersSaid.push(fill(SPECS.frame.strings.elderNow, { Name: S.cap(one.name) }));
  }
  if (eldersSaid.length && time - eldersSaidAt >= ELDER_MSG_MS + 200) { eldersSaidAt = time; msg(eldersSaid.shift(), ELDER_MSG_MS); }
}
// One frame of the loop at time t (dt since the last): the bench trickle, the motion proof's scene, Idle's entry, then the props, the face's frame and the host's.
export function tick(t, dt) {
  const H = CORE.host;
  watchHabitat(H, dt);   // the bench trickle (before the Idle check: Idle watches nothing): one mibi up close, rest or meet, not carried (habitat.json rules.watch)
  if (watchHolds(H)) H.ui.lastInput = Math.max(H.ui.lastInput, t);   // a watch that has still to pay is the player being there
  if (landCloseHolds(H)) H.ui.lastInput = Math.max(H.ui.lastInput, t);   // Your land's close view is open: the player is watching her walk
  watchElders(t);
  held(() => { followTick(H, dt); restTick(H, dt); });   // your land: she walks in the close view and at rest (land.mjs, land-rest.mjs)
  sceneTick(t);   // the motion proof's scene, when one plays (motion-scene.mjs)
  held(() => frameIntents.idleTick(H, t, IDLE_MS));   // frame.json idle.enter: a minute without a press, never in a hold or an arrival
  const kept = (e) => { if (holdOn(e)) return; CORE.renderErrors.push(String(e && e.message || e)); if (errN++ < 20) console.error(e); };   // never swallowed: every throw is kept for the checks to read
  try { render(); } catch (e) { kept(e); }
  try { H.frame(); } catch (e) { kept(e); }   // bug #13: the host's due steps (a carry's landing after its flight) run even on a frame whose draw threw (a picture still on its way), so a key's flight never waits for a second press
}

// --- the Station's keys: pad, Home/Research/Library/Vivarium, ← and ✓, plus the Caddy's Dock/Lift key ---
// A key goes to the face, which moves the ring or says an intent; the intent is the rule call (intents/*). The Dock key is the Caddy's, a world event and not a Station key: the host calls the frame's dock.
// The Caddy's Dock key, a world event and never a Station key: it wakes Idle (the dither back, held) and docks or lifts. A Dock pressed in a hold is kept by the host and acts when the hold ends (host.mjs).
// The first key or touch on Idle only wakes it (the dither back, held); the rest on your land leaves the player where they were.
const stamp = () => { UI.touchWall = Date.now(); };   // the wall time of the last touch or key (away.mjs: what counts as new)
function wakeIdle(H) {
  UI.idle = false; UI.landRest = null; FX.wake = clock.now; hooks.wake();
  UI.viv.wading = [];   // the room view starts anew: the rest view's doings are dropped, the face says them again
  // a touch or any key clears what Idle said of the time away (away.mjs), and is kept
  if (G.st) { G.st.touchedAt = Date.now(); H.save(); }
  const w = SPECS.frame.idle.wake; H.play({ kind: "dither", target: "stage", ms: w.transition.ms, hold: motion() ? w.hold : 0 });
}
// A key, a touch or a drag on the rest on your land only wakes it.
const wakesRest = (host) => (UI.idle && UI.landRest ? (wakeIdle(host), true) : false);
// The Companion's expedition ended while it sits docked (its save carries the crate, no expedition): the crate crosses as at a dock.
export function redockEnded() {
  if (!G.ready || !S.docked(G.st) || G.sv.expOut || !S.aboardCrates(G.st, G.sv).length) return;
  const wasIdle = UI.idle;
  if (wasIdle) wakeIdle(CORE.host);
  frameIntents.dock(CORE.host, wasIdle, false, true);
}
// A crate screen the page lost (a reload) comes back at boot, as the dock left it (intents/arrival.mjs resume).
export function resumeCrate() { if (G.ready && G.st.show && !UI.crate) arrival.resume(CORE.host); }
export function dockKey() { const H = CORE.host, dockElsewhere = hooks.dockElsewhere(); const wasIdle = UI.idle; if (wasIdle) { wakeIdle(H); } frameIntents.dock(H, wasIdle, dockElsewhere); }
// Call (the controls scheme): things answer; free, never a screen change. On Idle it only wakes the screen, as any first key does.
export function callKey() { const H = CORE.host; if (UI.idle) { wakeIdle(H); return; } frameIntents.call(H, clock.now); }
// A key pressed while the face still shows the old screen for want of the new one's pictures (CORE.held), or whose rule needs a picture
// that has not arrived, waits here, in press order, and is pressed again when the pictures are in: it lands on the screen it was meant
// for, and a later press never replaces or skips an earlier one. Meanwhile the foot says the press is on its way (answerWaiting).
const waiting = [];
let hatchConfirm = false;   // a ✓ the open hatch card is waiting on: only then are typed letters kept behind it (keepBehindConfirm)
let waitKey = null;   // the key whose press the face is waiting on: pressed again in its impatience it is the same press, not a second one
function runHeldKey() {
  while (waiting.length) {
    syncProps();   // the pictures may be in now: draws the new screen, or holds again (the next arrival comes back here)
    if (CORE.held) return;
    const next = waiting.shift();
    if (typeof next === "string") press(next, true); else if (next.run) next.run(); else tap(next.x, next.y, true);
  }
}
// A character typed on the OPEN hatch card after a ✓ the player pressed, while its pictures are still coming, stays behind that ✓ (waits
// pressed), in press order: `run` types it once the namer has opened. With no ✓ waiting, or once ← followed it, nothing is held.
export function keepBehindConfirm(run, key) {
  if (key === " " && !waiting.some((one) => one.run)) return false;   // a Space is a ✓ again until a letter waits
  const at = Math.max(0, waiting.lastIndexOf("confirm"));
  if (!CORE.held && !waiting.length) hatchConfirm = false;
  if (!hatchConfirm || waiting.indexOf("back", at) >= 0) return false;
  if (!waiting.includes("confirm")) waiting.push("confirm");   // the card's own ✓ was the same press: it opens the namer first
  waiting.push({ run }); return true;
}
function press(k, replay = false) {
  if (!G.ready || !CORE.face) return;   // before the Station has loaded its save a press is ignored quietly (there is no state for syncProps to read)
  const onCard = !!CORE.host?.ui.hab?.hatchcard;
  try { actNow(k, replay); } catch (e) { if (!holdOn(e)) throw e; waiting.unshift(k); return; }
  if (k !== "confirm" && k !== "back") return;
  syncProps();   // this press changed the screen: if its pictures are not in, the foot answers at once
  hatchConfirm = k === "confirm" && onCard && CORE.held;   // ← forgets it; only a ✓ on the open hatch card lets letters wait
  if (CORE.held) { waitKey = k; answerWaiting(k); }
}
export function act(k) { press(k); }
// The face keeps the old screen while its successor's pictures come: the foot of that screen says at once that the press is on its way,
// in the words the key already has there (✓ the verb, ← the way back), the middle slot taking them and the key's own slot emptied.
// The old props go out again; nothing else of the screen changes.
function answerWaiting(k, word) { if (k === "confirm" || k === "back") sayInFoot(k === "confirm" ? "ok" : "back", word); }
function sayInFoot(slot, word) {
  if (CORE.lastProps == null || !CORE.face) return;
  const msg = JSON.parse(CORE.lastProps), line = msg.frame?.line;
  if (!line || !(word || line[slot])) return;
  line.subject = word || line[slot]; line[slot] = "";
  if (CORE.face.props({ ...msg, motion: motion() }) < 0) CORE.faceErrors.push(...CORE.face.errors());
}
// A waiting tap names what it hit, not the word of the screen being left: a chapter row or ring says "Look closer",
// the way back says its own word, anything else gives no answer.
function tapAnswer(hit) {
  if (!hit) return;
  if (hit.verb === "back") { waitKey = "back"; answerWaiting("back"); return; }
  if (UI.screen !== "pods" || UI.pods.page == null || !/^rail\./.test(hit.target || "")) return;
  waitKey = "confirm"; answerWaiting("confirm", SPECS.pods.strings.read.pageHintLook);
}
// Home at rest opens Settings, on a room or on your land
function homeAtRest(key, host) { if (!(UI.idle && key === "home")) return false; wakeIdle(host); frameIntents.wake(host, "settings"); return true; }
// The keys that never reach the face: Dock, Call, and Home at rest
function doorKey(key, host) {
  if (key === "dock" || key === "call") UI.bar = null;   // Call and Dock take the ring off the cog
  if (key === "dock") { dockKey(); return true; }
  if (key === "call") { callKey(); return true; }
  return homeAtRest(key, host);
}
// The key waits in the queue (the same press pressed again in its impatience is not a second one) and the foot answers;
// false: the face is up to date and the key goes on. A room key never waits: it empties the queue and leaves at once, as on main.
function waits(k, replay) {
  if (replay || k === "dock" || !(waiting.length || CORE.held)) return false;
  if (roomTop(k)) { waiting.length = 0; waitKey = null; hatchConfirm = false; return false; }
  // a ✓ on the open hatch card is a press of its own (the one that opened it is not): kept once, it opens the namer when the card is ready
  const onCard = k === "confirm" && !!CORE.host?.ui.hab?.hatchcard;
  if (onCard ? waiting.at(-1) !== "confirm" :(k !== waitKey || waiting.length)) { waiting.push(k); waitKey = k; }
  answerWaiting(k);
  return true;
}
// What a key puts away: the message plate (but ← on Home; UI.msgWas keeps the one that stood, for the intent this press makes), and the arrival mode of the jump flag, which the Incubator's ←
// returns to Pods with only until another key.
const msgUp = () => (FX.msg && clock.now - FX.msgAt < (FX.msgMs || 4000) ? FX.msg : "");   // the message plate as it stands now, "" when none is up
function clearedBy(k) {
  UI.msgWas = msgUp();
  if (k !== "back" || UI.screen !== "home") FX.msg = "";
  if (k !== "back") UI.arrival = null;
}
function actNow(k, replay = false) {
  const H = CORE.host, FACE = CORE.face;
  if (!G.ready || !FACE) return;
  clock.now = performance.now(); UI.lastInput = clock.now; stamp(); UI.homeSaid = null; if (UI.answer && k !== "call") UI.answerAt = clock.now;   // a press keeps Call's answer up for 8 s more
  if (H.holding()) { if (k !== "dock") { FACE.key(k); pump(); } else H.pendingDock = !H.pendingDock; return; }   // an event holds input: the face says only a room key, which the host keeps (the last one) and dispatches when the hold ends, and drops during Home's rest (host.mjs); a Dock key is kept too (two presses cancel) and acts when the hold ends
  // the dock chooses the screen (the crate) before any props go out: a sync first would draw the room the Station is on as the first frame
  if (k === "dock") { doorKey(k, H); return; }
  syncProps();
  if (waits(k, replay)) return;   // the old screen is still up: this press waits for the new one
  if (doorKey(k, H)) return;
  if (wakesRest(H)) return;   // the key that wakes the rest on your land does nothing else
  clearedBy(k);
  if (H.keyDown(k)) { pump(); return; }   // ✓ on a plate that holds: the face keeps it down until release
  FACE.key(k); pump();
}
// The keyboard in the namer (namer.json keys.back): a letter, digit, space, dash or apostrophe types that character.
// Enter is the ✓ key and presses what the ring is on; ← (Backspace) goes the usual way. Returns the namer verb a key means, or null.
export const typedChar = (key) => key.length === 1 && /^[\p{L}\p{N} '’-]$/u.test(key);
export const namerOpen = () => !!(G.ready && CORE.face && CORE.host && !UI.idle && !CORE.host.holding() && namerOf(CORE.host));
export function namerVerb(event) { return namerOpen() && typedChar(event.key) ? "type:" + event.key : null; }
// The name field's text on touch (main.mjs nameField): what the phone's keyboard left in the page's input, whole.
export const namerText = () => (namerOpen() ? namerOf(CORE.host).text : "");
// The name the face shows selected, not a Suggest's: a tap takes it all, so the first letter typed replaces it, as a key does
export const namerSelected = () => { const at = namerOpen() && namerOf(CORE.host); return !!at && at.fs === "selected" && at.sugg < 0; };
export const namerSet = (text) => { if (namerOpen()) namerRun((host, open) => namerTypeText(host, open, text)); };
export const namerKey = (verb) => namerRun((host, open) => namerIntent(host, open.f, verb));
function namerRun(run) {
  const host = CORE.host, open = namerOf(host); clock.now = performance.now(); UI.lastInput = clock.now; stamp(); syncProps();
  run(host, open); syncProps(); pump();
}
// The face takes the tap; a picture the screen it opens needs is not in: the tap waits for it, as a key does.
function faceTap(px, py) {
  try { CORE.face.tap(px, py); pump(); } catch (err) { if (!holdOn(err)) throw err; waiting.unshift({ x: px, y: py }); }
}
// A tap on the glass (touch): the Station's finger. Like a key it wakes the page's idle clock and puts a message plate away;
// the face finds the target under (x, y) (face px), moves the ring there and says ✓ on it.
// While an event holds input a tap does nothing (a key there is only a room key).
export function tap(x, y, replay = false) {
  const host = CORE.host, face = CORE.face;
  if (!G.ready || !face || host.holding()) return;
  syncProps();
  // the old screen is still up: the touch waits for the new one, as a key does
  if (!replay && (waiting.length || CORE.held)) { waiting.push({ x, y }); return; }
  clock.now = performance.now(); UI.lastInput = clock.now; stamp(); UI.homeSaid = null; if (UI.answer) UI.answerAt = clock.now;
  if (wakesRest(host)) return;
  UI.msgWas = msgUp(); FX.msg = ""; UI.arrival = null;
  UI.bar = null;   // a finger takes the ring off the cog
  const said = CORE.said.length;
  faceTap(x, y);
  const hit = CORE.said.slice(said).filter((one) => one.t === "intent").pop();
  syncProps();   // pictures not in: the foot answers at once, in the word of what the finger hit
  if (CORE.held) tapAnswer(hit);
}
// A finger dragging on the glass: it began at (startX, startY) (face px) and is `travel` px down and `travelX` px right from there.
// The face says it on the scroll area it began on (the Nursery's shelf); anywhere else it presses nothing.
export function drag(startX, startY, gesture, travel, travelX) {
  const host = CORE.host, face = CORE.face;
  if (!G.ready || !face || host.holding()) return;
  syncProps();
  clock.now = performance.now(); UI.lastInput = clock.now; stamp();
  if (wakesRest(host)) return;
  face.drag(Math.round(startX), Math.round(startY), gesture, Math.round(travel), Math.round(travelX)); pump();
}
// A finger on her in the care moment (or lifted): the hold of intents/care.mjs. true when it took the touch.
export function careTouch(spot, on) { const host = CORE.host; return !!(G.ready && host && careTouchOn(host, on, spot)); }
export function release(k) { const H = CORE.host; if (!H || !CORE.face) return; H.keyUp(k); pump(); }   // the page's key-up (a held ✓)
