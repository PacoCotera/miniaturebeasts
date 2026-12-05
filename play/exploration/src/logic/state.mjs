// The game's state. S is the saved game: the realm, with the region in use mounted on it. G is that region's land, made from the realm's seed and never saved.
// Each has one way in: the page's boot, load and region mount put them here with setS and setG; every module reads them as they are now.
export let S = null, G = null;
export function setS(s) { S = s; }
export function setG(g) { G = g; }

// World turns are shown counting from 1 (turn 1 = the first expedition's world); S.turn keeps counting from 0 inside,
// so the world's random draws and every save stay as they were and no save needs migrating.
export const wTurn = () => S.turn + 1;
// The save's log: the last 40 things that happened, each under its expedition or its world turn.
export function logEv(text) {
  if (!S) return; const tag = S.exp ? 'E' + S.exp.n : 'T' + wTurn();
  S.log.push(tag + ' · ' + text); if (S.log.length > 40) S.log.splice(0, S.log.length - 40);
}

// The Station, as the Companion sees it: only through the shared save, and only what the dock carries.
export const stPart = () => S && S.st && S.st.wid === S.wid ? S.st : null;
export function isDocked() { const st = stPart(); return !!(st && st.dock && st.dock.docked); }
