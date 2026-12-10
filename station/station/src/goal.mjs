// The breeding goal: the one look a player tells the game he breeds for, one per kind. It is kept on the save at
// st.aim[kind].pin as { trait, look }, null until he sets one; an old save reads null.
// Setting another look replaces it. It stays set after a young lands on it, until he clears it.
// This module is the only reader and writer of the field: every screen asks goalOf.
// The game's own aim (pairing-model.mjs aimOf) lives in the same record. A goal set where the game made no aim yet
// is a record of its own, and aimOf fills in the aim around it later.

// The goal of a kind: { trait (the trait's id), look (the look's word) }, or null.
export const goalOf = (st, kind) => st.aim?.[kind]?.pin ?? null;

export function setGoal(st, kind, trait, look) {
  st.aim ??= {};
  st.aim[kind] = { ...st.aim[kind], pin: { trait, look: String(look) } };
}

export function clearGoal(st, kind) {
  if (st.aim?.[kind]) st.aim[kind].pin = null;
}
