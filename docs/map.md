# The map: the file, its reader, the drawing, the save and the order

Architect's decision, 2026-12-02 19:5x Mexico City (rewrite-architect-9), read at main `a81af43`. Docs only: nothing under `src/` or `tools/` is changed by this page.

OWNER 2026-12-02 19:3x, shown the map proposal: "I like it. proceed." The ruling: map-design-1 is the map's design, built in the rewrite in its seven steps, in order. The design is `reports/map-design-1.md` in the internal repo ("the proposal" below); its section 4.5 is the seven steps. This page is the rewrite's side of steps 1 and 2 and the order of the other five.

Added 2026-12-03 (rewrite-map-layers-1), read at main `2fee7cf`: step 3L, the layers, in the table of the other steps, in the save's order and in its own section near the end. OWNER 2026-12-02 21:2x: "the layers in the map should also show mibis locations: graze, sleep, kinds, etc. once we build the layers". Docs only.

Added 2026-12-03 (rewrite-architect-18), read at main `f9b289e`: the section "The reach view, element by element" (what the reference's reach view draws, a row each, and the step that brings it) and three rows of the table of the other steps for what no step brought: 3W, 3T and 3E. The lead's order, bus cc19fc6d27. Docs only.

Added 2026-12-03 (rewrite-architect-19), read at main `bd5d705`: step 3W's design is `runs/rewrite-architect-19/final.md`, with its three briefs (a pointer under the steps table); two corrections to what architect-18 wrote of 3W: the `storm` table is the light pack's, and no bump is made on the reach view today (row 31). The lead's order, bus e7aa93ae54. Docs only.

OWNER 2026-12-02 19:3x, for every rewrite brief and review: "ensure you maintain architecture, separation of concerns, correct comments, no hacks, no temporary shit, not overengineeried cyclomatic complexity. Ai slop abstractions and obfuscation. aim for a human maintainnable codebase. that was the intent of the rewrite".

## In short

1. **One new file a seed, `map.bin`**, made by a new stage of the baker (`tools/bake-map.mjs`) from the place files already baked. It holds the land's pictures at 3, 2 and 1 px a tile, the landmarks and which places are told.
2. **Its reader is `store/mapfile.mjs`**: bytes in, one fixed record out. The renderer asks it for one place's picture at a time. Nothing larger than one place (6,048 bytes) is ever unpacked.
3. **Steps 1 and 2 add nothing to the save.** Format 15 stays. The seen tiles the save already keeps are the map. The first map step that takes a format number is step 3.
4. **The map is the rewrite's own, by the owner's ruling**, so `docs/differences.md` gets a section under "Wanted" (the text is below). The veil rules, the cells the reference's map shows and has been in, and every light cost stay equal to the reference and stay checked.
5. **Step 1 waits for nothing** in the land chain or the dock work. It must not run beside `rewrite-land-join-1-3`.

## The layers

| Layer | File | What it does | New or changed |
| --- | --- | --- | --- |
| `data/` | `data/mapfile.mjs` | The file's numbers: its magic, format, offsets and sizes. Read by the maker and by the reader, so the two cannot drift | new |
| `data/` | `data/map.mjs`, `data/map-words.mjs` | The map's sizes on the screen, the marks' table, its words by code | new |
| `land/` (the Station's) | `land/map-shrink.mjs`, `land/map-pack.mjs` | A picture reduced by whole numbers; the rows packed; the file's bytes from records | new |
| `tools/` | `tools/bake-map.mjs`, one line of `tools/bake-all.sh` | Draws each place with the game's own drawer, hands the pixels to `land/`, writes `map.bin` | new |
| `render/` | `render/placepic.mjs` | A place's picture a view-sized piece at a time: ground, props and crowns. Cut out of `render/peek.mjs`, which then calls it. The baker calls it too, so there is one drawer of a place | new, from existing code |
| `store/` | `store/mapfile.mjs` | The reader: `map.bin`'s bytes into a fixed record; one place's picture into a caller's buffer | new |
| `render/` | `render/map.mjs` | Rewritten: the land seen over told at a size, him and the flag | rewritten |
| `ui/` | `ui/map.mjs`, `ui/menu.mjs` | The map screen opened from the menu (open, which size); the "Map" row | new, changed |
| `main` | `main-load.mjs`, `main-keys.mjs`, `main.mjs` | Fetch the file with the seed's other files; send keys to the map screen; draw it | changed |

- **Imports go down as the layer table has them** (`docs/rewrite-plan-2.md` (b)). `store/` imports `data/` only. `land/` imports `data/` only. `tools/bake-map.mjs` is the one place that joins `store/` (the place reader), `render/` (the drawer) and `land/` (the shrink and the packing).
- **`rules/` does not change in steps 1 and 2.** The veil (`rules/seen.mjs`), the map's sweep and the step on the reach view (`rules/map.mjs`) stay as they are. The map reads what they write.
- **`render/` and `ui/` do not open the game's record.** They read the fields (`place[cell].seen`, `place[cell].entered`, `start_cell`) as render reads the rest of the record; `state/read-map.mjs` was deleted as one function per field (rewrite-tidy-state-1).
- **Step 2 adds** `render/cornermap.mjs` (the corner's 24 x 28 picture), changes `render/peek.mjs` (look around first drawn seen over told; since `rewrite-peek-island-1` the island on dark ground, as the reference) and `ui/screen.mjs` (the corner in the top bar).

## The map file

One file a seed, beside `realm.json`, `creatures.json`, `roam.json` and `stones.json`: `baked/land/<version>/seeds/<seed>/map.bin`. Binary, little-endian, format 3 (format 1 had no landmarks; format 2 carried a survey of 16 blocks a place that nothing reads). A reader refuses any other magic or format: the file is baked, not a save, so an older one is baked again.

| Offset | Bytes | Field |
| --- | --- | --- |
| 0 | 4 | The letters `MBMP` |
| 4 | 2 | Format: 3 |
| 6 | 1 | Places across: 16 |
| 7 | 1 | Places down: 20 |
| 8 | 1 | Tiles across a place: 24 |
| 9 | 1 | Tiles down a place: 28 |
| 10 | 1 | Levels: 3 |
| 11 | 3 | Pixels a tile of each level: 3, 2, 1 |
| 14 | 2 | 0, so the seed starts on a multiple of 4 |
| 16 | 4 | The seed |
| 20 | 4 | Bytes of the pictures |
| 24 | 320 | `told`: 1 where the Station surveyed the place. Every place a land has is told in this version; a later land may leave a part dark (proposal 2.5) |
| 344 | 320 | `flag_x`: the tile across where a flag stands if he sets out from this place (the baked `grid.spawnPt`) |
| 664 | 320 | `flag_y`: the tile down |
| 984 | 3,852 | `offset`: 3 levels x 321 numbers of 4 bytes. `offset[level * 321 + cell]` is where that place's picture starts in the pictures; entry 320 of a level is its end. A cell with no place has a picture of no bytes |
| 4,836 | 320 | `lm_kind`: 0 for no landmark, else the landmark's kind code + 1 |
| 5,156 | 320 | `lm_x`: the landmark's tile across in its place |
| 5,476 | 320 | `lm_y`: the tile down |
| 5,796 | 642 | `name_at`: 321 numbers of 2 bytes, where each place's name starts in the names; the last is the names' length |
| 6,438 | the names' length | The names: bytes 32 to 126 only |
| after the names | the rest | The pictures |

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
- **It is the Station's, like the rest of the baker.** On the Station it runs after a region's places are made. It carries what it reads: the tile set's sources (`assets/tiles/`: the metadata, the atlases and the table of the kinds that block), `render/placepic.mjs` with the blitter, and the two `land/` modules.
- **The packer (`rewrite-dock-pack-1`) only lists it:** the region's package gets a fifth "other file".
- **What a builder does now:** bake `map.bin` for the 48 seeds of the land version in force (`SET_LAND_VERSION`, `f901589-2` today) from the place files that are there. Step 1 does not wait for the join, the page job or the dock work.

How a place becomes its three pictures, in whole numbers:

1. **Draw the place** as the walk draws it in the day's clear light: ground layers, decals, props in their order, crowns. No fruit, stones, pods or creatures: those are state, and the marks of step 3 carry them. The drawer is `render/placepic.mjs`, a view-sized piece at a time. The baker keeps two layers apart while it counts: the ground, and the props with their crowns.
2. **Reduce by whole numbers.** A level's block is 16, 24 or 48 pixels square (3, 2, 1 px a tile). Each block takes one colour, by the first of these rules that holds:
   1. **Props win their block** (2 and 1 px a tile only): where props and crowns cover at least 25 % of the block, the commonest colour of those prop pixels.
   2. **A colour on the keep list keeps its block:** where the listed colours together cover at least the row's percent of the block, the commoner of them. One row today: the road, ford and shore sand, colours 136 and 141, at 15, 15 and 12 % for 3, 2 and 1 px.
   3. **Otherwise the commonest colour** of the block.
   A tie goes to the lowest palette number. Every test is `count * 100 >= percent * pixels`.
3. **Pack and write.**

The keep list and the props' percent are data, in `baked/land-rules/map-shrink.json`, read by the baker and handed in as a record. They come from the pixel desk's work (below).

## The pixel desk's work, and what was decided from it

`pixel-map-marks-1` is done and signed (internal repo `tools/credit-runner/runs/pixel-map-marks-1/`: `final`, `marks/` with `manifest.json`, `override-table.json`, `shas.txt`, `work/strips.py`). The marks are on the art director's signed list by hash (checked for four of them against `mibi-art/boards/signed.jsonl`).

- **The marks** (20 px and 40 px, PNG). The map draws 20 px marks at the whole-land and reach sizes and 40 px marks at the close size. They are the pixel desk's signed files in `assets/mapmarks/`, made into `baked/pack/mapmarks.pack` as palette numbers by `tools/art-pack.mjs` (the manifest holds the hash of each source file) and read by `store/mapart.mjs`. Each step that draws a mark brings in its file and rows (`docs/assets.md`, 'A map mark comes in').
- **The told land.** The land's own 1 px picture of the place (`map.bin`, level 2), one pixel a tile, through the tile set's `told` table (the pixel desk's 256 numbers, `assets/tiles/told-table.json`, sign 5aa09b521c; `baked/tiles/told-table.json` is the signed file `src/store/tiles.test.mjs` compares the pack with: each colour dimmed half way to the ink, then the walk palette's nearest), enlarged to the size. The roads, rivers, rock and meadow show before he walks, as four different colours. Step 3T draws it (`render/mapanswer.mjs` `answer_survey`); the survey blocks and the border hash of steps 1 to 3 are gone from the drawing, and the survey bytes are gone from the file (format 3, `rewrite-map-bin-trim-1`: 5,120 bytes a seed).
- **The soft seen edge.** A ring of seen tiles only: a seen tile within 2 tiles of an unseen one (within 1 at 2 and 1 px a tile; the square distance, either way counts) is drawn through the tile set's `fade` table. Tile-aligned. This is `work/strips.py` `ring`. The map's sizes draw it; look around does not (its island's rim is the reference's own ragged mask, see "Look around" below); step 1's edge is hard.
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
| `offset` | 3,852 | |
| `pictures` | a view of the file's bytes | Flash on the device; the fetched bytes on the page |

- **A seed without the file plays.** The save replays run in node on seeds baked into `.scratch/` that have none. `set_build` takes the file "or null for none", as it does the stones and the roam; the map then shows the dark, him and the flag.
- **The C port's reader** is the same functions over a file in flash: the tables read once at boot (4,836 bytes before the landmarks), one packed place read at a time (at most a few KB).

## How the map is drawn (steps 1 and 2)

One function draws the land at a size into the 450 x 532 view picture. For each place in the window it asks the reader for the picture, and for each pixel it asks one question of the tile under it:

| The tile is | It draws |
| --- | --- |
| in a place he has been in, or seen (the veil's own bit, `place.seen`) | the picture's pixel |
| not seen, in a told place | the 1 px picture's pixel through the `told` table |
| anything else (no place, not told, off the land) | the map's dark: ink with the night's dots, as the peek's fog |

- **Full colour is a place he has been in (`place.entered`, saved) or a lifted bit (`place.seen`).** The walk also shows plainly a tile no Call could reach; that needs the place's level, which the Companion holds for nine places, so the map does not read it.
- **The cells the reference's map shows and has been in (`rev`, `been`) are still written** by `rules/map.mjs` and still saved and compared. The map no longer draws from them.
- **The map takes no light:** the day's clear colours at every hour, as the peek today.

| Size | Pixels a tile | On the screen | Where |
| --- | --- | --- | --- |
| The reach | 3 at the Probe's first tier (5 x 5 places, 360 x 420); 2 at the second (9 x 9, 432 x 504): the largest level that fits the view | Centred | The set-out's reach view; the menu's Map |
| The whole land | 1 (384 x 560) | Centred across; it is 28 rows taller than the view, so it scrolls to keep his place in view (the cursor's place on the start map) | The start map; Call on the menu's Map |
| Close (step 2) | 8 | The place and half of each neighbour, as look around today | Call held in a place |

- **The close size is not in the file.** At 8 px a tile a land would be 13.8 MB raw. Look around shows nine places, which are the nine the Companion holds, so it reads their ground as it does today (`render/placepic.mjs`). It draws what the reference draws (the lead, 12-06): the ragged island of what is lifted on dark ground, with no told land and no fade-colour ring at the rim; the other sizes draw seen over told.
- **Him and the flag (step 1).** At the reach size: the pawn as the reach view draws him today, and the 20 px flag mark on the flag's tile. At the whole-land size: the 20 px flag, and him as the reach view's own start mark was drawn, a small square in the frame's colours.
- **The corner map (step 2)** is his place at 1 px a tile, 24 x 28 pixels, in the top bar where the reach's dot grid is. It is redrawn when a tile is lifted, and the tiles a Call lifts flash once.

## The keys and the menu (step 1)

- **The start map** keeps its keys: the pad moves among the places a start offers, the check button sets out.
- **The set-out's reach view** keeps its keys and its rules: the pad steps from place to place for 10 light, the check button goes in.
- **The menu gets a "Map" row**, first in the field's menu after her page, where the reference has "Leave this place". It opens the map at the reach size. On it: Call changes between the reach and the whole land, Back closes it. Nothing is spent and nothing in the game changes.
- The cursor and the card are step 3. **The target is step 4 (rewrite-map-4-1, save format 27):** the check button on the map sets the place under the cursor as the target and again clears it; the band under the top bar names it and points; the map draws the way and the target's card prices it. See `docs/differences.md` for what is built and what is not.

## Step 4: the target

- **State:** `game.target`, the realm cell of the target place, -1 for none; saved as `target_cell` (one `Int16`, format 27, `store/save/record-map.mjs`, `state/restore-map.mjs`). The design's 6 bytes (kind, place, tile, which mark) are two here: a place needs no tile; a Loika target is its own field (step 4b). Migration 26 to 27 sets none; `bounds.mjs` refuses a cell that is no place.
- **Rules:** `rules/target.mjs` sets and clears it (the check button; arriving in the place, in `rules/map.mjs` and the crossing of `rules/expedition.mjs`; a set-out). Nothing spends light.
- **The way:** `state/map-way.mjs`, a read-only query: breadth first over the places he has seen, one side at a time, the target counting though unseen; fewest crossings, the places in order. A crossing counts only where the reach view's own step would cross (rewrite-find-her-1, the lead's note 12-05 19:2x): a place within the Probe's reach, held by the game, over a side that opens (`state/edge.mjs` `edge_side_open`, moved from `rules/` so the query can ask it: a cliff or water along the side shuts it); where none is known the card says "No way known yet" and the map draws no way. **The way is a promise (rewrite-map-way-blocked-1, owner bug 223):** the line the map draws is made of steps he can take on foot, found by `state/way-line.mjs` over the places of that way: inside a place the walk's own test of a step (`state/edge.mjs` `walk_check`, `walk_stands`, which the walk itself uses), from one place to the next the side's landing (`state/edge.mjs` `edge_landing`). It starts on the tile nearest the middle of his place that he can stand on and ends on the tile of the target's place nearest its middle that the steps reach, so a target whose middle is rock is reached at the ground beside it. Where places have sides that open but no steps through them, there is no way: no line, no corner marks, and the card says "No way known yet". Go there and the edge cue still follow the places (`state/map-way.mjs`). Costs RAM (the search's two 24,192-byte tables and the line records); see the budget floor's raises. A crossing is 10 light (`COST_MAP_STEP`), the price a step on the reach view costs.
- **The band:** `GOAL_TARGET` in `rules/status.mjs` (`goal_id` the compass way from his place, `goal_seen` 1 or 0), words in `ui/lines.mjs`; main fills `status.goal_name` with the place's name (`ui/map-card.mjs` `place_name`). rewrite-band-arrow-1: **the band ends in the reference's 9 x 9 arrow** (`ui/screen.mjs` `band_show`; the reference's `target-dir-*` files, byte for byte, in `assets/hud/` as `target-<way>_seen` and `_last`, the pieces `HUD_DIR_FIRST` on; the reference's `targetLine`, `drawGoalBand` at f901589 `:6156`, `:6176`, draws them): the way's compass arrow, "here" (a ring) when the way is "close by". It is cream (`_seen`) for a place he chose and for a Loika last seen today, mist (`_last`) for one last seen on an earlier day (the reference's `rec.t === S.turn`; `status.goal_seen`, from `known_sighting_today`). The words stay beside it; they give up 9 px, the margin and 4 px at the right.
- **The map:** `render/map.mjs` `way_draw` draws the pixel desk's signed pieces (`assets/mapmarks/`, rewrite-band-arrow-1): a `dot_way` every 12 px along the way, an `arrow_<way>` in the middle of each stretch of two pieces or more (the reach sizes; the whole land's stretch is 24 px, dots only), and the four `corner_*` on the corners of the target's place; the 40 px set is in the pack for the close size, which draws no way. The way is drawn after the cursor, so no frame line cuts a dot or an arrow, and the cursor on the target's own place draws no orange frame or amber ticks (rewrite-target-frame-1): the signed corners are its one frame. The card (`ui/map-card.mjs` `way_line`) says "N crossings · L light · +F to the flag" on the target's own card.

## Step 4b: the Mibis finder and "Find her" (rewrite-find-her-1, save format 28; owner #206 "how to find named mibis on the map", the proposal `design-proposal-5-1`, parts 1 to 4)

- **State:** the target is a place or a Loika, never both: `game.target` (a realm cell) or `game.target_who` (a Loika's id), -1 for none, set by `game_set_target` and `game_set_target_who`. A Loika target is not a cell of its own: `state/map-target.mjs` `target_place` gives the place she was last seen in, so the way follows her when he sees her elsewhere and is none if her sighting is gone. Saved as `target_who` (one `Int16`, format 28, `store/save/record-map.mjs`, `state/restore-map.mjs`); `bounds.mjs` refuses an id that is not the realm's. Migration 27 to 28 sets none, a format 27 target place stays.
- **The list:** `state/map-finder.mjs` `finder_list`: the Loikas the game keeps a sighting of (one never seen is not listed), those seen today and the one last seen in his own place first, then the rest, each group nearest first (the larger of the places across or down), a tie to the lower id.
- **The pad:** in the Mibis layer (`ui/map.mjs`) right and down go to the next Loika in that order, left and up to the one before, round; the cursor stands on the place she was last seen in. At the reach the Loikas past the Probe's reach are left out; the whole land lists all. With no Loika to go to the pad moves from place to place as before.
- **The card:** her line first, "Mallow · seen today · 2 places north" (the day, then the way, drop out of a line too wide for the box; "here" in his own place), then her place's lines without her own again (`ui/map-card.mjs` `map_card_finder`).
- **The check button** makes the Loika the finder is on the target (`rules/target.mjs` `target_toggle_who`), and again clears it; one last seen in his own place is none. Arriving in the place she was last seen in clears it. The band under the top bar names her and says the way by the compass word, as for a place ("Mallow · south-west"); the map draws the way to her place as for a place target.
- **On the whole land** the Loika's mark (the signed 20 px "last seen" piece, or her kind's 12 px mini for an earlier day) is drawn at the whole land too (`data/map.mjs` rows), so all of them can be seen at once.
- **"Find her"** is the check button's label on her page in the Log once she has been seen and he is on an expedition (`rules/her.mjs` `her_can_find`); it shuts the page and the Log and opens the map on her (`ui/map.mjs` `map_open_on`): at the reach when her place is within it, else at the whole land.
- **Words, the editor's to rule:** " place ", " places ", " · here" (`data/map-words.mjs`), "Find her" (`data/map-words.mjs`). The band says the way in words and the signed arrow beside them.

## Step 4c: the edge cue on foot and "Way back" (rewrite-map-4c-1; no save change)

- **The cue:** with a target set and its way known, on foot in a place, `render/edgecue.mjs` draws a small framed box (24 px, night ground, orange frame) at the middle of the side of the view he leaves by, holding the signed `arrow_<way>_20` of that side (`MAPPIECE_WAY_ARROW_20`). The side is `state/target-cue.mjs` `target_cue_side`, the first crossing of the way (`state/map-way.mjs` `map_way_next`) from the place he stands in; it is searched from that place, so it stays until he crosses, and it goes with the target (arriving, clearing) or when no way is known. On the top side the box stands under the goal band. The arrow reads at 20 px inside the box; no slot is left for art.
- **Way back:** the Case key on the open map (free there: the pad moves the cursor, Call changes the size, back closes, the check button sets the target). `rules/target.mjs` `target_way_back` is the check button's toggle with the flag's place (`game.start_cell`): the flag becomes the target, and the Case key again (or the check button on the flag's own card) clears it. The band, the way and the cue are the target's own. The map card ends with the line "Case · way back" (`data/map-words.mjs` `WORD_WAY_BACK`, a stand-in for the editor) on any place but the flag's own, where the card has room.

## Step 5: his own marks (rewrite-map-5-marks-2, save format 42)

OWNER 2026-12-02 19:3x: "I like it. proceed." (the map design: "up to eight, four shapes, no text").

- **State:** `game.own_marks` (`state/own-marks.mjs`): up to `MARKS_MAX` (8), oldest first, each a place (realm cell), a tile and a shape (`MARK_DISC`, `MARK_SQUARE`, `MARK_TRIANGLE`, `MARK_CROSS`). `own_marks_put` is its one writer: a ninth takes the place of the oldest, and a mark dropped on a tile that already holds one replaces it (and is the newest). There is no remove key. They stay with the land between expeditions: a set-out does not touch them.
- **Save:** `mark_count`, `mark_cell`, `mark_x`, `mark_y`, `mark_shape` (`store/save/record-map.mjs`, `state/restore-map.mjs`, bounded in `bounds.mjs`); the order is the slot's. Migration 41 to 42 keeps none. The converter makes none: the reference's pins (`regions[].map.pins`, `{ c, k }` with `k` a bank, soft ground, water, a burrow or the deep) are written by the game on a refused step, never by him, and carry no tile or shape.
- **Dropping one:** the map at the reach size, opened where he stands in a place, with the cursor on his own place and no target set: the check button opens a row of the four shapes over the foot of the land (`render/map.mjs` `pick_draw`; the chosen one in the cursor's orange frame). ◀ ▶ pick, round; the check button drops it on the tile he stands on (`rules/own-marks.mjs`); back puts the row away and leaves the map up. With a target set, the check button on his own place clears the target as before and a second press opens the row; on any other place, and at the whole land, it keeps its meaning. The bottom line says the keys while the row is up; the card says "Eight marks · the oldest went" when a ninth took one.
- **Drawn:** four rows of the marks' table (`MAPMARK_OWN` + shape), group 0, so no layer switches them off: the 20 px piece at the reach and the whole land, the 40 px piece at the close size (the peek), on the tile, after the finds and before the flag, so the flag and him stand over them. The pieces are the pixel desk's signed `mark_<shape>_20px` and `_40px`, byte for byte (`assets/mapmarks/`).
- **A mark as the target:** no new path. The target is a place, and the check button on a place that holds a mark of his sets it as for any place; the band, the way and the card are the target's.
- **Words:** `WORD_MARK_*` in `data/map-words.mjs` are stand-ins for the editor.

## Step 7, part 1: a target from home, the last start (rewrite-map-7a-target-1, save format 43)

OWNER 2026-12-08: "build the map room (map step 7) as the pictures show".

- **The target and the set-out:** a set-out no longer clears the target; the end of an expedition does (`rules/end.mjs`, `target_clear`), so a target set at home is the one he walks. The haunt trail clears with it.
- **The last start:** `game.last_start`, the cell of the last set-out, -1 before any; saved as `last_start` (one `Int16`, `store/save/record-map.mjs`, `state/restore-map.mjs`). `start_cell` stays -1 at home, as the readers of the walk expect; the Station prices the way from `last_start`. Migration 42 to 43 sets none.

## Step 7, part 2: marks and a target set at home, taken at lift (rewrite-map-7b-dock-1; no save change)

OWNER 2026-12-08: "build the map room (map step 7) as the pictures show".

- **The Station's two acts** (`platform/station-old-plan.mjs`, on the parsed shared file): `station_plan_mark` (the game's own `own_marks_put`: eight, the ninth takes the place of the oldest, one to a tile, wherever each was set) and `station_plan_target` (a realm cell, or -1 to clear). They write `st.plan`, the Station's part of the file, with the dock count (`dockN`) of the dock they were made in; a plan of an earlier dock is never read. `station_plan_mark` takes the marks the map room's working copy of the docked save holds. The Map room's row calls them (part 3).
- **Home starts from the Companion's own:** the dock carries the whole save (below), and the Station's plan starts from the marks in it. There is no second copy of his marks or target in `dock_out` or beside the save in the file.
- **Taken at lift:** `dock_in` carries the plan (`plan_marks*`, `plan_target*`, `station-old-in.mjs`: a place, tile or shape out of range is left out). `dock_plan_take` replaces the marks through `own_marks_put` and sets or clears the target (`game_set_target`, a Loika target goes too). It runs when the page lifts (`main-dock.mjs` `link_lift`, which reads the file first) and when the Station lifted it (`dock_take`). Nothing else the Station writes chooses for the walk: not the start, not who boards.

## Step 7, part 3: the Map room's row, marks and a target set at home (map-room-row-1; no save change)

OWNER 2026-12-08: "build the map room (map step 7) as the pictures show". The Station only makes and manages maps and sets marks and one target at home (OWNER 2026-11-25, 12-02).

- **One key:** ✓ on the place under the cursor opens a row of what he can put there: the target first ("clear the target" on the place that is the target), then the four shapes (disc, square, triangle, cross). ◀ ▶ pick, ✓ sets it, ← puts the row away. Nothing opens before the cursor is shown. The row is the map screen's own state (`ui.map.pick`), not an overlay: its items are the focus targets while it is open and the pad's steps stop.
- **Writes** go through `station_plan_target` and `station_plan_mark` only (`station/station/src/intents/map.mjs`), then the Station saves; leaving the room keeps them, there is no save button. A mark takes the tile of the mark the place already holds (the new shape takes its place), else the middle of the place; the list is the Companion's eight (the ninth takes the oldest's place). The marks are read from the plan in the file, not from the picture's copy, which may be a press behind.
- **The card** is headed by the place's name (`ui/map-card.mjs` `place_title`: seen or surveyed places; a place not known has no title) with its state and the Companion's lines under it; while the row is open it lists his marks ("Your marks · 3 of 8"). With a target set the target's card gives the price of its way from the last start (`game.cell` is the last start in the room's copy).
- **The row's picture** is one picture of the four signed 40 px pieces side by side (`render/mappane.mjs` `markrow_draw`, id `mappane-markrow`); the target's glyph is four corner brackets drawn by the face from ops (a diagram).
- **Words:** the screen's words are the editor's (bus 9e4444); the row's items, the check line, the marks list and the price's setting are stand-ins [copy].

## Step 6: Go there (rewrite-map-6-1; no save change)

- **Offered** (`state/map-way.mjs` `map_go_there_crossings`): on the reach view, with a target in a place he has been in and a way to it only over places he has been in (`game.been`; `map_walked_crossings`, the way's own search with the seen places swapped for the walked ones). The target's card then begins its way line with "✓ Go there · " (`data/map-words.mjs` `WORD_GO_THERE`, a stand-in for the editor): "✓ Go there · 3 crossings · 30 light". Elsewhere the line is today's. In a place, where the reach view's step is not his, it is not offered.
- **The key:** the check button on the target's own place, where it is offered, goes there; on his own place it clears the target (before, it did nothing there), so a target Go there is offered for is cleared from the map by that, or replaced by another. No new key.
- **The crossing:** `rules/go-there.mjs` presses the reach view's own step (`expedition_press`) once a crossing along the walked way: its 10 light, clock, night and storm. It stops after a crossing that was refused, one that brought a new part of the day (dusk, night, the day turning), cost a plate or put the Probe dark, and leaves him in the place he reached with the target kept; a second press goes on. Arriving clears the target as for any step. Light only: the storm moves by the light spent.

## Step 4d: the empty haunt card and Follow (rewrite-w6c-1; no save change)

- **The card:** reading her prints (the check button's "Read her prints", `rules/prints.mjs` `prints_confirm`) opens `ui/haunt-card.mjs` over the place in place of the message-box line: the haunt's name and "empty" (`prints_haunt`), then her print's words (`prints_text`: when she was there, where she went, "her page has it" on a new read). The rule leaves the read in the game's `haunt_*` fields; opening takes it and empties them. A print read already opens the card again and spends nothing. The haunt's picture has an empty slot (`data/haunt-card.mjs` `HAUNT_PIC`) until the art desk signs a piece.
- **Follow:** the card's check button, only when her prints point. It sets `game.follow`, the tile of the haunt she went to (`y * TILE_KEY + x`, not saved). `render/trail.mjs` draws the signed `dot_way_20` every `TRAIL_PITCH` pixels along the straight line from him to that tile. It clears when he comes within a print's reach of the haunt, when he leaves the place and on a set-out (`rules/target.mjs`). Following spends nothing.
- **Every haunt lies in the place his prints are in**, so Follow never crosses to another place: the map's target (a place or a Loika) is not used, and the band and the edge cue stay the target's own.
- **Words, the editor's to rule:** "Follow", " · empty" (`data/prints-words.mjs`).

## RAM and flash

Against `docs/ram-plan.md` (256 KB of internal memory for the game, 161,042 bytes in use at `78af046`; 32 MB of PSRAM).

| What | Bytes | Where |
| --- | --- | --- |
| `map.bin` | about 465,000 a land (454,568 of pictures on seed 61, 4,836 of tables) | Flash, with the region |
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
| 5 | Map step 5: his marks (rewrite-map-5-marks-2) | 42 |

Each map step adds only the fields it writes, so no field waits for its writer.

The job that takes 16 first fixes the last row of `STEPS` in `store/save/migrate.mjs`: it is keyed by `SAVE_FORMAT`, not by 15, so a format-15 record would run `migrate_14_to_15` again (`runs/rewrite-save-review-1/final.md`).

**What a converter fills** (proposal 4.2):

| Field | From a record of the format before | From an old save of the reference |
| --- | --- | --- |
| Sightings (step 3) | none | `seenAt{}`: who, the place's key, the tile, the kind and the turn (`index.html:3385`) |
| Gates learned, landmarks found, things known (step 3) | none | none: the reference keeps no such list |
| The trodden line (step 3) | none | none: `exp.trail` is not carried, it is a list of places and not of tiles, and only the far draws read it (:3882, :4003), which the world turn (step 6) builds; the trodden line starts empty (`convert/dropped.mjs`; field `trod_rows`, format 22) |
| The target (step 4) | none | none |
| His marks (step 5) | none | none: the reference's `regions[].map.pins` are its own warnings from a refused step (a place and a kind, no tile, no shape), not marks he dropped, so they are left out |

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

Not built yet (the proposal's later steps): marks other than him and the flag, the cursor and the card, the target and its way, his own marks, the trodden line, the reach's dashed square, the storm's column and the weather on the map.
```

Step 2 adds to "Different on purpose":

```
- **Look around** (Call held) matches the reference (`rewrite-peek-island-1`, the lead 12-06): the ragged island of what is lifted, in the place and in a place next door once something in it is lifted, on dark ground, in clear weather and in a storm. Its rim is the reference's own soft ragged mask (`rewrite-peek-edge-1`): the one mask over the nine places that the walk's veil uses (`render/veil.mjs`, opened in eighths of a tile by a disc of two tiles and dithered per pixel at 8 px a tile), the grass running out to a broken edge, no fade colour. Step 2 first drew told land round it, then a tile-stepped fade ring; both are gone. It is still free.
- **The top bar's corner** is the place he is in at 1 px a tile, live. The reference has a grid of dots for the reach.
```

and to "The stills": look around and the top bar's corner are judged beside mocks 2 and 6, and the soft edge beside the pixel desk's `strips-real.png`.

## The other five steps

The briefs come later. "Save" means the job is in the save chain and takes the next format number.

| Step | Scope, one line | Waits for | Can run beside |
| --- | --- | --- | --- |
| 3 | Marks by size (Loikas last seen, fruit and pods, landmarks, gates), the cursor place by place, the card under the map; the trodden line; the names in `map.bin` | Step 2. Save. The editor's words for the card. The game designer on how a sighting ages. The land chain for landmarks: the names and "?" marks come from the hold (`rewrite-land-hold-1-3`) and the join; before them a builder reads the baked `holdLandmark` | The dock work. Not another save job; not the join (it changes `map.bin`'s format and bakes again) |
| 3L | The layers (added 2026-12-03, section "Step 3L" below): step 3's marks sorted into layers and switched by holding Call; then the mibis' layer in full (her bed, where she keeps, the kinds seen in a place) | Step 3. The lead's look at the mocks (`runs/rewrite-map-layers-1/`). The editor's words. Its second job: save, and `rewrite-save-pages-1` | The land chain, the dock work. Not step 4 or 5: one map screen, one drawer, one set of keys |
| 3W | The weather and the reach on the map (added 2026-12-03, section "The reach view, element by element"): the storm's dark over its columns with its edges and its bolt, its heading, the cell a strike is aimed at, the skull where the Probe broke, the reach's dashed square, the Map row on the set-out's reach view, the pawn's jitter | `rewrite-map-3` (the marks' table and its drawer). A mock of the storm on the reach for the lead (rule 3). The pixel desk: the skull at 20 px. No save, no baked land data | The save chain, the land chain, the dock work. Not another job on the map screen (`rewrite-map-3b`, `-3c`, step 3L, steps 4 and 5) |
| 3T | Told land that reads as a map (added 2026-12-03, same section): told land drawn from the land's 1 px picture through a `told` table of the tile set, so the Station's roads and rivers show before he walks; if its pair does not read, the realm's lines over the blocks, with the stairs and the destinations | Pictures first, to the lead and the owner: it changes the told land he saw in the mocks. `rewrite-map-3` (it sets the tone in the same function). The pixel desk's table. The second way: the land chain (the realm's lines) and a new format of `map.bin` | The save chain, the dock work. Not another job on `render/mapanswer.mjs` or the map screen; the second way not beside the join |
| 3E | The Probe's other readings (added 2026-12-03, same section): Energy found (the bolt; hollow for a warm stone), the slow beat, the dew's prints, the corner marks on a find the sweep has just shown; the bottom line's words for the marks | Step 3 whole (`rewrite-map-3b`'s `rules/tracks.mjs` and its fields). An architect's brief first: what is derived and what is saved. Save (planned: one byte a place). The pixel desk: the bolt, the hollow bolt and the beat at 20 px | The land chain, the dock work. Not another save job; not another job on the map screen |
| 4 | One target; the band's arrow; the way through places he knows and its price in light; way back; the edge cue in place of the glints | Step 3. Save (6 bytes). The editor's words; the UI desk's band | The land chain, the dock work |
| 5 | His own marks: eight, four shapes, dropped at the close size | Step 3. Save (40 bytes); the converter carries the reference's pins | Step 4 only if the save chain lets one follow the other: they share `rules/map.mjs` and the map screen, so I would run them in order |
| 6 | Go there: across places already walked, 10 light a crossing | Step 4 (it walks the way's own search). The game designer: light only, or time against the storm too. No save field of its own | The land chain, the dock work, step 5 |
| 7 | The Station's map room on the same file and save; marks set at home; told by a Loika | Steps 3 and 5. The dock work whole (`rewrite-dock-format-1`, `-pack-1`, `-read-1`, `-land-1`): marks set at home arrive with the land. The Station desk. The game designer's and the editor's ruling on a Loika telling, before any build | Its three parts are three jobs; told by a Loika touches `rules/` and the save, the map room does not |

- **Step 3's design is `runs/rewrite-architect-16/final.md`** (2026-12-03): three jobs, `rewrite-map-3` (the tone, the landmarks in `map.bin` format 2, the marks' table, the cursor), `rewrite-map-3b` (the save's fields and their marks) and `rewrite-map-3c` (the card). Where that report and this row differ, the report holds: a sighting does not age beyond today or an earlier day, gates and landmarks need no save field, and `exp.trail` is not what fills the trodden line.
- **Step 3W's design is `runs/rewrite-architect-19/final.md`** (2026-12-03): a mock job first (`rewrite-map-3w-mock-1`, pictures only, for the lead's look), then two build jobs: `rewrite-map-3w` (the weather: the storm's dark through the light's `storm` table laid over the land, its edges, bolt and heading, the aimed cell, the skull, the would-be storm on the start map; one new file, `render/mapweather.mjs`) and `rewrite-map-3w-2` (the reach: the dashed square with a ring of land past it at the reach size, the Map row on the reach view's menu after End expedition, the pawn's jitter). No save field. The pixel desk owes the skull at 20 px (`reuse_skull_20`). Where that report and the 3W row differ, the report holds.
- **Step 3L sits between 3 and 4** because it sorts the marks step 3 draws and takes a key before step 4 hands out the last free ones. Its first job touches no save; its second is one more link of the save chain.
- **Steps 3, 4 and 5 are a chain in the save chain.** The dock work and the land chain's last eight jobs run beside all three, the join excepted.
- **Step 3 is the one that meets the land chain:** the landmark names are the maker's. If it starts before the join, it bakes from today's places and the join bakes the maps again.
- **Rule 3 (pictures before a build) is met by the proposal's mocks** for every step; each step still ends on stills beside them. Not for 3W and 3T: the mocks show the storm on the start map only (mock-7) and told land as plain blocks, so each of the two starts on a picture.
- **Steps 3W, 3T and 3E are what no step brought** of the reference's reach view; the section below says which element each brings and the order I propose. None is queued and none has a brief.

## The reach view, element by element

Added 2026-12-03 (rewrite-architect-18). The lead's order, bus cc19fc6d27: "list each thing the reference's reach view shows and name the map step that brings it; anything no step brings is a gap to add."

The reference's reach view is `drawReachView` (`index.html` at f901589, `:5215` to `:5280`) with what it calls: `paintLand` (`src/render/landpaint.mjs`), `cellMark` (`src/render/map-paint.mjs`), `drawEdgeMarks` (`:5290` to `:5379`), `mapSigns` (`:5114` to `:5133`), `signSprite` (`src/render/map-signs.mjs`) and `drawInset` (`:5380`). A line number below is `index.html`'s; a file name is under the reference's `prototypes/exploration/`. The pair is `runs/rewrite-screens-map-lines-1/pairs/reach-reach-view.png`.

**Why the pair's right side is flat tones.** The reference paints whole every cell its sweep has shown (`S.seen.rev`: the nine round him at the set-out), with the roads, rivers and cliff lines over it. The rewrite, by the proposal's 2.2, draws full colour only where he has been in or a tile is lifted, so at the set-out all 25 places are told: 16 flat blocks a place, dimmed. Where he has walked, the rewrite's picture already holds what the reference draws as lines: the road's sand, the stream, the ford, rock and the cliff's face are the land's own pixels at 3 px a tile (`runs/rewrite-map-layers-1/mock-reach-land.png`, a save with the reach walked). So what the pair lacks is on told land and in the marks, not in seen land.

"Built" names the step that built it. "NO STEP" is a thing no row of the steps table brought; the arrow names the step it goes to (the gaps table below). The reference's reach view draws no rain, no fog bank and no night veil: those are its full map's (`drawMap` `:5439` to `:5473`).

| # | The reference draws | Its code | The rewrite now | The step |
| --- | --- | --- | --- | --- |
| | **The land** | | | |
| 1 | The view's ground, ink | `:5219` | The map's dark: ink with the night's dots (`render/mapland.mjs` `mapland_dark_fill`) | Built (step 1) |
| 2 | The land, a block of 18 px at a time (4 x 4 a place): meadow, wood, rock, beach, water and deep sea, each the art desk's seamless map tile. The lead's "stones" are the rock tile's own pebbles | `landpaint.mjs:54` to `:56` | Seen land: the place's own picture (`render/mapland.mjs`). Told land: the 1 px picture's pixel through `told` (`render/mapanswer.mjs` `answer_survey`, step 3T) | Built (step 1), different on purpose. What told land lacks is rows 10 to 15 |
| 3 | Raised land one step lighter | `landpaint.mjs:62` | No lighter tone: the picture is the walk's, which the reference does not tint either (`:5148`); the cliff's face shows the step | Built (step 1), different on purpose |
| 4 | The coast: beach, shallows and deep sea along the shore's line | `landpaint.mjs:58` to `:61` | In the picture where seen; the block's colour where told | Built (step 1) |
| 5 | Land not shown yet: ink with the night's dots, and the signed soft edge onto shown land | `landpaint.mjs:49`, `:81` to `:86` | Told land in dim blocks; the dark only off the land; the soft seen edge (`MAPFILE_EDGE`, the `fade` table) | Built (steps 1 and 2), different on purpose |
| 6 | A place's three states: never been in (a step darker, dotted), been in (light dots), explored (clear) | `landpaint.mjs:75` to `:77`, `cellFog` `:1532` | Two states, seen and told. A place explored (60 %) does not show on the map | NO STEP → step 4. The proposal's answer is the card's share ("Pond · 22% seen"), which `rewrite-map-3c` leaves out: no words are ruled |
| 7 | The storm's dark over the columns it covers | `landpaint.mjs:76`, `stormCovers` `:1634` | Nothing. The band is kept (`state/weather.mjs` `weather_covers`) | NO STEP → 3W |
| | **A place's own mark** | | | |
| 8 | A landmark's mark at its spot once he has been in the place: a slate silhouette, full colour once explored; one picture a kind (windstep, hollow tree, split stone, reed pool) | `map-paint.mjs:18` to `:26`, `:5225` | Nothing | Step 3 (`rewrite-map-3`): "a landmark on its tile ... the "?" piece until he has found it, then the found piece". One piece for every kind, and told before he has been there: the proposal's 2.1 |
| | **The strike** | | | |
| 9 | The cell a strike is aimed at, a turn ahead: yellow dots over the cell and the bolt | `:5228` to `:5233` | Nothing. Kept: the map's warned strike and the stray (`state/strike.mjs`) | NO STEP → 3W |
| | **The edge marks** | | | |
| 10 | Cliffs: one ink pixel along every block edge between two levels | `:5328` to `:5333` | Seen: the cliff's own tiles in the picture. Told: nothing; the keep list's rim row waits for the pixel desk's colours ("The pixel desk's work", above) | Seen: built (step 1). Told: NO STEP → 3T |
| 11 | Stairs: the ramp piece at the stair's port; it blinks when a refused step names it | `:5324` to `:5334`, `:5288` | Seen: the stair's tiles in the picture. No mark, no blink | NO STEP → 3T, its second way only (the ramps are the realm's) |
| 12 | Roads: the realm's trails, orange lines 2 px wide | `:5339` to `:5340` | Seen: the road's sand in the picture (the keep list, colours 136 and 141). Told: nothing | Seen: built (step 1). Told: built (3T, the land's own sand, a thicker thread than the realm's line) |
| 13 | Rivers: the realm's streams, sky-blue lines 2 px wide | `:5339` to `:5340` | Seen: the water's tiles in the picture. Told: only where water is a block's commonest colour | Seen: built (step 1). Told: built (3T, the land's own water, banks and lakes too) |
| 14 | Bridges (a bark-rimmed plank) and fords (three pale dots) | `:5341` to `:5344` | Seen: in the picture (the ford's sand is kept). Told: nothing | Seen: built (step 1). Told: NO STEP → 3T |
| 15 | A destination's ring in its cell's upper left once the cell is shown (a pass, falls, a spring, a ford, a bridge and others), coloured by kind | `:5346` to `:5348` | Nothing. The Probe's page has the ring's sign tile (`tile_ring`) | NO STEP → 3T, its second way only |
| 16 | Scree and earth banks on a cell's side, muddy water in it; the pin a refused step leaves there | `drawSoftMarks` `:5357` to `:5374`, `addPin` `:2687` | Nothing. The side codes 7, 8, 9 are loaded (`state/stones.mjs` `sides`) | None: no gate mark and no gate line since `gates-off-map-2` (12-22): the scree and mud sides can be walked, so the mark said "gate" where he simply crosses. A true gate mark waits for a partner who crosses mud and scree |
| 17 | The partner's ring: gold dots over the cells one ring past the reach | `:5376` to `:5378` | Nothing: no partner walks along | NO STEP, none proposed: it comes with the partner, not with the map |
| | **The signs** (up to four a cell, at 2x at the first tier, faded when a turn old) | `mapSigns` `:5114`, drawn `:5237` to `:5245` | | |
| 18 | Tracks: two paws where the Probe read three or more creatures | `cellSigns` `:1428`, `:5128` | Nothing | Step 3 (`rewrite-map-3b`): `rules/tracks.mjs`, and the card and the bottom line say it; the map draws no paw prints (owner 12-20: "take them off") |
| 19 | Paws in a kind's colour where a herd of a kind he knows stands now | `:5129` to `:5130` | Nothing | NO STEP, none proposed: it reads where creatures are now, which no layer does (step 3L's rule) |
| 20 | The dew's prints, turned toward the dew, on his own cell | `:5118` | Nothing on the map. Reading prints is built (`rules/prints.mjs`) | NO STEP → 3E |
| 21 | The slow beat: a pod not found yet | `cellSigns` `:1433`, `:5127` | The signed `beat` piece in the place's mark row (reach and close size, Finds), faded a turn after the sweep; "slow beat" in the reach view's line (rewrite-sweep-signs-2: `rules/sweep.mjs`, `state/map-signs.mjs`, `pl_signs`, save format 38). The walk's "Face the beat" reads the hidden pods | Built |
| 22 | The bolt: Energy found (a charged stone on a seen tile, kept until taken) or a charge the Probe read; hollow for a warm stone | `:5124`, `:5127`, `foundEnergy` `:1593` | The charge the Probe read: the signed `bolt` piece in the mark row (same sizes and ageing as the beat), "bolt" in the line (rewrite-sweep-signs-2; a place not held reads the far-place record and the stone as made). Not built: Energy found and not taken (priority 9, `foundEnergy`) and the hollow bolt of a warm stone | Built in part. Left: found Energy and the hollow bolt (a piece for it, a rule for "kept until taken") |
| 23 | A pod seen and left behind | `:5125` | Nothing | Step 3 (`rewrite-map-3`): "a pod on its tile at the reach" |
| 24 | The skull where the Probe broke | `:5121` | Kept and cleared, not drawn (`state/strike.mjs` `strike_skull_at`) | NO STEP → 3W |
| 25 | His own pin (1 Energy) | `:5119`, `:1917` | Nothing | Step 5: "His own marks: eight, four shapes"; the converter carries the pins |
| 26 | A beacon, lit or not | `:5122` | Nothing, and no beacon rule | NO STEP, none proposed: seed 61's 320 places hold no beacon |
| 27 | The burrow's gate and the deep sign | `:5120`, `:5127` | Nothing | None to build: the land's generator sets no gate, mouth or deep cell (`src/gen7/region.mjs:153`) |
| | **Him, the flag and the frame** | | | |
| 28 | The flag on the start's cell at 2x; at the upper left on his own cell | `:5246` to `:5247` | The 20 px flag piece on the flag's tile (`render/map.mjs` `flag_draw`) | Built (step 1) |
| 29 | The storm's heading: an arrow at the band's leading edge | `:5250` | Nothing | NO STEP → 3W |
| 30 | Him: the walk's own pawn at 2x, facing his way (a small pawn at the second tier) | `:5252` to `:5255` | The pawn in the middle of his place (`pawn_draw`) | Built (step 1) |
| 31 | The pawn jitters when a step is refused | `:5254` | Nothing. No bump is made there: `rules/map.mjs` `map_step` refuses with its words and emits no event (only the dark Probe's refusal bumps), and the page draws a frame again only in a place (corrected by rewrite-architect-19) | NO STEP → 3W (`rewrite-map-3w-2`) |
| 32 | Orange corner marks on his cell | `:5256` to `:5259` | The same (`brackets_draw`) | Built (step 1) |
| 33 | A soft dark rim inside the reach's square | `:5260` to `:5265` | Nothing | NO STEP → 3W, as the proposal's dashed square (mocks 1 and 3), which no step's row has |
| 34 | Corner marks for about a second on a cell the sweep has just shown that holds a sign or a landmark, with a line in the message | `:5266`, `sweep` `:1680` | Nothing | NO STEP → 3E |
| 35 | Amber dashes round the square while look around is held | `:5268` | Nothing | None to build: look around is held only in a place (`peekable` `:7802`), so the reach view never draws them |
| | **The band under the map** | | | |
| 36 | The place he stands in: "Meadow · explored · 1 pod waits there" | `bandCell` `:1538`, `:5277` | The bottom line says the place and "explored" (`ui/lines-map.mjs`); not the pod or the count to take | NO STEP → 3E |
| 37 | The flag and "End expedition here", or the way home | `:5278`, `sendHint` `:781` | Back's label says "End expedition"; no way home | Step 4: "way back" |
| 38 | A note, in an amber box at the band's left | `:5272` to `:5274` | The message box, centred over the bottom line (`ui/screen.mjs`) | Built (`rewrite-screens-map-lines-1`), placed differently |
| 39 | The strip, the lead's "side strip": the whole land at 6 px a place (96 x 120): shown places faded, places been in full, the rest night; the storm's two dashed edges; his pins; skulls; the reach's amber frame; him, a blinking dot | `drawInset` `:5380` to `:5394` | Nothing. The top bar's corner is his place, not the land | NO STEP → 3W. The proposal has no strip (the whole land is one of the map's sizes), but the set-out's reach view cannot open that size: the Map row is offered in a place only |
| | **The screen round it** | | | |
| 40 | The top bar's reach grid, a dot a place of the reach | `drawReachGrid` `:6079` | The corner map | Built (step 2), different on purpose |
| 41 | The goal line under the top bar | `drawGoalBand` `:6169` | The same | Built |
| 42 | The bottom line's words for what the cell he faces holds: its signs ("bolt", "tracks"), stairs, scree, a bank, a landmark's name, "N to take" | `mapContext` `:7445` | "<here> · Ahead: <side · ><land or landmark name> · <signs>", with scree and earth banks by the manifest's side code, "shore", "high cliffs" and "more land" for a step off the land, the signs "pod found" and "tracks" (rewrite-reach-signs-1: `rules/map-ahead.mjs`, `ui/lines-map.mjs`). Not built: stairs up and down, "N to take", the sign the game keeps nowhere (deep), pins, skulls | Built in part. The signs "slow beat", "pod found", "tracks" and "bolt" are built (rewrite-sweep-signs-2). Left: stairs need the cells' levels in the realm pack; "N to take" needs a count over a place he is not in |
| 43 | A sign met for the first time says its line once | `noteSigns` `:7491`, `noteMapMarks` `:7482` | Only the flag's and the fruit's are spent (`docs/differences.md`) | NO STEP → the job that draws a mark spends its once-flag: 3E (the bolt, the beat), 3T (the ring, the trail) |

43 rows. 11 are built; 6 come with a step that has its row (step 3: rows 8, 16, 18, 23; step 4: row 37; step 5: row 25); 24 say NO STEP; 2 are never drawn on this land or this screen (27, 35: none to build). Of the 24, three propose nothing (17 a partner's, 19 a rule the layers refuse, 26 no beacon on the land) and 21 are gaps to add. Four of the 21 (rows 10, 12, 13, 14) are built for seen land and lack only told land.

### The gaps, by the step they go to

| Step | Rows | Size | What it needs | Not beside |
| --- | --- | --- | --- | --- |
| 3W, new | 7, 9, 24, 29, 31, 33, 39 | M | No save field and no baked land data: the band, the aimed strike and the skulls are in the game's record already (the bump is the page's effect, and row 31 needs the refused step's event first). The bolt is in `assets/weather/`. The heading's arrow may be the desk's signed `arrow_E_20` and `arrow_W_20` (made for step 4's target). From the pixel desk, signed: the skull at 20 px (the Probe's page has it at 40 px, `tile_skull`). A mock for the lead first | Any job on the map screen or its drawer: `rewrite-map-3`, `-3b`, `-3c`, `rewrite-map-layers-2`, steps 4 and 5 |
| 3T, new | 10, 11, 12, 13, 14, 15, part of 42 and 43 | S the first way, L the second | The first way: nothing new in `map.bin`; one `told` table in the tile set from the pixel desk; 672 more bytes while drawing. The second way: the realm's trails, streams, bridges, fords, destinations and stairs a place, in `realm.json` (from the reference's sector today, as `parity/bake-realm.mjs` reads its blocks; from the port's `src/land/roads*.mjs` and `streams*.mjs` after the join), a new format of `map.bin`, a line drawer, the ring's and the stair's pieces | A job on `render/mapanswer.mjs` or the map screen. The second way: not beside the join, nor beside `rewrite-map-3` (it bakes format 2) |
| 3E, new | 20, 21, 22, 34, 36, part of 42 and 43 | M | An architect's brief first. Energy found is derived for the nine places the game holds (a stone on a seen tile that holds a charge or is warm); a far place's stones are the baked ones as made (`docs/differences.md`, the stones' lines), so a far bolt and the Probe's readings (the beat, a charge) need a field: built as one byte a place beside `pl_tracks`, `pl_signs`, the converter from `map.signs{}.b` and `.k` (rewrite-sweep-signs-2, format 38; the far charge is read from `fp_ch`, so the sign needed no second record of it). The bolt and the beat are drawn from the pixel desk's signed pieces at 20 and 40 px; the hollow bolt is not | Found Energy and the hollow bolt: a job on the map screen |
| 4, joined | 6 | XS more | The editor's line for the share of a place seen, with the way's price that step 4 already asks the editor for | as step 4 |

**3W in one line each.** The storm on the reach and on the whole land: the covered columns through the light's `storm` table (the light pack's, the one the walk draws an overcast place through; the tile set's pack holds none), the band's two edges dashed, the bolt at its top (mock-7), the heading's arrow at its leading edge. The cell a strike is aimed at: the yellow dots and the bolt. The skull's piece on its place. The reach's dashed square at both sizes. The Map row on the set-out's reach view, opening at the whole land: with the storm's column and the dashed square on it, the whole land says what the strip said, larger, and the reference's own menu has "Full map" there. The pawn's jitter on the map. The storm, the strike and the skull belong to "the map itself" in step 3L's groups: never switched.

**3T: two ways, and a pair decides.**

1. **Told land from the 1 px picture.** `map.bin` already holds every place at 1 px a tile, and at that level the baker's keep list holds the road's and the ford's sand. Told land is drawn from it, enlarged to the size, where it draws the 16 blocks today: roads, streams, rock, wood and the cliff's face then show on told land, dim, with no new byte in the file. One function changes (`answer_survey`).
2. **The realm's lines over the blocks,** as the reference draws them: trails and streams as dim lines, bridges, fords, the destinations' rings and the stairs as pieces. It needs the land chain's data, a new format and a line drawer (the gaps table).

- **Measured, the tables only** (throw-away script, the tile set's tables and the walk palette): through `veil` the road's sand (136, 141) becomes 51 and 174 (brightness 78 and 100), apart from grass (102, at 68) and water (158, at 58). Through `veil` then `dark`, the tone `rewrite-map-3` builds, both sands and the meadow become one colour (160), and water (2, at 41) is 4 points from grass (154, at 45). So the first way needs its own table: one `told` table in the tile set, made by the pixel desk so that sand and water keep a colour of their own, in place of the two tables chained. It is one lookup where there are two.
- **Both ways change the told land the owner saw** in mocks 1, 3 and 7 ("coarse dim blocks ... the land's rough shape and nothing else", proposal 2.2). So pictures go first, to the lead and then to him (rule 3): the set-out's reach on seed 61 beside the reference's, told land each way.
- **My recommendation: the first way.** It is a tenth of the work, waits for nothing in the land chain, and keeps one source for the map's land (the place's own pixels). It does not bring rows 11 and 15 (a stair's mark, a destination's ring): they stay gaps until someone asks for the second way.

### The order I propose

What makes the reach view read as the reference's, in the order he would feel it, against what each waits for:

| Order | What | Why here |
| --- | --- | --- |
| 1 | Step 3 as queued: `rewrite-map-3`, `-3b`, `-3c` | The marks the pair lacks most are already in it: landmarks, gates, pods, fruit, the trodden line |
| at once, beside 1 | 3T's pictures (a mock job, nothing under `src/`) | The flat first screen is the largest thing in the pair, and its fix needs his yes before a build |
| 2 | 3W | The storm is a danger he cannot see on any map today. No save: it runs when the map screen is free, after `rewrite-map-3` if the save chain keeps `-3b` waiting, else after `-3c` |
| 3 | 3T, the way the pictures chose | After `rewrite-map-3` (the same function, and its format 2) |
| 4 | `rewrite-map-layers-2`, then 3E | 3E is a save job after `-3b`; its marks take a group of step 3L's switch (the bolt and the beat are finds) |
| 5 | Steps 4 to 7 as they stand, step 4 with row 6 | |

After order 3 the set-out's reach view holds everything in the lead's list but the bolt; after order 4, the bolt.

## Step 3L: the layers

OWNER 2026-12-02 21:2x: "the layers in the map should also show mibis locations: graze, sleep, kinds, etc. once we build the layers". The proposal left a layers menu out (its 2.7: seven keys have no room for one) and sorted marks by size instead. This step keeps marks by size and adds a switch that needs no menu. The mocks, the facts table and the reasons are in `runs/rewrite-map-layers-1/final.md`. **Nothing here is built until the lead has looked at those mocks** (rule 3).

**The rule of every layer:** it draws only what the save says he has seen, read or been told. No layer reads where a creature is now.

### The layers

Every mark belongs to one group. The map itself is never switched.

| Group | Marks | Whose step draws them | Source in the record | Bytes |
| --- | --- | --- | --- | --- |
| The map itself, always on | The land seen over told over dark; him; the flag; the reach's dashed square; landmarks; gates; the storm's column and the weather; the cursor and the card; the target and its way; his own marks | 1, 3, 4, 5 | as those steps have it | none new |
| Mibis | A Loika last seen; (second job) her bed found, where she keeps by day, the kinds seen in a place | 3, then 3L's second job | `seen_cell`, `seen_x`, `seen_y`, `seen_turn` (`rewrite-save-pages-1`); the tracks of step 3; three new fields, below | 4,480 planned, second job only |
| Finds | Fruit, pods and energy he knows of and has not taken; a pod he left | 3 | step 3's "things known and not taken" | none new |
| Trail | The trodden line | 3 | step 3's field | none new |

**The states, one cycle:** All marks (Mibis and Finds) → Mibis → Finds → Trail (the dots, the land, the flag, him) → Land only → All marks. The map opens at All marks the first time; after that it opens at the state he left it in, for as long as the page lives. The state is the screen's: one byte in `ui/map.mjs`, not saved (the save keeps no screen).

The table is data: `LAYER_MIBIS = 1`, `LAYER_FINDS = 2`, `LAYER_TRAIL = 4`, and `MAP_SHOW = [3, 1, 2, 4, 0]` in `data/map.mjs`. Each row of the marks' table names its group; the drawer skips a row whose group is off. No mark is tested by name.

**Why the storm, gates and landmarks are not layers:** the storm is a danger and must not be switched away; a gate or a landmark is part of the land he has learned, like the river. The trodden line is switchable because it runs across everything else.

### The keys

- **Holding Call steps to the next state, once a hold.** A tap of Call stays what it is (the size on the menu's Map; the call next door on the set-out's reach view). Back closes. The pad and the check button stay free for the cursor (step 3) and the target (step 4).
- It is the hold the field already has (`PEEK_MS`, `hold_can` and `hold_set` in `main.mjs`): on the map the hold is free today, so no key changes its meaning. While a hold can begin, a tap fires on release, as in the field.
- The same hold on the three screens that draw the map: the start map, the set-out's reach view, the menu's Map.
- **The bottom line** names the state, then the keys: `<state> · <the editor's words for what Call does> · hold Call · layers`, with shorter forms for a narrow line (`ui/screen.mjs` already picks the longest that fits). Stand-in words, the editor's to rule: "All marks", "Mibis", "Finds", "Trail", "Land only", "hold Call · layers", "hold · layers".

### The mibis' layer

| What he learned | Reach (3 px a tile) | Whole land (1 px a tile) | Record |
| --- | --- | --- | --- |
| A Loika last seen today | The signed 20 px "last seen" piece on her tile | Her kind's 12 px picture in the place | `seen_*` |
| Last seen on an earlier day | Her 12 px picture through the set's `fade` table, on her tile | the same picture as today's: age does not read at this size | `seen_*`, `seen_turn` against the day's first turn |
| Her bed, found | The signed 20 px bed piece on the bed's tile | A red pip of 6 px at the place's bottom left | new: `bed_x`, `bed_y` by creature, her place in `keep_cell` |
| Where she keeps by day (the owner's "graze") | The signed `keeps_20` ring on the haunt's tile (`keeps_40` at the close size) | not drawn | new: `keep_x`, `keep_y`, three slots a creature (water, grass, the third) |
| The kinds seen in a place | For kinds without a routine: the kind's 12 px picture, in a row at the place's top left | The 12 px picture of every kind seen there, two a row | new: `kinds_seen`, 32 bits a place |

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

## The Station's map room: the pane

The map room's picture is the Companion's own map drawer looking through a window at the docked save (`render/mappane.mjs`): 14 x 9 places at 2 px a tile, 672 x 504 palette numbers, drawn a view at a time because the drawer's view is smaller. There is no second drawer and no second idea of "known". Four changes to how the one drawer draws are options of its request (`render/map.mjs` `layers_draw`, `render/mapmarks.mjs`), named for what they draw; the Companion's own screens leave them off and come out as before:

- `no_weather`: the storm and the fog bank are left out (the save at home holds the last expedition's storm).
- `own_on_top`: his own marks are drawn after every other mark, as the signed 20 px pieces at 1x, then the reach square, the cursor and the way over them (the way draws over his marks; they are not recoloured).
- `hide_loikas`: a table by place; where it holds 1 (the places the way to the target runs through) the Loikas' marks (seen today, seen earlier, the kinds seen) are left out.
- `trod_colour`: the trodden dot's one colour (`MAPTROD_WHITE`) is drawn in the room's own (`MAPTROD_ROOM`, palette 45, the pink). The dot is the signed piece; a 2 px dot would be a new piece from the pixel desk.

The outline of the land new since he left is the pane's own: the Station keeps `mappane_seen_take`'s record (every place's seen rows, a place he has been in whole: 40,960 bytes) at each lift, and the pane draws a 1 px cream line with a dark pixel outside it round the tiles seen now and not in that record.

**Call's whole land** is the pane's second level: `room.level` is `MAPPANE_LEVEL` (14 x 9 places at 2 px a tile, from `room.col` and `room.row`) or `MAPPANE_LEVEL_WHOLE` (all 16 x 20 places at 1 px a tile, 384 x 560, centred across and scrolled down by the Companion's own `map_whole_top` so the cursor's place, or with none the place the way starts at, stays in the 504 px). The outline and the options are the same at both levels.

## The Station's map room: the docked save reaches the Station (map-room-pane-station-1)

OWNER 2026-12-08: "build the map room (map step 7) as the pictures show".

- **The dock carries the save:** `station_offer` writes the Companion's save as its own codec text into the shared file (`doc.save`, `main.mjs` `save_text`: the record written from the game, then `codec_write`). The Station never reads the Companion's own storage key.
- **The Station's pane module** (`station/station/src/map-pane.mjs`) decodes `doc.save` with the Companion's `codec_read` and `restore_load`, takes this dock's plan with `station_in_read` and `dock_plan_take` on the working copy (never written back: the Companion takes the plan at lift), loads the land's files through the `store/` readers (`tiles_load`, `walkart_load`, `creatureart_load`, `mapart_load`, `set_build`; `read(name)` is how a file is got: a page fetches `baked/`) and calls `mappane_draw`. The copy stands at `last_start`, as the reach view does.
- **The picture** is registered by `pictures.mjs` as kind `mappane`, its id the digest of the window, cursor, plan and dock; the old id is dropped, as the lineage picture's is; the draw time is printed. No caching: the plan holds it back until measured.
- **The record of the land seen** is kept at lift (`intents/frame.mjs`, `st.mapSeen`, base64); a save that did not carry the land, or files that did not come, leave no record and no outline.
- **The Station's tree imports named files of `src/`;** `src/` never imports the Station (`docs/architecture.md`).

## The Station's map room: the screen (map-room-screen-1)

OWNER 2026-12-08: "build the map room (map step 7) as the pictures show". Pictures 1 and 2 of the walkthrough; marks and the target are the next job's.

- **The way in** is a door on the Probe bench (`bench.json` `regions.door`, one plate with one word between the two modules, drawn and offered only while the Companion is docked). ✓ on it opens the room (`intents/map.mjs` `open`); the Home key's ladder is unchanged. ← returns to the bench with the ring on the door; a lift while he is in the room puts him on the bench.
- **The screen** is `map.json`: the pane (the picture of `map-pane.mjs`, 672 x 504) and the card (the Companion's own `map_card_lines`, up to ten, the place's first line as the card's title). Before the cursor has moved the card counts the trip: the places with a trodden line, and how many of them he had not been in at the last dock (`mappane_trip`, against the record kept at lift; with none kept, the walked count alone). The face draws it in `screens/map.c`; the view is `views/map-props.mjs`.
- **The cursor and the window** are the room's state (`UI.map`, `map-room.mjs`): the pad's steps (`step:up | down | left | right`, the face's stepper) move the cursor one place over the whole land and the window follows the fewest places that keep it in view; the first press shows the cursor in the middle of the window. The window opens round the last set-out. The picture is asked of `map_pane_now` and shows when it is made; the card is read from the same request, so the picture and the card always agree.
- **Call** on this one screen is the map's own key: the whole land, and Call again returns to the pane. It shows no key tags here; every other screen keeps Call as it is (`intents/frame.mjs` `call` says why).
- **The reach square** (the dashed square round the last set-out) is drawn in the pane only while a target is set, and never for a save that has not set out (`last_start` -1): the Companion's own screens keep drawing it as they did (`ask.no_reach_square`).
- **✓ does nothing yet** and the bottom line has no ✓ word.

## Not verified

- The reach view, element by element: the list is from reading the reference's draw code and one pair, not from running the reference. Not read: `dewDir` (row 20), `softMarkPB` and `wadeMarkPB` (row 16), `sendWay` (row 37), the sector's maker (`sectorOf`: what a line's points and a destination's kinds are). Not measured: any picture of told land drawn the first way (the tone's numbers are the tables', not a still's); how many 1 px pixels of a seed are the road's sand; 3W's, 3T's and 3E's sizes (my estimate, no brief yet); beacons on the 47 other seeds (seed 61 has none).

- Step 3L: the hold of Call on a real key (the browser's hold is the only one built); the bytes are planned, not measured; whether a Loika's haunts and bed are always in one place (the second job reads the reference and keeps a place a row if not).

- The sizes are seed 61's, from the proposal's pictures (`land.py`). The game's own drawer may draw a few pixels differently, so step 1's sizes may differ by a little.
- The two baker rules were weighed on eight places of one seed.
- The time to bake a seed's map, and to draw the whole land in the browser and on the P4.
- That the reader's view picture needs no new LVGL call for the corner map (step 2 says).
