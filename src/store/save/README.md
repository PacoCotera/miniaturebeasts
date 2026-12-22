# store/save: the old save in, the rewrite's record out (step 8, first half)

`node tools/save-pack-test.mjs` runs everything. `node tools/convert-saves.mjs [--short] <files>` prints counts and field names of a conversion, never a value.

## Files

| File | Holds |
| --- | --- |
| `../../data/save-limits.mjs` | the fixed sizes of the record, the result codes (`SAVE_ERR_*`), the version numbers of the reference |
| `record.mjs` | `save_new()`: the save record, plain fields and fixed typed arrays (a C struct in waiting) |
| `codec.mjs`, `migrate.mjs` | the record's own bytes, and the version step of the rewrite's own save |
| `test.mjs` | the tests of the converter (the converter itself is `src/convert/`, below) |

The converter of the old save (`chain.mjs`, `convert.mjs`, `convert_map.mjs`, `convert_hold.mjs`, `scan.mjs`, `dropped.mjs`, `fixtures.mjs`, `leftout.mjs`) moved to `src/convert/` (rewrite-convert-folder-1): browser only, never ported; it may import data, state and `store/save/record.mjs`. `save_convert(old, now)` gives `{ err, record, dropped }`.

## Decisions (step 8a, 2026-12-01)

1. **The reference plays only version 10.** Its loader (`reset.mjs resetPlan`, `index.html load`) resets 7, 8 and 9 (the old bytes are copied to `<key>.pre10`, a new realm starts), keeps anything above 10 as it is and refuses what it cannot read. The converter gives the same answers as codes: 7 and 9 `SAVE_ERR_RESET`, above 10 `SAVE_ERR_NEWER`, the rest `SAVE_ERR_BROKEN`, a Station-only save `SAVE_ERR_NOWORLD`. Why: the owner's saves are all version 10, and a converter that read what the reference itself discards would carry games nobody can play there.
2. **Version 8 is read all the same,** through the reference's own pure step `migrate8` (ported as `step_8_to_10`): the plan asks for one migration function per step, and the step exists and is pure in the reference. It is tested on a synthetic save; no real save is a v8.
3. **The shape changed while `v` stayed 10** (the seen record replaced `revealed`, `visited`, `called`, `veil` and a top-level `veilPre`; the `with` slot became `carried`; a loader fills what a save lacks). Each is a step of the chain, so a save from before any of them converts: the owner's 178 and 180 are such saves, the #182 report's is not.
4. **The record is one flat struct of counts and typed arrays.** A list is `x_count` and arrays `x_<field>`; no list of objects, no dynamic keys. Text is kept only where a name is the player's own (a mibi's name, the finds' names) and is marked as the one non-C-shaped part.
5. **Whole numbers only.** A field that is not a whole number in its range is `SAVE_ERR_FIELD`, a list over its maximum `SAVE_ERR_SIZE`; nothing is rounded or cut. The one fraction in the saves, a creature's `b`, is the reference's `pct(...) / 100` and is kept as whole hundredths, checked exact.
6. **Nothing is dropped silently.** Every old field the record has no place for comes back in `dropped` with its path, how many values it held and the plan step that takes it (0: dropped on purpose by the plan's part (a)). A field in no row of `dropped.mjs` comes back with `listed: 0` and the test fails on it; the test also checks each real save's top-level fields independently.
7. **The owner's saves are never copied into this repo.** The test reads them from the handover pack (`MB_SAVES` overrides the folder) and prints no value.
8. **A mibi's `since` and the Station's part (`st`) are not carried:** the Station keeps its own part of the shared save (step 9).

## The lands that are open (format 50)

The record holds a list of the lands of the realm that are open, flat like the rest: `land_n` (how many; at least 1, at most `LANDS_MAX` = 25), and for each row `land_slot` (its place in the atlas, down * 5 + across; the Meadows are 12), `land_opened` (the world turn it opened), `land_played` (the world turn it was last played); and `land_now`, the row of the land in play. A new game has one row: slot 12, opened at turn 0. `region_gen` stays. It replaces `region_slot_x`, `region_slot_y` and `region_turn_seen`: the step of 49 to 50 makes the one row of them (the turn seen is the turn last played; the old record did not keep when the land opened, so 0). The converter writes the same one row from `regions[0]`.

## A land put away (format 51)

The record holds one land's fields at a time: the land in play. Every other open land is one text, `land_away[its row]`: the fields of `SAVE_LAND` (`../../data/save-lands.mjs`, which lists every field of the record as the realm's, the land's or crossing with him) packed by `codec_pack` with the format that wrote them. `lands.mjs` has the two parts on a record: `land_put_away(rec, grounds)` packs the land in play (and writes the places and grounds entered there on this expedition, and the turn it was last played) and `land_bring_in(rec, row, by)` unpacks a land, or the start values for one never walked. A land not walked on this expedition has its expedition's fields made new (his start is `by`, the place he came in by), and a land put away before a night has its day's fields made new. `land_set_out(rec)` is what a set-out does to the list: only the land in play is walked on the expedition. The text of a land is read whole at every load (`codec_read`): a bad one refuses the save.

A new field of the record is added to exactly one list of `save-lands.mjs` in the same commit (`data/save-lands.test.mjs` fails otherwise). A format that changes a field of the land lifts the older texts in `codec_unpack` before it reads them.

Beside every pod (the case, the crates, the returned pods waiting), every sample and every Log row sits the slot of its land (`hold_pod_atlas`, `bay_pod_atlas`, `hold_sample_atlas`, `bay_sample_atlas`, `pend_atlas`, `book_atlas`; the Meadows' 12 for every old row). A sample and a Log row keep her name's number, and a sample her kind, from the find (the land's tables are not in memory for a row of another land). A pod's id (`pod_id_spell`), its genome seed and a sample's number take the slot for a land other than the Meadows; for the Meadows they are what they always were. The two rules that write over what he carries at each load (`pods_settle_names` and the home mark in `restore-bay.mjs`) leave a row of another land alone.
