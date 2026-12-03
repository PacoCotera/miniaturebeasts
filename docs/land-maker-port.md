# The land maker: the port, decided

Architect's decision, 2026-12-02 (rewrite-architect-5), for the lead's order of 12-02 11:32: "Start the land-maker port now, beside the save chain (it touches tools/ and baked/, not the save)". It takes up the plan's step 12 and its decision 4 (`docs/rewrite-plan-2.md` (e): "port it last, in whole numbers, as its own decision"). Read at main `11e031b`; the reference is the JS game at `f901589`, unpacked in `.scratch/refx`. No code was changed.

## In short

1. **Port it**, into the rewrite's own JS, C-shaped, as one new layer `src/land/` that only the baker in `tools/` imports. The device still never makes land.
2. **The same land, byte for byte, in the reference's own numbers.** Whole numbers where the reference has whole numbers; a double kept exactly where the reference computes in doubles. A port "in whole numbers" throughout cannot give the same land (below), and his saves and the 83 replays stand on this land.
3. **The proof is the reference itself.** Every module has a checker that runs the reference's own function and the port's on the 48 seeds and compares bit for bit. The last proof is the 48 baked folders, file for file.
4. **21 jobs.** Six can start today beside each other and beside the save chain; the rest is a chain 13 deep. None touches `state/`, `store/save/`, restore, `rules/` (it reads `rules/dice.mjs`), `render/`, `ui/` or the `main` files.
5. **Not ported:** the `.mbplace` bytes, caves, the makers before generator 7 that are dead, the hand-set places, the page's package store.

## What the reference's land makers are

"Land makers 1 to 5" (the plan's list of retired paths), read in `prototypes/exploration/src/logic/world.mjs` and `index.html` at `f901589`:

| Maker | Where | Live? |
| --- | --- | --- |
| 7 | `src/gen7/` (25 files, 7,012 lines) with `places/src/bake/`, `places/src/dualgrid.mjs`, `core/base/` | **Live, and the only one.** `GENS = [7]`, `NEW_GEN = 7` (`logic/world.mjs:7-8`); `layout()` lays every land cell with `layout7In` and throws for a cell not aboard (`index.html:591-597`) |
| 1 | nowhere | Gone; one hint line is left on the page (`index.html:6585`) |
| 2 | `logic/world.mjs:62-592` | **Half live.** Its cell-edge model is read by generator 7 and by the page's crossing rules: `G.edge`, `edgeIndex`, `canStepIn`, `passableIn`, `sideKind`, `softGround`, `bankEdges`, `stairPos` (about 130 lines). Its place maker (`genPatch2`, `g2Bands`, `g2Stairs`, `noiseQ`) is dead on the page: `genPlace` is reached only for a cave's key (`index.html:599`). `edgeLayer` is called only by `places/src/edges.mjs`, the hand-set places' adapter |
| 2, the cave | `genCave2`, `finishLayout2` (`logic/world.mjs:563-592`, `:215`) | Live for caves only |
| 3 | inside `genLife5` (the herds' floor, `logic/world.mjs:604-607`) | Lives on in 5 |
| 4 | `treeKindAt`, `placeTrees` (`logic/world.mjs:659-690`) | Reached only on the cave branch of `layout()` |
| 5 | `genLife5` (`logic/world.mjs:629`) | **Live:** the creatures of a region, for the place's spawn areas (`gen7/hold.mjs:37`) and the page's realm list |
| 6 | nowhere | Gone; a generator 6 save is reset (`play/src/realm/reset.mjs`) |

So the port is generator 7 whole, generator 2's edge model and generator 5's `genLife5`. Caves stay out, as the plan's owner question 3 leaves them.

## What the rewrite reads today

- Places baked by the reference's own code: `tools/bake-place.mjs` imports `gen7/world7.mjs`, the format's writer and reader and `logic/world.mjs` from the unpacked tree; `tools/bake-creatures.mjs` and `parity/bake-realm.mjs` read the manifest and the realm from the reference's page in its harness.
- That import pulls 50 files, 15,166 lines, and two packages (`fastnoise-lite` 1.1.1, `flatqueue` 3.1.0). About 8,800 lines are the maker; 3,727 are the generated FlatBuffers reader and writer.
- The land of the 48 seeds is 938 MB of JSON (`docs/layout-fit.md`), made in about 200 s a seed.

## What was measured

Scratch scripts on the reference, seed 1, nothing written to the repo:

| | |
| --- | --- |
| The realm of a seed (fields, fill, flow, 25 regions, trails) | 0.4 s |
| One place, its terrain, decor, hold and bake | 0.6 to 1.0 s (2.5 s for the first) |
| The format's write, read and the layout | 3 ms |
| Heap after 16 places | 54 MB |
| A place as the reference's own bytes (`.mbplace`) | about 20 KB |
| Arrow functions, Maps and Sets, sorts in the maker | 1,482, 253, 80 |
| Functions of 450 lines or more | `windowOf` (`place.mjs:595`), `createDecor` (`decor.mjs:75`) |
| Calls C's library answers differently | `Math.hypot` 11, `Math.sin`/`Math.cos` 1 site, `Math.round` 25 |

Where the numbers are doubles and where they are whole:

| Whole numbers already | Doubles |
| --- | --- |
| The hash and the stream (`logic/world.mjs:17-36`), the core's Q16 noise (`core/base/noise.mjs`), the trails (`roads.mjs`), the features (`features.mjs`), the levels' rasters and banks (`levels.mjs`, but for the height it reads), the bake (`places/src/bake/`, `dualgrid.mjs`), the layout and its fits (`adapt7.mjs`) | The realm's fields: OpenSimplex2 in doubles (`world.mjs:22-58`), the fill, the flow, the blends and quantiles (`world.mjs`); erosion, wind and the ranges (`shape.mjs`, 7 square roots); a tile's fields, kept as single precision (`place.mjs:129-147`, `Math.fround`); the A* costs (`region.mjs:52`); shares written as decimals and a few distances (`decor.mjs`, `hold.mjs`, `places.mjs`, `shore7.mjs`, `streams.mjs`) |

## The two ways, and what each buys and costs

| | A. The baker keeps the reference | B. The maker ported into `src/land/` |
| --- | --- | --- |
| The rewrite makes a place | Only with the old repo unpacked at its pin, with its packages | By itself |
| A land change (the art director's map rules, a seed off the list, a second region, a cave) | Has no home: the reference is frozen | Has one |
| The old repo | A build dependency for good | Read only by the checkers, then by nothing |
| The C port | The maker stays 8,800 lines in the style the plan dropped | One style; a C baker for the Station side is a translation, with the same checkers |
| Equal to the reference | By construction | By proof, on every layer, for the 48 seeds |
| Cost | Nothing now | 22 jobs; my estimate is 15,000 to 20,000 lines in 60 to 80 files (not measured: closures become records and named functions) |
| Risk | The pin rots | Order: Map and Set iteration, sort ties, the heap's pops on equal keys, the order of additions. Each is caught by a checker at the function where it happens |

**B is decided.** The owner asked for "a proper JS rewrite ... clean codebase, so we can then port to C"; with A the largest and densest part of the game is left outside it. The work suits the queue: each job has an exact oracle, so nothing is judged by eye. And it runs beside the save chain, on files nothing else opens.

## Why not whole numbers throughout

- The realm of a seed starts from OpenSimplex2 in doubles, thresholds on it, and an erosion with square roots. Whole-number noise gives other numbers, so other water, other levels, another realm for every seed.
- His saves, the 114 listed saves and the 83 replays stand on this land. The reference itself reset every save when its land last changed (generator 6 to 7).
- A double is C-shaped: `+ - * /`, `sqrt`, `floor` and compares are exact in IEEE 754, so the same in C with contraction switched off (`-ffp-contract=off`). Only `hypot`, `sin`, `cos`, `round` and `**` differ between libraries; the port writes each out once, in `land/num.mjs`.
- So: **whole where the reference is whole, the reference's doubles where it has doubles, fenced into named files.** A whole-number realm is a new land (land version 2 of the game, every seed changes): it would be the owner's decision, and nothing here needs it.
- **The device never makes land,** as the plan says: a place is about a second of a desktop core in doubles and 54 MB of heap; the device's chip has no double-precision unit. The Station side or a tool bakes; the Companion reads.

## The layer

`src/land/`: the land maker. One row in the layer table:

| Layer | Holds | May import | Imported by |
| --- | --- | --- | --- |
| `land/` | Realm, region, levels, a place's terrain, decor, hold, bake and layout, as records and fixed arrays | `data/`, and the one file `rules/dice.mjs` (the realm's one hash; a second copy is refused) | `tools/` only. No other layer, `main` included |

- It is not on the device, so `tools/budget-scan.mjs` leaves it out of the RAM figure and `tools/stage-web.sh` leaves it out of the page.
- The size limits, the copied-blocks count and "every module has a test" hold for it as for `rules/`.
- Its constants are its own files (`land/*-k.mjs`), so no land job opens a file of `data/` that another job edits.
- The rule tables the art desk owns (`map-rules.json`, `pieces.json`, `set.json`, `terrain.json`, `layers.json`, `land-rule.json`, `stamps.json`) are copied once at the pin into `baked/land-rules/` with their hashes. The baker reads them and hands records in; no land module reads a file.

## Rules for every land job

1. **Equal, not better.** Copy what the reference computes, in its order. A fault found in the reference is reported, never fixed.
2. **Numbers.** Whole-number maths where the reference has it. A double only where the reference has one; `Math.fround` only where the reference has it. The order of operations is kept (`a + b + c` is `(a + b) + c`).
3. **No library maths outside `land/num.mjs`:** no `Math.hypot`, `Math.sin`, `Math.cos`, `Math.round`, `Math.pow`, `**`. `Math.sqrt`, `Math.floor`, `Math.ceil`, `Math.abs`, `Math.min`, `Math.max`, `Math.imul` and `Math.fround` are exact and allowed.
4. **Shape.** Records and fixed arrays with a count; no `Map`, `Set`, class or closure that holds state; no `sort()`: `num_sort` (stable, with a named compare), because the reference's sorts are stable and C's `qsort` is not. A callback is a named top-level function with its record, passed as two arguments. A cache has a fixed number of slots and never changes an answer.
5. **Names are numbers inside.** A kind, a side, a biome is a code; its word is in one table and is written only by the baker.
6. **Your own files.** `src/land/<module>*.mjs`, their tests, `tools/land/check-<module>.mjs`. Nobody edits `docs/land-maker-port.md` but the architect: say in your report where you left it.
7. **The checker.** `tools/land/check-<module>.mjs` calls the reference's function and yours with the same input and compares every number by its bits (`tools/land/ref.mjs`). Three seeds by default, the 48 with `--all`. Where the reference's function is not exported, unpack your own copy (`bash parity/ref-unpack.sh /tmp/<your queue id>/refx-land`, read through `LAND_REF`; never under `.scratch/`, which every worktree shares) and add `export` lines to that copy; where a function's input is made inside another function, add one tap line at its head that hands the arguments to the checker (`if (globalThis.LAND_TAP) globalThis.LAND_TAP('<name>', <arguments>)`). Nothing else; say which.
8. **Not yours:** `src/state/`, `src/store/save/`, `src/state/restore*.mjs`, `src/rules/` (but reading `dice.mjs`), `src/render/`, `src/ui/`, the `main` files, `src/data/` files that exist, `baked/land/`. The save chain runs beside you.
9. **Done means** the checker says equal on the 48 seeds, the unit tests pass, `tools/check-all.sh` is as before, and the 83 save replays are untouched (you changed nothing they read: say so, do not run them).

Added 2026-12-02 (rewrite-architect-7, from what landed; they bind the jobs not yet started, and 'As built' below lists what the landed ones owe):

10. **A record is made once.** Every array a module needs is made in its `..._new` function, which the context calls once a process. No typed array, list or object is made inside a function that runs a seed, a cell or a tile; the report says the bytes of each array of the record.
11. **A cache says its size.** Slots are a named constant in the module's `-k.mjs`; the report says slots times bytes. A cache or a table as large as the world (one entry a tile or a cell of all 25 regions) is not made: it is a table of the cells in use.
12. **`tools/check-land.sh` is not a job's proof** until the checkers share one private copy of the reference (gap 7 of `runs/rewrite-architect-7/final.md`): the proof is the job's own checker's line.

## The modules, in the order they can run

Reference paths are under `prototypes/` of the unpacked tree; `gen7/` is `exploration/src/gen7/`. "Checked at" is the reference's function the checker compares.

| # | Job | The reference | Makes | Checked at | Starts |
| --- | --- | --- | --- | --- | --- |
| 0 | `rewrite-land-frame-1` | none | The folder and its row in the checks, `tools/land/ref.mjs`, `tools/check-land.sh`, `baked/land-rules/` | its own tests | Now, alone, short |
| 1 | `rewrite-land-num-1` | `core/base/noise.mjs`, `whole.mjs`, `random.mjs`; `gen7/world.mjs:18-58`; the packages `flatqueue` and `fastnoise-lite` (seed, gradients, bounding only) | `land/num.mjs`, `noise-q.mjs`, `simplex.mjs`, `heap.mjs` | each function on a table of inputs | After 0 |
| 2 | `rewrite-land-bake-1` | `gen7/bake7.mjs`, `places/src/dualgrid.mjs`, `places/src/bake/openedges.mjs`, `relief.mjs`, `southruns.mjs`, `cliffrules.mjs`, `steps.mjs` (543 lines) | A cell's IR to its place | `bakeCell` | After 0 |
| 3 | `rewrite-land-layout-1` | `gen7/adapt7.mjs` (243), `places/src/format/read.mjs`, `baked.mjs` (the shapes only) | A place to the walk grid and its sixteen fits | `layout7` for every set of shut sides | After 0 |
| 4 | `rewrite-land-features-1` | `gen7/features.mjs` (262) | The realm's cuts and features | `planCuts`, `realmFeatures` | After 0 |
| 5 | `rewrite-land-passes-1` | `gen7/place.mjs:28-66`, `:223-377` | The terrain values, the pair rules, the six plain passes on a terrain window | each pass, on windows the reference made | After 0 |
| 5b | `rewrite-land-passes-2` | `gen7/place.mjs:378-594` | The three passes that read the seed's context: gates, pond causeways, thicket gaps | `openGates`, `pondCauseways`, `cutThicketGaps` on windows the reference made | After 5 and 12 |
| 6 | `rewrite-land-realm-1` | `gen7/world.mjs:59-172`, `gen7/shape.mjs` (112), `logic/regions.mjs` (the slots' biomes) | The fields and the raw realm | `fieldsAt`, `heightAt`, `rawRealm` | After 1 |
| 7 | `rewrite-land-roads-1` | `gen7/roads.mjs` (367) | The realm's trails | `realmRoads`, `roadGraph`, `ringDist` | After 1 and 4 |
| 8 | `rewrite-land-realm-2` | `gen7/world.mjs:173-353` | Water, land and levels closed over the realm | `buildRealm` | After 4 and 6 |
| 9 | `rewrite-land-levels-1` | `gen7/levels.mjs:1-720` | Tile-scale fields, the coast, the raster passes | `tileFields`, `qCell`, `wetCell`, each pass | After 6; beside 8 |
| 10 | `rewrite-land-levels-2` | `gen7/levels.mjs:721-1374` | A cell's levels, stair sites, earth banks, the edge probes | `levelCell`, `tileLevel`, `edgeRows`, `bankRows`, `regionBanks`, `findWayup` | After 8 and 9 |
| 11 | `rewrite-land-region-1` | `gen7/region.mjs` (445), `logic/world.mjs:40-52`, `:92-203` | The region, the realm whole | `realm7`: every key of the 25 regions | After 7, 8 and 10 |
| 12 | `rewrite-land-terrain-1` | `gen7/place.mjs:67-222`, `gen7/ground.mjs`, `shore7.mjs`, `streams.mjs` (262) | A seed's place context: fields, stairs, trails, ports, streams | `contextOf`, `stairsInfo`, `streamPieces`, `shoreValue` | After 11 |
| 13 | `rewrite-land-terrain-2` | `gen7/place.mjs:595-1058` | A cell's settled window | `windowGaps` | After 5b |
| 14 | `rewrite-land-terrain-3` | `gen7/place.mjs:1059-1192`, `gen7/sea.mjs:1-53` | The tops, a cell's terrain with its apron, the tone, the world readers, a sea cell | `cellTerrain`, `toneField`, `worldTiles`, `seaTerrain` | After 13 |
| 15 | `rewrite-land-decor-1` | `gen7/decor.mjs` (628), `gen7/reeds.mjs` | Props, decals and crowns of a window | `decorOf(seed).decorIn` | After 1, 2 and 5: it reads the world only through the five readers of the `land` record, which its checker fills with the reference's until 14 and 16 land |
| 16 | `rewrite-land-hold-1` | `gen7/landmarks.mjs`, `landmark-names.mjs`, `gen7/places.mjs` (374), `gen7/hold.mjs:267-286` | Landmarks, a place's plan and content, the ways in | `landmarksOf`, `planOf`, `contentOf`, `openingsOf` | After 14 and 15 |
| 17 | `rewrite-land-hold-2` | `gen7/hold.mjs` (the rest), `logic/world.mjs:593-658`, `logic/regions.mjs:21-45` | Finds, spawn areas, signs, strikes, soft ground | `holdOf` | After 16 |
| 18 | `rewrite-land-ir-1` | `gen7/place.mjs:1194-1255`, `gen7/sea.mjs:54-59`, `gen7/world7.mjs:49-61` | A cell's IR | `cellIR`, `seaIR`, `raisedAt` | After 17 |
| 19 | `rewrite-land-join-1` | `tools/bake-place.mjs`, `tools/bake-all.mjs` | The baker on `src/land/`; land `f901589-3` | The 48 seeds' place files | After 2, 3 and 18 |
| 20 | `rewrite-land-page-1` | `gen7/place.mjs:1256-1386`, the page's start places, reach, ways and sides | `realm.json` and `creatures.json` without the reference's page | The 48 seeds' two files | After 19 |

- **Beside each other today:** 1, 2, 3, 4, 5 (after 0, which is short).
- **The chain:** 1, 6, 8 (with 9 beside), 10, 11, 12, 5b, 13, 14, 16, 17, 18, 19, 20. Job 7 hangs off it (after 1 and 4); job 15 runs beside all of it from the second wave (after 1, 2 and 5).
- A job that cannot reach equal in two tries says where it stopped; the architect cuts the module again. Nothing lands that is "nearly equal".

## The seams

What one layer hands the next. Each is plain data, so a checker can lay the reference's own into the port and test a module before the one above it has landed.

| Seam | Record | Made by | Holds |
| --- | --- | --- | --- |
| Raw realm | `land_raw` | 6 | Nine arrays of 8,000 doubles and one of whole numbers (`E`, `Ee`, `M`, `T`, `F`, `K`, `Z`, `acc`, `down`) |
| Realm | `land_realm` | 8, then 11 | `land`, `wkind`, `ford`, `level`, `coast` (bytes a cell), `E`, `worn`, `line`, `M`, `T`, `F`, `K`, `acc`, `e0` (doubles), the cuts, then the stairs, features, destinations and trails as lists with a count |
| Region | `land_region` | 11 | The 30 keys of the reference's `G`: `land`, `ford`, `island`, `level`, `comp`, `wk`, `coast` (320 bytes each), `edge` (640), `wbody`, the gate, the starts, the crossings, the border |
| Terrain | `land_cell` in a cache of fixed slots | 14 | A cell with its apron: 26 x 30 terrain bytes, the tops, the way-ups |
| IR | `land_ir` | 18 | What `cellIR` returns: terrain, tone, props, decals, crowns, finds, ways in, spawn areas, signs, strikes, pieces, stamps, soft ground |
| Place | `land_place` | 2 | What the format's reader returns: terrain, three ground layers, decals, props, crowns, the block mask, the rim steps |
| Grid | `land_grid` | 3 | The keys of `grid` in `docs/place-format.md`, and the fits |

## What is not ported

- **The `.mbplace` bytes** (`places/src/format/`, FlatBuffers). The port makes the records the reader returns. The place file's `mbplaceSha256` and `mbplaceBytes` go with land `f901589-3`; only `store/baked.mjs:30` asks for the first. The join's proof compares every other key of every file.
- **Caves** (`genCave2`, `placeTrees`), the dead half of generator 2, the hand-set places and their bake (`places/src/bake/build.mjs`, `ldtk.mjs`, `rules.mjs`, `mirror.mjs`, `automap.mjs`, `edges.mjs`, `adapter.mjs`).
- **The page's package store, worker and wait pips** (`store/package-*.mjs`, `worker.mjs`, `logic/waitpips.mjs`), the sector's presets, the tools' diagnostic exports (`loneCauses`, `bankDebug`).
- **The haunts** (`gen7/haunts.mjs`, `haunt-walk.mjs`): the rewrite has them in `rules/haunts.mjs` and `rules/sites.mjs`.

## As built on 2026-12-02

Read at main `21b4359` by rewrite-architect-7; the measures and the reasons are in `runs/rewrite-architect-7/final.md`.

- **Landed, each equal on the 48 seeds by its own checker:** rows 0 to 11 and 15 (frame, num, bake, layout, features, passes-1, realm-1, roads, realm-2, levels-1, levels-2, region, decor): 116 modules, 18,725 lines. Row 12 (terrain-1) is running. The estimate of 15,000 to 20,000 lines for the whole port is passed with nine jobs to go; about 30,000 is the new guess.
- **The rest of the table has new briefs:** rows 5b, 13, 14, 16, 17, 18, 19 and 20 are `rewrite-land-passes-2-2`, `-terrain-2-2`, `-terrain-3-2`, `-hold-1-2`, `-hold-2-2`, `-ir-1-2`, `-join-1-2` and `-page-1-2`; each starts after the one before it. The briefs without the last `-2` name functions and files that were built under other names.
- **The names as built** (the table above keeps the reference's):

| The plan or the reference says | Built as |
| --- | --- |
| `land_raw`, `land_realm`, `land_region` (seams) | One record `W` from `land_realm7_new(rule)`, filled by `land_realm7(seed, W)`: `W.realm`, `W.regions`, `W.X.stairs`, `W.F` (features), `W.R` (trails) (`realm-whole.mjs`) |
| A cell's levels | `land_lv_new(rule, small)`, `land_lv_set(V, seed, realm, stairs, n)`, `land_level_cell`, `land_tile_level`, `land_raised`, `land_find_wayup`, `land_bank_wayups` (`levels-cell.mjs` and its parts) |
| Generator 2's edge model | `side_kind`, `soft_ground`, `bank_edges`, `can_step_in`, `edge_index`, `passable_in`, `stair_pos` (`edge.mjs`); `port_at`, `port_offset`, `edge_of_step` (`region-hash.mjs`) |
| `route` (the A* of `region.mjs`) | Not in region-1; it is terrain-1's `land_route_new(cap)`, `land_route(Rt, W, H, from, to, cost, rec, hw)` (`streams-route.mjs`) |
| The seed's place context | `land_ctx_new(rule, tone)` once a process, `land_ctx(seed, C)` once a seed (`ctx.mjs`); a later job adds its arrays by ONE line there (`land_cell_arrays(C)`, `land_plan_arrays(C)`, `land_sector_arrays(C)`) |
| The terrain window | terrain-1's `win = { t, raised, mask, W, H, gx0, gy0 }`; the passes' scratch is `land_work_make(W, H)` (`passes-work.mjs`) |
| `land_place` (seam) | `land_bake(ir, rules)` takes the IR as the reference's object, words and all; `rules_read()` is in `tools/land/rules-read.mjs` |
| `land_grid` (seam) | `land_ir_read(ir, place)`, `land_layout(place, ir, rules, o)`, `land_grid(lay)`, `land_fits` |
| The decor's `land` record | Five readers and slot arrays, filled by the checker with the reference's until rows 14 and 16 land: `land_decor_make(seed, L, R, out)` |

- **A third file comes from the reference's page:** `roam.json` (the kind of every cell edge, the gate's cell, the realm's creature list of a new game), made by `tools/bake-roam.mjs`, added by rewrite-turn-stream-1 after this page was written. No script of the bake calls it. Row 19 copies it; row 20 makes it.
- **The rewrite's rules do not make the realm's creature list:** a new game reads it from `roam.json` (`store/roam.mjs` into `state/roster.mjs`). Row 17 compares `land_life` with that file, not with a rule.
- **Reports not on main:** frame-1, features-1, realm-1, realm-2 and levels-1 wrote theirs in the internal repo (`runs/<job>/final.md` there). region-1's was never pushed; it is copied unchanged to `runs/rewrite-land-region-1/final.md` here, because five briefs read it.
- **What the landed rows owe** (rules 5, 10 and 11; none changes an answer, each is a job in the report): the layout, the place reader and the bake carry words inside (rule 5); the realm, the decor, the bake and the layout make arrays on every call (rule 10); the levels' and the decor's caches are the reference's sizes, and two of the levels' tables are as large as the world (rule 11).

## Not covered

- I read the outlines and the seams of `levels.mjs`, `place.mjs`, `decor.mjs` and `hold.mjs`, not every line: each brief asks its builder to say where the reference reaches across a seam this page does not name.
- The line estimate is a guess. The timings are one seed on the dev machine.
- Whether V8's `Math.hypot`, `sin` and `cos` written out give the same bits on every input was not tried; `rewrite-land-num-1` proves it on the inputs the 48 seeds make, or keeps the list of sites that differ.
- The start places, the reach and the sides of `rewrite-land-page-1` are the page's play rules, not the maker's; some are already in `rules/`. That brief is the least certain of the 22.
- The decor and the places' plans ask each other (the decor reads the plans' mask, a plan reads the decor); `rewrite-land-hold-1` keeps the reference's way of not going round and says what it is.
- The generator's edge model and its life list (generator 5's) exist in `rules/` for play as well; the land's copies are checked against the reference, and `rewrite-land-region-1` and `rewrite-land-hold-2` list what now exists twice. Which stays is decided after the join.
- `rewrite-land-join-1` is the one land job that does not run beside the save chain's running job: it edits one line of `store/baked.mjs` and moves the land version.
