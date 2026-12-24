# The baked place and its tiles (data format 1)

The game never makes land. A place is baked once, by the reference's own baker, and the game reads the file. The same seed and cell are the same land by construction. (2026-12-02: the maker being ported in `src/land/` is the Station's; the Companion plays the places the Station uploads to it at the dock: `docs/land-maker-port.md`, 'The Station makes, the Companion plays'.)
Reference: the JS game at commit `f901589` (read-only, never changed).
Format 2 (a place as bytes) is `docs/place-format-3.md` and is what the game reads since `rewrite-place-bin-2`; the art files as bytes are `docs/art-format.md`. **Nothing in `src/` reads format 1 any more.** What still reads it: the bridge `tools/place-pack.mjs` (JSON to format 2, for the land in force and the older place files kept in `baked/`), the land chain's bakers (`tools/bake-all.mjs`, `bake-creatures.mjs`, `bake-place.mjs`, `check-against-page.mjs`), and `parity/show-grid.mjs`. It lives until `rewrite-land-bin-1` writes the records from the baker and deletes the JSON.

## Files (`baked/`)

| File | What |
| --- | --- |
| `places/<id>.json` | One baked place. `<id>` is the reference's (`g7-<X>-<Y>`, the cell's world position). |
| `pack/tiles.pack` | The tile set and the walk table as bytes (`docs/art-format.md`; read by `src/store/tiles.mjs`): the palette, the two atlases (the 48 px tile frames, one byte a pixel, 2304 bytes a frame; the sprite frames, run-length coded: each row is records of (skip, n, n palette numbers) ended by (0, 0), see `src/render/blit.mjs` `blit_rle`), a table for each thing the game reads of a sprite, where each tile's frame is, the two light tables, and which tile kinds block a step. Made by `node tools/art-pack.mjs` from the sources in `assets/tiles/` (named below), which stay in git. |
| `pack/<family>.pack` | The other art, one pack a family (`src/data/pack-file.mjs`), made by `node tools/art-pack.mjs` from the bakers' JSON named below. |
| `assets/tiles/` (not in `baked/`) | The tile set's sources, made by `tools/bake-place.mjs --ref`: `tileset.json` (the palette, the light tables, each tile and sprite by name, size, anchor and licence, the pairs), the two atlases and `blocks.json`; the pack is made from them and the land maker reads `tileset.json` (`tools/land/rules-read.mjs`). The game does not. Their rows and fields are in `docs/assets.md`, 'The tile set'. |
| `land-rules/map-shrink.json` | The shrink's rules for the map's 3, 2 and 1 px (props win a block at 25 % cover; colours kept at a share). Read by `src/land/map-shrink.mjs`; changing it changes `map.bin`. |
| `map-art.json` (deleted: the pack is made from `assets/mapmarks/`) | The map's own pictures, now in `pack/mapmarks.pack`; read by `src/store/mapart.mjs`. |
| `walk.json` (deleted: `assets/tiles/blocks.json`) | The reference's tile kinds (`T`) and which of them block a step (`T_BLOCK`, one entry a kind). Source of the walk table in `pack/tiles.pack`. |
| `hold-art.json` (deleted: the pack is made from `assets/hold/`) | Step 4's pictures: the 32 x 32 slab and the pods (one a shell, at 1x and 2x), as palette numbers of `walk-art.json`, with where the page lays each in its box. |
| `pieces-art.json` (deleted: the pack is made from `assets/pieces/`) | The stone family's pictures, from the reference's signed files (art/stone, art/props): the small stone (a, b) and the tall one in plain, charged and warm, the stone's ground shadow with the tables that blend it over the ground, the dew cups, the strike marks with the glass shard and the tuft, as palette numbers of `walk-art.json`; `sources` lists the hash of each source file. Read by `store/piecesart.mjs`, drawn by `render/pieces.mjs`. |

Written by `tools/bake-place.mjs`; the places are read by `tools/place-pack.mjs`, which makes format 2 of them (`docs/place-format-3.md`). Every JSON file is plain JSON (or raw bytes) with `"format": 1`; a reader refuses any other format.

## A place file

One top-level key to a line.

- `id`, `seed`, `cell`, `slot` (the region's slot, `[2,2]` for a first world), `biomeV` (the realm's kind version, 3), `reference` (the commit).
- No `mbplaceSha256` and no `mbplaceBytes` (land `f901589-3`, rewrite-land-join-1-3): they were the hash and size of the reference's own `.mbplace` bytes (format 2) of this cell. The land maker in `src/land/` does not make those bytes, so the file has neither; no reader asked for the hash (the places kept in git under `baked/places/` and `baked/seeds/` keep theirs). The rest of this file is what those bytes read out give: `place` and `origin` are the reader's record, made by the port from its own place and the IR the layout reads (`src/land/placeir.mjs`), `grid` the layout of it.
- `origin`: `{x, y}` the place's first tile in the realm, in world tiles (the apron's corner).
- `place`: what the `.mbplace` holds, as the reference's reader returns it. 26 x 30 tiles (`w`, `h`: 24 x 28 and a one-tile apron):
  - `terrain` (w*h bytes, the terrain kind of each tile), `ground` (3 layers of (w+1)*(h+1) tile indexes into the tile set; 65535 is empty), `decals`, `props`, `canopy` (each `{kind, x, y, sortY}`; a decal's `kind` is a tile index, a prop's a sprite index; `x`, `y` in pixels of the 48 px grid as the reference stores them),
  - `blockMask`, `rimSteps` (w*h), `top`, `heart`, `clues`, `finds`, `landmarks`, `openings` (the edge gaps), `spawns` (where the wild ones live), and the hold's outputs (`groundAt`, `pieces`, `shelter`, `strikes`, `signs`, `traces`, `stamps`, `banks`, `holdLandmark`, `seed`, `cell`).
- `grid`: the walk grid, 24 x 28, the layout the live game lays from those bytes with a plain player (nothing shut, no creature in the way): `tiles` (the tile kind of each tile, an index into the walk table, `assets/tiles/blocks.json` `kinds`), `reach` (1 where the pawn can get from the spawn), `clear`, `terr`, `shelter`, `press`, `steep`, `rimSteps`, `compId` (all w*h bytes), `mainComp`, `compOfSide`, `spawnPt`, `openings`, `spawns`, `feats` (the set pieces: `b` bush or tree, `k` stone), `stamps`, `strikes`, `signs`, `traces`, `findSlots`, `podSlots`.

- `grid.fits` (land `f901589-2`, rewrite-d2-bake-1; the decision is `docs/layout-fit.md`): the layout fitted to the sides shut at play time. The reference lays a place against its shut sides (`index.html` `layout()`: `layout7In(..., side => crossReason(...))`), which moves set pieces and bushes off the two-tile band along a shut side that has a way in. `fits` is `{ by, list }`:
  - `by`: sixteen numbers indexed by the set of shut sides as bits (N 1, S 2, W 4, E 8). `by[0]` is 0, and 0 means the grid's own lists (nothing shut). A number `n` above 0 means `list[n - 1]`.
  - `list`: the distinct fits of this place, each `{ feats, findSlots, podSlots, strikes }`, whole: the only four grid keys that ever differ. A set that changes nothing is 0. A set holding a side with no way in counts as the set without it.
  - Each fit is the reference's own `layout7` run from freshly read `.mbplace` bytes with `shut = side => the set holds it`; the bake fails a place where any other grid key differs between sets.

A step onto a tile is free when `reach` is 1, the walk table's `blocked[tiles[i]]` (`T_BLOCK`) is 0 and no set piece or creature stands there. The set pieces and creatures are the walk rules' own business.

What the page adds at play time and the file does not hold: each strike becomes a stone among the set pieces (kind `q`, `born` = minus the strike's `age`); the occupants; the seen tiles. These come from the state.

## Checks

- `node tools/bake-place.mjs --seed 1 --cell 29 --out baked --check`: bakes the place by the land maker's port (`src/land/`, no reference tree) again and compares the place file byte for byte. `--ref <tree>` makes it by the reference's own baker (`tools/bake-place-ref.mjs`), also compares the layout read from the `.mbplace` bytes with the layout of the cell as the generator made it, and is the only path that writes the tile set's sources in `assets/tiles/` (they stay the reference's bytes in git); with `--check` it says each is what the reference gives.
- `node tools/land/check-join.mjs`: the land in force (`f901589-3`) against `f901589-2`, the reference's baker's: every place file of the 48 seeds, every key equal but the two that went; each seed's folder holds all six files; realm, creatures, roam and stones equal byte for byte.
- `node tools/check-against-page.mjs --ref <tree> --place baked/places/g7-45-41.json`: starts a fresh game on the seed in the reference's own page harness and compares each key of `grid` with the page's layout of that cell.
- `node --test src/store/place.test.mjs src/store/tiles.test.mjs tools/place-pack.test.mjs`: the reader's and the bridge's tests; a place kept in git is packed and viewed, its spawn tile is reachable, it names only tiles and sprites the set has, and bad files are refused with their code.
- `node tools/place-pack.mjs --land --check`: the land's `.bin` files are what the bridge makes of its JSON.

## The reference tree

`--ref` is the game repo's commit `f901589` unpacked into scratch (`git archive f901589 prototypes art/places`, without the media files), plus the four packages its `prototypes/exploration/package.json` lists (`fastnoise-lite`, `flatqueue`, `idb-keyval`, `pureimage`) in `prototypes/exploration/node_modules`. The checks that start the page also need `prototypes/exploration/art/{walk,look,stone,props,open,moment}`. Nothing is written there.

## Baked so far

Seed 1, a fresh game's first offered start (`startPlaces()[0]`) and the first spawn:

| Cell | Place | Why |
| --- | --- | --- |
| 29 | `g7-45-41` | The first start the page offers on seed 1. |
| 196 | `g7-36-52` | `genWorld7`'s first spawn; four finds, two pods, a storm stone. |
| 200 | `g7-40-52` | Step 4: a slab with 2 Essence under it (`"under":"mat"`); mostly raised land. |
| 211 | `g7-35-53` | Step 4: a slab with a pod under it (`"under":"pod"`); on the page, south of cell 195. |
| 163 | `g7-35-50` | Step 4: a slab with 1 Data under it (`"under":"find"`); mostly raised land. |

A slab is a `grid.feats` record `{ id, kind: 's', x, y, under }`. `grid.raised` (added in step 4, one byte a tile, 1 on raised land) says where a walk lifts the veil six tiles round, not four; a place baked before has none and reads as all zeros.

## The land folder (every cell of every seed a new game can start on)

A worktree has no `baked/land` (it is not in git): run `bash tools/worktree-ready.sh <worktree>` first (it links `.scratch` and `baked/land` from companion-lvgl and checks the 48 seeds; `--undo` removes the two links). Without the link the save replays (`parity/rerun-*-12.sh`, `parity/set-files-at.mjs`) stop with one line; `LAND_FALLBACK=1` reads the older land for a control run and says so. `tools/deploy.sh` stops without it unless `--no-land` is given.

A new game picks its seed from the reference's playtest list (`src/data/sets.mjs` `SET_SEEDS`, the 48 seeds of `prototypes/exploration/src/data/playtest-seeds.mjs` at `f901589`); his saves stand on seeds of that list. Every cell (16 x 20) of every one of them is baked by `tools/bake-all.sh <land version to copy realm.json, creatures.json and roam.json from> [jobs]`, which runs `tools/bake-all.mjs` a seed at a time by the land maker's port (`src/land/`, no reference tree), into `baked/land/<version>/seeds/<seed>/` (version `f901589-3`: the reference commit and the format; `SET_LAND_VERSION`; `-2` added `grid.fits` and the manifest's `sides`; `-3` is the same land made by the port, its place files without the two `.mbplace` keys; `f901589-1` and `-2` stay in the folder). The baker runs on the Station (Node, one seed in one process, about 300 MB resident); the realm, creatures and roam files have no port yet (`rewrite-land-page-1-3`): they are copied from the earlier land's folder byte for byte:

| File | What |
| --- | --- |
| `realm.json` | The seed's realm, as `parity/bake-realm.mjs` writes it (the reference's page; copied into `f901589-3` from `-2`). |
| `roam.json` | The creatures' roaming (`tools/bake-roam.mjs`, the reference's page; no script of the bake calls it: copied into `f901589-3` from `-2`). |
| `stones.json` | The seed's stones (`tools/bake-stones.mjs`), made again from the place files by `tools/bake-all.sh`; the same bytes in `-2` and `-3`. |
| `creatures.json` | The manifest: for each cell the reference makes a place of, `<id>: { cell, loika, ways, sides }` (`tools/bake-creatures.mjs`). A cell not listed is a cell with no place; the page never asks for it. `sides` (land `f901589-2`): four codes, for N, S, W, E, of what the reference's own `crossReason(cell, dir, true)` answers on the page standing in the cell with every neighbour in range (`ex.range` raised) and no mibi along (table below). |
| `realm.bin`, `manifest.bin`, `roam.bin`, `stones.bin` | The same four files as packs of tables (`docs/place-format-3.md` 'The seed's other files'), made from the JSON by `tools/seed-pack.mjs --land` (`--land --check` makes them again and compares byte for byte). The page fetches these four; the JSON stays beside them for the kept releases and the bakers until the step that makes the bakers hand their records to `land/seed-pack.mjs`. |
| `places/<id>.json` | One baked place, as above. |
| `map.bin` | The seed's map pictures (`tools/bake-map.mjs`, format 3, little endian): a header of 6,438 bytes (magic `MBMP`, the format, the seed, told and the flag by place, 3 x 321 offsets that end at byte 4,836, then the landmarks: `lm_kind` 320 bytes (0 none, else the landmark's kind code + 1: 0 the Hollow Tree, 1 a windstep, 2 a split stone, 3 a reedpool; the kinds of `land/landmarks-k.mjs`), `lm_x` and `lm_y` 320 bytes each (its tile in the place), `name_at` 321 numbers of 2 bytes (where each place's name starts in the names; the last is the names' length; equal neighbours mean no name)), then the names (bytes 32 to 126 only), then each place's picture at 3, 2 and 1 px a tile, level by level. The landmarks and their names are read from each baked place's JSON (`place.holdLandmark`: kind, name, x, y), which the place `.bin` does not carry; the reader refuses formats 1 and 2 (`MAPFILE_ERR_FORMAT`). A row is the byte 0 (as the row above) or pairs (run 1 to 255, colour). Read by `src/store/mapfile.mjs`; a seed is about 460 to 620 KB (the names add about 60 bytes on seed 61). |
| `stats.json` | The seed's cells baked, the cells the reference did not make (with why), bytes raw and gzip, the time. |

The `sides` codes (`tools/bake-creatures.mjs` `SIDE_ANSWERS`; a bake stops on an answer with no code). The kind is the page's own `openingKind` for that answer:

| Code | The page answers | Kind |
| --- | --- | --- |
| 0 | nothing (open) | open |
| 1 | `More land · opens as you explore` (the map's edge with a region beyond); also any answer ending `· start an expedition there`, the side of a land other than the Meadows toward a land already open (`the Meadows · start an expedition there`): the game reads which land lies beyond from the slot | range |
| 2 | `Wide water · no way across` (the realm's coast) | closed |
| 3 | `High cliffs · no way past` | closed |
| 4 | `Cliff · too steep ...` (a cliff edge the walk grids do not cross; the tail, stairs seen, is play state and not kept) | closed |
| 5 | `Fast water · needs a swimmer` | closed |
| 6 | `Wide water · too deep to cross` | closed |
| 7 | `Loose scree · a Tuliko could take you over` | gate (scree) |
| 8 | `Earth bank · needs a digger` | gate (bank) |
| 9 | `Shallow water · a Tuliko could take you over` | gate (mud) |

Past the Probe's range is not a code: the bake raises the range, and the rewrite adds the range itself. Found on seed 64: codes 0, 1, 6, 7; the totals over the 48 seeds are in `runs/rewrite-d2-bake-1/final.md`.

`map.bin` is made by `node tools/bake-map.mjs <seed>` (one line of `tools/bake-all.sh`, so a bake of the land makes it; `--check` makes it again and says how many differ). A seed takes about 5 s and 100 MB, all 48 about four minutes and 24.8 MB.

The land is not in git (about a gigabyte); `baked/land-summary.json` is (`node tools/land-summary.mjs`): seeds, cells, bytes, and one hash over every file, so `--check` tells a bake made again to be the same land. `tools/stage-web.sh` leaves `baked/land/` out of the staged page; `tools/deploy.sh` puts it on the host once in `/srv/companion-lvgl/land/<version>/` (rsync, compressed in transit, replaced whole per version) and each release's `baked/land` is a link to it, so the five releases kept do not carry five copies.

The page (`src/main-load.mjs`, `src/main-land.mjs`) fetches a seed's `realm.bin`, `manifest.bin`, `stones.bin`, `roam.bin` and `map.bin` when a game begins, with the places its record names and the places a first start offers; after that, each time the game changes, the places round its cell that the Probe's reach covers are fetched with no wait (`store/land.mjs` `land_need`). A key that finds a place it may step into not yet in is held, the wait ("The Probe is reading the land") comes over the game, and the key is pressed again when the place is in; a file that does not come puts up the failure screen. The page keeps what it fetched for the session.
