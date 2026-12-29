// Settings' intents (settings.json keys): ← goes back to the screen the cog opened it from; the rows have five steps (UI.settings.mode):
//   rows   ✓ on The Station rests on changes it; ✓ on Copies of your realm opens the list (when there are copies); ✓ on Move your realm
//          opens its three lines; ✓ on Sleeping realms opens the list of the realms asleep (when there are any). ✓ does nothing on the other rows
//          yet: the plates that Put this realm to sleep opens come with the sleep's own screens. With the developer setting the rows are seven and six fit: the pad past the ones shown moves the window (ui.win;
//          the face says edge:up and edge:down).
//   move   Move your realm's four lines (the copies list's look): ✓ on "Take it out as a file" takes the realm out (the first time the
//          recovery key is shown first); on "Your recovery key" it shows the key that waits or makes a new one; "Bring one in from a file"
//          opens the browser's file picker, and a file that passes its checks opens the bring-in step; ← goes back to the rows
//          and "Save my portraits" saves one file with the scenes of the portraits made (none made: it says so)
//   in     Bring in a realm: the file against now, what is kept first and, for a file this device does not know,
//          the key typed in the field (UI.settings.typed; the page's own text input); a ✓ held for 3 seconds proves
//          the file (the docked Companion's signature, or the key), keeps today's realm, brings the file's realm in
//          and starts the page again; a refusal changes nothing; ← drops the file
//   key    the recovery key shown once: a ✓ held for 3 seconds ("I have it", only while the Companion is docked) keeps its public half and,
//          when the key was made on the way to taking the realm out, takes it out; a short ✓ says why not when it is not docked; ← goes
//          back to the three lines, the key still waiting
//   list   the copies, newest first: ✓ on one opens its bring-back; the pad past the ten shown moves the list (the face says edge:up and
//          edge:down); ← goes back to the rows
//   bring  the copy against now: a ✓ held for 3 seconds (the frame's hold ring, only while the Companion is docked) brings it back; a short
//          ✓ says why not when it is not docked; ← goes back to the list
// The pad is the face's (focus.graph, graphList, graphBring); the host keeps the ring (`focus`).
import { enterBar } from "./bar.mjs";
import * as S from "../state.mjs";
import { SLOTS, SLEEP_SLOTS, rowsOf } from "../views/settings-props.mjs";
import { restoredLine, fill, counted } from "../views/words.mjs";

// The ring moved to a row or a copy (the face says `realm`, `copies`, ... `copy3`, `bring`): Settings keeps it.
export function focus(h, target) { h.ui.settings.f = target; }

const slotOf = (target) => Number(String(target).replace("copy", ""));
// a step: its mode, where the ring is, the copy picked
const go = (ui, mode, ring, pick = null) => { ui.mode = mode; ui.f = ring; ui.pick = pick; };

// The list the step shows (the copies, or the sleeping realms when ui.what says so) and how many of it show at once.
const listOf = (host, what) => (what === "sleeping" ? host.sleeping.list : host.copies.list);
const slotsOf = (what) => (what === "sleeping" ? SLEEP_SLOTS : SLOTS);
// Back to the list with the ring on the one that was open (when it is in the window).
const ringBack = (host, ui) => "copy" + Math.max(0, listOf(host, ui.what).findIndex((one) => one.id === ui.pick) - ui.row0);

// Move your realm: the lines' ring ids are the copies list's (copy0 to copy2).
const OUT = "copy0", IN = "copy1", KEY = "copy2", PORTRAITS = "copy3";   // the Move list's four lines
const moveWords = (host) => host.specs.settings.strings.move;

// A key made and waiting is shown; else a new key is made. Both open the hold step (`from` is the line it goes back to and, for the
// take-out line, goes on to take the realm out).
async function showKey(host, ui, from) {
  const move = host.move;
  if (!move.state.pending) { try { await move.makeKey(); } catch { host.say(moveWords(host).failed["no key"]); return; } }
  ui.from = from; go(ui, "key", "bring");
}
// ✓ on "Take it out as a file": refused unless docked; the first time (no key kept) the key comes first and the file after its hold.
async function takeOut(host, ui) {
  if (ui.busy) return;
  if (!S.docked(host.st)) { host.say(host.specs.settings.strings.reasons["not docked"]); return; }
  if (!host.move.state.key) { ui.busy = true; try { await showKey(host, ui, OUT); } finally { ui.busy = false; } return; }
  await saveFile(host, ui);
}
async function saveFile(host, ui) {
  ui.busy = true;
  try {
    const done = await host.move.takeOut(), words = host.specs.settings.strings;
    const say = done.why === "not docked" ? words.reasons["not docked"] : words.move.failed[done.why] ?? words.move.failed["not saved"];
    host.say(done.ok ? fill(words.move.out.saved, { name: done.name }) : say);
  } finally { ui.busy = false; }
}
// ✓ on "Save my portraits": one file of the scenes of the portraits made; none made says so and saves nothing.
async function savePortraits(host, ui) {
  if (ui.busy) return;
  ui.busy = true;
  try {
    const done = await host.savePortraits(), words = moveWords(host).portraits;
    host.say(done.ok ? fill(words.saved, { name: done.name }) : words[done.why === "none" ? "noneSaid" : "failed"]);
  } finally { ui.busy = false; }
}
function moveStep(host, ui, target, verb) {
  if (verb === "back") go(ui, "rows", "move");
  else if (verb !== "confirm") return;
  else if (target === OUT) takeOut(host, ui);
  else if (target === IN) pickIn(host, ui);
  else if (target === PORTRAITS) savePortraits(host, ui);
  else if (target === KEY && !ui.busy) { ui.busy = true; showKey(host, ui, KEY).finally(() => { ui.busy = false; }); }
}
// ✓ on "Bring one in from a file": the browser's file picker, opened at once in this press or tap (no await or timer before it). A file
// that passes its checks opens the bring-in step; one that does not is refused with its line and nothing changes.
function pickIn(host, ui) {
  if (ui.busy) return;   // the proof of the file chosen is awaited: no second pick may change which file comes in
  const words = moveWords(host).in;
  const opened = host.move.pick((done) => {
    if (done.ok) { ui.typed = ""; ui.mark = null; go(ui, "in", "bring"); } else host.say(words.refuse[done.why]);
  });
  if (!opened) host.say(words.refuse["not a file"]);
}
function inStep(host, ui, target, verb) {
  if (verb === "back") { host.move.drop(); ui.typed = ""; go(ui, "move", IN); }
  else if (verb === "confirm") refuseAway(host);
}
function keyStep(host, ui, target, verb) {
  if (verb === "back") go(ui, "move", ui.from ?? KEY);
  else if (verb === "confirm") refuseAway(host);
}

// A short ✓ on a bring-back says why not when the Companion is not docked (as Put this realm to sleep); docked, only the held ✓ acts.
function refuseAway(host) { if (!S.docked(host.st)) host.say(host.specs.settings.strings.reasons["not docked"]); }

function bringStep(host, ui, target, verb) {
  if (verb === "back") go(ui, "list", ringBack(host, ui));
  else if (verb === "confirm") refuseAway(host);
}

// The Companion can be told lost while it is lifted and not told yet.
const canBeLost = (host) => host.companion && !S.docked(host.st) && !host.st.lost;
// Your Companion is lost: ✓ on its row opens the step while it is lifted; ← goes back. A short ✓ does nothing: only the held ✓ acts.
function lostStep(host, ui, target, verb) { if (verb === "back") go(ui, "rows", "companion"); }

// A Companion the household is not for (A new Companion, Your old Companion): ← changes nothing and goes back to the rows.
// A short ✓ does nothing: only the held ✓ acts.
function takeoverStep(host, ui, target, verb) { if (verb === "back") { host.takeover.drop(); go(ui, "rows", "companion"); } }

function listStep(host, ui, target, verb) {
  const list = listOf(host, ui.what);
  const pick = list[ui.row0 + slotOf(target)];
  if (verb === "back") go(ui, "rows", ui.what);
  else if (verb === "edge:down" && ui.row0 + slotsOf(ui.what) < list.length) ui.row0++;
  else if (verb === "edge:up") { if (ui.row0 > 0) ui.row0--; else enterBar(host, "settings", target); }   // list at its top: onto the cog
  // a damaged sleeping realm shows why and goes no further
  else if (verb === "confirm" && pick && !pick.damaged) go(ui, "bring", "bring", pick.id);
}

// ← goes back to the screen Settings was opened from, the ring where it was (a mibi's only while it is still in the room).
function leave(host, ret) {
  host.ui.home.f = "settings"; host.goto(ret?.screen ?? "home");
  if (!ret) return;
  if (ret.viv) Object.assign(host.ui.viv, ret.viv);
  if (ret.ring) putRing(host, ret.ring);
}
// The room's ring goes back on what it was on (a mibi only while it is still in the room).
function putRing(host, ring) {
  const viv = host.ui.viv, id = /^resident\.(.+)$/.exec(ring)?.[1];
  const there = id && S.inRoom(host.st, host.st.face?.room ?? 0).find((one) => String(one.id) === id);
  if (id && !there) return;
  viv.f = ring;
  if (there) { viv.pin = viv.last = there.id; host.ui.hab.id = there.id; }
}

// The pad went past the rows shown (the developer setting makes seven; six fit): the ring moves on and the window follows it.
function windowStep(host, ui, target, step) {
  const rows = rowsOf(host.settings), at = rows.indexOf(target);
  if (at >= 0 && rows[at + step]) ui.f = rows[at + step];
}

// ✓ on a row.
function rowsConfirm(host, ui, target) {
  if (target === "rest") host.saveSettings({ restOn: host.settings.restOn === "land" ? "room" : "land" });   // a room or your land
  else if ((target === "copies" || target === "sleeping") && listOf(host, target).length) { ui.what = target; go(ui, "list", "copy0"); ui.row0 = 0; }
  else if (target === "move") go(ui, "move", OUT);
  else if (target === "companion" && canBeLost(host)) go(ui, "lost", "bring");
}
// ✓, the window's edges and ← on the rows.
function rowsStep(host, ui, target, verb) {
  if (verb === "back") leave(host, ui.ret);
  else if (verb === "edge:down" || verb === "edge:up") windowStep(host, ui, target, verb === "edge:down" ? 1 : -1);
  else if (verb === "confirm") rowsConfirm(host, ui, target);
}

// Each step takes the host, the UI part, the target and the verb.
const STEPS = { takeover: takeoverStep, lost: lostStep, bring: bringStep, in: inStep, key: keyStep, move: moveStep, list: listStep };

// `target`: realm | copies | move | companion | sleeping | rest | sleep, copy0 to copy9 in the list, bring.
export function intent(host, target, verb) {
  const ui = host.ui.settings;
  return (STEPS[ui.mode] ?? rowsStep)(host, ui, target, verb);
}

// The hold ring is full on the recovery key: "I have it". Only the key's public half is kept; the realm is taken out when the key was
// made on the way to it.
async function keyHeld(host, ui) {
  if (ui.busy || !S.docked(host.st) || !host.move.state.pending) return false;
  if (!host.move.confirmKey()) { host.say(moveWords(host).failed["no key"]); return true; }
  const from = ui.from ?? KEY; go(ui, "move", from);
  if (from === OUT) await saveFile(host, ui);
  return true;
}

// The hold ring is full on a copy's bring-back: today's realm is kept as a copy first, then the copy is put in as the realm
// and Home opens with the line of the realm brought back. On a sleeping realm's wake the realm in play goes to sleep first, then
// this one goes in;
// the page starts again from it (game.mjs wakeRealm) and Home says its line once it is up.
export function held(host) {
  const ui = host.ui.settings;
  if (ui.mode === "in") return inHeld(host, ui);
  if (ui.mode === "lost") return lostHeld(host, ui);
  if (ui.mode === "takeover") return takeoverHeld(host, ui);
  return ui.mode === "key" ? keyHeld(host, ui) : bringHeld(host, ui);
}
// The words of a refusal of the proof: the typed key's group is marked when there is one; nothing has changed.
function refuseProof(host, ui, proof) {
  const words = moveWords(host).in.refuse;
  if (proof.why === "not docked") { host.say(host.specs.settings.strings.reasons["not docked"]); return; }
  ui.mark = Number.isInteger(proof.group) ? proof.group : null;
  if (proof.why === "short" || proof.why === "long") host.say(fill(words[proof.why], counted(proof.groups)));
  else host.say(words[proof.why] ?? (proof.why === "no sign" ? moveWords(host).in.failed["no sign"] : words.other));
}
// The hold ring is full on Bring in a realm: the proof first (the docked Companion's signature for a file this device took out, the typed
// key for any other), then today's realm is kept and the file's realm goes in (game.mjs bringRealmIn); the page starts again from it.
async function inHeld(host, ui) {
  if (ui.busy || !S.docked(host.st) || !host.move.incoming) return false;
  ui.busy = true; ui.rearm = 1;   // a refusal leaves the step as it is: the ring empties so the next hold can fill it again
  try {
    const proof = await host.move.prove(ui.typed ?? "");
    if (!proof.ok) { refuseProof(host, ui, proof); return true; }
    const done = await host.bringIn(), words = host.specs.settings.strings;
    if (done.ok) { host.goto("home"); return true; }
    const same = host.move.state.incoming?.wid === host.sv?.wid;
    host.say(done.why === "not kept" ? words[same ? "copies" : "sleeping"].failed["not kept"] : words.move.in.failed["not written"]);
  } finally { ui.busy = false; }
  return true;
}
// The hold ring is full on Your Companion is lost: its mibis are home at once; the mark stays until the old one docks.
function lostHeld(host, ui) {
  if (S.docked(host.st)) return false;
  S.markLost(host.st, host.sv); host.save(); go(ui, "rows", "companion"); host.goto("home");
  return true;
}
// The hold ring is full on a Companion the household is not for: the household goes to it (takeover.mjs give), and the page
// starts again from the last dock's save.
async function takeoverHeld(host, ui) {
  if (ui.busy || !host.takeover.now) return false;
  ui.busy = true; ui.rearm = 1;
  try {
    const done = await host.takeover.give();
    if (!done.ok) host.say(host.specs.settings.strings.takeover.failed);
  } finally { ui.busy = false; }
  return true;
}
async function bringHeld(host, ui) {
  const asleep = ui.what === "sleeping", copy = listOf(host, ui.what).find((one) => one.id === ui.pick);
  if (ui.mode !== "bring" || !copy || ui.busy || !S.docked(host.st)) return false;
  ui.busy = true;
  try {
    const done = await (asleep ? host.sleeping.wake(copy) : host.copies.bring(copy));
    if (done.ok) { host.goto("home"); if (!asleep) host.say(restoredLine(done.day, "snapshot", done.time)); return true; }
    const words = host.specs.settings.strings[asleep ? "sleeping" : "copies"].failed;
    host.say(words[done.why] ?? words["not written"]);
  } finally { ui.busy = false; }
  return true;
}
