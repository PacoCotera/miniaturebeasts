// A Companion the household is not for (companions.mjs meetCompanion): the Station asks first, on the Settings step "takeover" (views/takeover-props.mjs),
// and changes nothing until its ✓ is held. No DOM: game.mjs hands in what it holds (`deps`: G, UI, Snap, the store, the household's key, save, goScreen, changed,
// holds, companionSave, startAgain, refreshSleeping, cancelWake).
import * as S from "./state.mjs";
import * as C from "./companions.mjs";

// Asks; true when it asked (the dock is then not taken).
export function meet(deps, who) {
  const { G, UI } = deps;
  if (!G.ready) return false;
  const kind = C.meetCompanion(deps.store, who, { kept: deps.holds(G.st), wid: G.st.wid ?? null });
  if (!kind) return false;
  UI.takeover = { kind, who, aside: kind === "old" ? C.asideOf(deps.store, who.id) : null };
  deps.goScreen("settings"); Object.assign(UI.settings, { mode: "takeover", f: "bring", pick: null });
  deps.changed(); return true;
}

// A Companion's own realm as a sleeping realm's bytes: its save as it stands under the world it plays, with a Station part of its own.
const realmOf = (who, text) => (typeof text === "string" && text && who.wid
  ? JSON.stringify({ v: S.SAVE_V, wid: who.wid, companionId: who.id, save: text, st: S.freshSt(who.wid, 0) }) : null);

// The hold on that step: the household goes to the Companion that docked and the Companion it had is set aside. In order, each step stopping the
// whole where it fails: the realm it holds now goes to sleep (when it was played), the Companion's own save becomes the last dock's (the page writes
// it, as a woken realm's), the loss is said when it was not (its carried mibis are home), the household's document and its copies move to the new id,
// the map says who is active and who is set aside; the page then starts again from it. { ok } or { ok: false, why }.
export async function give(deps) {
  const { G, UI } = deps, take = UI.takeover, text = G.sv?.save;
  if (!take || typeof text !== "string" || !text || G.saveFailed || G.lockedKey === deps.key) return { ok: false, why: "not written" };
  const who = take.who, mine = deps.companionSave.get(), own = take.kind === "new" && who.played ? realmOf(who, mine) : null;
  deps.save();
  const asleep = own ? await deps.Snap.sleepRealm(C.saveKeyOf(who.id), own, Date.now()) : "";
  if (asleep === null) return { ok: false, why: "not kept" };
  const carried = S.carriedBeforeLost(G.st, G.sv), told = !!G.st.lost;
  G.resetting = true;
  const undo = async () => {
    G.resetting = false; deps.cancelWake();
    if (asleep) await deps.Snap.dropSleeping([asleep]);
    deps.refreshSleeping(); return { ok: false, why: "not written" };
  };
  try { await deps.companionSave.set(text); } catch { return undo(); }
  G.resetting = false;
  if (take.kind === "new" && !told) S.markLost(G.st, G.sv);
  deps.save(); G.resetting = true;
  const moved = C.replaceCompanion(deps.store, who, { carried });
  if (!moved.ok) return undoMove(deps, mine, told, undo);
  if (moved.to !== deps.key) await deps.Snap.moveKey(deps.key, moved.to);
  UI.takeover = null;
  setTimeout(deps.startAgain, 400);
  return { ok: true };
}
// The household would not move: the Companion's own save and the loss mark are as they were.
async function undoMove(deps, mine, told, undo) {
  if (typeof mine === "string") { try { await deps.companionSave.set(mine); } catch { /* the page keeps what it has */ } }
  if (!told) { delete deps.G.st.lost; delete deps.G.st.lostWith; }
  return undo();
}
