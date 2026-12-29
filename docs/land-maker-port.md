# The land maker: the port, decided

Architect's decision, 2026-12-02 (rewrite-architect-5), for the lead's order of 12-02 11:32: "Start the land-maker port now, beside the save chain (it touches tools/ and baked/, not the save)". It takes up the plan's step 12 and its decision 4 (`docs/rewrite-plan-2.md` (e): "port it last, in whole numbers, as its own decision"). Read at main `11e031b`; the reference is the JS game at `f901589`, unpacked in `.scratch/refx`. No code was changed.

Changed 2026-12-02 19:0x (rewrite-architect-8) for the owner's line of 2026-12-02 18:4x, "weren't we going to move the map maker to the station? and upload ready made maps to the companion?": where the maker runs, what the Companion holds and how places reach it are in 'The Station makes, the Companion plays' below; every sentence here that set the maker against the Companion's chip is corrected.

## In short

1. **Port it**, into the rewrite's own JS, C-shaped, as one new layer `src/land/` that only the baker in `tools/` imports. **The maker runs on the Station** (owner 2026-11-13 21:3x: "the processing will happen at the station, like map generation and packaging it"). The Companion never makes land: it plays the places the Station uploads to it at the dock.
2. **The same land, byte for byte, in the reference's own numbers.** Whole numbers where the reference has whole numbers; a double kept exactly where the reference computes in doubles. The owner ruled "move to integers" on 2026-11-14 03:0x; the reference carried that out in part, the port copies the reference as it stands, and the rest of the move is owed after the join ('Whole numbers' below). His saves and the 83 replays stand on this land.
3. **The proof is the reference itself.** Every module has a checker that runs the reference's own function and the port's on the 48 seeds and compares bit for bit. The last proof is the 48 baked folders, file for file.
4. **21 jobs.** Six can start today beside each other and beside the save chain; the rest is a chain 13 deep. None touches `state/`, `store/save/`, restore, `rules/` (it reads `rules/dice.mjs`), `render/`, `ui/` or the `main` files.
5. **Not ported:** the `.mbplace` bytes, caves, the makers before generator 7 that are dead, the hand-set places, the page's package store.

## The Station makes, the Companion plays

Written 2026-12-02 19:0x (rewrite-architect-8). The owner's rulings it rests on (decisions):

- 2026-11-13 17:4x: "receive it from the dock". The handheld receives its world at the dock and never generates it.
- 2026-11-13 21:2x: the Companion carries the land in play and the next one, on 32 MB of flash ("yes. when can even make a map desk in the station").
- 2026-11-13 21:3x: "so the caddy is storage and archival. the processing will happen at the station, like map generation and packaging it".
- 2026-11-14 03:0x: "move to integers"; the ruling ends "Made regions are still stored at the Station."
- 2026-12-02 18:4x: "weren't we going to move the map maker to the station? and upload ready made maps to the companion?"

The device side of the same split is the hardware desk's (`hardware-desk/boards/devices/architecture.md` sections 2 and 3, `dock-link`, `bom-1`); the link's and the boards' figures below are copied from those pages. Nothing here has run on a board. "The land" or "a region" below is what a game plays: one seed's home region, 16 x 20 cells, each cell a place of 24 x 28 tiles.

### What changes and what does not

| | As it stood (rewrite-architect-7) | Now |
| --- | --- | --- |
| Where the maker runs | On a desk: the dev machine's baker. "The device never makes land" | **On the Station**, in Node. The dev machine's baker is the same code, run for the checks and for the rewrite's web page, where the host stands in for the Station |
| The maker's style and its proof | JS that reads like C, equal to the reference on the 48 seeds, stage by stage | The same. Nothing that landed is redone |
| What the maker's memory is set against | The P4: 256 KB internal and 32 MB of PSRAM. It fits neither | The Station's board: 1 GB. It fits (below) |
| What the Companion holds | Proposed: all 48 seeds, about 262 MB, on a card | **The land in play: one seed's region, 320 places, uploaded at the dock.** Not the 48 |
| The Companion's memory budget | 256 KB internal, the rest PSRAM (`docs/ram-plan.md`) | The same, and it counts only what the Companion plays: the places it holds, the rules, the state. The maker was never in it |
| A C port of the maker | An open decision | Not needed: the Station runs Node. The C port is the Companion's game and its reader of places |
| Jobs to shrink the maker for the P4 (its per-call arrays, its cache sizes) | Proposed | Dropped as P4 work; the cache sizes stay only as the Station's fallback (below) |

### The Station's memory

The board: a Raspberry Pi 4 Model B with 1 GB for the first prototype, and "the same board" for the product (`bom-1` S1; game repo `design/devices.md`: "the Station's hardware is the Pi 4 and will not grow"); the hardware desk's test 10 has the mark "the Station runs on a 1 GB Raspberry Pi 4". Its storage is a 32 GB microSD card, "the system and working realm" (`bom-1` S3). The maker's figures are rewrite-architect-7's measure on seed 1 at main `21b4359` (every typed array counted by the function that made it).

| What | MB | Source |
| --- | --- | --- |
| The board's memory | 1,024 | `bom-1` S1 |
| The system, the Station's face and its own logic in Node | about 300 | ESTIMATE: no figure read or measured; test 10 gives the real one |
| **The maker's arrays, as coded** | **223** | measured (architect-7) |
| of them, the levels | 139 | measured; 61 of it is two tables with one entry a tile of the world, for the earth banks |
| of them, the decor's caches and lists | 60 | measured |
| of them, the realm's record | 21 | measured; 13.6 of it is the realm's own levels cache |
| of them, the arrays made on each call (roads, features, the passes' window, bake, layout) | about 3 | measured |
| The same with the levels' small caches (`land_lv_new(rule, 1)`) | 150 | measured |
| The terrain's window and cells, the hold, the IR | not known | NOT MEASURED: not built on the day of the measure |
| The whole process while it makes a place | 296 to 377 | measured resident; an upper bound, the process also held the reference |

- **It fits, one seed at a time.** About 380 MB for the maker's process beside about 300 MB for everything else leaves about a third of the board free. The 1 GB board cannot make four seeds side by side as the dev machine does (ten there); it has no need to.
- **If the board proves short, the smallest cut first:**
  1. The levels' small caches: 73 MB less, no code to write. The switch exists and the levels' checker already proves the answers equal with it. What it costs in time is not measured.
  2. The two world-sized bank tables become a table of the bank cells in use: 61 MB less. No seed of the 48 has a bank at all.
  3. The decor's caches sized to one cell's rectangle: 58 MB to a few.
  After all three the maker's arrays are of the order of 30 MB. None of this is done before a measure on the board asks for it.
- **The time.**

| | Dev machine, one core (measured) | The Pi 4, one core (ESTIMATE) |
| --- | --- | --- |
| The realm of a seed | 0.2 to 0.3 s (the port); 0.4 s (the reference) | 2 to 4 s |
| One place, the whole chain with its sixteen fits | 0.5 s (the reference: seed 1's 320 places in 155 s, its `stats.json`); the port's landed stages run at about 0.3 s a place | about 5 s |
| One start's reach at the Probe's first tier: 25 places | 12 s | 2 to 3 minutes |
| A region: 320 places | 155 to 200 s | about half an hour |
| The 48 seeds | 2 to 3 hours | about a day; never needed on a Station |

  The Pi's column is the dev machine's times ten: an ESTIMATE from published single-core scores as I recall them (a Ryzen 7 9700X core against the Pi 4's Cortex-A72), not read today and not measured. The port's own time for the whole chain is not known until the join (rows 19 and 20). The hardware desk's page has one more figure, "Station bake 130 s" for a region in the game's own format 2; it does not say on which machine.
- **Half an hour for a region is why the Station makes the next land ahead of need** (`architecture.md` section 3: "the Station keeps one land ahead"), in the background, and why a land is made once and kept.
- **Where the made regions are stored: at the Station** (the ruling), on its card. A region is 18.5 to 21.2 MB as today's JSON files and about 5.4 to 6.2 MB packed; all 48 would be 938 MB as JSON, 3 % of the 32 GB card. The Caddy's card holds the copy it hands to the Companion (`architecture.md` section 2: the Caddy stores "lands").

### How places travel from the Station to the Companion

The Station has no dock pins: "Only the Companion's cradle has pins; the Station talks over the direct Wi-Fi link" (`architecture.md` section 8). So "the Station uploads at the dock" is two hops:

1. **The Station makes and packs the region** and keeps it on its card.
2. **Station to Caddy,** over the Caddy's own direct Wi-Fi link. The Caddy writes the file to its card under its fingerprint (SHA-256) and signs a `region.offer` for it; the Station holds no key. The hardware desk's mark: a 4.5 MB land on the Caddy within 5 s.
3. **The Companion is seated.** Four contacts, in the order UP, GND, DOWN, WAKE; 3.3 V; a UART at 3 Mbaud, 8N1, no flow-control pins; each frame COBS-coded, at most 4,096 bytes, with a CRC-32. The Companion always asks and the Caddy only answers: it fetches its letters, finds the `region.offer`, and asks for the file by its fingerprint in pieces of 64 KB, two open at a time (`file.ask`, `file.get`).
4. **The file arrives whole into PSRAM** and its SHA-256 is checked. From then a lift is safe. A lift before that loses nothing: at the next seat the transfer carries on from the first missing byte.
5. **The Companion writes it to its flash** when no transfer runs, seated or not, and answers `region.have`.
6. **The land that arrives is never the one being played.**

What a place is as bytes, and what a dock costs:

| What | Bytes | On the wire | Written to flash |
| --- | --- | --- | --- |
| One place as today's file (JSON with words and nested lists: `docs/place-format.md`) | 58,344 | no device reads it | |
| One place, packed as plain numbers | 17,040 on average; 28,969 with every key at its largest | 0.06 s | 0.2 s |
| One start's reach at the Probe's first tier: 25 places | 0.44 to 0.59 MB | 2 s | 7 s |
| The reach of every start a seed offers: 77 to 131 places | 1.5 to 2.6 MB | 5 to 9 s | 21 to 37 s |
| **A region: 320 places, packed** | **5.4 to 6.2 MB** (seed 1: 5,452,899) | **19 to 22 s** | **77 to 88 s** |
| A region in the game's own format 2, each cell deflated (the hardware desk's measure on his region 136) | 2.9 MB (6.5 MB before deflating; the largest cell 16 KB) | 10 s | 42 s |
| The seed's four other files (realm, creatures, roam, stones, as today's JSON) | 109,899 | 0.4 s | 1.6 s |

- **The packed sizes are an estimate, not a format.** 17,040 bytes is rewrite-architect-7's own packing of seed 1's keys; the other seeds are scaled from their JSON by seed 1's ratio (measured today over the 48 seeds: every seed has 320 places and offers 5 or 6 starts). The largest keys of a packed place: ground 3,787, decals 3,539, terrain 782, rim steps 782, ten grid arrays of 674 each, props 438, top 290.
- **The wire's and the flash's rates are the hardware desk's estimates** (`dock-link` 5.2): about 285 KB a second over the pins at 3 Mbaud, about 70 KB a second into littlefs. Its test 4 passes at 200 KB a second, where a packed region takes 27 to 31 s. Neither has run on a board.
- **The format is decided (2026-12-03, rewrite-architect-12): `docs/place-format-3.md`.** A place is 14,619 bytes on average as a flat record (measured over the 48 seeds, in place of the 17,040 estimated above), a region's 320 places are 4.56 to 4.81 MB plain and 0.99 to 1.23 MB with each place deflated, and the walk grid and its fits travel ready made. The rest of this point is what stood before that decision. No device reads today's files, and the packed estimate is over the hardware desk's line of 4 MB a region ("two regions plus land art in the 16 MB file space"), while its own deflated format is under it. The format job decides: each cell deflated (what inflating costs on the P4 is not measured), and whether the walk grid and its sixteen fits travel ready made (40 % of a packed place) or are laid by the Companion. I recommend ready made: "upload ready made maps" is the owner's line, and the layout is the maker's code. An arriving file may be up to 6 MB of PSRAM by the hardware desk's plan; the largest packed regions pass that, one more reason to deflate.

### What the Companion holds, and where

- **Which places: the whole region of the seed in play,** 320 places and the seed's four other files. Not the 48 seeds, and not a part of the region. The game's own rules read the whole region: the start map shows all 320 cells, the realm's wild Loikas move across it by the day, a set-out warms the stones of the places in reach, and the state keeps a record for each of the 320 places. An expedition alone would need far less (the Probe's first tier reaches two cells each way from the start, 25 places; its second tier four cells, at most 81), but the start is chosen on the Companion among the 5 or 6 the seed offers, after the lift, and the rules for a realm that is only partly aboard do not exist. They would be new rules; none is proposed.
- **Which seeds at once: one,** the game's own. A new game draws its seed from the 48 today on the page itself (`src/main.mjs:337`); on the kit the Station draws it, since the land must be made before the Companion can hold it. "The next" land of the 21:2x ruling has no rule yet: this version plays one region a seed (`docs/rewrite-plan-2.md` (e), owner item 3).
- **Where: its flash.** The shortlist's board A has 32 MB of NOR flash; the first 16 MB hold two copies of the program and the radio's image, the 16 MB above are files (littlefs). One region is 2.9 to 6.2 MB of those. Board A also has a card slot, the reserve; the product board keeps an empty SD NAND footprint (the 21:2x ruling).
- **In memory while he plays:** the place he is in and its eight neighbours read from flash into PSRAM, about 150 KB, and the 1,000 bytes a place of state that `docs/ram-plan.md` already counts. Nothing of it is internal memory.
- **The seed's map file** (added 2026-12-02, rewrite-architect-9): `map.bin`, about 465 KB, a fifth "other file" of the region. A stage of the baker makes it from the place files, after the places and beside the stones (`docs/map.md`).

### A place the Companion does not hold

It cannot make one. The rules already answer, with the reference's own words; none is new:

- **Inside the region held, it cannot happen:** every cell that has a place is aboard.
- **Past the Probe's reach:** "The Probe's reach ends here · the Probe upgrade goes further" (`MSG_RANGE`).
- **At the region's border:** the side is closed by its baked code ("More land · opens as you explore", or the coast's "Wide water · no way across").
- **A place missing all the same,** or no land aboard at all: "This land is not on the Companion yet" (`MSG_NOT_ABOARD`), at the set-out, the step on the reach view and the entry to a place (`src/rules/expedition.mjs`, `src/rules/map.mjs`). He goes on with what is aboard; the land comes at the next dock.
- **A land half arrived is never played:** the file counts only when its SHA-256 matches.
- The web page's wait ("The Probe is reading the land") and its failure screen belong to the page's fetch. They are not on the device, where the region is whole in flash before play.

### Not verified

- Every figure of the Pi 4 but its 1 GB and its card: the memory the system and the Station's own program take, the time of a place or a region, that the port gives the same land on its ARM chip.
- The dock's 285 KB a second and the flash's 70 KB a second (the hardware desk's estimates), and the Wi-Fi mark of 4.5 MB in 5 s.
- The packed sizes (an estimate from seed 1) and the deflated region (measured by the hardware desk on the game's format 2, which is not the rewrite's file).
- The memory of the stages not built on the day of the measure (terrain, hold, IR), and the port's time for the whole chain.
- What inflating a cell costs on the P4.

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
| The C port | The maker stays 8,800 lines in the style the plan dropped | One style. The Station runs the port as it is, in Node (the Station's logic is Node: game repo `design/devices.md`); a C translation is not needed for it and stays possible, with the same checkers |
| Equal to the reference | By construction | By proof, on every layer, for the 48 seeds |
| Cost | Nothing now | 22 jobs; my estimate is 15,000 to 20,000 lines in 60 to 80 files (not measured: closures become records and named functions) |
| Risk | The pin rots | Order: Map and Set iteration, sort ties, the heap's pops on equal keys, the order of additions. Each is caught by a checker at the function where it happens |

**B is decided.** The owner asked for "a proper JS rewrite ... clean codebase, so we can then port to C"; with A the largest and densest part of the game is left outside it. The work suits the queue: each job has an exact oracle, so nothing is judged by eye. And it runs beside the save chain, on files nothing else opens.

## Whole numbers: the ruling, and what the port keeps until the join

- **The ruling** (decisions 2026-11-14 03:0x). OWNER: "move to integers". RULING: "the current map maker moves to whole-number (integer) maths now; same seed = same land on every device; existing test worlds may change once (no outside players yet). Made regions are still stored at the Station."
- **Where the reference stands.** At `f901589` the move is done in part. Whole: the hash and the stream, the core's Q16 noise, the trails, the features, the levels' rasters, the bake, the layout and its fits. Still doubles: the realm's fields (OpenSimplex2), the fill, the flow, the blends and quantiles, the erosion and the ranges, a tile's fields (singles made from doubles), the A* costs, and the shares and a few distances of the decor, the hold, the shore and the streams (the table in 'What was measured').
- **What the port keeps.** It copies the reference as it stands, because its proof is equality with the reference: whole where the reference is whole, the reference's doubles where it has doubles, fenced into named files. Counted at main `f7a2cd6` (a script over `src/land/`, tests left out): 90 of 129 files hold no float at all; the 39 that do are in simplex (2), realm (9), decor (9), levels (4), streams (3), region (3), ctx (2), and one each in ground, shore, reeds, num, edge, heap and roads.
- **Why not whole numbers before the join.** The realm of a seed starts from noise in doubles, thresholds on it, and an erosion with square roots. Whole-number noise gives other numbers, so other water, other levels, another realm for every seed. His saves, the 114 listed saves and the 83 replays stand on this land, and the port's checkers compare with the reference bit for bit: a port that changed the numbers would have nothing to be checked against.
- **What the ruling asked for holds today for every device that makes land.** With the maker on the Station, land is made only by a JavaScript engine: Node on the Station, the phone's engine in the free edition, the dev machine's baker. A double there is the same everywhere: `+ - * /`, `sqrt`, `floor` and compares are exact in IEEE 754, and the five calls that differ between libraries (`hypot`, `sin`, `cos`, `round`, `**`) are written out once in `land/num.mjs`. The Companion's chip, which has single precision only, no longer computes any of it. NOT VERIFIED: nobody has run the checkers on the Station's own board (an ARM chip); it is the first thing the Station's test of the maker does.
- **What is still owed.** The rest of the move: the float sites above to whole numbers. It makes a new land for every seed (the ruling allows that once), so it comes after the join, as its own job with its own land version, and after the rewrite's parity with the reference is done, since the replays play both games on the same land. When exactly is the one decision this page leaves open (`runs/rewrite-architect-8/final.md`).

## The layer

`src/land/`: the land maker. One row in the layer table:

| Layer | Holds | May import | Imported by |
| --- | --- | --- | --- |
| `land/` | Realm, region, levels, a place's terrain, decor, hold, bake and layout, as records and fixed arrays | `data/`, and the one file `rules/dice.mjs` (the realm's one hash; a second copy is refused) | `tools/` only. No other layer, `main` included |

- It is the Station's, not the Companion's, so `tools/budget-scan.mjs` leaves it out of the Companion's RAM figure and `tools/stage-web.sh` leaves it out of the page. Its own memory is set against the Station's board ('The Station makes, the Companion plays').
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

Added 2026-12-02 19:0x (rewrite-architect-8; they bind the jobs not yet started):

13. **The sizes are the Station's.** Rules 10 and 11 keep the maker's memory known and small for the Station's board, a Raspberry Pi 4 with 1 GB; nothing of `src/land/` is sized for the Companion's 256 KB or its PSRAM. The report says the bytes of each array it adds and the time of its stage on the dev machine.
14. **The report lists its floats.** Every site of the job's files that holds a double or a single (the file, the function, what the number is), and that every other number is whole. The list is what the whole-number move after the join works from ('Whole numbers' above).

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
- **The rest of the table has new briefs:** rows 5b, 13, 14, 16, 17, 18, 19 and 20 are `rewrite-land-passes-2-3`, `-terrain-2-3`, `-terrain-3-3`, `-hold-1-3`, `-hold-2-3`, `-ir-1-3`, `-join-1-3` and `-page-1-3` (rewrite-architect-8, 2026-12-02 19:0x: rewrite-architect-7's `-2` briefs with the Station's reading, rules 13 and 14, and each other's new names); each starts after the one before it. The briefs without a last `-2` or `-3` name functions and files that were built under other names.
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

## Lands other than the Meadows

A realm is a 5 x 5 grid of lands; a land is named by its slot [across, down], and the Meadows are always [2,2]. The bake tools take the slot as an argument (`--slot across,down`, or `<seed>:<across>,<down>` in a list of seeds, or `--ring1 <biome word>` for every land of that biome beside the centre: `tools/land-slot.mjs`). The Meadows are kept in the seed's own folder, as before; a land of any other slot is kept inside it, `baked/land/<version>/seeds/<seed>/lands/<across>-<down>/`, with the same files (realm, manifest, stones, roam, map and `places/`). The folder is made from the seed and the slot in one place, `land_dir()` of `tools/land-slot.mjs`. A land other than the Meadows takes the kinds of the book's row for its biome and the life seed its place areas are drawn from, and the page's four answers for it are asked after the land is mounted on the reference page (`tools/bake-page-ref.mjs`). `node tools/land-summary.mjs --lands --ring1 fells` prints one line a land and the totals. The page that answers is the land's reference, the pin with the owner-bug-161 roads (`tools/land/ref-make.sh`, which `tools/bake-all.sh` runs on the tree it is given): on the plain pin the trails, and so the start places, of six Cliffs lands differ from the port's. The 61 Cliffs lands beside the Meadows of the 48 seeds are baked into the land in force (lands-bake-ring1-1, 2); no build reads them yet.

## Not covered

- I read the outlines and the seams of `levels.mjs`, `place.mjs`, `decor.mjs` and `hold.mjs`, not every line: each brief asks its builder to say where the reference reaches across a seam this page does not name.
- The line estimate is a guess. The timings are one seed on the dev machine.
- Whether V8's `Math.hypot`, `sin` and `cos` written out give the same bits on every input was not tried; `rewrite-land-num-1` proves it on the inputs the 48 seeds make, or keeps the list of sites that differ.
- The start places, the reach and the sides of `rewrite-land-page-1` are the page's play rules, not the maker's; some are already in `rules/`. That brief is the least certain of the 22.
- The decor and the places' plans ask each other (the decor reads the plans' mask, a plan reads the decor); `rewrite-land-hold-1` keeps the reference's way of not going round and says what it is.
- The generator's edge model and its life list (generator 5's) exist in `rules/` for play as well; the land's copies are checked against the reference, and `rewrite-land-region-1` and `rewrite-land-hold-2` list what now exists twice. Which stays is decided after the join.
- `rewrite-land-join-1` is the one land job that does not run beside the save chain's running job: it edits one line of `store/baked.mjs` and moves the land version.

## The Hills and the Tallwood (lands-open-two-1, land `f901589-17`)

Two of the lands beside the Meadows are the port's own, not the reference's. In `land/biome.mjs`, after all 25 slots of a realm are drawn,
the first Marsh of the four beside the Meadows (north, east, south, west) becomes the Hills (the biome `downs`: the Untuva's home in the
book's lands table) and the first Woods becomes the Tallwood (`tallwood`). It runs after the draw so that the outer lands stay as the
reference drew them; `land_slot_biome` answers the same. The four beside the Meadows always hold Woods, Fells and Marsh, so every realm
has both. The reference copy the bake reads gets the same rule from `tools/land/ref-open-two.mjs` (run by `tools/land/ref-make.sh`);
`check-realm-1` passes against it.

- The Tallwood lays 10 scree edges (`SOFT_SCREE_N_TALLWOOD`, `land/edge.mjs`; the Meadows 2, the Cliffs 3); mud stays 2. A place drops an edge
  that has no run of matching tiles at its border. Counted on the baked land by the game's own step rules, with a grown Tuliko at his heel
  (up the scree, over the border, down to ground): 69 of the Tallwood's 79 borders with scree take him over, a median of 1 a land, least 0,
  most 5 over all 48 lands (the Cliffs 17 of 21, the Meadows 15 of 15, the Hills 9 of 9; the other 10 and 4 meet plain rock). They only add
  ways over walls that are shut.
- The Hills' open turf grows heather in drifts, made when a place of a Hills land loads (`store/heather.mjs`, called from `set_add`); the land
  maker bakes none and the baked land holds none, so nothing of it is stored or fetched. `data/heather.mjs` holds the numbers: `HEATHER_COVER`
  0.38, the share of the turf the drifts are tried for (about 29 percent is drawn). A drift is 6 to 30 clumps on a lattice 10 px across and 6
  down (odd rows 5 px over, 2 px of jitter): the art desk's signed spacing. One drift is tried in each tile's square, from the land's seed and
  the tile's place in the realm's atlas (the land maker's hash, `data/hash-pos.mjs`, which `land/decor-k.mjs` reads too): same land, same
  place, same heather on every device and visit. Where heather may stand is read from the place itself: a tile the ground picture paints turf
  all over (`data/ground-tiles.mjs`), neither steep nor beside a rim, with no prop's foot or picture on it; a clump stands only where its whole
  picture lies on such tiles, and not on the outer ring of a land's edge cell. It is made after the level, so a clump is not a decal for the
  print rule (`store/level.mjs`); the draw's own rule (`render/ground.mjs` `decal_dropped`) takes every decal off the tiles round a find and a
  strike mark, so a pod, fruit or stone is never under heather. The six signed pictures (`shrub-heather`, `-b`, `-c` and their mirrors, 12 x 9,
  foot 6, 8) are sprites of the tile pack. Heather is turf to every rule: no way, no sight line, no creature rule.
- The kinds of the two lands are the port's rows in `data/home-kinds.mjs` (`OPEN_KINDS`): the Hills the Untuva and the Loika, the Tallwood
  the Tuliko and the Loika. The book's rows also name the Lehten, the Drapet, the Hiljan and the Belatz: they are left out (no pictures;
  they would draw as Loikas). With them the Hills held 1,085 creatures against the game's limit of 1,024 (`CR_MAX`); without them no Hills
  land holds more than 651, so nothing is raised and no Loika share is cut.
- The lands' words come from `data/land-beside.mjs` (`LAND_BESIDE_KIND`, written with `LAND_BESIDE` by `tools/bake-land-beside.mjs`)
  through `state/realm.mjs` `realm_land_kind`.
- The new land version `f901589-17` holds the 48 Meadows (their edges changed), the 61 Cliffs and the 96 Hills and Tallwood lands.
- A landmark's tile that the kind's own rule puts on the window's last column or row (`hold-spawns.mjs` `place_landmark`; 5 of the 96 new lands: a Hollow Tree's site in the Tallwood, a windstep's way up in the Hills) moves one tile in: `store/mapfile.mjs` refuses a map file with a landmark outside the place's 24 x 28, and the land would not load. None of the 109 lands before had one.
- The land version `f901589-18` bakes the 48 Meadows again (kinds-go-home-1: the Untuva's share 25 in 100 with a ring of one place kept whole round each start, the Tuliko's 40 in 100); the Cliffs, the Hills and the Tallwood lands are the files of `f901589-17`, hard-linked. `land/life.mjs` reads the ring from `HOME_KIND_WHOLE` of `data/home-kinds.mjs`.
- The land version `f901589-20` bakes the 96 Hills and Tallwood lands again (kinds-go-home-3: the land's own kind lives in every place she can live in within 2 of each place a walker comes down on from the Meadows, `land/life.mjs` `arrival_ring`); the Meadows and the Cliffs lands are the files of `f901589-18`, hard-linked.
- The land version `f901589-21` holds the Watch Stone and the Great Root (lands-landmarks-3a): two landmarks the pin does not have, drawn in the
  walk and stood on a site of the decor (`land/decor-landmark.mjs`, kinds in `decor-k.mjs` `LMK`), one a land: the stone on a knoll's top in
  the Hills (raised ground, a 7 x 7 clearing of open turf, tiles from the way ups, trails, lips and the places' rings), the root in the
  Tallwood's far inside (no water, sand, trail or raised ground within 8 tiles). Each is a prop of the landmark family with the tile set's
  sprite `standing-stone-tall` (80 x 143; foot the two tiles under it, the picture centred on them) or `great-root` (250 x 250; foot the Hollow
  Tree's trunk base as drawn: three tiles wide at the bottom, five wide the row above). Rules that keep the rest of the world as it was:
  the two words take the codes 156 and 157 after every word of the pin's rules (a word's code is a salt of the hash); a site stands only where
  the pin's own decor (`decor_base_props`: the decor of the land with no landmark) has no prop in the keep-off boxes, except trees where the
  root stands: it removes (never moves) the trees inside its footprint and keep-off box (`lmk_clears`, a filter on the props after they are
  made, so the decor's own placing is unchanged); a site stands 8 tiles in from its slot's border, so no neighbour land changes; the whole
  picture lies inside its place (`above`, `below`, `side`, below). The land
  maker's landmark record is the next version's (`f901589-22`, below). The Hollow Tree's `S.hollow` list (finds near it) stays the Hollow Tree's own.
- The land version `f901589-22` gives the Watch Stone and the Great Root their record (lands-landmarks-3b): the hold (`land/hold-spawns.mjs`
  `place_landmark`) writes a landmark record, kinds `LM_STONE` and `LM_ROOT` (`landmarks-k.mjs`: words `watch-stone`, `great-root`, the one name
  each: 'Watch Stone', 'Great Root'), for the cell that holds a site, so the place file's `holdLandmark` and the map file carry the name and the
  mark; the realm's lattice does not place them (`LM_KINDS` stays 4). The Meadows and the Cliffs are the files of `f901589-21`, hard-linked.
- The land version `f901589-23` (tallwood-great-root-7) puts the Great Root in at its full height, 384 x 443, as a trunk and a crown like every tree
  (the trunk is the prop, `LMK` `pic` 384 x 226; the crown a canopy sprite `great-root-crown` of the tile set, 384 x 355, hung from the same foot). The
  site rules: the whole picture lies in ONE place (`LMK` `above`, `below`, `side`: the stone 4 from every edge; the root 10 above its foot, 4 below, 6 to the
  sides); no tree is drawn over a picture: the root's `keep` box (5 tiles each side, 9 up, 2 down) takes the pin's trees away and a site needs none of the
  pin's other props in it (the stone's box has none at all); a site is never in a cell that holds a landmark of the realm or in a cell the hold does not
  make (`cell_unfit`), so every site is named and marked; where the rings (3 tiles apart) find no fit tile the search takes every tile in order of
  distance (the next best tile), so every Tallwood land has its root and every Hills land its stone. 49 lands are new (the 48 Tallwoods and the Hills
  land 2-3 of seed 10); the other 47 Hills lands, the Meadows and the Cliffs are the files of `f901589-22`, hard-linked.
