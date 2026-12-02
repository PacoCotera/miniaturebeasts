// The second replay's one act at the Station (step 9e, section 6 "Hatch and pair"): the pod in the tray goes into a capsule, the Station's own developer step makes the bud ready (skipBud, the developer
// settings of st/game.mjs the brief names), it is opened (a mibi hatches, named by the Station), and the Station is asked to take her along (carryAdd, as its own "Take along" key does). It runs inside the
// Station's page (the reference's and the staged one): the same text on both sides, through the Station's own modules, and ends with the Station's own save so its part of the shared save says so.
// Returns what the Station made, as plain data. Sent as text: it names nothing of this file.
export async function hatch_in_station(a, w) {
  const url = (name) => (w.performance.getEntriesByType('resource').map((e) => e.name).find((n) => new URL(n).pathname.endsWith('/src/' + name)) || new URL('./src/' + name, w.location.href).href);   // the very file the Station loaded (its address as it asked for it): the same module, the same state
  const S = await import(url('state.mjs'));
  const Gm = await import(url('game.mjs'));
  const st = w.__st.ST, sv = w.__st.SV, settings = w.__st.settings, now = Date.now();   // the Station's own state, through its test hook
  const p = st.tray[0];
  if (!p) return { ok: false, why: 'no pod in the tray' };
  const grown = S.growPod(st, p, settings, now);
  if (!grown.ok) return { ok: false, why: 'grow: ' + grown.why };
  S.setWorking(st, grown.capsule);
  S.skipBud(st, settings, 'ready');
  const opened = S.openBud(st, sv, settings, Date.now());
  if (!opened.ok) return { ok: false, why: 'open: ' + opened.msg };
  const asked = S.carryAdd(st, sv, opened.mibi);
  Gm.save();
  return { ok: true, id: opened.mibi.id, name: opened.mibi.name, sp: opened.mibi.sp, born: opened.mibi.born, asked };
}
