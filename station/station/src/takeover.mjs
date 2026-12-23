// A Companion the household is not for (companions.mjs meetCompanion): the Station asks first, on the Settings step "takeover"
// (views/takeover-props.mjs), and changes nothing until its ✓ is held. No DOM: game.mjs hands in what it holds (`deps`: game (G), UI, Snap,
// the store, the household's key, save, freshSave, goScreen, changed, holds, companionSave, startAgain, refreshSleeping, cancelWake).
import * as State from "./state.mjs";
import * as Companions from "./companions.mjs";

// Asks; true when it asked (the dock is then not taken).
export function meet(deps, who) {
  const { game, UI } = deps;
  if (!game.ready) return false;
  const kind = Companions.meetCompanion(deps.store, who, { kept: deps.holds(game.st), wid: game.st.wid ?? null });
  if (!kind) return false;
  UI.takeover = { kind, who, aside: kind === "old" ? Companions.asideOf(deps.store, who.id) : null };
  deps.goScreen("settings"); Object.assign(UI.settings, { mode: "takeover", pick: null }); UI.settings.f = "bring";
  deps.changed(); return true;
}

const fail = (why) => ({ ok: false, why });
// A Companion's own realm as a sleeping realm's bytes: its save as it stands under the world it plays, with a Station part of its own.
const realmOf = (deps, who, text) => (typeof text === "string" && text && who.wid
  ? JSON.stringify(deps.freshSave({ wid: who.wid, companionId: who.id, save: text })) : null);

// The hold on that step: the household goes to the Companion that docked and the Companion it had is set aside. In order, each step
// stopping the whole where it fails: the realm it holds now goes to sleep (when it was played), the Companion's own save becomes the
// last dock's (the page writes it, as a woken realm's), the loss is said when it was not (its carried mibis are home), the household's
// document and its copies move to the new id, the map says who is active and who is set aside; the page then starts again from it.
// { ok } or { ok: false, why }.
export async function give(deps) {
  const plan = planOf(deps);
  if (!plan) return fail("not written");
  deps.save();
  const asleep = plan.own ? await deps.Snap.sleepRealm(Companions.saveKeyOf(plan.take.who.id), plan.own, Date.now()) : "";
  if (asleep === null) return fail("not kept");
  deps.game.resetting = true;
  try { await deps.companionSave.set(plan.text); } catch { return undo(deps, asleep); }
  return move(deps, plan, asleep);
}
// What the hold needs, or null when there is nothing to start from (the last dock's save) or the save cannot be written.
function planOf(deps) {
  const { game, UI } = deps, take = UI.takeover, text = game.sv?.save;
  if (!take || typeof text !== "string" || !text || game.saveFailed || game.lockedKey === deps.key) return null;
  const mine = deps.companionSave.get(), own = take.kind === "new" && take.who.played ? realmOf(deps, take.who, mine) : null;
  return { take, text, mine, own, told: !!game.st.lost, carried: State.carriedBeforeLost(game.st, game.sv) };
}
// The Companion has the last dock's save: the loss is said when it was not, the household moves, the page starts again.
async function move(deps, plan, asleep) {
  const { game, UI } = deps, { take, told, carried, mine } = plan;
  game.resetting = false;
  if (take.kind === "new" && !told) State.markLost(game.st, game.sv);
  deps.save(); game.resetting = true;
  const moved = Companions.replaceCompanion(deps.store, take.who, { carried });
  if (!moved.ok) return undoMove(deps, { asleep, mine, told });
  if (moved.to !== deps.key) await deps.Snap.moveKey(deps.key, moved.to);
  UI.takeover = null;
  setTimeout(deps.startAgain, 400);
  return { ok: true };
}
// A step failed before anything moved: the realm is as it was, the sleeping realm made for it gone again.
async function undo(deps, asleep) {
  deps.game.resetting = false; deps.cancelWake();
  if (asleep) await deps.Snap.dropSleeping([asleep]);
  deps.refreshSleeping();
  return fail("not written");
}
// The household would not move: the Companion's own save and the loss mark are as they were.
async function undoMove(deps, { asleep, mine, told }) {
  if (typeof mine === "string") { try { await deps.companionSave.set(mine); } catch { /* the page keeps what it has */ } }
  if (!told) { delete deps.game.st.lost; delete deps.game.st.lostWith; }
  return undo(deps, asleep);
}
