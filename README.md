# The Companion on LVGL

A clean rewrite of the Miniature Beasts Companion in JS on LVGL, written so it can be ported to C. The JS game stays live and is the reference; this is a separate repository and plays at its own URL.

- `docs/rewrite-plan-2.md`: the plan (what is kept, the module layout, the order of steps, how it is checked against the reference, where it lives, the open questions).
- `spike/`: LVGL 9.6.0 compiled to WebAssembly and driven from JS at 450 x 600, with the same screen in C for comparison. Start at `spike/README.md`.
- `vendor/lvgl/`: LVGL v9.6.0, unmodified (see its `PROVENANCE.md`).
- `src/`: the game, by layer (`data`, `state`, `rules`, `store`, `lvgl`, `render`, `ui`, `input`, `platform`, `main`). Step 1b walks one baked place: serve the repo (`node parity/serve.mjs . 8766`) and open `/src/index.html`.
- Step 3 (set out, the map, cross a place's edge and back): the page opens on the start map; the check button sets out, then goes in; the arrows walk and an edge steps into the next place for 10 light. The three places are cells 195, 196 and 197 of seed 1. `parity/record-ref-3.mjs` records a replay on the reference and `parity/check-core-3.mjs` plays it on the rewrite's core; `parity/shoot-expedition.mjs` plays it on the page.
- `parity/`: the replay checks against the reference game (`ref-unpack.sh` unpacks the pinned commit; `record-ref.mjs` records a replay on it; `check-core.mjs`, `shoot-walk.mjs` and `tap-walk.mjs` play it on the rewrite; `shoot-ref.mjs` and `beside.py` make the stills beside each other).
- `baked/`: what the reference's baker made (step 1a) and `walk-art.json` (the palette and the pawn).
- `DECISIONS.md`: why it is so.

How the work runs is set in the internal repo, `rewrite-ways.md`.

## The checks

`tools/check-all.sh` runs imports, structure, browser reads, sizes, maintainability, budget, rules-without-tests, the art packs (`tools/art-pack.mjs --check`: each pack in `baked/pack/` is what its sources make, byte for byte) and the tracked replays (about 11 s) and ends with `check-all: ok` or the names of the checks that failed; its exit code is 1 only when a check's own ratchet failed. Sizes (`tools/sizes-floor.json`) and the RAM budget (`tools/budget-floor.json`: the total and the rows planned into the ESP32-P4's internal memory, 256 KB for the game, `docs/ram-plan.md`) are kept numbers: a check fails only above its floor or on an offender not on the list, and prints the new ones first. The maintainability row (`tools/check-maint.mjs`, floor `tools/maint-floor.json`, read through the one parser `tools/src-parse.mjs`) fails on a new unit over 30 code lines or over cognitive complexity 15, and when a layer's size or McCabe score (1 to 5, the SIG bands) falls. The structure row (`tools/check-structure.mjs`, floor `tools/structure-floor.json`) fails on an import cycle, on a file newly read by more than 50 others, when a layer's fan-in score falls, and when duplicated lines (`tools/dup-count.mjs`) rise above the floor. A job that cuts an offender lowers the floor in its commit (`node tools/check-sizes.mjs --write-floor`, `node tools/check-maint.mjs --write-floor`, `node tools/check-structure.mjs --write-floor`, `node tools/budget.mjs --write-floor`); neither raises it, except `budget.mjs --write-floor --raise "<why>"`, which the lead decides.
