// The one version step of the rewrite's own save: a record of format 2 (before the crate whole) brought to format 3 (the crate whole).
// Format 2 kept no id, genome seed, species or place for a pod, no id for a sample, and nothing of a crate's day, world turn, species met
// or events. Each field a format 3 record has and format 2 lacks starts at the record's start value (the reader has filled them), so what
// this step does is give the pods and samples that exist their identity:
//  - her night pod (a Loika's id on it) is `n<her id>`, the id the reference gave it; her name's number is made when the record is taken up
// (it needs the seed's names);
//  - any other pod's origin was not kept (which slab, which place): it takes the next count of the realm as a pod laid back on the ground
// (`b<n>`), counted from next_id;
//  - a crate's world turn was not kept: it is the record's turn;
//  - a pod's genome seed and a sample's id are left unset: the game fills them when it takes the record up (rules/pods.mjs pods_settle),
// which is where the hash lives, as the reference does for a crate sealed without one. Pure: it reads no clock.
import { POD_MAX, WORLD_POD_MAX, IDK_NIGHT, IDK_LAID, IDK_RETURNED } from '../../data/hold.mjs';
import { NO_LOIKA, ID_MAX } from '../../data/night.mjs';
import { HAB_N, HAB_SLEEP, GOT_COAT, GOT_FACE, GOT_PLACE } from '../../data/habit.mjs';
import { BAY } from '../../data/cargo.mjs';
import { MSG_HAB_TELL, MSG_HAB_BEAT } from '../../data/codes.mjs';
import { migrate_45_to_46 } from './migrate-46.mjs';
import { migrate_47_to_48 } from './migrate-48.mjs';
import { MAP_CELLS, FOUND_MAX, SAVE_OK, SAVE_ERR_FIELD, SAVE_ERR_SIZE } from '../../data/save-limits.mjs';
import { ONCE_KEY, ONCE_FRUIT, ONCE_MET } from '../../data/once.mjs';
import { TILE_FRUIT } from '../../data/probe-tiles.mjs';
import { day_part, gone_key } from '../../state/night.mjs';
import { SLOT_N, CR_MAX } from '../../data/creatures.mjs';
import { DAY_PART_N } from '../../data/day.mjs';
import { save_new } from './record.mjs';
const ID_NUMBER_MAX = 65535;   // idb is a 16-bit number
const GOT_ALL = GOT_COAT | GOT_FACE | GOT_PLACE;
// The id of a pod that is hers (loika is her id) or none of hers: [kind, first number, second number, name number] into out.
function migrate_ident(rec, loika, out) {
  if (loika !== NO_LOIKA) {
    out[0] = IDK_NIGHT;
    out[1] = loika;
    out[2] = 0;
    // her name's number is the game's to say (it needs the seed's names): rules/pods.mjs pods_settle makes it when the record is taken up
    out[3] = 0;
    return;
  }
  out[0] = IDK_LAID;
  out[1] = 0;
  out[2] = rec.next_id < ID_NUMBER_MAX ? rec.next_id : ID_NUMBER_MAX;
  out[3] = 0;
  rec.next_id += 1;
}

const ident = new Int32Array(4);
// The ident of a pod made from its Loika, into row `at` of the four lists a kind of pod keeps it in (kind, first, second, name).
function ident_put(rec, loika, ids, at) {
  migrate_ident(rec, loika, ident);
  ids.kind[at] = ident[0];
  ids.first[at] = ident[1];
  ids.second[at] = ident[2];
  ids.name[at] = ident[3];
}

// Format 2 to 3, in place.
function migrate_2_to_3(rec) {
  const hold_ids = { kind: rec.hold_pod_idk, first: rec.hold_pod_ida, second: rec.hold_pod_idb, name: rec.hold_pod_name };
  const bay_ids = { kind: rec.bay_pod_idk, first: rec.bay_pod_ida, second: rec.bay_pod_idb, name: rec.bay_pod_name };
  const place_ids = { kind: rec.pl_pod_idk, first: rec.pl_pod_ida, second: rec.pl_pod_idb, name: rec.pl_pod_name };
  for (let i = 0; i < rec.hold_pod_n; i++) ident_put(rec, rec.hold_pod_loika[i], hold_ids, i);
  // the turn a crate was sealed in was not kept: the realm's turn now is the nearest it can say
  for (let crate = 0; crate < rec.bay_n; crate++) rec.bay_turn[crate] = rec.turn;
  for (let crate = 0; crate < BAY; crate++) {
    for (let i = 0; i < rec.bay_pod_n[crate]; i++) ident_put(rec, rec.bay_pod_loika[crate * POD_MAX + i], bay_ids, crate * POD_MAX + i);
  }
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    for (let i = 0; i < rec.pl_pod_n[cell]; i++) {
      ident_put(rec, rec.pl_pod_loika[cell * WORLD_POD_MAX + i], place_ids, cell * WORLD_POD_MAX + i);
    }
  }
  rec.format = 3;
}

// Format 3 to 4 (the dock): a record of format 3 never docked. Everything the dock keeps is at its start value in it (the reader has filled
// it): not seated, no dock taken, the mibis' growing times and
// arrival times unknown, no refusal kept, no trip waiting. The Probe's tier, Shield and numbers, the mibis' ids, kinds, births, bonds and
// names, the carried set and the kinds known were in format 3 already.
function migrate_3_to_4(rec) {
  rec.format = 4;
}

// Format 4 to 5: a pod keeps the part of day and the place's ground word it was taken in. A record of format 4 kept neither: the part stays
// GOT_NONE (the reader has filled it) and the place's ground is the one
// the pod's shell came from (the case's own line says the same), so the adapter has a word to give for it.
function migrate_4_to_5(rec) {
  for (let i = 0; i < rec.hold_pod_n; i++) rec.hold_pod_land[i] = rec.hold_pod_ground[i];
  for (let crate = 0; crate < BAY; crate++) {
    for (let i = 0; i < rec.bay_pod_n[crate]; i++) rec.bay_pod_land[crate * POD_MAX + i] = rec.bay_pod_ground[crate * POD_MAX + i];
  }
  rec.format = 5;
}

// Format 5 to 6: a place's creatures keep their state, timer, hiding, facing and bolt, and a place is kept as made from a save's list. A
// record of format 5 kept none of them: the reader has filled them with the start values (idle, timer 0, not hiding, not gone, no place
// made from a list), which is what a game of format 5 had, so nothing changes but the version.
function migrate_5_to_6(rec) {
  rec.format = 6;
}

// Format 6 to 7 (the weather): a record of format 6 kept no band, bank, marked cell or anchor (the reader has filled them at their start
// values: none, none, none, -1), so nothing changes but the version.
function migrate_6_to_7(rec) {
  rec.format = 7;
}

// Format 7 to 8 (fruit on the ground): a record of format 7 kept no next fruit id for a place (the reader has filled them with 0), so the
// place goes on after its largest fruit id (state/restore-fruit.mjs): nothing changes but the version.
function migrate_7_to_8(rec) {
  rec.format = 8;
}

// Format 8 to 9 (the stone family's ground): a record of format 8 kept no state of a stone, a cup or a strike mark, no fresh mark, no tuft
// and no warm stone (the reader has filled them with none), which is what a
// game of format 8 had, so nothing changes but the version.
function migrate_8_to_9(rec) {
  rec.format = 9;
}

// Format 9 to 10 (buried pods): a record of format 9 kept no hidden or buried pod; the pods a returned mibi left (`r` ids) were buried in
// the reference, so they are buried again, in sight as they lay (never
// hidden: the Call that finds them may already have been made).
function migrate_9_to_10(rec) {
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    for (let i = 0; i < rec.pl_pod_n[cell]; i++) {
      const at = cell * WORLD_POD_MAX + i;
      if (rec.pl_pod_idk[at] === IDK_RETURNED) rec.pl_pod_bur[at] = 1;
    }
  }
  for (let i = 0; i < rec.hold_pod_n; i++) if (rec.hold_pod_idk[i] === IDK_RETURNED) rec.hold_pod_bur[i] = 1;
  rec.format = 10;
}

// Format 10 to 11 (the turn's order of marked cells): a record of format 10 kept no list of the cells the day kept apart from the
// expedition's (the reader has filled it with none), so its marked cells are
// visited in rising cell order at the next turn, as the reference does when nothing was kept. Nothing changes but the version.
function migrate_10_to_11(rec) {
  rec.format = 11;
}

// Format 11 to 12 (the strikes): a record of format 11 kept no waiting strike, no hit and no struck stone (the reader has filled them with
// their start values), which is what a game with no strike had, so nothing changes but the version.
function migrate_11_to_12(rec) {
  rec.format = 12;
}

// Format 12 to 13 (the dark Probe): a record of format 12 kept no dark flag, no cost and no skull (the reader has filled them
// with their start values). A Probe it holds with no plates left on an expedition goes
// dark as the game opens (rules/resume.mjs dark_open), as the reference does. A format 12 record kept one warned strike as six scalars
// (migrate_lift took them out of the text); the list of warned strikes holds it as its first row.
function migrate_12_to_13(rec, old) {
  if (old.sk_ps_on === 1) {
    rec.sk_ps_count = 1;
    rec.sk_ps_cell[0] = old.sk_ps_cell;
    rec.sk_ps_x[0] = old.sk_ps_x;
    rec.sk_ps_y[0] = old.sk_ps_y;
    rec.sk_ps_at[0] = old.sk_ps_at;
    rec.sk_ps_peak[0] = old.sk_ps_peak;
  }
  rec.format = 13;
}

// Format 13 to 14 (habits that play): a record of format 13 kept no habit that plays, no day's sleep record and nothing learnt on a sleep
// card (the reader has filled them with their start values), which is what
// a game with no habit had. Nothing changes but the version.
function migrate_13_to_14(rec) {
  rec.format = 14;
}

// Format 14 to 15 (her ease): a record of format 14 kept no ease, no quiet count and no stay (the reader has filled them with their start
// values: every Loika at ease), which is what a game with no ease had.
// A Loika it holds gone had her bolt kept as a flag only: it ends as the converter's own check of a save's bolt said, by the record's clock
// (a day's bolt at the next part of day, a night's at the next night).
function migrate_14_to_15(rec) {
  const key = gone_key(day_part(rec.day_spent), rec.exp_nights);
  for (let i = 0; i < rec.pl_cr_gone.length; i++) if (rec.pl_cr_gone[i] !== 0) rec.pl_cr_gone_key[i] = key;
  for (let i = 0; i < rec.lc_gone.length; i++) if (rec.lc_gone[i] !== 0) rec.lc_gone_key[i] = key;
  rec.format = 15;
}

// Format 15 to 16 (the once-flags as codes, the Calls and the places entered). A text of format 15 holds `found` as the reference's own
// keys, the fruit sign as `play_told_fruit` and the places entered on this expedition as a list: the codec lifts those out of the text
// (migrate_lift), because the record's `found` now holds something else, and this step makes the new fields of them. A key no code names
// is dropped: only the converter ever wrote one, and the reference writes none. The fruit sign is `fruithelp` and the Probe tile it
// shows, as the reference's fxSign spends them. A format-15 record never had the Calls made in a place nor the places of the last
// expedition (pl_calls and pl_last_in stay 0), so the lead after a Call and a warm stone's place start again from the next Call and walk.
// play_habits, rep_habits, sk_lost_i and sk_lost_press are not in the record any more: nothing read them, and the codec never reads
// a field the record does not name.
function migrate_15_to_16(rec, old) {
  const spend = (code) => {
    if (code > 0 && !rec.found.subarray(0, rec.found_count).includes(code)) { rec.found[rec.found_count] = code; rec.found_count += 1; }
  };
  for (const key of old.found || []) spend(ONCE_KEY.indexOf(key));
  if (old.play_told_fruit === 1) { spend(ONCE_FRUIT); spend(ONCE_MET + TILE_FRUIT); }
  for (const cell of old.entered || []) rec.pl_exp_in[cell] = 1;
  if (old.exp_no !== undefined) rec.exp_own_n = old.exp_no;
  rec.format = 16;
}

// Format 16 to 17 (the Log's rows, her met rows and her last sightings): a record of format 16 held none of them (the Log's rows and her
// met rows lay in two keys beside the save, which main.mjs lifts
// into the record once, store/save/side-lift.mjs), so the reader's start values stand: no rows, nobody met on her page, nobody seen.
function migrate_16_to_17(rec) {
  rec.format = 17;
}

// Format 17 to 18 (a creature's kind, sixteen to a place): a place held 12 creatures, creature k of cell c at c * 12 + k (its
// four haunts at (c * 12 + k) * SLOT_N), and none had a kind. It holds 16 now: every creature list of a place moves to c * 16 +
// k, the room the move leaves has the record's start values, and each creature kept is kind 0, which is what every one of them
// was (the rewrite knew the Loika alone).
const CR_PLACE_OLD = 12;
const CR_PLACE_18 = 16;
function migrate_17_to_18(rec) {
  const fresh = save_new();
  for (const key of Object.keys(fresh)) {
    if (!key.startsWith('pl_cr_') || key === 'pl_cr_n' || key === 'pl_cr_sp') continue;
    const per = key === 'pl_cr_hs' ? SLOT_N : 1;
    const list = rec[key];
    const before = list.slice(0, MAP_CELLS * CR_PLACE_OLD * per);
    list.set(fresh[key]);
    for (let cell = 0; cell < MAP_CELLS; cell++) {
      for (let k = 0; k < CR_PLACE_OLD; k++) {
        const into = (cell * CR_PLACE_18 + k) * per;
        const from = (cell * CR_PLACE_OLD + k) * per;
        for (let offset = 0; offset < per; offset++) list[into + offset] = before[from + offset];
      }
    }
  }
  rec.format = 18;
}

// Format 18 to 19 (where she keeps, a prints row's time, the day's prints read): a record of format 18 held none of them,
// so the reader's start values stand.
function migrate_18_to_19(rec) {
  rec.format = 19;
}

// Format 19 to 20 (noting a habit: what her notes gave and the keepsakes, the day's notes, the ranges noted of a play): what her sleep card
// had learnt moves to the sleep byte of her habit record; nothing was noted, so the rest starts at the reader's start values.
function migrate_19_to_20(rec, old) {
  rec.format = 20;
  if (old.sleep_got === undefined) return;
  for (let id = 0; id < old.sleep_got.length; id++) rec.night_hab_rec[id * HAB_N + HAB_SLEEP] = old.sleep_got[id];
}

// Format 20 to 21 (a creature of any kind keeps its bold, readiness, flight, fruit, wetness, visitor and edge): every creature kept is a
// Loika, whose bold is the realm's list's (the reference gives a place's creature the bold of the realm's, which is where it was made
// from); nothing else was kept, so the rest starts at the reader's start values.
function migrate_20_to_21(rec) {
  rec.format = 21;
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    for (let i = 0; i < rec.pl_cr_n[cell]; i++) {
      const at = cell * CR_MAX + i;
      for (let k = 0; k < rec.cr_count; k++) if (rec.cr_id[k] === rec.pl_cr_id[at]) rec.pl_cr_bold[at] = rec.cr_b[k];
    }
  }
}

// Format 21 to 22 (what the map keeps): nothing was kept, so no sighting has a tile, no place has a reading, a day or fruit known, and
// no tile is trodden. The record's start values say so; only the format changes.
function migrate_21_to_22(rec) {
  rec.format = 22;
}

// Format 22 to 23 (the day's record of her shake habit, night_shake, and the habit in a tell or beat line's second number): no shake is
// recorded today. A tell or beat line still waiting for the next press (a held note) is of the sleep habit, the only one that played: its
// second number was 0 and now names the habit.
function migrate_22_to_23(rec) {
  rec.format = 23;
  for (let k = 0; k < rec.held_n; k++) {
    if (rec.held_kind[k] === MSG_HAB_TELL || rec.held_kind[k] === MSG_HAB_BEAT) rec.held_b[k] = HAB_SLEEP;
  }
}

// Format 23 to 24 (the calm window: the creature a Loika drew, how her window went today): no creature has drawn another and no window has
// gone, which the record's start values say; only the format changes.
function migrate_23_to_24(rec) {
  rec.format = 24;
}

// Format 24 to 25 (the tile an old save's bolted Loika walks to): a record of format 24 kept none, so the reader's start value stands
// (-1, no target: a bolt with none keeps her where she is, as the reference's does).
function migrate_24_to_25(rec) {
  rec.format = 25;
}

// Format 25 to 26 (the card keeps its pods): a record of format 25 had the card count the pods of the crate it names in the Bay. That is
// what the field holds now; a crate the Station already took leaves none to count, as the card showed before.
function migrate_25_to_26(rec) {
  rec.rep_pods = rec.rep_sealed >= 0 ? rec.bay_pod_n[rec.rep_sealed] : 0;
  rec.format = 26;
}

// Format 26 to 27 (the map's target): the reader's start value stands, no target (-1); a record of the reference kept none either.
function migrate_26_to_27(rec) {
  rec.format = 27;
}

// Format 27 to 28 (the Loika he is finding): the reader's start value stands, none (-1); a record of 27 could only target a place.
function migrate_27_to_28(rec) {
  rec.format = 28;
}

// Format 28 to 29 (the trail he walked on the map): the reader's start value stands, none walked. A record of 28 kept no trail, so the
// turn that follows reads the day's earlier walks as none.
function migrate_28_to_29(rec) {
  rec.format = 29;
}

// Format 29 to 30 (the place her haunts lie in, and the kinds seen in each place): a record of 29 kept the haunts' tiles but not their
// place. A Loika with a haunt on her page has it where she was last seen, as the converter puts it; one never seen keeps none, and her
// haunts show on no map. No place has had a kind seen in it: the reader's start value stands.
function migrate_29_to_30(rec) {
  rec.format = 30;
  for (let id = 0; id < ID_MAX; id++) {
    let kept = 0;
    for (let part = 0; part < DAY_PART_N; part++) kept |= rec.her_keep_k[id * DAY_PART_N + part];
    if (kept !== 0) rec.keep_cell[id] = rec.seen_cell[id];
  }
}

// Format 30 to 31 (the day's record of her calm habit, night_calmed, and the calm habit as a Log row's habit): no calm habit has played
// today, the reader's start value; a Log row a record of 30 holds names sleep, shake or a plain sight, none calm.
function migrate_30_to_31(rec) {
  rec.format = 31;
}

// Format 31 to 32 (the Probe broke): a record of 31 did not say, so none is broken; a Probe that broke sets out again with all its plates.
function migrate_31_to_32(rec) {
  rec.format = 32;
}

// Format 32 to 33 (where the last turn said the storm was): the reader's start value stands, none said. A record of 32 kept no word of
// it, so the next turn tells the storm as if it were the first.
function migrate_32_to_33(rec) {
  rec.format = 33;
}

// Format 33 to 34 (room for every Loika named and for the pods waiting): the list of the ones named was 16 long and is now as long as the
// table of ids, and the list of pods waiting for their first visit was 8 and is 64.
// A record of 33 wrote at most as many as it had room for,
// and the longer lists take them as they are. A place keeps whether it was raining at his last action in it (pl_rain_on): a record of 33
// kept none, so every place starts dry and says no lull until it has been in the rain again.
function migrate_33_to_34(rec) {
  rec.format = 34;
}

// Format 34 to 35 (the far-place record): a record of 34 has no field for a place not held, so the reader's start values stand. The charge
// such a record holds for a stone of a place not held is in its piece entries (pc_*), which the game's load moves into the far-place
// record, so this step loses no old charge.
function migrate_34_to_35(rec) {
  rec.format = 35;
}

// Format 35 to 36 (the goal band's last-seen line): the tile a Loika was last seen on is kept apart from the map's mark, and the goal
// follows no Loika. A sighting's tile stands as the arrow's tile; one the map had dropped (-1) has none, and the band then names the place.
function migrate_35_to_36(rec) {
  for (let id = 0; id < rec.last_tile.length; id++) rec.last_tile[id] = rec.seen_tile[id];
  rec.format = 36;
}

// Format 36 to 37 (whether a named Loika shows the saddle): a record of 36 kept no answer, so every Loika is unknown and the first ask
// of her page reads the baked table, as the reference's page does for a save that holds no looks.
function migrate_36_to_37(rec) {
  rec.format = 37;
}

// Format 37 to 38 (the sweep's slow beat and charged stone): a record of 37 read no beat or charge, so no place has either until the
// Probe's next sweep of it reads them.
function migrate_37_to_38(rec) {
  rec.format = 38;
}

// Format 38 to 39 (her bed seen): a record of 38 kept no sighting of a Loika at her bed, so none is seen until he sees her there again; the
// bed her page already holds as a haunt she keeps at night (her_keep_k) is a row of its own.
function migrate_38_to_39(rec) {
  rec.format = 39;
}

// Format 39 to 40 (the strike marks drawn for places not held): a record of 39 kept none, because a night's strike mark was not placed
// then, and so the reader's start values stand.
function migrate_39_to_40(rec) {
  rec.format = 40;
}

// The fields of a text older than 16 that the migration reads, lifted out of the text into `old` before it is read into the record: some
// have the name of a field that now holds something else (`found`), the others are no longer in the record. Refuses what the old codec
// refused: a key that is not text, a cell off the map, a number that is not whole, a list longer than its room.
const LIFTED_15 = ['found', 'found_count', 'entered', 'entered_count', 'play_told_fruit', 'exp_no'];

// A lifted list of text or of cells: absent is fine, anything but a list is a wrong field, a longer list than its room is a wrong size.
function list_err(list, room, item_ok) {
  if (list === undefined) return SAVE_OK;
  if (!Array.isArray(list)) return SAVE_ERR_FIELD;
  if (list.length > room) return SAVE_ERR_SIZE;
  return list.every(item_ok) ? SAVE_OK : SAVE_ERR_FIELD;
}

const is_key = (k) => typeof k === 'string';
const is_cell = (cell) => Number.isInteger(cell) && cell >= 0 && cell < MAP_CELLS;

// The sleep card's learnt bits of a text older than 20 (night_sleep_got, a byte for each Loika's id) are the sleep byte of her habit
// record now (hab_rec): lifted out, to be put where they belong by the step of 19 to 20. Absent is fine (older than 14).
function lift_sleep_got(doc, old) {
  old.sleep_got = doc.night_sleep_got;
  delete doc.night_sleep_got;
  return list_err(old.sleep_got, ID_MAX, (value) => Number.isInteger(value) && value >= 0 && value <= GOT_ALL);
}

// The one warned strike of a text older than 13 (sk_ps_on, sk_ps_cell, ...: six scalars, where the record now keeps a list of them), lifted
// out for the step of 12 to 13. Absent is fine (older than 12); each is a whole number the list it goes into can hold.
const LIFTED_12 = [
  ['sk_ps_on', 0, 1], ['sk_ps_cell', 0, MAP_CELLS - 1], ['sk_ps_x', 0, 255], ['sk_ps_y', 0, 255],
  ['sk_ps_at', -(2 ** 31), 2 ** 31 - 1], ['sk_ps_peak', 0, 255],
];

function lift_warned_strike(doc, old) {
  let err = SAVE_OK;
  for (const [key, least, most] of LIFTED_12) {
    old[key] = doc[key];
    delete doc[key];
    if (old[key] !== undefined && !(Number.isInteger(old[key]) && old[key] >= least && old[key] <= most)) err = SAVE_ERR_FIELD;
  }
  return err;
}

function lift_once_flags(doc, old) {
  for (const k of LIFTED_15) { old[k] = doc[k]; delete doc[k]; }
  const errs = [list_err(old.found, FOUND_MAX, is_key), list_err(old.entered, MAP_CELLS, is_cell)];
  for (const value of [old.play_told_fruit, old.exp_no]) {
    errs.push(value === undefined || Number.isInteger(value) ? SAVE_OK : SAVE_ERR_FIELD);
  }
  return errs.find((failure) => failure !== SAVE_OK) || SAVE_OK;
}

// The one land's three numbers of a text older than 50 (region_slot_x, region_slot_y, region_turn_seen), lifted out for the step
// of 49 to 50, which makes the list of open lands of them. Each is a whole number of the old range (a slot: across and down, 0 to 4).
const LIFTED_49 = [['region_slot_x', 0, 4], ['region_slot_y', 0, 4], ['region_turn_seen', 0, 2 ** 31 - 1]];

function lift_one_land(doc, old) {
  let err = SAVE_OK;
  for (const [key, least, most] of LIFTED_49) {
    old[key] = doc[key];
    delete doc[key];
    if (old[key] !== undefined && !(Number.isInteger(old[key]) && old[key] >= least && old[key] <= most)) err = SAVE_ERR_FIELD;
  }
  return err;
}

// [the format a text must be older than, what is lifted from such a text]
const LIFTS = [[13, lift_warned_strike], [16, lift_once_flags], [20, lift_sleep_got], [50, lift_one_land]];

export function migrate_lift(doc, old) {
  for (const [newer, lift] of LIFTS) {
    const err = doc.format < newer ? lift(doc, old) : SAVE_OK;
    if (err !== SAVE_OK) return err;
  }
  return SAVE_OK;
}

// A record of format 49 held one land as three numbers; now it holds a list of open lands. The three are the list's one row. Their start
// values (slot 2 across, 2 down, turn 0) are what a new game's row holds, so a text that left them out reads the same.
function migrate_49_to_50(rec, old) {
  rec.land_n = 1;
  const down = old.region_slot_y === undefined ? 2 : old.region_slot_y;
  const across = old.region_slot_x === undefined ? 2 : old.region_slot_x;
  rec.land_slot[0] = down * 5 + across;
  rec.land_opened[0] = 0;
  rec.land_played[0] = old.region_turn_seen === undefined ? 0 : old.region_turn_seen;
  rec.land_now = 0;
  rec.format = 50;
}

// Brings a record of `format` up to the format in force, oldest step first, each named by what it adds. A row is keyed by the format its
// step ends at, never by SAVE_FORMAT, so the newest step does not run again later. `old` holds what migrate_lift took out of the text.
const STEPS = [
  [3, migrate_2_to_3],   // a format 2 record's pods get their ids
  [4, migrate_3_to_4],   // the dock's part starts at its start values
  [5, migrate_4_to_5],   // a pod's part of day starts unknown and its place is its ground
  [6, migrate_5_to_6],   // a place's creatures start idle, none hidden or gone, and no place is kept as made from a save's list
  [7, migrate_6_to_7],   // the weather starts with no band, no bank, nothing marked and no anchor
  [8, migrate_7_to_8],   // a place's next fruit id starts at 0
  [9, migrate_8_to_9],   // no stone, cup or mark has a state, no fresh mark, tuft or warm stone is kept
  [10, migrate_9_to_10],   // a returned pod is buried, none is hidden
  [11, migrate_10_to_11],   // the day keeps no marked cells apart
  [12, migrate_11_to_12],   // no strike waits, none has hit, no stone is struck
  [13, migrate_12_to_13],   // the Probe is not dark, nothing was lost, no skull lies on the map
  [14, migrate_13_to_14],   // no habit plays, none is recorded today, nothing is learnt on a sleep card
  [15, migrate_14_to_15],   // every Loika is at ease with no stay counted; a bolt kept ends by the record's clock
  [16, migrate_15_to_16],   // the once-flags are codes with the fruit sign folded in, the places entered are flags, no Calls
  [17, migrate_16_to_17],   // the Log, her met rows and her last sightings start empty (main-side.mjs lifts the two old keys once)
  [18, migrate_17_to_18],   // a place's creature lists move to sixteen a place; each creature kept is kind 0
  [19, migrate_18_to_19],   // no prints are read: nobody is read keeping any haunt, no prints row has a time, none is read today
  [20, migrate_19_to_20],   // her sleep card's learnt bits are the sleep byte of her habit record; no note is made or kept
  [21, migrate_20_to_21],   // a creature kept takes the bold of the realm's list; no creature is ready, going, fleeing, wet or visited
  [22, migrate_21_to_22],   // no sighting has a tile, no place a reading, a day or fruit known, no tile is trodden
  [23, migrate_22_to_23],   // no shake is recorded today
  [24, migrate_23_to_24],   // no Loika has drawn a visitor and no calm window has gone today
  [25, migrate_24_to_25],   // no bolted Loika of an old save's list has a target tile
  [26, migrate_25_to_26],   // the card's pods are those of the crate it names, as the card counted them
  [27, migrate_26_to_27],   // no place is the target
  [28, migrate_27_to_28],   // no Loika is the target
  [29, migrate_28_to_29],   // no trail was walked
  [30, migrate_29_to_30],   // her haunts lie where she was last seen
  [31, migrate_30_to_31],   // no calm habit has played today
  [32, migrate_31_to_32],   // no Probe is broken
  [33, migrate_32_to_33],   // the last turn said no storm
  [34, migrate_33_to_34],   // the Loikas named and the pods waiting have room for all; no place was raining at his last action
  [35, migrate_34_to_35],   // no place not held keeps a charge or filled cups of the storm
  [36, migrate_35_to_36],   // a sighting keeps its tile beside the map's mark; the goal follows no Loika
  [37, migrate_36_to_37],   // no Loika's saddle has been asked yet
  [38, migrate_37_to_38],   // no place has a beat or a charge read yet
  [39, migrate_38_to_39],   // no Loika is seen at her bed yet
  [40, migrate_39_to_40],   // no strike mark waits for a place not held
  // nothing to fill in 41 to 45 (start values): 41 idle beats, 42 his marks, 43 the last start, 44 cassettes found, 45 notes sharpened
  ...[41, 42, 43, 44, 45].map((format) => [format, (rec) => { rec.format = format; }]),
  [46, migrate_45_to_46],   // a tell line waiting from older code is dropped (its first number changed meaning)
  [47, (rec) => { rec.format = 47; }],   // her partner has no tile and does not stay in any place: she is at his heel
  [48, migrate_47_to_48],   // the tables by creature id hold every id of the realm's list; a met list's repeats are dropped
  [49, (rec) => { rec.format = 49; }],   // the met list may hold a creature of another kind than the Loika
  [50, migrate_49_to_50],   // the one land's slot and turn seen are the list of open lands: one row, the land in play
];

export function migrate_up(format, rec, old) {
  for (let i = 0; i < STEPS.length; i++) {
    if (format < STEPS[i][0]) STEPS[i][1](rec, old);
  }
}
