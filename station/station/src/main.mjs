// The Station page: the host of the LVGL face. It boots the face, sends it the palette, the spec files (frame and pods), the pictures and the screen's props,
// runs its frames from the animation frame, copies what it redrew onto the page's canvas, and turns the keys and the face's intents into the rules. Everything on the screen is the face's:
// there is no drawing here. Also: the Caddy's one key, the shared save's storage event, the developer panel and the test hooks. Rules are in state.mjs, the key's rule call in intents/*, the
// props in host.mjs.
import { clock, motion } from "./pixels.mjs";
import { G, FX, UI, SPECS, msg, save, load, loadSettings, storageChanged, need, docked, hasWorld, bayCrates, aboardCrates, onChange, podById, mibiById, saveKey, probeStorage, restoreSnapshot,
  takeRestoredLine, switchCompanion, meetCompanion, withdrawCompanion, activeCompanion, mirrorDock, Move } from "./game.mjs";
import * as S from "./state.mjs";
import * as N from "./nursery.mjs";
import { readOptions } from "../../play/src/options.mjs";
import { ZOOM, panFor, focusStep } from "../../play/src/layout.mjs";   // the phone window: the play page's x0.6 and its pan to the focus ring
import * as Lib from "./library.mjs";
import { startScene, endScene, sceneTime, sceneBeat, SCENE_MS } from "./motion-scene.mjs";
import { frameOf, frameIds, stampGenome, podGenome, genomeSha, nameCode, chapterLooks } from "./genome.mjs";
import { buildDevPanel, genomesText } from "./dev.mjs";
import * as caddy from "./caddy.mjs";
import { mountFooter, mountNotice, caddyAnswers, loadBuild } from "../../play/src/footer.mjs";
import { breakLines } from "../../play/src/breakline.mjs";
import { NOTICE_WORDS } from "./views/words.mjs";
import { stampArt } from "./art.mjs";
import { loadRoomsInBackground } from "./masters.mjs";
import { bootFace } from "./face-lvgl.mjs";
import { startPackage, packageState } from "./package-baker.mjs";
import { injectPortraitSource } from "./portrait-source.mjs";
import * as frameIntents from "./intents/frame.mjs";
import { mountKeyField } from "./key-field.mjs";
import namerSpec from "../../ui/specs/station/namer.json" with { type: "json" };
import { onFaceMessage, narrowPage, frameIds as frameMarkIds, picture, goalNow, keepPortraitScenes } from "./host.mjs";
import { warmLibraryNext, libraryWaiting } from "./pictures.mjs";
import { ensureMasters } from "./masters.mjs";
import { SEALED_PICTURES } from "./views/crate-props.mjs";
import { probe, MasterPending, manifest as manifestOf, assetEntry, NOT_FINAL, NOT_IN_GOLDENS, BUILT_NOT_IN_GOLDENS } from "../../ui/assets.mjs";
import { namerOf } from "./views/namer-props.mjs";
import { CORE, hooks, loadFrames, bootAssets, startFace, pump, tick, act, namerVerb, namerKey, namerOpen, namerText, namerSelected, namerSet, typedChar, keepBehindConfirm, tap, drag, release, careTouch, dockKey, redockEnded, resumeCrate, LIB_ENV } from "./core.mjs";   // the loop, shared with the headless harness (prototypes/playtest)

const $ = (id) => document.getElementById(id);
const vis = $("screen");   // the page's screen: the face copies what it redrew onto it (face.display)
const bootEl = $("boot");
const OPT = readOptions();   // the Options panel's settings (play/src/options.mjs), the one place of the page's options
$("devBtn").hidden = !OPT.dev;   // the Developer tools button shows with the Developer tools option, which also opens the panel at load

// --- the loop (core.mjs): what the page owns goes in through its hooks ---
let dockElsewhere = false;   // ?embed: the play page's Dock control asked while another device had the keys (frame.json navigation.dock); never set standalone
let vctx = null;
Object.assign(hooks, { wake: () => caddy.wake(), afterSave: () => { if (G.st.outbox?.length) caddy.flush().catch(() => {}); }, present: () => CORE.face.present(vctx), dockElsewhere: () => { const d = dockElsewhere; dockElsewhere = false; return d; } });
let lastT = null, keyField = null, nameField = null;
// the realm-is-back plate, once the first screen is up (its props are out)
function announceRestore() { const back = takeRestoredLine(CORE.lastProps != null); if (back) msg(back, 8000); }
function frame(t) {
  clock.now = t; const dt = lastT == null ? 0 : t - lastT; lastT = t;
  if (G.ready && CORE.face) {
    keyField?.sync(vis); nameField?.sync(vis); tick(t, dt); updateCaddy(); postFocus();
    if (CORE.lastProps != null && typeof bootDone === "function") bootDone();   // the load bar goes when the first screen's props are out
    announceRestore();
  }
  requestAnimationFrame(frame);
}
// ?embed: where the focus ring is, for the play page's phone window (it pans to keep the ring's target in view); box null when the screen shows no ring. Posted when it changes.
let focusPosted = "";
// frame.json regions.plate: the message plate is centred on x 512 (maxWidth 640) and stands over y 440 to 550; a box 500 wide on the centre keeps the usual plate whole in the 530 lp window
const PLATE_BOX = [262, 440, 500, 110];
// The standalone page's phone window (fit() below): view {w, h} in lp while the screen is drawn at ZOOM in a window narrower than it; pan: the window's top left (lp); focus: the ring's last screen and box
const win = { view: null, pan: { x: 0, y: 0 }, focus: { screen: null, box: null }, st: { screen: null, settling: false } };
function placeWindow(top = false) {
  const f = win.focus;
  win.pan = panFor(win.view, f.box, top ? { x: 0, y: 0 } : win.pan);   // a new screen with no ring on it: its top left (as the play page's window; a new screen's first two messages count, focusStep)
  vis.style.marginLeft = -win.pan.x * ZOOM + "px"; vis.style.marginTop = -win.pan.y * ZOOM + "px";
}
const PAGE_VIEWS = ["nursery", "pod", "cassette", "holds", "pair", "land"];   // the Pods views drawn in the page window
function postFocus() {
  // the face still shows the last screen while the new one's pictures come: the page must not slide or pan for a screen not drawn yet
  if (CORE.held) return;
  if (!CORE.face.focusBox || (EMBED ? parent === window : !win.view)) return;
  let box = CORE.face.focusBox(); const screen = UI.idle ? "idle" : UI.screen;
  const plate = !!(FX.msg && clock.now - FX.msgAt < (FX.msgMs || 4000));
  if (plate && !(screen === "pods" && (UI.pods?.page != null || PAGE_VIEWS.includes(UI.pods?.view)))) box = PLATE_BOX;   // on a page screen the plate is drawn inside the page (frame.plate.page): no pan for it   // a message plate is up: the window shows it whole (it is centred on the screen), then goes back to the ring (the play page puts the window back where it was: `plate` below)
  // her page, the nursery and a pod's page (all the 530 x 600 window): the play page's side form shows them whole (layout.mjs `page`)
  const page = screen === "pods" && narrowPage;
  const namer = !!namerOf(CORE.host);   // the namer is open: the play page passes it every typed key
  const k = (namer ? "namer:" : "") + screen + ":" + (box ? box.join(",") : "-") + (page ? ":page" : "") + (plate ? ":plate" : ""); if (k === focusPosted) return; focusPosted = k;
  if (EMBED) parent.postMessage({ t: "mb-focus", screen, box, page, plate, namer }, location.origin);
  else { const r = focusStep(win.st, screen, box); win.st = r.st; win.focus = { screen, box }; placeWindow(r.top || (!box && screen === "pods" && (PAGE_VIEWS.includes(UI.pods.view)))); }   // the nursery and a pod's page draw their own ring and no face ring: with no plate up the window rests at their left edge (the whole 530 window)   // standalone on a phone: the page's own window follows the ring
}

const stationEl = $("station"), stWindow = $("stWindow");
function bindKeys(root) {
  root.querySelectorAll(".k").forEach((btn) => { const k = btn.dataset.key;
    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch { /* no capture */ } btn.classList.add("is-down"); act(k); });
    const up = () => { btn.classList.remove("is-down"); release(k); }; btn.addEventListener("pointerup", up); btn.addEventListener("pointercancel", up); btn.addEventListener("lostpointercapture", up);
    btn.addEventListener("click", (e) => e.preventDefault()); });
}
bindKeys(stationEl);
$("dockCtl").addEventListener("click", (e) => { act("dock"); e.currentTarget.blur(); });
stationEl.addEventListener("contextmenu", (e) => e.preventDefault());
const noTouchPlay = (e) => { if (e.cancelable && !e.target.classList?.contains("key-field")) e.preventDefault(); };
["touchstart", "touchmove", "gesturestart", "dblclick"].forEach((type) => stationEl.addEventListener(type, noTouchPlay, { passive: false }));
// A finger on the glass (touch only; one finger): a tap is a touch lifted within 500 ms having moved no more than 10 px
// at the panel's size (1024 wide). It goes to the face as a tap at the panel's px;
// a longer or wider touch, or a second finger, presses nothing. The canvas takes no pointer events (CSS), so the page
// listens and keeps the touches that begin over the glass and not on a control.
{
  const TAP_PX = 10, TAP_MS = 500; let one = null, gestures = 0; const ids = new Set(); vis.style.touchAction = "none";
  const panel = (event) => {
    const rect = vis.getBoundingClientRect(), k = vis.width / rect.width;
    return { x: (event.clientX - rect.left) * k, y: (event.clientY - rect.top) * k };
  };
  // a finger, or the mouse's main button
  const pointed = (event) => event.pointerType === "touch" || (event.pointerType === "mouse" && event.button === 0);
  const onGlass = (event) => {
    const rect = vis.getBoundingClientRect();
    return event.clientX >= rect.left && event.clientX < rect.right && event.clientY >= rect.top && event.clientY < rect.bottom
      && !(event.target.closest && event.target.closest("button, a, input, select, textarea, .k, .panel, .dev, .debug, .foot"));
  };
  window.addEventListener("pointerdown", (event) => {
    if (!pointed(event)) return; ids.add(event.pointerId);
    if (ids.size > 1) { one = null; careTouch(null, false); return; }   // a second finger ends the care hold
    if (onGlass(event)) {
      one = { id: event.pointerId, at: performance.now(), ...panel(event), go: true, gesture: ++gestures };
      careTouch(Object.values(panel(event)), true);
    }
  }, true);
  window.addEventListener("pointermove", (event) => {
    if (!one || event.pointerId !== one.id) return;
    const point = panel(event);
    if (Math.hypot(point.x - one.x, point.y - one.y) > TAP_PX) one.go = false;
    if (!one.go) drag(one.x, one.y, one.gesture, point.y - one.y, point.x - one.x);   // past the slack: a drag
  }, true);
  const end = (event, lifted) => {
    if (event.pointerType !== "touch" && event.pointerType !== "mouse") return; ids.delete(event.pointerId);
    if (one && event.pointerId === one.id) careTouch(null, false);   // a finger lifted off her: the care hold ends
    if (!one || event.pointerId !== one.id) return;
    const point = panel(event), start = one; one = null;
    const still = Math.hypot(point.x - start.x, point.y - start.y) <= TAP_PX, quick = performance.now() - start.at <= TAP_MS;
    if (lifted && start.go && still && quick) tap(start.x, start.y);
  };
  window.addEventListener("pointerup", (event) => end(event, true), true);
  window.addEventListener("pointercancel", (event) => end(event, false), true);
}
const KEYMAP = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "confirm", NumpadEnter: "confirm",
  Space: "confirm", Escape: "back", Backspace: "back", KeyH: "home", KeyR: "research", KeyL: "library", KeyB: "habitat", KeyC: "call",
  Digit1: "home", Digit2: "research", Digit3: "habitat", Digit4: "library", KeyD: "dock", Tab: "bar" };
// A letter kept behind a waiting ✓ (keepBehindConfirm): the namer's if it opened, else dropped; never a room key.
const typedLater = (key) => { const nv = namerVerb({ key }); if (nv) namerKey(nv); };
const EMBED = document.documentElement.classList.contains("embed");   // ?embed: the screen alone in the play page
// Bring in a realm's key field: the page's own text input over the face's box (key-field.mjs);
// built once the page knows it is framed or not
keyField = mountKeyField({
  parent: EMBED ? document.body : stWindow, embed: EMBED, rect: () => SPECS.settings.regions.wide.field.rect,
  wanted: () => UI.screen === "settings" && UI.settings.mode === "in" && Move.state.incoming?.known === false,
  get: () => UI.settings.typed ?? "", set: (text) => { UI.settings.typed = text; UI.settings.mark = null; FX.msg = ""; }, act, release,
});
// The namer's name field on touch (the page's own test, as the play page's: a coarse pointer): the same kind of input
// over the face's name field, so a tap on the name brings up the phone's keyboard; the on-screen keys stay. Not focused
// by itself: the keyboard would cover the namer. What it holds is the field's text (intents/namer.mjs "text:").
nameField = mountKeyField({
  parent: EMBED ? document.body : stWindow, embed: EMBED, rect: () => namerSpec.regions.field.rect,
  id: "nameField", label: "A name", autocapitalize: "words", focus: false,
  wanted: () => window.matchMedia("(pointer: coarse)").matches && namerOpen(),
  get: namerText, set: namerSet, act, release, selecting: namerSelected,
});
if (EMBED) delete KEYMAP.KeyD;   // on the play page no device key docks: the shell owns Shift+D
window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target, inField = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.tagName === "BUTTON" || t.isContentEditable);
  const nv = inField ? null : namerVerb(e);   // the namer open: a typed character is the namer's, never a Station key
  if (nv) { e.preventDefault(); if (!e.repeat) namerKey(nv); return; }
  const later = !inField && !e.repeat && typedChar(e.key) && keepBehindConfirm(() => typedLater(e.key), e.key);
  if (later) { e.preventDefault(); return; }   // a ✓ still waits for the namer: the letter waits behind it
  const k = KEYMAP[e.code] || { " ": "confirm", Enter: "confirm", Escape: "back" }[e.key]; if (!k) return;
  const inPanel = t && t.closest && (t.closest(".panel") || t.closest(".dev") || t.closest(".debug"));
  if (inField || (inPanel && (k === "confirm" || k === "back"))) return;
  e.preventDefault(); if (e.repeat) return;
  const b = document.querySelector(`.k[data-key="${k}"]`); if (b) b.classList.add("is-down");
  act(k);
});
window.addEventListener("keyup", (e) => { const k = KEYMAP[e.code]; if (!k) return; release(k); const b = document.querySelector(`.k[data-key="${k}"]`); if (b) b.classList.remove("is-down"); });
window.addEventListener("blur", () => { document.querySelectorAll(".k.is-down").forEach((b) => b.classList.remove("is-down")); release("confirm"); });

// --- the page: fit, the Caddy, the shared save, the developer panel, the build stamp ---
function fit() {
  const W = 1024, vw = document.documentElement.clientWidth, dpr = window.devicePixelRatio || 1, room = vw < 761 ? 32 + 36 : 32 + 52;
  let s = Math.min(1, (vw - room) / W);
  const roomW = Math.max(0, Math.floor(vw - room));
  if (s < ZOOM) {   // a phone: the screen at x0.6 in a window of the room there is, panned to the focus ring (the play page's window, layout.mjs)
    win.view = { w: roomW / ZOOM, h: 600 };
    stationEl.classList.add("windowed"); stWindow.style.width = roomW + "px"; vis.style.width = Math.round(W * ZOOM) + "px"; placeWindow(); return;
  }
  win.view = null; stationEl.classList.remove("windowed"); stWindow.style.width = ""; vis.style.marginLeft = vis.style.marginTop = "";
  const k = Math.floor(s * dpr + 1e-6); if (k >= 1 && k / dpr >= s * 0.85) s = k / dpr;
  vis.style.width = Math.round(W * s) + "px";
}
window.addEventListener("resize", fit);
// ?embed: one function sets the screen's scale so a CSS pixel covers a whole number of device pixels; a media query on the current dpr re-arms itself on every change, and resize stays for the zoom paths that resize
const setEmbedS = () => { const d = window.devicePixelRatio || 1, k = Math.max(1, Math.floor(d)); document.documentElement.style.setProperty("--embed-s", String(k / d)); };
let dprQuery = null;
function armDpr() { if (dprQuery) dprQuery.removeEventListener("change", onDpr); dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`); dprQuery.addEventListener("change", onDpr); }
function onDpr() { setEmbedS(); armDpr(); }
if (EMBED) { setEmbedS(); armDpr(); window.addEventListener("resize", setEmbedS); window.removeEventListener("resize", fit); }
const caddyEl = $("caddy"), dockCtl = $("dockCtl"), dockMark = $("dockMark"), dockWord = $("dockWord"), dockDot = $("dockDot"), caddyPaper = $("caddyPaper");
let caddyKey = "";
const hm = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
// The Caddy's state as the control and the play page's shell take it (frame.json navigation.dock; the shell never reads the save): canDock is the exact condition state.mjs refuses a dock on
// opened: what the last opening brought, until the next dock or lift; partner: the Companion's partner (its lead if carried and grown, else the first grown mibi with it), for the Caddy's lines (play/src/caddy.mjs)
const partnerName = () => { const p = S.partnerOf(G.st, G.sv, G.settings); return p ? p.name : null; };
// world, companion: the world shown and whose Companion it is (the last one docked); ledger: the supplies for the face's ledger; along: the mibi asked to go along on the next trip, for its line 3
const alongName = () => { const r = S.pendingCarry(G.st, G.sv).find((q) => q.op === "add"); return r ? mibiById(r.id)?.name ?? null : null; };
// podHome: the first pod is home (first-ten-front D3): the Station holds a pod, a crate, a bud or a mibi; the play page reads it to wake the Station. goal: the Station's goal in words, for the Companion to show.
const podHome = () => G.st.tray.length > 0 || G.st.waiting.length > 0 || !!G.st.bud || G.st.mibis.length > 0 || bayCrates().length > 0;
const caddyState = () => { const c = activeCompanion();
  return { podHome: podHome(), goal: goalNow(), canDock: hasWorld() || G.st.devBay.length > 0, docked: docked(), crates: aboardCrates().length, pending: !!(CORE.host && CORE.host.pendingDock), opened: UI.caddyOpened ?? null, partner: partnerName(),
    world: G.st.wid || null, companion: c ? { id: c.id, name: c.name } : null, ledger: { e: G.st.e | 0, d: G.st.d | 0, s: G.st.s | 0 }, along: alongName() }; };
let lastPosted = "";
function postCaddy(force = false) {
  const m = caddyState(), k = JSON.stringify(m); if (!force && k === lastPosted) return; lastPosted = k;
  if (parent !== window) parent.postMessage({ t: "mb-caddy", ...m }, location.origin);
}
function updateCaddy() {
  const d = docked(), c = caddyState(), key = d + ":" + bayCrates().length + ":" + c.crates + ":" + hasWorld() + ":" + (G.st.dock && G.st.dock.at) + ":" + c.pending + ":" + c.canDock + ":" + JSON.stringify(c.opened) + ":" + c.partner + ":" + c.world + ":" + JSON.stringify([c.companion, c.ledger, c.along]) + ":" + c.podHome + ":" + JSON.stringify(c.goal); if (key === caddyKey) return; caddyKey = key;
  if (EMBED) { postCaddy(); return; }
  caddyEl.classList.toggle("lifted", !d);
  dockMark.src = "../ui/assets/masters/pods/frame-companion-" + (d ? "solid" : "outline") + "-16x24.png"; dockWord.textContent = d ? "Lift" : "Dock";
  const crates = !d && c.canDock && c.crates > 0, title = !c.canDock ? "The Companion has no world yet" : d ? "Lift the Companion" : crates ? "Cargo waits aboard: dock to bring it home" : "Dock the Companion";  dockCtl.setAttribute("aria-disabled", String(!c.canDock)); dockCtl.setAttribute("aria-label", d ? "Lift the Companion" : crates ? "Dock the Companion; cargo waits aboard" : "Dock the Companion");
  if (!c.canDock) dockCtl.setAttribute("aria-description", title); else dockCtl.removeAttribute("aria-description");
  dockCtl.title = title;
  dockDot.hidden = !(!d && c.canDock && c.crates > 0); dockCtl.classList.toggle("is-pressed", c.pending);
  caddyPaper.textContent = !hasWorld() ? "Dock · no Companion world yet" : d ? "Dock · Companion docked" + (bayCrates().length ? " · " + S.plural(bayCrates().length, "crate") + " sealed" : "") : "Dock · Companion lifted at " + hm(G.st.dock.at);
}
// The Caddy's seat or lift, handed over by the play page: `want` is the cradle's state (absent: a press); `companion` is who docked
// ({ id, name, pub, wid, began, played }), the active player from now on.
function dockSaid(word) {
  dockElsewhere = !!word.keysElsewhere;
  // the save the Companion wrote just before this word: read it first, or a first dock finds no world and is refused
  // (its storage event may come after this word)
  storageChanged();
  if (word.want === false) withdrawCompanion();
  if (word.want === true && word.companion) {
    const at = word.companion, who = { id: at.id, name: at.name, pub: at.pub, wid: at.wid, began: at.began, played: at.played === true };
    if (meetCompanion(who)) { postCaddy(true); return; }   // not the household's Companion: it asks, and takes nothing until ✓ is held
    switchCompanion(who);   // who docked and the key it signs with (trust on first use, companions.mjs)
  }
  // a dock runs intents/frame.mjs dock: it saves and the mirror takes the copy.
  // A Station already docked runs none, so the mirror takes the save the Companion's page wrote.
  if (typeof word.want !== "boolean" || docked() !== word.want) act("dock");
  else { dockElsewhere = false; if (word.want === true) mirrorDock(); }
  postCaddy(true);
}
let dockWaits = null;   // the last such word that came while the Station was starting: the page says it once, so it is answered at ready
if (EMBED) window.addEventListener("message", (e) => {   // the play page's shell: the dock by postMessage, the developer panel's visibility; both ends check the origin and the parent
  if (e.origin !== location.origin || e.source !== parent) return; const m = e.data || {};
  if (m.t === "mb-dock") { if (G.ready) dockSaid(m); else dockWaits = m; }
  else if (m.t === "mb-dev") showDev(!!m.on);
  else if (m.t === "mb-view") { UI.narrow = !!m.narrow; UI.window = !!m.window; UI.windowW = m.w | 0; UI.windowH = m.h | 0; document.documentElement.classList.toggle("smooth", !!m.smooth); }   // the phone held upright (a 530 lp window): Home's narrow form; the next frame sends the props again
  else if (m.t === "mb-note-ask") {   // a play note's details from this device: its screen and its store (answered to the page; no name, no address)
    const c = G.ready ? caddyState() : null;   // before the Station has loaded its save there is no state to read
    parent.postMessage({ t: "mb-note-state", id: m.id, state: c ? { screen: UI.idle ? "idle" : UI.screen, store: c.ledger, crates: c.crates, podHome: c.podHome, docked: c.docked } : { screen: "boot" } }, location.origin);
  }
});
// updateCaddy here too: a hidden frame's animation frames may pause, and the shell still hears a Companion change
window.addEventListener("storage", (e) => { if (e.key !== saveKey() && e.key !== null) return; if (!G.ready) return; storageChanged();
  redockEnded(); updateCaddy(); startPackage(G.sv); });
const inShell = (() => { try { return EMBED && parent !== window && !!parent.document; } catch { return false; } })();   // the developer panel is built into the play page's drawer (nodes made here are adopted on append; their listeners run in this realm)
const devEl = $("dev"), devBtn = $("devBtn"), devOut = (inShell && parent.document.getElementById("devStationOut")) || $("devOut");
let devOn = false;
function showDev(on) { if (inShell) { devOn = on; if (on) refreshDev(); return; } devEl.hidden = !on; devBtn.setAttribute("aria-pressed", String(on)); devBtn.textContent = on ? "Hide developer tools" : "Developer tools"; if (on) refreshDev(); }
function refreshDev() { if (devOut && (inShell ? true : !devEl.hidden) && devOut.dataset.live === "1") devOut.textContent = genomesText(); }
devBtn.addEventListener("click", (e) => { showDev(devEl.hidden); e.currentTarget.blur(); });
onChange(refreshDev);
{ const note = mountNotice($("notice"), NOTICE_WORDS, { buildUrl: "../../build.json" }); window.__mbNotice = note;   // the notice line: a save that cannot be written, a page that broke (the page's head script saw an early break)
  const sync = () => note.set("saveFailed", G.saveFailed); onChange(sync);
  if (window.__mbBroke) note.set("pageBroke", true);
  window.addEventListener("error", (e) => { if (e.error) note.set("pageBroke", true); }); window.addEventListener("unhandledrejection", () => note.set("pageBroke", true)); }
mountFooter($("buildFoot"), { buildUrl: "../../build.json", schema: S.ST_SCHEMA, caddy: caddyAnswers });   // the build footer (page chrome, always shown): build, save version, whether the Caddy service answers

// --- boot ---
for (const id of ["howTo", "whatTry"]) $(id).open = false;
if (!EMBED) fit();
requestAnimationFrame(frame);
const bootText = (t) => { if (bootEl) bootEl.textContent = t; };   // before the face is up the screen is blank; the words go to the page
bootText("loading the species frames…");
const TEST = new URLSearchParams(location.search).has("test"); UI.noTeach = TEST;   // the controls' first-time teaching (a hop and a line, intents/frame.mjs teachTick) is off in the test page: the goldens and journeys are of the screens, not of a first day
// Test mode: the masters each screen asks for, by the screen on show ("boot" before the first frame, "idle" for the dither): the station journey writes and checks masters/groups.json from this (window.__st.used()).
const USED = {};
if (TEST) probe.on = (id) => { const e = assetEntry(id); if (!e?.file || e.file.startsWith("rooms/")) return; const k = !G.ready ? "boot" : UI.idle ? "idle" : UI.screen; (USED[k] ??= new Set()).add(id); };
// The name list births draw from is the current one; the Options panel's Name list pins another (the tools that show the archived English names ask for en-short-1).
{ const n = OPT.names; if (n && S.NAME_LISTS[n]) S.useNameList(n); }
const faceUp = bootFace(undefined, { test: TEST });   // the WebAssembly face boots beside the downloads (it needs none of them); startFace then sends it the palette, the specs and the pins
faceUp.catch(() => {});   // a failed boot is reported through `ready` below, not as an unhandled rejection
const faceBoot = async () => { const f = await startFace({ test: TEST, face: await faceUp }); vctx = f.display(vis); };
const bootBar = $("bootBar");   // the load bar: indeterminate until the boot pictures' bytes are known, then their share placed; hidden at ready (or on a failed boot, where the words say why)
const bootDone = () => { if (bootBar) bootBar.hidden = true; };
const ready = Promise.all([loadFrames(), bootAssets({ test: TEST, onProgress: (done, total) => { if (bootBar && total > 0) { bootBar.max = total; bootBar.value = done; } } }), faceUp]).then(async ([info]) => {
  await faceBoot();
  loadSettings(); await restoreSnapshot(); load(); probeStorage();
  // a page that cannot write says so at once (NOTICE_WORDS.saveFailed), not at the first dock; a realm brought back says so on the plate
  UI.lastInput = performance.now(); G.ready = true; resumeCrate();
  keepPortraitScenes();   // the scenes of the portraits already delivered (made again from the save; no server)
  loadRoomsInBackground();   // the other rooms, now that the first screen can draw (the room after the shown one first; 16 in flight)
  // the sealed crate's two pictures (half a megabyte placed): a dock that brings a crate draws it first, not the room that was up
  ensureMasters(SEALED_PICTURES).catch(() => {});
  buildDevPanel((inShell && parent.document.getElementById("devStation")) || $("devPanel"), { changed: refreshDev, motionProof: () => startScene(sceneHost(), clock.now), endMotionProof: () => endScene(sceneHost()) });
  caddy.startClient();
  setTimeout(() => startPackage(G.sv), 6000);   // the baked package (package-baker.mjs): once the first screen and its pictures are settled, in the places worker, when the Companion's world has no current package
  if (dockWaits) dockSaid(dockWaits);
  if (EMBED) { caddyKey = ""; updateCaddy(); postCaddy(true); setInterval(() => postCaddy(true), 5000); }   // the shell hears the Caddy's state at ready, and again every 5 s: the Station's heartbeat for the Caddy's link
  if (OPT.dev) showDev(true);
  if (bootEl) bootEl.textContent = info.n + " species frames · catalogue " + info.catalogue.id + "@" + info.catalogue.version;
  return info;
}).catch(async (e) => { bootDone(); bootText("the Station did not start: " + e.message); console.error(e);
  // the detail wraps at words into two lines, the error text cut from its middle, "build <sha>" whole at the end (play/src/breakline.mjs); one line at first, in case build.json is slow
  const build = await loadBuild("../../build.json"), { lines } = breakLines({ lead: "", why: e.message, build, measure: (s) => s.length, maxW: 44, maxLines: 2 });
  bootText("the Station did not start:\n" + lines.join("\n"));
    if (bootEl) { try { const m = /inset\(([\d.]+)px ([\d.]+)px ([\d.]+)px/.exec(window.frameElement?.style.clipPath ?? "");
    if (m) { bootEl.style.setProperty("--clip-r", m[2] + "px"); bootEl.style.setProperty("--clip-b", m[3] + "px");
    } } catch { } bootEl.classList.add("broke"); } // the shell shows only part of the frame (clip-path): the line centres in what shows
  throw e; });

// The motion proof's scene drives the page as a player would (keys, intents, the host's goto) from the frame loop's clock.
const sceneHost = () => ({ act, goto: (s) => CORE.host.goto(s), settings: G.settings, intent: (m) => onFaceMessage(CORE.host, { t: "intent", seq: 0, ...m }), now: () => clock.now });
// Test hooks (not part of play). `openBay` is the rule alone, for the tests that need pods in the wells at once; Cargo plays the opening through its own ✓.
window.__st = { ready, package: packageState, startPackage: (opts) => startPackage(G.sv, opts),
  used: () => Object.fromEntries(Object.entries(USED).map(([k, v]) => [k, [...v].sort()])),
  useLongNames: (advance) => { const l = S.longestNames(undefined, 12, advance); S.useNameList(l);
  G.st.mibis.forEach((m, i) => { m.name = l[l.length - 1 - (i % l.length)]; });
  G.st.namesUsed = [...new Set([...(G.st.namesUsed ?? []), ...G.st.mibis.map((m) => S.nameKey(m.name))])]; return l; },
  renderErrors: CORE.renderErrors, portraitSource: (digest, rgba) => { const r = injectPortraitSource(digest, rgba);
  if (r.error) CORE.renderErrors.push("portrait " + digest + ": " + r.error); return r; }, faceErrors: CORE.faceErrors,
  said: () => CORE.said.splice(0), pendingRoom: () => CORE.host.pendingRoom ?? null,
  get props() { return CORE.lastProps ? JSON.parse(CORE.lastProps) : null; },
  caddy: { state: caddy.state, status: caddy.status, flush: caddy.flush, poll: caddy.poll, land: caddy.land, anyWaiting: caddy.anyWaiting,
  landed: (sha) => caddy.state.landed.has(sha), pending: () => [...caddy.state.pending.keys()] }, get SV() { return G.sv; },
  get ST() { return G.st; }, get UI() { return UI; }, get settings() { return G.settings; }, get FX() { return FX; },
  say: (t) => msg(t), act: (k) => act(k), release: (k) => release(k), press: act, need,
    dockKey: (fromIdle = false) => frameIntents.dock(CORE.host, fromIdle),
    openBay: () => { const r = S.openBay(G.st, G.sv, G.settings, Date.now()); save(); return r; },
    wake: () => { UI.idle = false; UI.landRest = null; UI.lastInput = performance.now(); }, goto: (s) => CORE.host.goto(s),
  get face() { return CORE.face ? { refused: () => CORE.face.refused(), objects: () => CORE.face.objects(), version: CORE.face.version,
    size: CORE.face.size, loadMs: CORE.face.loadMs, hash: CORE.face.hash(), stats: CORE.face.stats(), pixel: CORE.face.pixel,
    invOverflows: () => CORE.face.invOverflows(), invCap: () => CORE.face.invCap(), pass: CORE.face.pass, hide: CORE.face.hide,
    offPalette: CORE.face.offPalette, forceFull: CORE.face.forceFull, errors: CORE.faceErrors.slice(), log: () => CORE.lastLog,
    // the layer check: the node table of the frame alone (the same props with no regions), the scene's own then put back,
    frameTable: () => { const P = CORE.lastProps ? JSON.parse(CORE.lastProps) : null; if (!P) return null;
      CORE.face.props({ ...P, regions: undefined, motion: motion() }); CORE.face.frame(clock.now); pump(); const n = CORE.lastLog?.table ??
      null; CORE.face.props({ ...P, motion: motion() }); CORE.face.frame(clock.now); pump(); return n; } } : null; },
  // The face's frame as the tools take it: the framebuffer hash, the pixels outside the palette on pass 1 (chrome) and pass 2 (chrome and art, test mode), the errors, the ids of the scene's requests that carry an owed habit key,
  // the pictures the scene gave the face that no golden may draw (standIns: the placed masters the masters index flags placeholder or stand-in; builtStandIns: the built pictures registered stand-in), and with `capture` the PNG.
  snapshot: ({ capture = false } = {}) => { const f = CORE.face, out = { hash: f.hash(), errors: CORE.faceErrors.slice(),
    refused: f.refused(), owed: CORE.lastOwed.slice(), standIns: CORE.lastSent.filter((id) => { const e = assetEntry(id);
    return !!e?.file && NOT_IN_GOLDENS.includes(e.status); }), builtStandIns: CORE.lastSent.filter((id) => { const e = assetEntry(id);
    return !!e && !e.file && BUILT_NOT_IN_GOLDENS.includes(e.status); }) };
    for (const n of [1, 2]) { f.pass(n); out["pass" + n] = f.offPalette(); } f.pass(3);
    if (capture) { f.forceFull(); f.present(vctx); out.png = vis.toDataURL("image/png"); } return out; },
  // The goldens wait on this (tools/goldens.mjs): nothing more is coming to the frame. The top bar's own events (a counter's tick, the turn's flash) have said `done`, every picture mark the frame names is on the face,
  // and two face frames have been drawn since the props last went out. Deterministic: a state of events, pictures and frame counts, never a time.
  settled: () => { const f = CORE.face, marks = frameMarkIds().filter((id) => { try { return f.handleOf(id, picture) < 0; } catch (e) { if (e instanceof MasterPending) return true; throw e; } }) /* a mark whose master has not arrived is not on the face yet */, open = [...CORE.open.keys()], frames = f.frames() - CORE.propsFrame; return { ok: !marks.length && !open.length && frames >= 2 && CORE.lastProps != null, marks, open, frames }; },
  libraryWarm: () => { let n = 0; while (warmLibraryNext(LIB_ENV)) n++; return n; }, libraryWaiting,   // the Library's pictures waiting to be made, made now (the goldens take a scene once they are)
  get msg() { return FX.msg; }, capture: () => vis.toDataURL("image/png"), holding: () => CORE.host.holding(),
    frame: () => tick(performance.now(), 0), check: () => checkSnapshot(), manifest: () => manifestOf(), specs: () => SPECS, frameOf,
    frameIds, podById, genomesText, podGenome, genomeSha, nameCode,
  stampRGBA: (podId, side = 200) => { const p = podById(podId); if (!p) return null; const fr = frameOf(S.speciesOf(p)); const pb = stampArt(fr, p.genome, p.read, side); return { width: pb.w, height: pb.h, data: pb.rgba() }; },
  stampGenome: (podId) => { const p = podById(podId); const fr = frameOf(S.speciesOf(p)); return stampGenome(fr, p.genome, p.read); },
  grow: (podId) => { const r = S.grow(G.st, podById(podId), G.settings, Date.now()); save(); return r; },
  kinshipOf: (aId, bId) => S.kinshipOf(G.st, mibiById(aId), mibiById(bId)),
  isAdult: (m) => S.isAdult(G.st, m, G.settings), budKnown: (c) => S.budChapterKnown(G.st, c, G.settings, Date.now()),
  intent: (m) => { onFaceMessage(CORE.host, { t: "intent", seq: 0, ...m }); },
  motionProof: () => startScene(sceneHost(), clock.now), endMotionProof: () => endScene(sceneHost()), scene: () => ({ t: sceneTime(clock.now), beat: sceneBeat(clock.now), ms: SCENE_MS }),
  redraw: () => { const M = CORE.face.M, n = M._face_dirty_count(), a = M.HEAP32.subarray(M._face_dirty_rects() >> 2,
    (M._face_dirty_rects() >> 2) + n * 4); let px = 0; for (let i = 0; i < n; i++) px += a[i * 4 + 2] * a[i * 4 + 3]; let trav = 0, air = 0;
    for (let i = 0; i < 12; i++) { const s = M._face_test_state(i); if (s >= 0) { if (s & 16) trav++; if (s & 32) air++; } } return { px,
    areas: n, tick: M._face_test_tick_area(), deferred: M._face_test_deferred(), travelling: trav, airborne: air,
    steps: M._face_test_steps() }; }, // the motion proof's CSV: the last frame's redraw
  growCost: () => S.growCost(G.st, G.settings),
  openBud: () => { const r = S.openBud(G.st, G.sv, G.settings, Date.now()); save(); return r; },
    shelfRows: () => JSON.parse(JSON.stringify(N.shelfRows(G.st, UI.pods.order ?? "newest"))),
    capsules: () => N.capsulesOf(G.st, G.settings, Date.now()), skipBud: (how) => { S.skipBud(G.st, G.settings, how); save(); },
    fillGuide: (id, share) => { G.st.guide[id] = {}; delete G.st.readOnce[id];
    if (share >= 1) G.st.readOnce[id] = frameOf(id).chapters.map((c) => c.id); const g = Lib.fieldGuide(G.st, id, G.settings),
    want = Math.ceil(share * (g.found + g.unseen)); let n = g.found; for (const ch of g.chapters) { if (ch.sealed) continue;
    for (const t of ch.traits) for (const l of t.possible) { if (n >= want) break;
    if (!S.guideLooks(G.st, id, t.id).includes(l)) { S.guideAdd(G.st, id, t.id, [l]); n++; } } } save();
    return Lib.fieldGuide(G.st, id, G.settings).found; }, returnMibi: (id) => { const m = S.mibiById(G.st, id),
    r = m ? S.returnMibi(G.st, G.sv, m, G.settings) : { ok: false }; if (r.ok) save(); return r; },
    seedAdults: (species, seed, n) => { const r = S.seedAdults(G.st, species, seed, n, G.settings); save(); return r; },
    seedSiblings: (species, seed) => { const r = S.seedSiblings(G.st, species, seed, G.settings); save(); return r; },
  seedPod: (species, gs) => { const r = S.seedPodFromGenome(G.st, podGenome(frameOf(species), gs), G.settings, Date.now()); save(); return r; },
  seedCrate: (species, n, seed) => { const r = S.seedCrate(G.st, species, n, seed, Date.now()); save(); return r; }, skipRead: (podId) => { S.skipRead(G.st, podById(podId), G.settings); save(); }, addMaterials: (e, d, s) => { S.addMaterials(G.st, e, d, s); save(); },
  carryAdd: (id) => { const r = S.carryAdd(G.st, G.sv, mibiById(id)); save(); return r; }, get saveKey() { return saveKey(); }, get companion() { return activeCompanion(); } };

// What the CI checks read at a screenshot point: the screen, the face's log (every string it set, each drawn region) and its counts.
function checkSnapshot() {
  const pod = podById(UI.pods.cur), fr = pod ? frameOf(S.speciesOf(pod)) : null, f = CORE.face;
  const pr = CORE.lastProps ? JSON.parse(CORE.lastProps) : null;
  return { screen: UI.screen, idle: UI.idle, idleFigs: UI.idle ? (pr?.regions?.residents ?? []).map((r) => ({ stage: r.stage, figure: r.figure ?? null })) : null, homeFocus: pr?.state === "home" ? pr.focus.cur : null, viv: pr?.screen === "vivarium" ? { props: pr, state: pr.state, view: pr.view, cur: pr.focus.cur, n: (pr.regions.residents ?? []).length } : null, bench: pr?.screen === "bench" ? { props: pr, cur: pr.focus.cur } : null, lib: pr?.screen === "library" && pr.state === "all" ? { props: pr, cur: pr.focus.cur } : null, hab: pr?.screen === "habitat" && pr.regions ? { state: pr.state, cur: pr.focus.cur, n: pr.regions.tiles.items.length, open: pr.overlay?.id === "namer" } : null, props: pr && { screen: pr.screen, state: pr.state ?? (pr.idle ? "idle" : null), overlay: pr.overlay?.id ?? null }, cells: pr?.regions?.page?.cells?.length ?? null, frame: pr?.regions?.page?.frame ?? null, cmpCells: pr?.regions?.compare?.sides?.[0]?.rows?.length ?? null, railTabs: pr?.regions?.rail?.tabs?.length ?? null, size: f.size, page: [vis.width, vis.height], log: CORE.lastLog, refused: f.refused(), objects: f.objects(), errors: CORE.faceErrors.slice(),
    pod: pod ? { id: pod.id, idd: !!pod.idd, chapters: fr && pod.idd ? fr.chapters.length : 0, species: S.speciesOf(pod) } : null, focus: UI.pods.focus.cur, view: UI.pods.view, mode: UI.screen === "pods" ? UI.pods.view : null,
    placeholders: manifestOf().filter((e) => NOT_FINAL.includes(e.status)).length };
}
