// A pod the player knows by name: its species known and the pod marked seen. The old Identify did this for a price; nothing identifies now, and the face still reads `idd` for a pod's name and picture.
export const knownPod = (S, st, p) => {
  if (p && !p.idd) { p.idd = 1; p.seen = 1; p.fresh = 0; const id = S.speciesOf(p); if (!st.knownIds.includes(id)) st.knownIds.push(id); }
  return { ok: true };
};
