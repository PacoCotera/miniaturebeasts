// New world, from the menu: the map is replaced and the game is not (the reference's keepOfGame; the owner's words there: "under no
// circumstance you should delete user game data"). The new game's record starts from `fresh` (a new map on its seed); what the player
// made is copied in from the record of the game he leaves: the mibis and what he knows, the hold and the Bay's crates, the Loikas met, the
// Station's dock and what waits there, the world turn and the Probe's tier and Shield. What belongs to the old land (its places, wild
// creatures, weather, pieces, the expedition, the report) is left at the start values, and the mibis with him come home.
import { known_new, case_new, night_new, bay_new } from './record.mjs';
import { whole_case_new, whole_bay_new } from './record-whole.mjs';
import { dock_new, pending_new } from './record-dock.mjs';

const REALM_KEPT = [
  'began', 'turn', 'exp_n', 'tier', 'deep_read', 'total_actions', 'next_id', 'shield', 'dock_broken', 'probe_seen', 'carry_seen',
];
const COUNTS_KEPT = ['play_moments', 'play_pages'];
const SLEEP_KEPT = ['night_sleep', 'night_shake', 'night_calmed','night_hab_rec', 'night_noted'];
const DARK_KEPT = ['sk_dark', 'sk_dark_pods', 'sk_dark_e', 'sk_dark_d', 'sk_dark_s'];
const HOLD_BURIED = ['hold_pod_bur'];
const COME_HOME = ['carried_count', 'carried_id'];   // the mibis with him are home again
const NOTES_WAIT = ['held_n', 'held_kind', 'held_a', 'held_b', 'held_pri', 'held_age'];   // the notes that wait belong to the old land
const WALK_MET = ['exp_met_count', 'exp_met'];   // the old expedition's met species

function take(fresh, old, names) {
  for (const name of names) fresh[name] = ArrayBuffer.isView(old[name]) || Array.isArray(old[name]) ? old[name].slice() : old[name];
}

// The names of a sub-record's fields but those left out.
function fields(group, skip) {
  return Object.keys(group).filter((name) => !skip.includes(name));
}

// fresh: the new game's record (record_new); old: the record of the game he leaves. Returns fresh with the player's game in it.
export function record_keep_player(fresh, old) {
  take(fresh, old, REALM_KEPT);
  take(fresh, old, fields(known_new(), COME_HOME));
  take(fresh, old, fields(case_new(), NOTES_WAIT));
  take(fresh, old, fields(night_new(), []));
  take(fresh, old, fields(bay_new(), []));
  take(fresh, old, fields(whole_case_new(), WALK_MET));
  take(fresh, old, fields(whole_bay_new(), []));
  take(fresh, old, fields(dock_new(), []));
  take(fresh, old, fields(pending_new(), []));
  take(fresh, old, HOLD_BURIED);
  take(fresh, old, COUNTS_KEPT);
  take(fresh, old, SLEEP_KEPT);
  take(fresh, old, DARK_KEPT);
  return fresh;
}
