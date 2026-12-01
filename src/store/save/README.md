# store/save: the old save in, the rewrite's record out (step 8, first half)

`node src/store/save/test.mjs` runs everything. `node tools/convert-saves.mjs [--short] <files>` prints counts and field names of a conversion, never a value.

## Files

| File | Holds |
| --- | --- |
| `../../data/save-limits.mjs` | the fixed sizes of the record, the result codes (`SAVE_ERR_*`), the version numbers of the reference |
| `chain.mjs` | `chain_check` (what the reference's loader would do with the bytes) and one pure function per migration step: `step_8_to_10`, `step_fold_seen`, `step_carried`, `step_fill`; `chain_run` runs them |
| `record.mjs` | `save_new()`: the save record, plain fields and fixed typed arrays (a C struct in waiting) |
| `convert.mjs`, `convert_map.mjs` | `save_convert(old, now)` gives `{ err, record, dropped }` |
| `scan.mjs` | the account of what is dropped and the readers of whole numbers; nothing throws |
| `dropped.mjs` | one row for each old field the record has no place for: the plan step that takes it, and why |
| `fixtures.mjs`, `test.mjs` | synthetic old saves and the tests |

## Decisions (step 8a, 2026-12-01)

1. **The reference plays only version 10.** Its loader (`reset.mjs resetPlan`, `index.html load`) resets 7, 8 and 9 (the old bytes are copied to `<key>.pre10`, a new realm starts), keeps anything above 10 as it is and refuses what it cannot read. The converter gives the same answers as codes: 7 and 9 `SAVE_ERR_RESET`, above 10 `SAVE_ERR_NEWER`, the rest `SAVE_ERR_BROKEN`, a Station-only save `SAVE_ERR_NOWORLD`. Why: the owner's saves are all version 10, and a converter that read what the reference itself discards would carry games nobody can play there.
2. **Version 8 is read all the same,** through the reference's own pure step `migrate8` (ported as `step_8_to_10`): the plan asks for one migration function per step, and the step exists and is pure in the reference. It is tested on a synthetic save; no real save is a v8.
3. **The shape changed while `v` stayed 10** (the seen record replaced `revealed`, `visited`, `called`, `veil` and a top-level `veilPre`; the `with` slot became `carried`; a loader fills what a save lacks). Each is a step of the chain, so a save from before any of them converts: the owner's 178 and 180 are such saves, the #182 report's is not.
4. **The record is one flat struct of counts and typed arrays.** A list is `x_count` and arrays `x_<field>`; no list of objects, no dynamic keys. Text is kept only where a name is the player's own (a mibi's name, the finds' names) and is marked as the one non-C-shaped part.
5. **Whole numbers only.** A field that is not a whole number in its range is `SAVE_ERR_FIELD`, a list over its maximum `SAVE_ERR_SIZE`; nothing is rounded or cut. The one fraction in the saves, a creature's `b`, is the reference's `pct(...) / 100` and is kept as whole hundredths, checked exact.
6. **Nothing is dropped silently.** Every old field the record has no place for comes back in `dropped` with its path, how many values it held and the plan step that takes it (0: dropped on purpose by the plan's part (a)). A field in no row of `dropped.mjs` comes back with `listed: 0` and the test fails on it; the test also checks each real save's top-level fields independently.
7. **The owner's saves are never copied into this repo.** The test reads them from the handover pack (`MB_SAVES` overrides the folder) and prints no value.
8. **A mibi's `since` and the Station's part (`st`) are not carried:** the Station keeps its own part of the shared save (step 9).
