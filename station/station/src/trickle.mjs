// The hook of the habit watch (state.mjs benchWatch): what the page calls each frame, as plain functions of plain data, so the Node host can call them too. No DOM, no screen.
import * as S from "./state.mjs";

// The resident Habitat shows (the Habitat's rule, as the face's screen will keep it): UI.hab.id, else the first resident the Companion does not carry, else the first.
export function habitatShown(st, sv, habId) {
  const l = st.mibis.filter((m) => !m.released), c = S.carriedIds(st, sv);
  return S.mibiById(st, habId) || l.find((m) => !c.includes(m.id)) || l[0] || null;
}
// Once per frame, before the Idle check: on her page (screen "page": the ring on her picture) and awake, the shown resident is watched for dt (clamped to 250 ms inside). Nothing accumulates on Idle or any other screen. Returns the result, or null.
// Only one mibi up close (habitat.json rules.watch): the mibi chosen there (never habitatShown's fallback when none is), at home and not carried.
export function watchFrame({ st, sv, settings, screen, idle, habId, dt }) {
  const mibi = watched({ st, sv, screen, idle, habId }); if (!mibi) return null;
  return S.benchWatch(st, sv, mibi, dt, settings);
}
function watched({ st, sv, screen, idle, habId }) {
  if (screen !== "page" || idle || habId == null) return null;
  const mibi = habitatShown(st, sv, habId); if (!mibi || mibi.id !== habId || S.isAway(st, sv, mibi) || S.carriedIds(st, sv).includes(mibi.id)) return null;
  return mibi;
}
// True while a watch is on and has still to pay (a habit not yet seen, or the day's one unpaid): the Station counts that as being there and does not go to rest.
export function watchPending({ st, sv, screen, idle, habId }) {
  const mibi = watched({ st, sv, screen, idle, habId });
  return !!mibi && S.watchPays(st, mibi);
}
