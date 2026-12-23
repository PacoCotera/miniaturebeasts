// A Companion the household is not for (companions.mjs meetCompanion): the Station asks first, on the Settings step "takeover"
// (views/takeover-props.mjs), and changes nothing until its ✓ is held. No DOM: game.mjs hands in what it holds (`deps`: game (G), UI, Snap,
// the store, the household's key, save, freshSave, goScreen, changed, holds, companionSave, startAgain, refreshSleeping, cancelWake).
import * as State from "./state.mjs";
import * as Companions from "./companions.mjs";
import { setCompanion } from "./sleeping.mjs";

// Asks; true when it asked (the dock is then not taken). A question about the Companion before it ends here.
export function meet(deps, who) {
  const { game, UI } = deps, { st, sv } = game;
  const household = { kept: deps.holds(st), wid: st.wid ?? null, began: Companions.beganIn(sv.save) };
  const kind = Companions.meetCompanion(deps.store, who, household);
  if (!kind) { withdraw(deps); return false; }
  const sleeps = who.played || !!ownHousehold(deps, who);
  UI.takeover = { kind, who, sleeps, aside: kind === "old" ? Companions.asideOf(deps.store, who.id) : null };
  deps.goScreen("settings"); Object.assign(UI.settings, { mode: "takeover", pick: null }); UI.settings.f = "bring";
  deps.changed(); return true;
}
// The Companion asked about was lifted: the question goes with it, as Back does (it can be walked on now, so what the dock said of it is
// old; its next dock asks again). A hold under way goes on.
export function withdraw(deps) {
  const { UI } = deps;
  if (!UI.takeover || UI.settings.busy) return;
  UI.takeover = null;
  if (UI.settings.mode === "takeover") { UI.settings.mode = "rows"; UI.settings.f = "companion"; }
  deps.changed();
}

const fail = (why) => ({ ok: false, why });
// The document under the Companion's own key when it holds a household of its own, or null. A Station that knew two Companions before it
// asked about one has such a second household.
function ownHousehold(deps, who) {
  const key = Companions.saveKeyOf(who.id);
  if (key === deps.key) return null;
  try { const doc = JSON.parse(deps.store.getItem(key)); return deps.holds(doc?.st) ? doc : null; } catch { return null; }
}
// The realms the hold writes over, as sleeping realms' bytes: the household under the Companion's own key, and the realm it plays (its
// save `text`, with a Station part of its own) when it was played. null when the realm it plays cannot be read: then nothing may go on.
function ownRealms(deps, who, text) {
  const doc = ownHousehold(deps, who), one = doc && Companions.sameRealm(who, { wid: doc.wid, began: Companions.beganIn(doc.save) });
  const kept = doc ? [JSON.stringify(one && text ? { ...doc, save: text } : doc)] : [];
  if (one || !who.played) return kept;
  return text && who.wid ? [...kept, JSON.stringify(deps.freshSave({ wid: who.wid, companionId: who.id, save: text }))] : null;
}

// The hold on that step: the household goes to the Companion that docked and the Companion it had is set aside. In order: the realms the
// Companion holds go to sleep, its own save becomes the last dock's (the page writes it, as a woken realm's), the household's document and
// the map are written (companions.mjs replaceCompanion), its copies and sleeping realms follow; the page then starts again from it.
// A step that fails puts back the ones before it. { ok } or { ok: false, why }.
export async function give(deps) {
  const plan = planOf(deps);
  if (!plan) return fail("not written");
  if (!await putAsleep(deps, plan)) return undo(deps, plan, "not kept");
  deps.game.resetting = true;
  if (!await companionTakes(deps, plan.text)) return undo(deps, plan, "not written");
  if (!Companions.replaceCompanion(deps.store, plan.who, plan).ok) return undo(deps, plan, "not written");
  await moveCopies(deps.store, deps.Snap);
  Object.assign(deps.game, { sv: plan.doc, st: plan.doc.st });   // what the screen shows until the page starts again
  deps.UI.takeover = null;
  setTimeout(deps.startAgain, 400);
  return { ok: true };
}
// What the hold needs, or null when there is nothing to start from (the last dock's save), the save cannot be written or a realm of the
// Companion cannot be kept. `doc` is the household as it goes on: the loss is said in it when it was not (its carried mibis are home),
// never in the household in play, so a hold that fails has nothing to take back there.
function planOf(deps) {
  const { game, UI } = deps, take = UI.takeover;
  if (!take || game.lockedKey === deps.key) return null;
  deps.save();
  if (game.saveFailed) return null;
  const doc = JSON.parse(deps.store.getItem(deps.key)), text = doc?.save, mine = deps.companionSave.get();
  const realms = take.kind === "new" ? ownRealms(deps, take.who, mine) : [];
  if (typeof text !== "string" || !text || !realms) return null;
  const carried = State.carriedBeforeLost(doc.st, doc);
  if (take.kind === "new" && !doc.st.lost) State.markLost(doc.st, doc);
  return { who: take.who, doc, text, mine, realms, carried, asleep: [] };
}
// Each realm the Companion holds is put to sleep under its key (moved with the household's own, below); plan.asleep: the ones made.
async function putAsleep(deps, plan) {
  for (const bytes of plan.realms) {
    const id = await deps.Snap.sleepRealm(Companions.saveKeyOf(plan.who.id), bytes, Date.now());
    if (!id) return false;
    plan.asleep.push(id);
  }
  return true;
}
// The Companion's own save is `text`, read back (the page answers whether its write went through or not).
const companionTakes = async (deps, text) => (
  await setCompanion({ companion: deps.companionSave }, text) && deps.companionSave.get() === text
);
// A step failed: the Companion's own save is as it was, and then the sleeping realms made of it go again (they stay when it is not: they
// are all there is of it).
async function undo(deps, plan, why) {
  const { companionSave, game } = deps, { mine, asleep } = plan;
  const back = companionSave.get() === mine || (typeof mine === "string" && await companionTakes(deps, mine));
  game.resetting = false; deps.cancelWake();
  if (back && asleep.length) await deps.Snap.dropSleeping(asleep);
  deps.refreshSleeping();
  return fail(why);
}

// The copies, the Caddy's mirror and the sleeping realms still under a Companion set aside go to the active one's key. One that fails
// stays owed on the map, and the next start of the page does it again before anything is listed (game.mjs restoreSnapshot).
export async function moveCopies(store, snap) {
  for (const id of Companions.copiesOwed(store)) {
    if (await snap.moveKey(Companions.saveKeyOf(id), Companions.activeSaveKey(store))) Companions.copiesMoved(store, id);
  }
}
