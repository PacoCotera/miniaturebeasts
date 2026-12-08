# Miniature Beasts

The Miniature Beasts Companion, written in JS on LVGL so it can be ported to C. It is the game: it runs at https://miniaturebeasts.com/play. The old JS game is the reference (commit `f901589`, tag `js-final`, history below `main`; its repository `companion-lvgl` holds the rewrite's earlier name and is archived). The Station's code is in `station/`, taken from that tag and changed from there on.

## Where things are

- `docs/architecture.md`: the layers, what each owns, who may import whom, what one key press does, where the save and the packs sit. Start here.
- `docs/rewrite-plan-2.md`: the plan (what is kept, the module layout, how it is checked against the reference, where it lives).
- `docs/maintainability.md` and `docs/names.md`: how a person's ability to maintain the code is measured, and the names rule.
- `docs/differences.md`: where the rewrite differs from the reference, and what is not built.
- `DECISIONS`: why it is so.
- `src/`: the game, by layer (`data`, `state`, `rules`, `store`, `convert`, `lvgl`, `render`, `ui`, `input`, `sound`, `platform`, `land`; `main*.mjs` in the folder itself).
- `tools/`: the checks, the bakers and the deploy script.
- `parity/`: the replay checks against the reference game, and the stills made beside it.
- `baked/`: what the bakers made: the art packs (`baked/pack/`, made from `assets/`, see `docs/assets.md`) and the land of each seed (`baked/land/`).
- `spike/`: LVGL 9.6.0 compiled to WebAssembly and driven from JS at 450 x 600, with the same screen in C for comparison. Start at `spike/README.md`.
- `vendor/lvgl/`: LVGL v9.6.0, unmodified (see its `PROVENANCE.md`).

## Running it

- The page: `node parity/serve.mjs . 8766`, then open `http://localhost:8766/src/index.html`. The arrows walk and the check button confirms.
- The unit tests: `tools/unit-all.sh` (every `*.test.mjs` of `src/` and `tools/`).
- The replays: `node parity/run-all.mjs` plays every tracked replay of `parity/replays/` through its checker and prints a line each; `node parity/check-core.mjs <baked place json> <replay.json>` plays one on the rewrite's core and compares every press with what the reference did. `parity/rerun-all-12.sh <out dir>` plays again the replays the reference has recorded under `.scratch/parity12/` (made by `parity/ref-unpack.sh` and `parity/record-ref.mjs`), after `tools/worktree-ready.sh <worktree>` has linked them in a new worktree.
- All the checks at once: `tools/check-all.sh`, below. The gate on a pull request is three checks, `build` (`tools/ci-build.sh`), `guard` and `browser` (`tools/browser-smoke.mjs`: the page played at 390x844 and 522x800); a change goes in as a branch and a pull request that merges when the three are green.
- Deploy to /play, one command from the dev machine: `tools/deploy.sh` (stages the page, copies it to the web host, installs the route, points `current` at it, and prints the live `build.json`).

How the work runs is set in the internal repo, `rewrite-ways`.

## The checks

`tools/check-all.sh` runs imports, structure, browser reads, sizes, maintainability, budget, rules-without-tests, the art packs (`tools/art-pack.mjs --check`: each pack in `baked/pack/` is what its sources make, byte for byte), the asset manifests (`tools/check-assets.mjs`: every pack entry has one row in `assets/<pack>/manifest.json` with the directory's kind and size and a name that fits the grammar; floor `tools/assets-floor.json` only falls; how to add a row: `docs/assets.md`) and the tracked replays (about 11 s) and ends with `check-all: ok` or the names of the checks that failed; its exit code is 1 only when a check's own ratchet failed. At most two runs go at once on the host (`tools/check-lock.sh`: a flock on `/tmp/mb-check-all.slot.1` or `.2`, held for the whole run; the kernel drops it when the run ends or dies, even by SIGKILL): a third prints `check-all: waiting for a free slot (2 runs are going)`, waits, prints `check-all: slot taken` when it goes, and gives up after 90 minutes. `CHECK_ALL_NO_LOCK=1 tools/check-all.sh` skips the lock, for a human at a terminal debugging one row. `sh tools/check-lock-test.sh` tests the lock. The size and maintainability rows count `src/` and `tools/` as two folders, each with its own floor (`tools/sizes-floor.json`, `tools/maint-floor.json`), and gate the sum: a file moved between them never lowers a count. Sizes and the RAM budget (`tools/budget-floor.json`: the total and the rows planned into the ESP32-P4's internal memory, 256 KB for the game, `docs/ram-plan.md`) are kept numbers: a check fails only above its floor or on an offender not on the list, and prints the new ones first. The maintainability row (`tools/check-maint.mjs`, floor `tools/maint-floor.json`, read through the one parser `tools/src-parse.mjs`) fails on a new unit over 30 code lines or over cognitive complexity 15, and when a layer's size or McCabe score (1 to 5, the SIG bands) falls. The structure row (`tools/check-structure.mjs`, floor `tools/structure-floor.json`) fails on an import cycle, on a file newly read by more than 50 others, when a layer's fan-in score falls, and when duplicated lines (`tools/dup-count.mjs`) rise above the floor. A job that cuts an offender lowers the floor in its commit (`node tools/check-sizes.mjs --write-floor`, `node tools/check-maint.mjs --write-floor`, `node tools/check-structure.mjs --write-floor`, `node tools/budget.mjs --write-floor`); neither raises it, except `budget.mjs --write-floor --raise "<why>"`, which the lead decides.

The pre-push hook (`tools/hooks/pre-push`) guards `git push origin HEAD:main`: the commit must be the checked-out one with a clean tree, on top of the current origin/main (else `pre-push: rebase onto origin/main first`), and `tools/check-all.sh` must exit 0 on that tree; otherwise the push is refused and the failing rows' last lines are printed. It adds one check-all run (about 4 minutes) to a push to main. It is on through `git config core.hooksPath tools/hooks`, which `tools/worktree-ready.sh` runs; the setting is in the repo's shared config, so every worktree of the repo has it (an existing clone: run that one command once). `git push --no-verify` is git's own switch to skip it, for a human; a job never uses it. Every tool that writes a floor (`--write-floor` of check-sizes, check-maint, check-structure and budget; `--write` of check-creatures and check-teach, through ratchet-counts) first runs `require_rebased` of `tools/rebased-tree.mjs`: HEAD on top of origin/main and no change outside the floor file, else it refuses with `rebase onto origin/main, then run it again`; commit the code change after the rebase, then write the floor.

CI: a change that touches no path of tools/gate-paths.txt (a note, a doc) runs only the lean check; the table is the one list of what runs the full gate.
