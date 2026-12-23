# The layout fitted to the shut sides (parity D2) and the tile moved at load (D3): the decision

Architect's decision, 2026-12-02 (rewrite-architect-2), for the lead's order "the architect decides (bake per shut-sides variant, or port that fit into rules/) and writes the job". Read at commit `3fbe98c`; the reference is the JS game at `f901589`. No code was changed.

## In short

1. **D2 is baked.** The baker writes, for every place, the reference's own fit for each set of shut sides, and the rewrite picks one by a four-bit number. Nothing of the land maker is ported.
2. **D3 is ported.** It is not the land maker: it is two small rules of the reference's page (a closed way in blocks its tiles; a save standing on a tile that no longer walks is moved to the nearest that does). They go into `rules/`.
3. **Three jobs.** The bake and the lines run beside each other; the fit comes after both.
4. **What it should give:** D3 is 4 replays (bug 17, 18, 19, 37), D2 is 2 (bug 50, his 180) and the end of bug 02. Main today, after rewrite-d4-creatures-1 (`1a92b5f`): 68 of 83 whole, 11,287 of 12,533 presses.

## What the reference does

**The fit (D2).**
- `layout(key)` (`index.html:591-599`) lays a place with `layout7In(..., side => !!S.exp && !!crossReason(+key, SIDE_DIR[side], true), ...)`.
- The fit itself is the last part of the land maker's adapter, `src/gen7/adapt7.mjs:120-215`:
  - a band two tiles deep (`RING_DEPTH`) along every shut side that has a way in;
  - the ground walked from the ways in that are still open, outside that band;
  - every bush, cup, stone, material and pod slot, the first bush of a start place, the burrow and the deep stone, the slab and the strike marks are put on that ground: on their own tile, else the nearest that passes within 8 tiles, else not placed;
  - in a land of the fells (the Cliffs), a place with no bush then gets one to three by the rock (`land/layout-cliff-bushes.mjs`, docs/differences.md 'Fruit grows in the Cliffs');
  - decor within a find's gap is dropped.
- **The only thing of play that goes in is which of the four sides are shut.** `layout7`'s other arguments are the seed, the cell and the baked bytes.
- **A side is shut** (`crossReason` with `base`, `index.html:2618-2628`) when it is off the map or coast, a cliff or water side, past the Probe's range (`cheb(cell, ex.start) > ex.range`, `:1601`), or scree, a bank or mud with no mibi along that crosses it. The first two never change; the last two are fixed for one expedition.
- **When it is fitted again:** on entering a place (`freshLayout`, `index.html:562-566`), and whenever a place is first asked for.

**The lines and the load (D3).**
- `applyLines` (`index.html:2653-2665`), on entering a place and at load for the place he stands in (`:597`): each way in on a **closed** side (not a range side, not a gate) turns its tiles to rock, three deep counting the apron (two tiles of the 24 x 28 grid) across its gap (`lineCells`, `:2641-2649`), and a bush, slab, cup, stone or strike mark under such a tile is held out of the place's list.
- `landOnLoad` (`index.html:2469-2480`): once at load, a pawn on a tile that is blocked or not reached is moved to `nearestStand` (`:2461-2467`): the nearest reached, unblocked, unoccupied tile by squared distance, the first found on a tie.
- That is D3. In bug 17 the saved tile is in column 0, in a closed way in's line; the reference starts him in column 2. parity 1 looked for the move in the boot (`:8189`) and `entryPoint`; it is `landOnLoad`.
- The rewrite has neither rule: nothing in `src/` blocks a closed way in's tiles.

## What was measured

The reference's own `layout7`, run for every cell of two seeds and every set of shut sides over the sides that have a way in (scratch script, nothing written to the repo):

| | Seed 1 | Seed 64 |
| --- | --- | --- |
| Cells, and cells with a way in | 320, 299 | 320, 296 |
| Layouts run, and the time | 4,141 in 1.8 s | 4,064 in 1.8 s |
| Places where some set of shut sides changes the layout | 165 | 172 |
| Distinct fits beyond today's (most in one place) | 265 (11) | 285 (7) |
| Bytes, each distinct fit written whole as JSON | 112,177 | 120,439 |
| Fits where the list of ids changes (a find not placed) | 5 | 4 |

- **Only four keys of the grid ever differ:** `feats`, `findSlots`, `podSlots`, `strikes`. The dropped decor follows from the finds and strikes (`render/ground.mjs:15-28` already works it out from them).
- **Most fits move one set piece** (1 in 1,224 of 1,486 cases, 2 in 230, 3 or more in 28, none in 4).
- **His 180 confirms the cause.** Seed 24, cell 146: with the east side shut the reference's fit stands bush `b0` on tile 21,4; today's bake has it on 23,5. Tile 21,4 is where the reference refuses his step at press 55 and the rewrite walks.
- For scale: a seed's bake today is about 19 MB of JSON (2.4 MB gzip) and 200 s; all 48 are 938 MB (123 MB gzip).

## The three ways, and what each costs

| | A. Bake a fit for each set of shut sides | B. Port the fit into `rules/` |
| --- | --- | --- |
| Bytes | About 116 KB a seed, 5.6 MB over 48 seeds: 0.6% more | A few KB a seed: the finds, strikes and landmark as the land maker gives them, before they are placed |
| Bake time | The fits are 2 s a seed (1%). Every place file is written again, so the land is baked once more: 48 x 200 s, about 2.7 hours of one core, less with seeds side by side | The same one more bake, for the new inputs |
| Code | A reader and one number a place. No rule | `adapt7.mjs:120-215`: about 100 dense lines, which is 350 to 450 lines in the core's shape, in ten or more functions |
| C shape | Fixed tables read from the file | Six scratch grids of 672 bytes, a stack and a sorted candidate list; two floods at every entry; the reference's hash over mixed text and number parts; the order of equal scores in its sort |
| Equal to the reference | By construction: its own code makes every fit | Has to be proved (245,760 fits can be compared by machine) and kept equal |
| The plan | "The rewrite never makes land" holds | Ports the last stage of the land maker, which the plan leaves out of this programme (`docs/rewrite-plan-2.md` (a), (e) owner question 4) |

**C. A mix: bake the fit, port the page's two rules.** This is the decision.

## The decision, and why

1. **Equal by construction beats equal by proof.** The fit is 100 lines of placement with seeded draws; a port can be wrong on one tile in one place of one seed and nobody would see it. Baked, it cannot differ.
2. **It is the plan's own rule.** The device reads land; it does not make it. The fit is the land maker's code.
3. **It costs 0.6% of the land and one more bake.** There is nothing to trade.
4. **On the device it is a table lookup.** No flood and no scratch memory when he enters a place.
5. **Nothing built now is in the way later.** If the land maker is ported one day, the fit comes with it and the table goes.
6. **The lines and the load are ported, not baked.** They are rules of the page, they read the range (which a bake does not know), and they are small: six short functions of the reference, about 50 lines.

All 16 sets of shut sides are baked for the sides that have a way in, not only the nine the range alone can make: closed and gate sides add to the range's.

## What the three jobs build

**`rewrite-d2-bake-1` (tools and baked files only).**
- Each place file gets `grid.fits`: sixteen numbers (the set of shut sides as bits, N 1, S 2, W 4, E 8; 0 means the grid's own lists) and the list of distinct fits, each the four keys above.
- Each manifest row gets `sides`: for N, S, W, E, a small code for what the reference's `crossReason(cell, dir, true)` answers with every neighbour in range and no mibi along (open, each kind of closed, each kind of gate).
- The land version becomes `f901589-2`.

**`rewrite-d2-lines-1` (D3; rules and state).**
- One mask of line tiles in the level and one query for "does this tile walk", which the eleven direct reads of the blocked table in `rules/` go through (Review 2 item 12, Review 1 item 4).
- `rules/lines.mjs`: the closed ways in of the place he enters or loads in, from the manifest's `ways` (already baked) and the range; the set pieces under a line held out.
- `rules/resume.mjs`: the pawn moved off a tile that no longer walks.

**`rewrite-d2-fit-1` (D2; store, state, rules). After both.**
- The reader takes `grid.fits` into fixed tables; the level has the lists in force and one writer for them.
- One query for a place's shut sides (the manifest's `sides`, and the range of the expedition itself: Review 2 item 4), and `rules/fit.mjs` that sets the level's fit on entering a place, at load and when a place is added.
- The lists the drawing reads are the ones in force.

## What can run beside what

| Job | Files | Beside |
| --- | --- | --- |
| `rewrite-d2-bake-1` | `tools/bake-*.mjs`, `baked/`, `docs/place-format.md`, `src/data/sets.mjs` | Everything |
| `rewrite-d2-lines-1` | `state/level.mjs`, `rules/lines.mjs` (new), `rules/walk`, `creatures`, `seen`, `edge`, `night`, `sites`, `slabs`, `dock-return`, `expedition`, `resume`, `store/creatures.mjs` | The bake. Not D5, D6 or the fit |
| `rewrite-d2-fit-1` | `store/baked.mjs`, `store/level.mjs`, `state/level.mjs`, `rules/fit.mjs` (new), `rules/expedition`, `resume`, `map`, `probe`, `render/ground.mjs`, `render/map.mjs`, `main-land.mjs` | D5. Not the lines, not D6 |
| D5, the veil after a Call at an edge | `rules/seen.mjs`, `rules/call.mjs`, `rules/call-next.mjs` | The bake and the fit. Not the lines (`rules/seen.mjs`) |
| D6, the rambler and digger lines | `rules/expedition.mjs` (`cross_verdict`), `rules/edge.mjs`, `data/codes.mjs`, `data/words.mjs`, `ui/line-table.mjs` | After the fit: it reads the manifest's `sides` and shares `rules/expedition.mjs` |
| D7, small words ("Put down the fruit", a wild Loika on the bottom line) | `rules/idle*.mjs`, `rules/left.mjs`, `rules/status.mjs`, `ui/*lines*.mjs`, `data/words.mjs` | All three D2 jobs and D5. Not D6 (`data/words.mjs`, `data/codes.mjs`) |
| D7, the stones, cups, tufts, strike marks and the beat | `store/level.mjs`, `state/level.mjs`, `rules/finds`, `front`, `left`, `idle*` | After the fit: it adds kinds to the lists the fit puts in force. It is step 4's later parts, more than one job |
| D8, the wide-water word | `rules/walk.mjs` or `rules/edge.mjs` | Nothing to build until the lines have landed: play bug 37 again first; it may be gone |

The order: the bake and the lines and D7's small words together; then the fit and D5 together; then D6, D8's check and the stone family.

## Not covered

- The fit was measured on seeds 1 and 64 and one cell of seed 24, not on all 48.
- Whether any save's range differs from the bake's figure was not counted; the fit job counts it.
- Region seams (`seamSlot`) were not looked at: the first version has one region.
- The closed way in's own picture (the thicket) was not compared; the lines job looks at one still.
