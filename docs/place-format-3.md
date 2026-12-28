# Place format 3: a place as bytes, and the region that packs 320 of them

Architect's decision, 2026-12-03 (rewrite-architect-12), for the lead's order of 12-02 20:38: "F1, place format 2 and binary art, is the C port's first job: have an architect brief it now." Read at main `1a134fd`. **Built by `rewrite-place-bin-1`:** the numbers (`data/place-file.mjs`), the writer (`land/place-pack.mjs`), the reader (`store/place.mjs`), the bridge (`tools/place-pack.mjs`) and the check (`tools/place-check.mjs`: 15,360 of 15,360 places equal). **The spawn areas are added by `rewrite-place-spawns-1`** (header byte 35 and the areas section; no new format number: the land's places are packed again, the sections before the areas do not move and the fits start the areas' padded bytes later, as their `at_fit` says). **Step 2 is built by `rewrite-place-bin-2` (commits `34aea01` and `7af4753`):** the game reads the record, and `baked_place_load` and `place-check` are gone. The jobs are in 'The order' below; each one changes this page in the commit that builds its part. Format 1 (the JSON files the baker writes and the bridge reads) is `docs/place-format.md`.

The cause is `runs/rewrite-arch-review-1/final.md` 6.1: the baked place is parsed JSON carried into the running records, so the rules compare sides as `'N' 'S' 'W' 'E'`, the drawer walks lists of objects, and a C port would need a JSON parser. The model is `map.bin` (`docs/map.md`): numbers in `data/`, a writer in `land/`, a reader in `store/`.

## In short

1. **A place is one flat record:** a fixed header of 80 bytes, then sections of fixed-width numbers. No words, no names, no nested lists. Little-endian. Every section starts on a multiple of 4 bytes.
2. **The reader is a view.** It checks the header and hands back a record of numbers and typed arrays that point into the file's own bytes. Nothing is parsed into new lists. The C port reads the same bytes through pointers.
3. **It holds what the game reads, and nothing else.** 14,604 bytes a place on average over the 48 seeds, against 61,620 as JSON. The keys of today's file that no rule or drawer reads are not carried (the list is below).
4. **A region is a directory over the same bytes:** a header, an index of 320 entries, the seed's other files and the 320 place records, each place deflated. 1.0 to 1.2 MB of places a region, against the hardware desk's line of 4.0 MB. Not a second format: one more set of fields in front.
5. **One format version is read.** A reader refuses anything but format 3. When the format changes, the number changes, the Station makes the land again, and the old reader is deleted in the same job.

## What format 3 changed (`rewrite-place-holes-1`)

One thing: **the cave family's three pieces are three kinds.** Format 2 folded the reference's `g`, `d` and `n` into one kind, so a hole could not be told from the burrow or the crack. Format 3 keeps them apart, in the fits' `kind` array (byte 0 of each fit's lists, see 'Fits' below):

| Kind | Code | The reference's letter | What it is there |
| --- | --- | --- | --- |
| `FEAT_BURROW` | 6 | `g` | the gate's burrow: one, at the top edge of the gate's place, dug open or shut (`burrowArt`, index.html f901589 :5707) |
| `FEAT_CRACK` | 7 | `d` | the crack of the deep place: one, on the swimmer's island, glinting once seen (`CRACK`, :5705) |
| `FEAT_HOLE` | 8 | `n` | a hole of a cave's floor, where a Tuikis dives and hides (`holeArt`, :5702; `nearestHole` :3606 reads exactly this letter) |

- **The code of format 2 was 6 for all three.** Nothing else in the record moved: the same bytes, the same order, the same sizes. A place of format 3 differs from the format 2 one of the same land in the `kind` byte of each of these pieces and in the `format` field, 2 to 3.
- **`feat_is_cave(kind)`** (`data/pieces.mjs`) is true for the three: the readers that mean "any cave piece" (`rules/front.mjs`) ask it. There is no `FEAT_CAVE` constant.
- **A format 2 file is refused** by `place_view` (`PLACE_VIEW_ERR_FORMAT`): the land is baked, not saved, so there is no migration; the Station makes the land again (`f901589-4`) and the 48 seeds' files are the new ones. This is not a save field and `SAVE_FORMAT` did not move.
- **The byte offsets are those of format 2** (the header and sections below); only the value of the `format` field at offset 4 and the kind codes above changed.

## Format 4 (`rewrite-bare-bit-1`): the bare tiles

One section more, **84 bytes a place** (a bit a tile of the 672): tile `i` of the walk grid is bit `i & 7` of byte `i >> 3`, set where the reference's terrain there is sand, path or earth (3, 5 or 7: `land/terrain-k.mjs` `TV_SAND`, `TV_PATH`, `TV_EARTH`). It is what the reference's `freshStrike` (index.html f901589 :1380-1387) prefers for a strike mark: ONE `rng.pick` over the reachable, untaken, non-block tiles of those terrains, else any. The terrain is the page's `place.terrain` (the picture's size, 26 by 30, the walk grid one tile in: `((y + 1) * place.w + x + 1)`).

- **Where:** after the spawn areas' padded bytes, before the fits; it has no start in the header (as the areas have none): `bare_at` in `store/place.mjs`. `at_fit` moved by 84 and so did each fit's own `at`; nothing else changed. The reader's field is `bare`, a view of the record's own bytes, asked by `mark_open` in `rules/strike.mjs`.
- **Cost:** 84 bytes in each record, 1,290,240 bytes in the 15,360 places of the land (about 27 KB a seed), in flash and, while a place is held, in its buffer: the bit is not copied into any record of the game's RAM.
- **Check:** `node tools/place-bare-check.mjs --old <the land before>`: all 10,321,920 tiles' bits equal the terrain read straight from the place files' own `place.terrain` (373,858 bare), and each new record is the old one with these 84 bytes put in and the offsets after them moved, byte for byte.
- **Land `f901589-6`:** the 15,360 places packed again from the same JSON; every other file of the 48 seeds is byte for byte the one of `f901589-5`.
- **Format 3 is refused** by `place_view`, as format 2 was.

## What the game reads of a place today

Counted by `runs/rewrite-architect-12/readers.sh` over `src/` without `land/`, `convert/` and the tests.

| Today's key | Read by | In format 3 |
| --- | --- | --- |
| `grid.w`, `grid.h` | every rule that walks (133 and 78 sites) | header `w`, `h` |
| `grid.tiles`, `reach`, `clear`, `shelter`, `press`, `steep`, `rimSteps`, `compId`, `raised` (a byte a tile) | `rules/walk.mjs`, `edge.mjs`, `landing.mjs`, `seen.mjs`, `sites.mjs`, `idle.mjs`, `stones.mjs`, `state/level.mjs`, `store/level.mjs` | the nine grid layers, a byte a tile, as they are |
| `grid.spawnPt` | `rules/landing.mjs`, `rules/dark.mjs`, `store/creatures.mjs` | header `spawn_x`, `spawn_y` |
| `grid.spawns` (`x`, `y`, `w`, `h`, `species`) | `rules/spawn.mjs` of `rewrite-species-4`: the reference puts a creature that is not an individual in its kind's spawn area first, then near a nest, then anywhere (`ensureLive`, index.html f901589 :2342-2370) | the areas section; the species word is its number |
| `grid.compOfSide` (with `mainComp` where a side has none) | `rules/landing.mjs` | header `comp_side[4]`, the fallback already applied |
| `grid.name` | `store/level.mjs`: the ground of a pod's shell | header `ground`, a code |
| `grid.openings` (`side`, `from`, `to`) | `rules/lines.mjs`, `rules/idle-lead.mjs`, `store/creatures.mjs` | the openings section; the side is a number |
| `grid.feats`, `grid.strikes`, `grid.findSlots`, `grid.podSlots`, and the same four in each of `grid.fits.list` | `store/level.mjs` into the level's lists; `render/ground.mjs` (find slots), `rules/dock-return.mjs` (pod slots) | the fits section: each fit's pieces in the level's own order, as bytes |
| `grid.fits.by` | `state/level.mjs` | header `fit_by[16]` |
| `place.w`, `place.h` | the drawers | `w + 2 * apron`, `h + 2 * apron` |
| `place.ground` (layers of tile numbers) | `render/ground.mjs` | the ground section |
| `place.decals` (`kind`, `x`, `y`) | `render/ground.mjs`, `render/decals-small.mjs` | the decals section |
| `place.props` (`kind`, `x`, `y`, `sortY`) | `render/world.mjs`, `store/creatures.mjs` | the props section |
| `place.canopy` (`kind`, `x`, `y`) | `render/world.mjs` | the crowns section (no place of the 48 seeds has one; the drawer reads it) |
| `id`, `cell`, `seed` | `store/set.mjs` | header `cell`, `seed`. The id is the cell's place in the world and is not stored |

**Not carried, because nothing in the game reads them** (the builder of `rewrite-place-bin-1` repeats the count and stops if one has a reader): `slot`, `biomeV`, `reference`, `mbplaceSha256`, `mbplaceBytes`, `origin`; `place.type` (it is "meadow" in all 15,360 places), `place.terrain`, `place.blockMask`, `place.rimSteps`, `place.top`, `place.heart`, `place.clues`, `place.finds`, `place.landmarks`, `place.openings`, `place.spawns` (the picture's copy of `grid.spawns`, each area shifted by the apron: the areas section holds the grid's own), `place.groundAt`, `place.softWade`, `place.softScree`, `place.pieces`, `place.shelter`, `place.strikes`, `place.signs`, `place.traces`, `place.stamps`, `place.banks`, `place.holdLandmark`; `grid.terr`, `grid.mainComp` (but as the fallback above), `grid.cave`, `grid.shade`, `grid.stamps`, `grid.signs`, `grid.traces`; a decal's `sortY` (equal to its `y` in every decal of the 48 seeds, and unread); a find slot's `chance` and all of its `kinds` but whether the first is a pearl; a pod slot's `on`, `forced`, `herd`. Some of these belong to rules the rewrite has not ported (`DECISIONS`: "the signs and landmarks of the map, which the rewrite does not hold yet"). A rule that needs one adds its section and takes the next format number; `tools/bake-stones.mjs` and `tools/bake-map.mjs` read this file through the reader (since step 2); the land chain's bakers (`tools/bake-creatures.mjs`, `bake-all.mjs`) still read the maker's own records.

## The place record

Little-endian. Offsets are from the record's first byte. `n` is `w * h` (672). `m` is `(w + 2 * apron + 1) * (h + 2 * apron + 1)` (837): the ground's grid points.

### Header (80 bytes)

| Offset | Bytes | Field | Holds |
| --- | --- | --- | --- |
| 0 | 4 | magic | the letters `MBPL` |
| 4 | 2 | `format` | 3 |
| 6 | 2 | `cell` | the realm cell, 0 to 319 |
| 8 | 4 | `seed` | |
| 12 | 4 | `bytes` | the record's whole length |
| 16 | 1 | `w` | tiles across the walk grid: 24 |
| 17 | 1 | `h` | tiles down: 28 |
| 18 | 1 | `apron` | tiles of picture round the grid: 1 |
| 19 | 1 | `layer_n` | ground layers (1 to 5 in the 48 seeds) |
| 20 | 1 | `ground` | the ground for a pod's shell: `GROUND_*` of `data/hold.mjs` |
| 21 | 1 | `spawn_x` | |
| 22 | 1 | `spawn_y` | |
| 23 | 1 | `fit_n` | fits, 1 to 16; fit 0 is the grid's own |
| 24 | 4 | `comp_side[4]` | the ground a way in by each side leads to: N, S, W, E |
| 28 | 2 | `decal_n` | up to 1,632 in the 48 seeds (the baked decals; the Hills' heather is not among them: it is made when the place loads and added to the place's lists in memory, `store/heather.mjs`) |
| 30 | 2 | `prop_n` | up to 431 |
| 32 | 2 | `crown_n` | 0 in the 48 seeds |
| 34 | 1 | `open_n` | up to 12 |
| 35 | 1 | `area_n` | the spawn areas, 0 to 4 (`rewrite-place-spawns-1`; the byte was padding) |
| 36 | 16 | `fit_by[16]` | the fit of each set of shut sides (N 1, S 2, W 4, E 8) |
| 52 | 4 | `at_grid` | where each section starts |
| 56 | 4 | `at_ground` | |
| 60 | 4 | `at_decal` | |
| 64 | 4 | `at_prop` | |
| 68 | 4 | `at_crown` | |
| 72 | 4 | `at_open` | |
| 76 | 4 | `at_fit` | |

### Sections

A list of things is stored a field at a time: all the `x`, then all the `y`, then all the kinds. That is how `state/` already keeps its lists (`feat_x[]`, `feat_y[]`), each field is one typed array in JS and one pointer in C, and no record needs padding.

| Section | Bytes | Layout |
| --- | --- | --- |
| Grid | 9 * n | Nine layers of n bytes, in this order: `tiles`, `reach`, `clear`, `shelter`, `press`, `steep`, `rim` (today's `rimSteps`), `comp` (`compId`), `raised` |
| Ground | `layer_n` * m * 2 | For each layer, m tile numbers of 2 bytes, row by row; 65,535 is empty |
| Decals | `decal_n` * 5 | `x` (2 bytes each, signed), `y` (2, signed), `kind` (1: a sprite of the tile set) |
| Props | `prop_n` * 7 | `x` (2, signed), `y` (2, signed), `sort` (2, signed: today's `sortY`), `kind` (1) |
| Crowns | `crown_n` * 5 | `x`, `y` (2 each, signed), `kind` (1) |
| Openings | `open_n` * 3 | `side` (1: 0 N, 1 S, 2 W, 3 E), `from` (1), `to` (1) |
| Spawn areas | `area_n` * 5 | `x`, `y`, `w`, `h` (1 byte each, in the walk grid's tiles) and `kind` (1: the species' number, `LIFE_KIND_NAMES` of `land/life-k.mjs`, the game's `SP_ORDER`), a field at a time. 0 bytes for a place with none. It has no start in the header: it starts where the openings' padded bytes end (`at_open` + `open_n` * 3 padded to 4), and the fits start where it ends (`at_fit`) |
| Fits | 8 * `fit_n`, then each fit's lists | A table of `fit_n` entries of 8 bytes: `at` (4: where the fit's lists start), `feat_n` (1), `find_n` (1), `pod_n` (1), 0. A fit's lists are bytes: ten arrays of `feat_n` (`kind`, `id`, `x`, `y`, `under`, `ch`, `full`, `hollow`, `glass`, `age`), three of `find_n` (`x`, `y`, `pearl`), two of `pod_n` (`x`, `y`) |

- **Each section is padded with zeros to a multiple of 4.** So every 2-byte array starts on an even address, which a typed array in JS and a pointer in C both need.
- **A fit's pieces are in the level's own order,** the one `store/level.mjs` `feats_make` builds today: bushes and slabs first, then stones, cups and the cave's pieces, each in the baked order, then the strike marks. The save writes a slab by its place in this list, so the order is part of the format. The codes are the game's own: `kind` is `FEAT_*`, `under` is `UNDER_*`, `id` is the number of `b3`.
- **Signed 2-byte places:** a decal's `y` and a prop's `x` go to -96 in the 48 seeds, and a prop's `y` to 1,583.
- **`sort` is kept** though it equals `y` in every prop of the 48 seeds: the drawer reads it, and 2 bytes a prop is 130 bytes a place.

**The spawn areas, one real place.** Seed 1's `g7-32-43` has two areas, a Loika's at (11, 9) of 4 by 3 tiles and an Untuva's at (0, 7) of 4 by 3. `open_n` is 4, so the openings end 12 bytes after `at_open` (14,544): the areas start at 14,556, `area_n` is 2, and their 10 bytes are padded to 12, so `at_fit` is 14,568. The twelve bytes are `11 0` (the x of both), `9 7` (y), `4 4` (w), `3 3` (h), `0 2` (the kinds: loika is 0, untuva 2), `0 0` (padding). A place with no area has no section and `at_fit` is the openings' end; a place with four has 20 bytes and no padding. `runs/rewrite-place-spawns-1/example.mjs` prints this.

**The count (land `f901589-2`, 15,360 places, `runs/rewrite-place-spawns-1/count-areas.txt`):** 1,036 places have no area, 2,633 have one (a Tuikis), 11,691 have two (7,717 a Loika and an Untuva, 3,974 a Tuikis and an Untuva), none has three or four. The areas are 4 by 3 or 6 by 4 tiles. Format 2 allows four because the land maker may write that many.

### What the writer refuses

The writer never clips and never guesses. It stops, naming the place and the field, when:

- `w`, `h` or the apron are not 24, 28 and 1;
- a count does not fit its field, a fit has more than `FEAT_MAX` pieces, or a place has more than four spawn areas;
- a number does not fit its width (a sprite kind over 255, a place off the signed 2 bytes, an area's `x`, `y`, `w` or `h` off a byte);
- a piece's kind letter, a slab's `under`, an opening's side or an area's species is a word it has no code for (an area names one species);
- a piece has a key the format has no field for. Today that is `tree`: `store/creatures.mjs:73` reads `grid.feats[i].tree === 'hollow'`, and none of the 91,294 pieces of the 48 seeds has the key (the hollow trunks are props). The format has no field for it, and the line goes when the game moves to the reader.

**One rule is copied as it stands:** `ground` is the code of `grid.name` when that is one of meadow, pond, rock, wood or cave, and meadow for any other word. That is what `store/level.mjs` does today. 1,292 of the 15,360 places have another word there (an empty one in 1,036, a landmark's name such as "Reed Bank" in 256). Whether the reference gives those places a meadow's pod shell was not checked: it is listed in the report for the lead.

## The reader

`store/place.mjs`, beside `store/mapfile.mjs` and in its shape. The bytes come in from the caller; a bad file comes back as a code, never a throw.

- `place_view(bytes, out)` checks the magic, the format, the length, the shape (`w`, `h`, the apron), that every section lies inside the record and that the areas section, found from the openings, ends exactly where the fits start (a count that does not meet its section is a size error; an `area_n` over 4 a format error), then fills `out`: the header's numbers, and one typed array for each array of the sections, made over `bytes` itself. Nothing is copied and no list is made.
- **The bytes must start on a multiple of 4 in their buffer** (a file as the page fetches it does; a test reads a file into a fresh `Uint8Array`). The reader refuses bytes that do not.
- **Byte order.** The typed arrays read in the machine's own order, and every machine this runs on is little-endian: the browser's, the Pi's, the P4's. The reader reads `format` through a 2-byte array: on any other machine it is not 2 and the file is refused, so a wrong order cannot pass.
- **The record's names** (`place_new()` in the file lists them all): the header's numbers as they are (`cell`, `seed`, `ground`, `spawn_x`, `comp_side`, `fit_by`, `decal_n`...); the nine layers `tiles`, `reach`, `clear`, `shelter`, `press`, `steep`, `rim`, `comp`, `raised`; the ground is one array `layer` of `layer_n * m` numbers (layer `l` starts at `l * m`); the lists `decal_x`, `decal_y`, `decal_kind`, `prop_x`, `prop_y`, `prop_sort`, `prop_kind`, `crown_*`, `open_side`, `open_from`, `open_to`; the spawn areas `area_n` and `area_x`, `area_y`, `area_w`, `area_h`, `area_kind` (not `spawn_x` and `spawn_y`: those are the player's start); and `fit[n]` with `feat_n`, `find_n`, `pod_n` and the fifteen arrays `feat_kind` ... `feat_age`, `find_x`, `find_y`, `find_pearl`, `pod_x`, `pod_y`. A fit's lists follow each other with no padding between fits; the Fits section as a whole is padded.
- **In C** the same function sets pointers: `const uint8_t *tiles = bytes + at_grid;`. The record of pointers is one struct, made once.
- **The numbers** (the magic, the offsets, the layer order, the side codes) are in `data/place-file.mjs`, read by the writer and by the reader so the two cannot drift, as `data/mapfile.mjs` is.
- **Three rules for every reader of a record** (step 2, `rewrite-place-bin-2`): (1) a list's length is its count (`decal_n`, `prop_n`, `crown_n`, `open_n`, `layer_n`, a fit's `feat_n`, `find_n`, `pod_n`), never `.length`: a hand place's arrays are longer than their count, and a C pointer has no length; (2) the record is read only: nothing writes through `lv.grid`, `set.places[...]` or a fit's arrays (a C pointer into the file is `const`); (3) no reader keeps a word: a side is `PLACE_SIDE_*`, a piece's kind is `FEAT_*`, and the writer is the one place of the words.
- **What the game holds of a record.** `set_add(set, bytes)` views the bytes into a new `place_new()` and keeps it in `set.places[cell]` (the bytes stay alive with it). The level (`state/level.mjs`) holds the record as `lv.grid`, the fit in force (`fit_now`) and its own copy of that fit's `feat_n` pieces, which the rules write (a bush's tile, a held piece, a fresh mark); the slots in force (`find_n`, `find_x`, `find_y`, `find_pearl`, `pod_n`, `pod_x`, `pod_y`) are the fit's own arrays, not copies, written by `level_fit_put` only. What the record does not hold and the level derives once at load: the tiles no Call reaches (`veilable`) and the tiles a decal stands on (`decal_on`, read by the prints). The drawn size of a place is `w + 2 * apron` by `h + 2 * apron` tiles (26 by 30); the record's `w` and `h` are the walk grid's.

## The writer

`land/place-pack.mjs`: one pure function from a place's records to its bytes. `land/` is the Station's layer, and the writer is the Station's (`land/map-pack.mjs` is the precedent). Three callers:

- **`tools/place-pack.mjs`, the bridge:** it reads today's JSON place files and writes format 3. It lives only while the JSON files do.
- **The baker,** once it is on `src/land/` (after `rewrite-land-join-1-3`): it hands the writer its own records and no JSON is written.
- **The tests:** a test that needs a place makes its bytes with the writer and reads them with the reader, as `store/mapfile.test.mjs` does with `land/map-pack.mjs`.

## The check that nothing was lost

Two checks, at two moments.

1. **With the format (`rewrite-place-bin-1`): every place there and back.** `tools/place-check.mjs` took each of the 15,360 JSON place files of the 48 seeds, wrote it to bytes, read the bytes with `place_view`, and compared the view with the JSON field by field, and each fit's lists with what `store/level.mjs` made from the same JSON. It ran 15,360 of 15,360 equal at the start of step 2, **and went with the reader it compared against** (`baked_place_load` and the level made from JSON, both deleted at step 2): its last run is in `runs/rewrite-place-bin-2/final.md`.
2. **When the game moved (`rewrite-place-bin-2`): the same game.** The 83 save replays and the 69 parity runs gave the same state columns and words on format 2 as on the JSON, and `map.bin` and `stones.json` baked from format 2 are byte for byte the files baked from the JSON.

**The standing checks after step 2:** `node tools/place-pack.mjs --land --check` (packs every JSON place of the land in force again and compares with the `.bin` there, byte for byte: 15,360 packed, 0 differ), the writer's and the reader's unit tests (`land/place-pack.test.mjs`, `store/place.test.mjs`, `tools/place-pack.test.mjs`), `node tools/bake-map.mjs --check` (every place drawn by the game's own drawer from its record: 48 seeds, 0 differ), and the replays.

## Sizes, measured

`runs/rewrite-architect-12/measure-places.mjs` packs every place of the land folder (`f901589-2`, 48 seeds, 15,360 places) in this layout; its output is `measure-places.txt` beside it. The header was counted at 96 bytes there; it is 80.

| | Bytes |
| --- | --- |
| A place as JSON today | 61,620 on average |
| **A place in format 3** | **14,604 on average; 20,052 the largest** |
| of it, the nine grid layers | 6,048 |
| of it, the ground | 4,663 |
| of it, the decals | 3,215 |
| of it, the props | 465 |
| of it, the fits | 112 |
| of it, the header and the openings | about 100 |
| A place in format 3, deflated | 3,427 on average; 6,894 the largest |
| A region's 320 places as JSON | 18.5 to 21.2 MB |
| A region's 320 places in format 3 | 4.55 to 4.79 MB |
| **A region's 320 places, each deflated** | **1.02 to 1.26 MB** |
| Seed 1's JSON places, each gzipped | 2.35 MB |

rewrite-architect-7 estimated 17,040 bytes a place packed and 5.4 to 6.2 MB a region. The format is smaller because it leaves out what nothing reads (the terrain, the picture's rim steps, the tops, one grid layer).

**Why the grid is not packed tighter.** The nine layers are 41 % of a place. In bits they would need 19 a tile (the tile kind goes to 20, the rim steps to 14, the ground's number to 7), so they do not fit 2 bytes, and every rule that reads `grid.reach[i]` would read through a mask instead. Deflate takes the place from 14,619 to 3,427 bytes with the layers left as plain bytes, so the rules keep reading arrays.

## The region: the dock's file

The hardware desk's rules for it are `hardware-desk/boards/devices/dock-link.md` 7.7: one file a region, at most 4,000,000 bytes, a fixed header at byte 0 with an index of the 320 places, no pointer outside the file, read from a raw flash slot by offsets.

**One more set of fields, not a second format.** The region file is a header and an index in front of the same bytes the loose files hold: the seed's other files, then the 320 place records.

| Offset | Bytes | Field |
| --- | --- | --- |
| 0 | 4 | the letters `MBRG` |
| 4 | 2 | `format`: 3, the place format's number (the `format` of the hardware desk's `region.offer`) |
| 6 | 2 | `places`: 320 |
| 8 | 4 | `seed` |
| 12 | 1 | cells across: 16 |
| 13 | 1 | cells down: 20 |
| 14 | 2 | `region`: its id in the seed, as the offer names it |
| 16 | 2 | `rules`: the rules number, as the offer names it |
| 18 | 2 | 0 |
| 20 | 4 | `bytes`: the file's whole length |
| 24 | 40 | five pairs of (offset, length), 4 bytes each: the realm, the manifest, the roam, the stones, the map |
| 64 | 2,560 | the index: for each of the 320 cells, `offset` (4), `stored` (2: the place's deflated length), `raw` (2: its length as a place record). A cell with no place has `stored` 0 |
| 2,624 | the rest | the five files, then the places |

- **Each place is deflated on its own** (raw deflate, RFC 1951), so one place is read from the slot by its offset and inflated into a buffer of `raw` bytes; the place record in that buffer is then viewed as above. The five other files are stored as they are.
- **Why deflated:** as plain place records a region is 4.55 to 4.79 MB before the map's 0.52 MB, over the 4.0 MB line and near the 6 MB an arriving file may take in PSRAM. Deflated it is 1.02 to 1.26 MB of places, about 1.7 to 1.9 MB with the map and the seed's files: under half the line.
- **What it costs the Companion:** an inflater and its window (the hardware desk plans 32 KB), and the time to inflate a place of at most 20,052 bytes when he walks into range of it. Nine places are held inflated: 131 KB of PSRAM at the average, 181 KB if all nine were the largest. NOT MEASURED: the time on the P4 (the hardware desk's bench records it), and which inflater (rule 20: an established one, never written by hand; the browser has one built in).
- **The loose files and the region are the same bytes.** The web page fetches `places/<cell>.bin` (a place record, not deflated: the web server compresses in transit) and the seed's files one by one; the Station's packer lays the same files into the region and writes the index. Only "where do the bytes come from" differs, and that is `platform/`'s.
- **The packer also owes the hardware desk** the piece list and the offer's fields (`dock-link` 7.7 items 2 and 5). They are the packer's job, not the format's.

### The seed's other files

`realm.json`, `creatures.json` (the manifest), `roam.json` and `stones.json` are JSON too (110 KB a seed), and the device cannot parse them either. Each is a set of number lists and nothing else, so each becomes a pack of tables in the art files' format (`docs/art-format.md`): one reader for all of them.

| File | Its tables |
| --- | --- |
| The realm, `realm.bin` | `land`, `pass`, `island`, `water` (320 bytes each), `blocks` (5,120), `fade` (48), the start cells, their reach and named cells, the eleven colours |
| The manifest, `manifest.bin` | for each cell: whether it has a place, the kind of its four sides, which of its openings are ways in (one bit an opening), and its Loikas' ids |
| The roam, `roam.bin` | the 640 edge kinds, the gate's cell, the creature list (seven numbers a creature) |
| The stones, `stones.bin` | for each cell with a stone: the side kinds, `by[16]`, and each fit's stones (number, x, y, charge) |
| The map | `map.bin` as it is (`docs/map.md`) |

The four are packs of `docs/art-format.md`, family numbers `PACK_REALM` 16, `PACK_MANIFEST` 17, `PACK_ROAM` 18 and `PACK_STONES` 19 (`data/pack-file.mjs`); every table's number and width is a line of `data/seed-file.mjs`, which the writer (`land/seed-pack.mjs`) and the readers (`store/realm.mjs`, `store/creatures.mjs`, `store/roam.mjs`, `store/stones.mjs`) both import. The manifest stays its own file because the game reads it whole when a seed opens, before any place. Built by `rewrite-seed-bin-1` and `rewrite-seed-bin-2`.

A thing a cell has is a table of 320 (or 4, 16 or 17 a cell); a list of lists is two tables, where each list starts (one more number than lists) and the numbers end to end; the file's few single numbers are the table `head` (4 bytes a number). The width is the bytes a number takes.

| Entry | realm.bin | Width | manifest.bin | Width | roam.bin | Width | stones.bin | Width |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | `head`: the seed | 4 | `head`: the seed | 4 | `head`: the seed, the gate's cell | 4 | `head`: the seed | 4 |
| 1 | `land` | 1 | `has` | 1 | `edge` (2 a cell) | 1 | `has` | 1 |
| 2 | `pass` | 1 | `sides` (4 a cell) | 1 | creatures (7 a creature) | 2 | `w` | 1 |
| 3 | `island` | 1 | `ways` (bit i is opening i) | 2 | | | `h` | 1 |
| 4 | `water` | 1 | where each cell's Loikas start (321) | 2 | | | `sides` (4 a cell) | 1 |
| 5 | `blocks` (16 a cell) | 1 | the Loikas' ids end to end | 2 | | | `by` (16 a cell) | 1 |
| 6 | `fade` | 1 | | | | | `fit_n` | 1 |
| 7 | the start cells | 2 | | | | | `first` (17 a cell) | 2 |
| 8 to 11 | where each start's reached cells start, the reached cells, the same for the named cells | 2 | | | | | the stones' number, x, y and charge (entries 8 to 11) | 1 |
| 12 | the colours (11, in the order of `REALM_COLOURS`) | 1 | | | | | | |

- **The readers take tables as views of the file's bytes** (`pack_table`): no number is copied. What is copied: the start places' reached and named cells, laid at the fixed place the rules read them (`realm.reach[start * REACH_MAX + k]`), and the manifest's ways, one byte an opening. A table the game writes is never a view; the game writes none of these.
- **Keys the file does not carry:** `range`, `cell_px`, `about`, `reference` and the colours `bark`, `mist` and `yellow` of the realm (no reader in `src/`), and the map's size and `sec_ok`.
- **A seed with no stones or roam file** (`null`) has no far stones and every edge shut; the manifest and the realm are always there.
- **Size, 48 seeds of `f901589-4`:** the four JSON files are 5,410,347 bytes, the four packs 2,096,484.

## The order

| Step | Job | Does | Starts |
| --- | --- | --- | --- |
| 1 | `rewrite-place-bin-1` | The numbers in `data/`, the writer in `land/`, the reader in `store/`, the bridge and the check in `tools/`. The game is not touched | Now. New files only: beside any job |
| 2 | `rewrite-place-bin-2` **(built: `34aea01`, `7af4753`)** | The game reads format 2: `store/set.mjs`, `store/level.mjs`, `store/creatures.mjs`, the drawers, the rules that read sides and slots; the rules' tests make their places by hand, in codes (`store/place-hand.test.mjs`); the bridge filled the land folder with `places/<cell>.bin`. `baked_place_load` and its JSON checks are deleted | After 1. Not beside the land chain's join and page jobs, `rewrite-map-2`, `rewrite-main-1` or `rewrite-gate-1` (the same files) |
| 3 | `rewrite-seed-bin-1` and `rewrite-seed-bin-2` **(built)** | The realm, the manifest, the roam and the stones as packs: the writer and the bridge `tools/seed-pack.mjs` (`seed-bin-1`), the four loaders on `store/pack.mjs`, the game on the packs, the JSON loaders and `stones_far_put` deleted, the four `.bin` per seed in the land folder (`seed-bin-2`) | After `rewrite-art-bin-1` (the pack reader) and `rewrite-land-page-1-3` (it changes who writes three of them) |
| 4 | `rewrite-land-bin-1` | The baker hands its records to the writer; no JSON place is written; the bridge `tools/place-pack.mjs` and every JSON place file are deleted; it also makes the bakers hand their records to `land/seed-pack.mjs` and deletes the four JSON files and `tools/seed-pack.mjs`; the land takes its next version | After 2 and `rewrite-land-page-1-3` |
| 5 | `rewrite-dock-pack-1` | The Station's packer: the region file, the piece list, the offer's fields | After 3 and 4 |
| 6 | `rewrite-dock-read-1` | The Companion's reader of a region: a place by its offset, inflated, nine held | After 5 |

- **Why the join still writes JSON.** `rewrite-land-join-1-3` proves the port's baker by comparing every key of every place file with the reference's files. That proof needs the JSON form once. When it has passed, nothing but the bridge reads a JSON place, and step 4 removes both.
- **The JSON is deleted at step 4,** not before: until the baker is on `src/land/` the only source of a place is the reference's baker, which writes JSON.
- **The save chain** is not touched: no step adds a field to the save's record, and the fit lists keep the order the save counts on.
- **The map chain:** `tools/bake-map.mjs` reads places through the store's reader, so it follows at step 2 with no change of its own; `map.bin` does not change.
- **Format versions kept: one.** No reader of format 1 outlives step 2 in `src/`, and none outlives step 4 anywhere.

## Not verified

- The time to inflate a place on the P4, and the inflater's code size and window there.
- The `region` and `rules` fields are the hardware desk's names (the `region.offer` row of `dock-link` section 7); what number each holds is theirs to say.
- That no rule still to be ported needs a key listed under 'Not carried' sooner than its own job.
- The sizes are of the 48 seeds of land `f901589-2`. A Station makes any seed; the writer's refusals are what protects a field's width.
