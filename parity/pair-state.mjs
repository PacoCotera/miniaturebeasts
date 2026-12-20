// What the pair driver (parity/pair.mjs) reads from each side to say whether a pair shows the same game: the place, the tile and the Loikas' names.
// The reference's state is read from its page (window.__mb.S); the rewrite's from window.__mbw.look(). The rewrite's page holds names as a number per Loika; the names it
// would show are made here by the rewrite's own rule (rules/loika-names.mjs) from the met list it reports, so a different name is a different rule or save, not the reader.
import { names_replay } from '../src/rules/loika-names.mjs';
import { LOIKA_NAMES, LOIKA_NAME_COUNT } from '../src/data/loika-names.mjs';
import { ID_MAX } from '../src/data/night.mjs';
import { SP_N } from '../src/data/species.mjs';
import { start_names } from './start.mjs';

// The reference's state, as plain data: the place (the cursor's cell on the start map, else the cell he is at), the tile when on foot, the phase, and the names of the
// Loikas met ({ id: name }). Runs in the reference's page.
export const REF_READ = `(() => {
  const S = window.__mb.S, ex = S.exp, p = ex && ex.patch;
  const cell = S.phase === 'place' ? S.ui.cur : ex ? ex.pos : null;
  return { phase: S.phase, seed: S.seed, cell: cell === null ? null : Number(cell), x: p ? p.x : null, y: p ? p.y : null, named: { ...(S.named || {}) }, met: (S.metIds || []).map(String) };
})()`;

// The rewrite's state, as plain data of the same shape; names are numbers here ("named" is the ids met, in the order met). The place is the cursor's cell on the start map
// (PHASE_START) and the cell he is at on the reach view and on foot (PHASE_MAP, PHASE_PLACE; src/data/expedition.mjs); no place on any other screen.
export const RW_READ = `(() => {
  const s = window.__mbw.look();
  const on_foot = s.phase === 2;
  const cell = s.phase === 0 ? s.cursor : s.phase === 1 || on_foot ? s.cell : null;
  return { phase: s.phase, seed: s.seed, cell, x: on_foot ? s.x : null, y: on_foot ? s.y : null, named_ids: s.named.map(String) };
})()`;

// The names the rewrite gives its met Loikas for `seed`, as { id: name }, or null when the repo holds no list of that seed's Loikas (parity/start.mjs holds seed 1's).
function rw_names(seed, ids) {
  const realm = { loika_rank: new Int16Array(ID_MAX), name_order: new Uint8Array(SP_N * LOIKA_NAME_COUNT) };
  try { start_names(realm, seed); } catch (e) { return null; }
  const n = { met_id: Int16Array.from(ids.map(Number)), met_n: ids.length, name_no: new Uint8Array(ID_MAX) };
  names_replay(realm, n);
  const out = {};
  for (const id of ids) out[id] = LOIKA_NAMES[n.name_no[Number(id)] - 1];
  return out;
}

// The differences between the two sides' states, as short words; [] when the pair shows the same game. `names_checked` says whether the names could be compared.
export function pair_diff(ref, rw) {
  const out = [];
  if (ref.cell !== rw.cell) out.push(`place ${ref.cell} vs ${rw.cell}`);
  else if (ref.x !== rw.x || ref.y !== rw.y) out.push(`tile ${ref.x},${ref.y} vs ${rw.x},${rw.y}`);
  const mine = rw_names(Number(ref.seed), rw.named_ids);
  if (mine === null) return { diff: out, names_checked: false };
  const ids = new Set([...Object.keys(ref.named), ...rw.named_ids]);
  for (const id of [...ids].sort((a, b) => a - b)) {
    if (ref.named[id] !== mine[id]) out.push(`name differs: the reference's ${ref.named[id] || 'none'}, the rewrite's ${mine[id] || 'none'} (Loika ${id})`);
  }
  return { diff: out, names_checked: true };
}
