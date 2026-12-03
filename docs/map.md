# The map: the file, its reader, the drawing, the save and the order

Architect's decision, 2026-12-02 19:5x Mexico City (rewrite-architect-9), read at main `a81af43`. Docs only: nothing under `src/` or `tools/` is changed by this page.

OWNER 2026-12-02 19:3x, shown the map proposal: "I like it. proceed." The ruling: map-design-1 is the map's design, built in the rewrite in its seven steps, in order. The design is `reports/map-design-1.md` in the internal repo ("the proposal" below); its section 4.5 is the seven steps. This page is the rewrite's side of steps 1 and 2 and the order of the other five.

Added 2026-12-03 (rewrite-map-layers-1), read at main `2fee7cf`: step 3L, the layers, in the table of the other steps, in the save's order and in its own section near the end. OWNER 2026-12-02 21:2x: "the layers in the map should also show mibis locations: graze, sleep, kinds, etc. once we build the layers". Docs only.

OWNER 2026-12-02 19:3x, for every rewrite brief and review: "ensure you maintain architecture, separation of concerns, correct comments, no hacks, no temporary shit, not overengineeried cyclomatic complexity. Ai slop abstractions and obfuscation. aim for a human maintainnable codebase. that was the intent of the rewrite".

## In short

1. **One new file a seed, `map.bin`**, made by a new stage of the baker (`tools/bake-map.mjs`) from the place files already baked. It holds the land's pictures at 3, 2 and 1 px a tile, the Station's survey and which places are told.
2. **Its reader is `store/mapfile.mjs`**: bytes in, one fixed record out. The renderer asks it for one place's picture at a time. Nothing larger than one place (6,048 bytes) is ever unpacked.
3. **Steps 1 and 2 add nothing to the save.** Format 15 stays. The seen tiles the save already keeps are the map. The first map step that takes a format number is step 3.
4. **The map is the rewrite's own, by the owner's ruling**, so `docs/differences.md` gets a section under "Wanted" (the text is below). The veil rules, the cells the reference's map shows and has been in, and every light cost stay equal to the reference and stay checked.
5. **Step 1 waits for nothing** in the land chain or the dock work. It must not run beside `rewrite-land-join-1-3`.

## The layers

| Layer | File | What it does | New or changed |
| --- | --- | --- | --- |
| `data/` | `data/mapfile.mjs` | The file's numbers: its magic, format, offsets and sizes. Read by the maker and by the reader, so the two cannot drift | new |
| `data/` | `data/map.mjs`, `data/map-words.mjs` | The map's sizes on the screen, the marks' table, its words by code | new |
| `land/` (the Station's) | `land/map-shrink.mjs`, `land/map-pack.mjs` | A picture reduced by whole numbers; the survey; the rows packed; the file's bytes from records | new |
| `tools/` | `tools/bake-map.mjs`, one line of `tools/bake-all.sh` | Draws each place with the game's own drawer, hands the pixels to `land/`, writes `map.bin` | new |
| `render/` | `render/placepic.mjs` | A place's picture a view-sized piece at a time: ground, props and crowns. Cut out of `render/peek.mjs`, which then calls it. The baker calls it too, so there is one drawer of a place | new, from existing code |
| `store/` | `store/mapfile.mjs` | The reader: `map.bin`'s bytes into a fixed record; one place's picture into a caller's buffer | new |
| `render/` | `render/map.mjs` | Rewritten: the land seen over told at a size, him and the flag | rewritten |
| `ui/` | `ui/map.mjs`, `ui/menu.mjs` | The map screen opened from the menu (open, which size); the "Map" row | new, changed |
| `main` | `main-load.mjs`, `main-keys.mjs`, `main.mjs` | Fetch the file with the seed's other files; send keys to the map screen; draw it | changed |

- **Imports go down as the layer table has them** (`docs/rewrite-plan-2.md` (b)). `store/` imports `data/` only. `land/` imports `data/` only. `tools/bake-map.mjs` is the one place that joins `store/` (the place reader), `render/` (the drawer) and `land/` (the shrink and the packing).
- **`rules/` does not change in steps 1 and 2.** The veil (`rules/seen.mjs`), the map's sweep and the step on the reach view (`rules/map.mjs`) stay as they are. The map reads what they write.
- **`render/` and `ui/` do not open the game's record.** They read the fields (`place[cell].seen`, `place[cell].entered`, `start_cell`) as render reads the rest of the record; `state/read-map.mjs` was deleted as one function per field (rewrite-tidy-state-1).
- **Step 2 adds** `render/cornermap.mjs` (the corner's 24 x 28 picture), changes `render/peek.mjs` (look around drawn seen over told) and `ui/screen.mjs` (the corner in the top bar).

## The map file

One file a seed, beside `realm.json`, `creatures.json`, `roam.json` and `stones.json`: `baked/land/<version>/seeds/<seed>/map.bin`. Binary, little-endian, format 1. A reader refuses any other magic or format.

| Offset | Bytes | Field |
| --- | --- | --- |
| 0 | 4 | The letters `MBMP` |
| 4 | 2 | Format: 1 |
| 6 | 1 | Places across: 16 |
| 7 | 1 | Places down: 20 |
| 8 | 1 | Tiles across a place: 24 |
| 9 | 1 | Tiles down a place: 28 |
| 10 | 1 | Survey blocks along a side of a place: 4 |
| 11 | 1 | Levels: 3 |
| 12 | 3 | Pixels a tile of each level: 3, 2, 1 |
| 15 | 1 | 0 |
| 16 | 4 | The seed |
| 20 | 4 | Bytes of the pictures |
| 24 | 320 | `told`: 1 where the Station surveyed the place. Every place a land has is told in this version; a later land may leave a part dark (proposal 2.5) |
| 344 | 320 | `flag_x`: the tile across where a flag stands if he sets out from this place (the baked `grid.spawnPt`) |
| 664 | 320 | `flag_y`: the tile down |
| 984 | 5,120 | `survey`: 16 palette numbers a place, 4 x 4 blocks of 6 x 7 tiles, row by row |
| 6,104 | 3,852 | `offset`: 3 levels x 321 numbers of 4 bytes. `offset[level * 321 + cell]` is where that place's picture starts in the pictures; entry 320 of a level is its end. A cell with no place has a picture of no bytes |
| 9,956 | the rest | The pictures |

**A picture** is one place at one level: 24 x 28 tiles at 3, 2 or 1 px a tile (72 x 84, 48 x 56, 24 x 28 pixels), one palette number a pixel in the game's 256 colours. It is stored row by row from the top. A row is either the one byte 0, "the same as the row above" (never the first row), or pairs of (run, colour) with a run of 1 to 255 whose runs add up to the row's width.

**Why rows packed this way, and not deflate.** Measured on seed 61 from the proposal's own pictures:

| Level | Raw | Rows packed | Deflated a place at a time |
| --- | --- | --- | --- |
| 3 px a tile | 1,935,360 | 273,292 | 120,561 |
| 2 px a tile | 860,160 | 131,461 | 57,536 |
| 1 px a tile | 215,040 | 49,815 | 25,619 |
| All three | 3,010,560 | 454,568 | 203,716 |

- The proposal counted on deflate (about 204 KB a land). Rows packed are about 455 KB a land: 250 KB more in flash and about 3.5 s more at the dock.
- The packed rows are read by thirty lines of whole-number code that is the same in JS and in C. Deflate needs an inflater on the Companion, and what inflating costs on the P4 is not measured (`docs/land-maker-port.md`, 'Not verified').
- Whether the region's files are deflated is `rewrite-dock-format-1`'s decision for every file of the package at once. If it deflates, it deflates this file too; the reader here does not change.
- 455 KB is 3 % of the 16 MB of file space. The hardware desk's line is 4 MB a region: the places alone pass it packed (5.4 to 6.2 MB, an estimate) and are under it deflated (2.9 MB), with or without the map.

**The pictures' numbers** are the walk view's: the palette of `baked/walk-art.json`. No packed place on seed 61 is larger than 2,466 bytes.

## Who writes it

**A new stage of the baker: `tools/bake-map.mjs`**, run by `tools/bake-all.sh` once a seed after the places are written, the way `tools/bake-stones.mjs` is. It is not inside the packer.

- **It reads place files, not the maker.** So it does not care which maker wrote them: the reference's baker today, the port after `rewrite-land-join-1-3`. The same place files give the same `map.bin`, byte for byte.
- **It is the Station's, like the rest of the baker.** On the Station it runs after a region's places are made. It carries what it reads: the tile set's three files, `baked/walk.json`, `render/placepic.mjs` with the blitter, and the two `land/` modules.
- **The packer (`rewrite-dock-pack-1`) only lists it:** the region's package gets a fifth "other file".
- **What a builder does now:** bake `map.bin` for the 48 seeds of the land version in force (`SET_LAND_VERSION`, `f901589-2` today) from the place files that are there. Step 1 does not wait for the join, the page job or the dock work.

How a place becomes its three pictures, in whole numbers:

1. **Draw the place** as the walk draws it in the day's clear light: ground layers, decals, props in their order, crowns. No fruit, stones, pods or creatures: those are state, and the marks of step 3 carry them. The drawer is `render/placepic.mjs`, a view-sized piece at a time. The baker keeps two layers apart while it counts: the ground, and the props with their crowns.
2. **Reduce by whole numbers.** A level's block is 16, 24 or 48 pixels square (3, 2, 1 px a tile). Each block takes one colour, by the first of these rules that holds:
   1. **Props win their block** (2 and 1 px a tile only): where props and crowns cover at least 25 % of the block, the commonest colour of those prop pixels.
   2. **A colour on the keep list keeps its block:** where the listed colours together cover at least the row's percent of the block, the commoner of them. One row today: the road, ford and shore sand, colours 136 and 141, at 15, 15 and 12 % for 3, 2 and 1 px.
   3. **Otherwise the commonest colour** of the block.
   A tie goes to the lowest palette number. Every test is `count * 100 >= percent * pixels`.
3. **The survey** is made from the 1 px picture: each 6 x 7 block takes its commonest colour, a tie to the lowest number.
4. **Pack and write.**

The keep list and the props' percent are data, in `baked/land-rules/map-shrink.json`, read by the baker and handed in as a record. They come from the pixel desk's work (below).

## The pixel desk's work, and what was decided from it

`pixel-map-marks-1` is done and signed (internal repo `tools/credit-runner/runs/pixel-map-marks-1/`: `final.md`, `marks/` with `manifest.json`, `override-table.json`, `shas.txt`, `work/strips.py`). The marks are on the art director's signed list by hash (checked for four of them against `mibi-art/boards/signed.jsonl`).

- **The marks** (20 px and 40 px, PNG). The map draws 20 px marks at the whole-land and reach sizes and 40 px marks at the close size. They are baked into `baked/map-art.json` as palette numbers, with the hash of each source file, and read by `store/mapart.mjs`. Step 1 bakes the one it draws, `reuse_flag_20.png`; each later step adds its own to the tool's list.
- **The told blocks.** The survey's blocks drawn flat through the tile set's `veil` table, no dither. Their borders are roughened by one tile either way, by a hash of the tile pair. With `x`, `y` the tile's place in the whole land: `h(a, b, k) = (imul(a, 73856093) ^ imul(b, 19349663) ^ imul(k, 83492791)) & 0xFFFF`, `jx = h(x >> 1, y >> 1, 1) % 3 - 1`, `jy = h(x >> 1, y >> 1, 2) % 3 - 1`, and the tile takes the block under tile `(x + jx, y + jy)`, held inside the land. This is `work/strips.py` `survey`. Step 1 draws it.
- **The soft seen edge.** A ring of seen tiles only: a seen tile within 2 tiles of an unseen one (within 1 at 2 and 1 px a tile; the square distance, either way counts) is drawn through the tile set's `fade` table. Tile-aligned. This is `work/strips.py` `ring`. Step 2 draws it; step 1's edge is hard.
- **The override table: taken as one rule, without its tile numbers.** The table names 29 ground tiles and says a block touching one keeps the sand when sand covers 15 % of it (12 % at 1 px). A block cannot hold that much sand without touching such a tile, and the ground is a double grid, so a block lies on the quarters of four tiles a layer. The colour test alone says the same. Measured on the desk's eight places of seed 61: every block the table changes, the colour rule changes too (179 of 179 at 3 px, 58 of 58 at 2 px, 10 of 10 at 1 px), and it changes 24, 5 and 1 more. So the baker has the keep list of rule 2 above and no table of tiles.
- **"Props win their block": yes, at 2 and 1 px a tile, at 25 %.** Props and crowns cover 1.4 % of those eight pictures. The commonest colour alone keeps 0.9 %, 0.6 % and 0.4 % of blocks at 3, 2 and 1 px: a lone tree is gone at 2 px, as the desk saw. With the rule at 25 % the 2 px level keeps 1.8 % and the 1 px level 0.9 %; at 34 % they keep 1.1 % and 0.6 %. 25 % is the nearest to the true share at both. At 3 px the plain rule already keeps most, and the desk did not ask.
- **The dark rim of water and cliffs: not in step 1.** The desk asks that a block holding a rim colour keeps it at a tenth. That is one more row of the keep list, and no code. The desk has not named the rim's palette numbers; when it does, the row is added to `map-shrink.json` and the land's maps are baked again.

These two measures are eight places of one seed. The judgement is the art director's eye on step 1's stills.

## The reader

`store/mapfile.mjs`. The bytes come in from the caller, as in `store/baked.mjs`: the page fetches the file with the seed's four others; on the device the platform hands over the file in flash. A bad file comes back as a code, never a throw.

```
mapfile_new()                          the record, made once
mapfile_load(map, bytes)               MAPFILE_OK, MAPFILE_ERR_FORMAT or MAPFILE_ERR_SIZE; checks the magic, the format, the sizes and every offset
mapfile_has(map, level, cell)          1 when the cell has a picture
mapfile_place(map, level, cell, out)   unpacks that place's picture into out (width x height bytes of the level); returns 1, or 0 for a cell with none
```

The record:

| Field | Bytes | What |
| --- | --- | --- |
| `ok` | 1 | 1 once a file is loaded; with 0 the map draws no land |
| `seed` | 4 | |
| `scale` | 3 | Pixels a tile of each level |
| `told` | 320 | |
| `flag_x`, `flag_y` | 640 | |
| `survey` | 5,120 | |
| `offset` | 3,852 | |
| `pictures` | a view of the file's bytes | Flash on the device; the fetched bytes on the page |

- **A seed without the file plays.** The save replays run in node on seeds baked into `.scratch/` that have none. `set_build` takes the file "or null for none", as it does the stones and the roam; the map then shows the dark, him and the flag.
- **The C port's reader** is the same functions over a file in flash: the tables read once at boot (9,956 bytes), one packed place read at a time (at most a few KB).

## How the map is drawn (steps 1 and 2)

One function draws the land at a size into the 450 x 532 view picture. For each place in the window it asks the reader for the picture, and for each pixel it asks one question of the tile under it:

| The tile is | It draws |
| --- | --- |
| in a place he has been in, or seen (the veil's own bit, `place.seen`) | the picture's pixel |
| not seen, in a told place | the survey's block through the `veil` table |
| anything else (no place, not told, off the land) | the map's dark: ink with the night's dots, as the peek's fog |

- **Full colour is a place he has been in (`place.entered`, saved) or a lifted bit (`place.seen`).** The walk also shows plainly a tile no Call could reach; that needs the place's level, which the Companion holds for nine places, so the map does not read it.
- **The cells the reference's map shows and has been in (`rev`, `been`) are still written** by `rules/map.mjs` and still saved and compared. The map no longer draws from them.
- **The map takes no light:** the day's clear colours at every hour, as the peek today.

| Size | Pixels a tile | On the screen | Where |
| --- | --- | --- | --- |
| The reach | 3 at the Probe's first tier (5 x 5 places, 360 x 420); 2 at the second (9 x 9, 432 x 504): the largest level that fits the view | Centred | The set-out's reach view; the menu's Map |
| The whole land | 1 (384 x 560) | Centred across; it is 28 rows taller than the view, so it scrolls to keep his place in view (the cursor's place on the start map) | The start map; Call on the menu's Map |
| Close (step 2) | 8 | The place and half of each neighbour, as look around today | Call held in a place |

- **The close size is not in the file.** At 8 px a tile a land would be 13.8 MB raw. Look around shows nine places, which are the nine the Companion holds, so it reads their ground as it does today (`render/placepic.mjs`) and draws seen over told with the same three answers.
- **Him and the flag (step 1).** At the reach size: the pawn as the reach view draws him today, and the 20 px flag mark on the flag's tile. At the whole-land size: the 20 px flag, and him as the reach view's own start mark was drawn, a small square in the frame's colours.
- **The corner map (step 2)** is his place at 1 px a tile, 24 x 28 pixels, in the top bar where the reach's dot grid is. It is redrawn when a tile is lifted, and the tiles a Call lifts flash once.

## The keys and the menu (step 1)

- **The start map** keeps its keys: the pad moves among the places a start offers, the check button sets out.
- **The set-out's reach view** keeps its keys and its rules: the pad steps from place to place for 10 light, the check button goes in.
- **The menu gets a "Map" row**, first in the field's menu after her page, where the reference has "Leave this place". It opens the map at the reach size. On it: Call changes between the reach and the whole land, Back closes it. Nothing is spent and nothing in the game changes.
- The cursor, the card and setting a target are steps 3 and 4.

## RAM and flash

Against `docs/ram-plan.md` (256 KB of internal memory for the game, 161,042 bytes in use at `78af046`; 32 MB of PSRAM).

| What | Bytes | Where |
| --- | --- | --- |
| `map.bin` | about 465,000 a land (454,568 of pictures on seed 61, 9,956 of tables) | Flash, with the region |
| The reader's tables | 9,932 | Read-only: flash, or PSRAM if copied |
| One place's picture, unpacked while the map is drawn | 6,048 | Internal |
| His place at 1 px a tile, and the corner's picture (step 2) | 1,344 | Internal |
| The marks the map draws | 400 a 20 px mark, 1,600 a 40 px one | Read-only, with the other art |

- **Internal memory grows by 6,048 bytes in step 1 and 1,344 in step 2:** 168,434 of 262,144.
- **No picture of the whole map is ever held.** The proposal planned up to 217,728 bytes of PSRAM while the map is open. Drawing a place at a time into the view needs none.
- **At the dock:** 465 KB is about 1.6 s on the wire and 6.6 s into flash at the hardware desk's estimates (285 and 70 KB a second).
- **Not measured:** the time to unpack and draw the whole land (320 places) on the P4. It is a still picture drawn on a key press. The builder of step 1 says the time in the browser.

## The save

**Steps 1 and 2 take no format number.** They add no field to the record:

- What he has seen is `place.seen`, kept for every place of the land and already saved (`tile_rows`). It is the region's, not the expedition's, in the reference too (`regions[].map.seen`), so it is there on the next expedition and in his old saves.
- Told comes with the land, in `map.bin`.
- Which size the map was left at is the screen's, and the save keeps no screen.

**Format 15 is the main line's** (`rewrite-ease-record-1`). Nothing queued takes 16: `rewrite-ease-data-1` and `rewrite-ease-words-1` add no field, and the land and dock jobs do not touch the save's record.

Asked for and not queued, each needing a number when it is: the Call's lead kept across a reload (`place.calls`; `runs/rewrite-parity-split-1/final.md`, its first next step), the rain's "eases for a moment" byte a place, a far stone's storm charge (both in `docs/differences.md`).

**The rule for a number:** a job takes `SAVE_FORMAT + 1` as it finds it on main when it starts, never a number written in its brief. The save chain runs one job at a time, which is what keeps two jobs off one number.

**The order I propose in the save chain:**

| Order | Job | Number |
| --- | --- | --- |
| 1 | `rewrite-ease-words-1` (queued) | none |
| 2 | The Call's lead across a reload, if the lead queues it: parity comes first | 16 |
| 3 | Map step 3: sightings, gates learned, landmarks found, things known and not taken, the trodden line | the next (17, or 16 without row 2) |
| 3L | Map step 3L, its second job only (`rewrite-map-layers-3`): her bed found, where she keeps, the kinds seen in a place. Its first job (the switch) adds no field and is not in this chain | the next when it starts; it may follow step 4 or 5 in this chain, the number is whichever is free then |
| 4 | Map step 4: the target | the next |
| 5 | Map step 5: his marks | the next |

Each map step adds only the fields it writes, so no field waits for its writer.

The job that takes 16 first fixes the last row of `STEPS` in `store/save/migrate.mjs`: it is keyed by `SAVE_FORMAT`, not by 15, so a format-15 record would run `migrate_14_to_15` again (`runs/rewrite-save-review-1/final.md`).

**What a converter fills** (proposal 4.2):

| Field | From a record of the format before | From an old save of the reference |
| --- | --- | --- |
| Sightings (step 3) | none | `seenAt{}`: who, the place's key, the tile, the kind and the turn (`index.html:3385`) |
| Gates learned, landmarks found, things known (step 3) | none | none: the reference keeps no such list |
| The trodden line (step 3) | none | none: `exp.trail` stays dropped until this step: the far draws read it (:3882, :4003) and it comes with the map's trodden line (`convert/dropped.mjs`) |
| The target (step 4) | none | none |
| His marks (step 5) | none | `regions[].map.pins` |

## The order against the other chains

- **The land chain.** Step 1 reads place files and needs none of the eight jobs left. It does **not run beside `rewrite-land-join-1-3`**: both write the shared land folder, both edit `tools/bake-all.sh`, and the join moves the land version. Whichever lands second bakes the maps for the version then in force. If the join lands second, `map.bin` is the seventh thing its check of a seed's folder names.
- **The save chain.** Steps 1 and 2 are not in it. They add one read-only file to `state/` and touch no record, restore or save file. They can run beside it.
- **The dock work.** Nothing waits either way. `rewrite-dock-pack-1` lists the file; `rewrite-dock-format-1` decides deflate for the whole package; `rewrite-dock-read-1` (nine places from flash) and this reader do not share a file.
- **Step 2 starts after step 1 has reported.** It rewrites the peek, which step 1 has just cut the place drawer out of.

## The entry for `docs/differences.md`

It goes in as a new section **directly under the two bullets of "## Wanted" and above "## Known gaps"**. Step 1's builder pastes the section; step 2's builder adds its two bullets where marked. Each also corrects every older line of that file its change makes untrue (the lines that name the reach view's drawing, the menu's rows and the key presses to a row, the peek).

Step 1 pastes:

```
## The map (wanted: the rewrite's map is its own design)

OWNER 2026-12-02 19:3x, shown the map proposal: "I like it. proceed." The map is built to that design (internal repo `reports/map-design-1.md`; this repo `docs/map.md`), not to the reference. A screen below that differs from the reference is not a bug; one that differs from the proposal's mock is.

Different on purpose:

- **Where the map's picture comes from.** The reference paints its maps from 4 x 4 colour blocks a place (`buildMapPB`). The rewrite draws the land's own pictures, shrunk by whole numbers to 3, 2 and 1 px a tile and sent with the land in `map.bin`.
- **What is shown.** A place he has been in is in full colour whole, as the reference shows a place once the map shows its cell (rewrite-map-1b: the lifted bits alone drew a thin trail that did not read). In any other place the tiles the veil has lifted (a Call's reach) are in full colour; the rest of it is the Station's survey in dim blocks. The reference fades the places he has not been in.
- **The start map** is the whole land at 1 px a tile, all of it told. The reference's is 26 px a place on a plain sheet and shows the cells round the starts.
- **The reach view** is 3 px a tile (2 at the Probe's second tier), not 72 px a place (48).
- **The menu has a "Map" row** and no "Leave this place", "Look around" or "Full map" rows, so the presses to a row differ.

Equal to the reference, and still checked:

- The veil's rules (`rules/seen.mjs`), a place explored at 60 %, the Call's lift.
- The cells the reference's map shows and has been in (`rev`, `been`, `into`, `walked`): written by the same rules, saved, compared by the replays. They are no longer drawn.
- The step on the reach view and its 10 light, the Probe's reach, every other light cost.

What the checks do about it:

- **The replays** compare state as before, `rev`, `been` and the veil's rows included. Their three columns of words (the check button, the bottom line, the message) are not touched: a replay stays on foot and never opens the map. A player that opens the menu presses for the rewrite's own rows.
- **The stills.** The start map, the reach view and the menu's Map are judged beside the proposal's mocks (internal repo `tools/credit-runner/runs/map-design-1/pictures/`), not beside the reference's stills. Of `runs/rewrite-screens-3/final.md`: T1, T6, T7 and T10 are answered by this section (those screens are drawn to the proposal); T23's "Look around" and "Full map" rows are answered by the Map row. T2, T3, T4, T8, T9 and T11 (the top bar's title, the bottom line's words, the goal line, the boxed hint) are words, not the map's drawing, and stay tasks.
- **The picture test** that compared the rewrite's block map with the page's (`render/map.test.mjs`, `map_picture`) goes with the function it tested.

Not built yet (the proposal's later steps): marks other than him and the flag, the cursor and the card, the target and its way, his own marks, Go there, the trodden line, the reach's dashed square, the storm's column and the weather on the map.
```

Step 2 adds to "Different on purpose":

```
- **Look around** (Call held) draws unseen land of a told place as the survey's blocks, and the places next door even where nothing is lifted. The reference draws the fog there, and a place next door only once something in it is lifted. It covers the same land: the place and half of each neighbour. It is still free.
- **The top bar's corner** is the place he is in at 1 px a tile, live. The reference has a grid of dots for the reach.
```

and to "The stills": look around and the top bar's corner are judged beside mocks 2 and 6, and the soft edge beside the pixel desk's `strips-real.png`.

## The other five steps

The briefs come later. "Save" means the job is in the save chain and takes the next format number.

| Step | Scope, one line | Waits for | Can run beside |
| --- | --- | --- | --- |
| 3 | Marks by size (Loikas last seen, tracks, fruit and pods, landmarks, gates), the cursor place by place, the card under the map; the trodden line; the names in `map.bin` | Step 2. Save. The editor's words for the card. The game designer on how a sighting ages. The land chain for landmarks: the names and "?" marks come from the hold (`rewrite-land-hold-1-3`) and the join; before them a builder reads the baked `holdLandmark` | The dock work. Not another save job; not the join (it changes `map.bin`'s format and bakes again) |
| 3L | The layers (added 2026-12-03, section "Step 3L" below): step 3's marks sorted into layers and switched by holding Call; then the mibis' layer in full (her bed, where she keeps, the kinds seen in a place) | Step 3. The lead's look at the mocks (`runs/rewrite-map-layers-1/`). The editor's words. Its second job: save, and `rewrite-save-pages-1` | The land chain, the dock work. Not step 4 or 5: one map screen, one drawer, one set of keys |
| 4 | One target; the band's arrow; the way through places he knows and its price in light; way back; the edge cue in place of the glints | Step 3. Save (6 bytes). The editor's words; the UI desk's band | The land chain, the dock work |
| 5 | His own marks: eight, four shapes, dropped at the close size | Step 3. Save (40 bytes); the converter carries the reference's pins | Step 4 only if the save chain lets one follow the other: they share `rules/map.mjs` and the map screen, so I would run them in order |
| 6 | Go there: across places already walked, 10 light a crossing | Step 4 (it walks the way's own search). The game designer: light only, or time against the storm too. No save field of its own | The land chain, the dock work, step 5 |
| 7 | The Station's map room on the same file and save; marks set at home; told by a Loika | Steps 3 and 5. The dock work whole (`rewrite-dock-format-1`, `-pack-1`, `-read-1`, `-land-1`): marks set at home arrive with the land. The Station desk. The game designer's and the editor's ruling on a Loika telling, before any build | Its three parts are three jobs; told by a Loika touches `rules/` and the save, the map room does not |

- **Step 3's design is `runs/rewrite-architect-16/final.md`** (2026-12-03): three jobs, `rewrite-map-3` (the tone, the landmarks in `map.bin` format 2, the marks' table, the cursor), `rewrite-map-3b` (the save's fields and their marks) and `rewrite-map-3c` (the card). Where that report and this row differ, the report holds: a sighting does not age beyond today or an earlier day, gates and landmarks need no save field, and `exp.trail` is not what fills the trodden line.
- **Step 3L sits between 3 and 4** because it sorts the marks step 3 draws and takes a key before step 4 hands out the last free ones. Its first job touches no save; its second is one more link of the save chain.
- **Steps 3, 4 and 5 are a chain in the save chain.** The dock work and the land chain's last eight jobs run beside all three, the join excepted.
- **Step 3 is the one that meets the land chain:** the landmark names are the maker's. If it starts before the join, it bakes from today's places and the join bakes the maps again.
- **Rule 3 (pictures before a build) is met by the proposal's mocks** for every step; each step still ends on stills beside them.

## Step 3L: the layers

OWNER 2026-12-02 21:2x: "the layers in the map should also show mibis locations: graze, sleep, kinds, etc. once we build the layers". The proposal left a layers menu out (its 2.7: seven keys have no room for one) and sorted marks by size instead. This step keeps marks by size and adds a switch that needs no menu. The mocks, the facts table and the reasons are in `runs/rewrite-map-layers-1/final.md`. **Nothing here is built until the lead has looked at those mocks** (rule 3).

**The rule of every layer:** it draws only what the save says he has seen, read or been told. No layer reads where a creature is now.

### The layers

Every mark belongs to one group. The map itself is never switched.

| Group | Marks | Whose step draws them | Source in the record | Bytes |
| --- | --- | --- | --- | --- |
| The map itself, always on | The land seen over told over dark; him; the flag; the reach's dashed square; landmarks; gates; the storm's column and the weather; the cursor and the card; the target and its way; his own marks | 1, 3, 4, 5 | as those steps have it | none new |
| Mibis | A Loika last seen; tracks the Probe read; (second job) her bed found, where she keeps by day, the kinds seen in a place | 3, then 3L's second job | `seen_cell`, `seen_x`, `seen_y`, `seen_turn` (`rewrite-save-pages-1`); the tracks of step 3; three new fields, below | 4,480 planned, second job only |
| Finds | Fruit, pods and energy he knows of and has not taken; a pod he left | 3 | step 3's "things known and not taken" | none new |
| Trail | The trodden line | 3 | step 3's field | none new |

**The states, one cycle:** All marks (Mibis, Finds and Trail) → Mibis → Finds → Land only → All marks. The map opens at All marks the first time; after that it opens at the state he left it in, for as long as the page lives. The state is the screen's: one byte in `ui/map.mjs`, not saved (the save keeps no screen).

The table is data: `LAYER_MIBIS = 1`, `LAYER_FINDS = 2`, `LAYER_TRAIL = 4`, and `MAP_SHOW = [7, 1, 2, 0]` in `data/map.mjs`. Each row of the marks' table names its group; the drawer skips a row whose group is off. No mark is tested by name.

**Why the storm, gates and landmarks are not layers:** the storm is a danger and must not be switched away; a gate or a landmark is part of the land he has learned, like the river. The trodden line is switchable because it runs across everything else.

### The keys

- **Holding Call steps to the next state, once a hold.** A tap of Call stays what it is (the size on the menu's Map; the call next door on the set-out's reach view). Back closes. The pad and the check button stay free for the cursor (step 3) and the target (step 4).
- It is the hold the field already has (`PEEK_MS`, `hold_can` and `hold_set` in `main.mjs`): on the map the hold is free today, so no key changes its meaning. While a hold can begin, a tap fires on release, as in the field.
- The same hold on the three screens that draw the map: the start map, the set-out's reach view, the menu's Map.
- **The bottom line** names the state, then the keys: `<state> · <the editor's words for what Call does> · hold Call · layers`, with shorter forms for a narrow line (`ui/screen.mjs` already picks the longest that fits). Stand-in words, the editor's to rule: "All marks", "Mibis", "Finds", "Land only", "hold Call · layers", "hold · layers".

### The mibis' layer

| What he learned | Reach (3 px a tile) | Whole land (1 px a tile) | Record |
| --- | --- | --- | --- |
| A Loika last seen today | The signed 20 px "last seen" piece on her tile | Her kind's 12 px picture in the place | `seen_*` |
| Last seen on an earlier day | Her 12 px picture through the set's `fade` table, on her tile | the same picture as today's: age does not read at this size | `seen_*`, `seen_turn` against the day's first turn |
| Her bed, found | The signed 20 px bed piece on the bed's tile | A red pip of 6 px at the place's bottom left | new: `bed_x`, `bed_y` by creature, her place in `keep_cell` |
| Where she keeps by day (the owner's "graze") | A mark on the haunt's tile: an empty slot for the pixel desk (`keeps_20`) | not drawn | new: `keep_x`, `keep_y`, three slots a creature (water, grass, the third) |
| The kinds seen in a place | For kinds without a routine: the kind's 12 px picture, in a row at the place's top left | The 12 px picture of every kind seen there, two a row | new: `kinds_seen`, 32 bits a place |
| Tracks, nobody seen yet | The signed tracks piece at the place's middle | A cream pip | step 3's |

- **The picture comes from his eyes, the name from the Station.** A kind seen and not yet identified draws its picture and is named by the word the game already uses for it ("creature"); the card (step 3) says so.
- **Draw order at the reach,** bottom to top: earlier sightings, where she keeps, beds, today's sightings, the kinds' row.
- **New fields, 4,480 bytes planned** in the game's record (internal memory: 159,506 bytes of 262,144 today, `docs/ram-plan.md`): `keep_cell` i16[320] 640; `bed_x`, `bed_y` u8[320] 640; `keep_x`, `keep_y` u8[320 x 3] 1,920; `kinds_seen` u32[320] 1,280. The builder measures with `tools/budget.mjs`. No picture or buffer is added: marks are drawn into the view.
- **Who writes them:** the bed, by the sleep habit's own rule (the reference's `pageBed`, `index.html:2105`: seen at her bed at dusk or night); the kinds, where a kind in sight is noted as met (`index.html:3386`); where she keeps, by reading her prints at a haunt she left (`index.html:2205` to `:2240`). **The prints rule is not built in the rewrite and no job owns it**: until one does, the only writer of where she keeps is the converter (`pages[id][part]` of an old save). The second job builds the bed and the kinds and leaves the keeps' writer to the job that builds prints.
- **Kinds other than Loika** are placed by the species chain (`rewrite-species-4`); before it the kinds' row can only show Loika.
- **Not in the record at all:** fruit or dew seen eaten. The reference keeps a Log row for a feed and no place of an eating seen; a record of it would be a new rule, the game designer's.

### The jobs

| Job | Scope | Layers touched | Size | Save |
| --- | --- | --- | --- | --- |
| `rewrite-map-layers-2` (brief written, not queued) | The switch: the groups in the marks' table, the cycle, the hold of Call, the bottom line | `data/map.mjs`, `data/map-words.mjs`; `ui/map.mjs`; `render/map.mjs` (a row's group against the state); `main.mjs` (the hold on the map). No `rules/`, `state/`, `store/` | about 60 lines and their tests | none |
| `rewrite-map-layers-3` (outline in the report) | The mibis' layer in full: the three fields, their writers, the converter's rows, the drawing at both sizes | `state/` (the fields and `state/read-map.mjs`'s queries), `rules/habit.mjs` and where met is noted, `store/save/` (the record's rows, the format, migrate) and the converter, `render/map.mjs`, `data/map.mjs` | about 300 lines and their tests | the next number |

**Proof, both jobs:** `tools/check-all.sh` green at start and end; unit tests of the table (every mark has one group; the cycle); stills at 450 x 600 of each state at both sizes beside the mocks of `runs/rewrite-map-layers-1/`; a played check that a tap of Call still changes the size and the field's hold still looks around. The second adds: a round trip of the new fields, the converter on a real save with pages (`mwwhuq2z9683fb` has 10 beds and 27 haunts), and a replay that the reference's `pageBed` and the rewrite note the same bed.

**Order:** `rewrite-map-layers-2` after step 3 has reported, before step 4. `rewrite-map-layers-3` after `rewrite-save-pages-1` (it reads `seen_*`) and after `-2`, one save job at a time; it may run after step 4 or 5 if the save chain is busy, because it takes no key.

## Not verified

- Step 3L: the hold of Call on a real key (the browser's hold is the only one built); the bytes are planned, not measured; whether a Loika's haunts and bed are always in one place (the second job reads the reference and keeps a place a row if not).

- The sizes are seed 61's, from the proposal's pictures (`land.py`). The game's own drawer may draw a few pixels differently, so step 1's sizes may differ by a little.
- The two baker rules were weighed on eight places of one seed.
- The time to bake a seed's map, and to draw the whole land in the browser and on the P4.
- That the reader's view picture needs no new LVGL call for the corner map (step 2 says).
