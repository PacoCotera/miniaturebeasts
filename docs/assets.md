# Assets: how to add or change a picture

For whoever adds an entry to a pack or changes a picture. This is the how-to; the standard, the reasons and the score are in [`docs/maintainability.md`](maintainability.md) section 7 and are not copied here. The pack's own bytes are in [`docs/art-format.md`](art-format.md). Words: a **pack** is one of the 15 binary art files in `baked/pack/`; an **entry** is one picture or one table of numbers in it; a **source** is the picture an entry is made from.

## The layout

```
assets/
  origins.json              the repositories the sources came from, each with its pinned commit
  data.json                 one row for the sound table, each words file and each font (section "Sound, words and type")
  <pack>/manifest.json      one a pack: { "format": 1, "pack": "<name>", "sources": [...], "entries": [...] }
  <pack>/<name>.png         the source pictures, named by the grammar below (212 pictures today: the 10 of the weather, saved from the numbers the reference's drawing gave; the 8 frames and minis of the kinds, written by their baker; the 77 the bakers read from the old game, the 16 map marks, the 18 pieces of the bars cut from a still of the reference's page, the 4 wind marks laid on the bar's ink, the 3 menu icons the reference's code draws, the 20 of the day strip and the 56 of the Probe's pack (cut from stills, composed or drawn by the reference's code) saved from the numbers the bakers left; and the table source `assets/pieces/shadow-blend.json`)
baked/pack/<pack>.pack      the built art
```

One manifest a pack, so two jobs on two packs never write one file. The game never reads a manifest: the code finds an entry by its number, and the manifest ties the number to a name and, later, to a source.

`assets/origins.json` has one key an origin. Today: `rewrite`, this repository at the commit a table source was saved from (no signed list: a row's hash is checked against its own file only), `game`, the old JS game (repository `miniaturebeasts`, commit `f901589fbd52b3c181288b4ac6e1eef909d53dc7`, its signed list `art/signed.json`), and `pixel-desk`, the pixel desk's work folders (no repository of their own and no signed list: a row of that origin is checked against its own file only). A source row's `origin` is one of its keys.

## An entry row (`entries`)

One row for every entry of the pack, in the entry's order. In this job's state each is `{ "entry": 1, "name": "walk/pawn_step_down_0", "kind": "picture", "w": 32, "h": 32, "dx": 0, "dy": 0 }`.

| Field | Says | Row of the gate |
| --- | --- | --- |
| `entry` | The entry's number in its pack (the number the code uses) | 21 |
| `name` | The asset's name (the grammar below) | 24 |
| `kind` | `picture` or `table`, as the pack's directory says | 21 |
| `w`, `h`, `dx`, `dy` | A picture's size and where the page lays it, as the directory says. A table has none of the four | 21 |
| `from` | The source, or sources, it is made from (a source row's `name`). Absent until the entry has a source | 21 (counts the rows without it) |
| `by` | A table made by our own code, which no file holds: the function (`cover_table of src/render/veil-cover.mjs`, the light pack's veil); `tools/art-pack.mjs` calls it. It counts as having its source | 21 |
| `colours` | How a pixel becomes a palette number: a word of `tools/art-colours.mjs` (`exact`, `nearest`, `own`, `strength`, `share`, `sparse`; a pack's job adds the one it needs). A table has one only when it is a picture's own colour list (`own`, with `from` the picture) or its lit pixels (`sparse`, the carry ring's frames) | `tools/art-pack.mjs` follows it |
| `scale` | 2 where the entry is its source doubled by the nearest pixel (the pods and the day's faces at 2x) | `tools/art-pack.mjs` follows it |

`kind`, `w`, `h`, `dx` and `dy` are never typed: `node tools/check-assets.mjs --rows <pack>` prints them from the directory.

## A source row (`sources`)

One row for each picture in `assets/<pack>/`, in the manifest of the first pack (in `PACK_NAME` order) that is made from it: a picture two packs are made from is one source, and the others name it. A row, from `assets/pieces/manifest.json`:

```json
{ "name": "pieces/stone-small_warm_0", "file": "stone-small_warm_0.png", "sha256": "58618e9b...", "origin": "game",
  "path": "prototypes/exploration/art/stone/stone-small-warm-1@48.png", "made": "painted", "desk": "art", "sign": "a0b7b33f3b", "licence": "ours" }
```

| Field | Says |
| --- | --- |
| `name` | The grammar below; the picture's part of the entry's name (`stone-small_warm_0`), and where no entry has the picture, the name it would have |
| `file` | The file in `assets/<pack>/`: the name, `.png` |
| `sha256` | The file's hash; the origin's object has the same one |
| `origin`, `path` | A key of `origins.json`, and where the picture lies there (at the pinned commit for `game`) |
| `made` | `painted`, `pixel`, `drawn by code`, `cut from a still`, `taken from the reference's drawing`, `taken from the reference's code` (a table), `converted`, `third-party`; written in these words, never a tool's or a vendor's name |
| `desk` | The desk that made it: `art`, `pixel`, `ui`, ... |
| `sign` | The id of the signed list's row for these bytes: the old game's `art/signed.json` for `game` (by hash, so a picture signed under another path has it too), the art director's ledger row for a desk's own picture. `none` where there is not one |
| `licence` | `ours` for the desks' own pictures; never empty |

A source that is not a picture is a **table source**: a JSON of numbers the reference's code makes and no picture holds, `assets/pieces/shadow-blend.json` (`{ "format": 1, "tables": { "<an entry's name>": [numbers], ... } }`). Its row has `made` `taken from the reference's code`, `sign` `table` (there is no picture to sign), origin `rewrite` (`assets/origins.json`: this repository at the commit the numbers were saved from) and one more field, `by`: the baker's name and the commit it ran at. An entry that is one of its tables has `from` the source's name and takes the table that has its own name.

A source that is a **baker's output** (a piece cut from a still of the reference's page, or a picture laid on a ground colour) was saved once from the numbers in git, never by running the baker or the reference again. Its row has `by` (the baker and the commit it ran at) and, where it was made from a source already in `assets/`, `from` (that source's name). A piece cut from a still has `made` `cut from a still`, origin `game` and no `path` (the still is kept nowhere, so there is no object to hash); its `sign` is `pending` until the art director signs its hash, and it is on `sources_without_record` until then.

`made` and `desk` are read from the old repository's records (the signed list's class, `props/manifest.json`, the `SOURCE` files, a picture's steps file) and not guessed: where they do not say, the value is `not recorded`, and the row is named on `sources_without_record` in `tools/assets-floor.json` until the desk answers.

## The names

`pack/name[_state][_dir][_size][_frame][_colours]`, one function (`name_error` in `tools/check-assets.mjs`) and its test.

- `pack` is the pack's name (`walk`, `hud`, ...) and is the manifest's own.
- Lower-case letters and digits only. The words of one field are joined by `-`, the fields by `_`. The name field starts with a letter.
- `dir` is one of `up`, `down`, `left`, `right`, `n`, `e`, `s`, `w`. `size` is a number and `px`: the width, for a picture kept at two sizes. `frame` is a number, counting from 0. The fields are in that order, each at most once, and a name has one state at most.
- A picture and the table of its own colours that follows it are `x` and `x_colours`: `colours` is the last field, after the frame.
- No name is used twice, and no two differ only by `-` and `_` (`walk/pawn-step` and `walk/pawn_step` are one name too many).
- A name uses the word the code already uses (`HUD_NAMES`, `PIECE_NAME`, `MAPPIECE_NAME`, `CARD_NAMES`, `LIGHT_TABLE_NAMES`), lower-cased and with `-` for a capital's break (`tile_bubN` is `tile_bub-n`). A frame the code counts from 1 is counted from 0 here.

Examples: `walk/pawn_step_down_1`, `walk/pawn_creep_left`, `pieces/stone-small-b_warm_1`, `look/wind_n`, `look/wind_n_colours`, `mapmarks/flag_20px`, `faces/day_dusk_28px`, `cards/card_night`, `light/table_dusk-lit`, `hold/pod_lime_12px`.

## How a row is added

1. You add an entry to a pack (the baker, then `node tools/art-pack.mjs`). `node tools/check-assets.mjs` fails and names the pack and the entry.
2. `node tools/check-assets.mjs --rows <pack>` prints the row for each entry the pack has and its manifest lacks, with `"name": ""`. Paste them into `assets/<pack>/manifest.json` in the entry's place and write the name by the grammar above.
3. Run `node tools/check-assets.mjs` again. When an entry moves or a picture changes size, change its row to what the directory says; the failure line says which field.
4. When a source exists for it, the row gets its `from` and the floor is lowered (below).

## How a source is added

1. Copy the picture to `assets/<pack>/<name>.png`, byte for byte from where it lives: from the old game's commit with `git -C <the old game's repository> cat-file blob <commit>:<path> > <file>`, never from a working tree; from a desk's folder with the desk's own copy. A name is the grammar's (a picture for an entry takes the entry's name, without a size it is not kept at twice).
2. Add its row to `sources` in the manifest of its pack: `sha256sum` gives the hash; `origin` and `path` say where it lay; `sign` is the id of the signed row with that hash (the old game's `art/signed.json` by hash, or the art director's ledger for a desk's picture); `made` and `desk` from the records, `not recorded` where they do not say; `licence` `ours` for a desk's own picture.
3. Run `node tools/check-assets.mjs`. A row with `none` or `not recorded` fails until its name is on `sources_without_record` in `tools/assets-floor.json`, and only the lead adds a name there: ask the desk for its line instead. A picture the signed list at the pin does not hold fails the origin half the same way, with `sources_signed_after_pin`.
4. `node tools/check-assets.mjs --write-floor` (after the rebase, in the commit that fills a gap) takes the names off the lists that no longer need them.

The origin half of row 22 runs where the old game's repository is (`MB_ORIGIN_GAME`, else this repo itself (its history holds the old game)); elsewhere it prints `SKIPPED: the origin is not here (set MB_ORIGIN_GAME)`, and a commit that changes a row's hash or origin is pushed only from a machine where it ran.

## How a pack is made from its manifest

A pack that has moved (today `walk`, `creature`, `weather`, `light`, `pieces`, `hud`, `fx`, `look`, `hold`, `faces`, `cards`, `daystrip`, `probe`, `tiles` and `mapmarks`: every pack) is made by `tools/art-pack.mjs` from `assets/<pack>/manifest.json` and the files beside it, and from nothing in `baked/` but the palette:

1. Each **entry row**, in the pack's order, names its source in `from`. `tools/art-source.mjs` finds the source's row in the manifest of the pack the name begins with, reads the file, and compares its sha256 with the row's: bytes that changed throw, with both hashes, and nothing is built from them.
2. A picture is decoded to RGBA by `tools/png.mjs`, the one PNG reader of the repository (the old game's `prototypes/ui/png.mjs`, its origin line in the file). The row's `colours` word says how `tools/art-colours.mjs` turns the pixels into numbers: `nearest` (the palette's colour if the pixel is one, else the nearest; under half opaque is the palette's clear), `exact` (the same, and a colour that is not the palette's stops the bake), `own` (the picture's own colours as 0xAARRGGBB in the order they first show, a clear pixel the colour 0, and the entry after it is that list) or `strength` (a shadow's alpha rank) or `share` (a puff's alpha in sixteenths) or `sparse` (`exact`, kept as the lit pixels alone: each its place along the rows times 256 plus its number, an entry of kind table; the carry ring's frames, which as whole pictures would be 8 MB). A word that is not built there is refused: a pack's job adds the way it needs to that one file, never a second copy of a way.
3. The picture is laid at the row's `dx`, `dy`, and its width and height are the source's (twice that where the row's `scale` is 2: the source is doubled before anything else is done to it); a table row takes the table of its own name from its table source.
4. The palette is read where the tool has it: the walk pack's first 48 colours and the tile set's 208 (`pieces` was baked against that palette, which differs from the walk pack's own table in its last five places).

The proof of a pack's move is `node tools/art-pack.mjs --check` saying `same`: the pack in git does not change by one byte. After it, the pack's number file and its baker are deleted (row 23 and row 25 name no file any more). A source is changed by bringing in the new picture and its row, then `node tools/art-pack.mjs`; never by editing a pack.

## A map mark comes in

The pixel desk's signed file is copied, byte for byte, into `assets/mapmarks/` (`<mark>_<size>px.png`), by the job that draws the mark, with its source row (the desk's folder as `path`, the sha256, the sign) and its entry row (`from` its own name, `colours` `exact`, the size in the name where one mark is kept at two sizes); the mark's code goes in `src/data/map.mjs` in the entry's order. Nothing else: no JSON of the marks, no baker. `tools/art-pack.mjs` reads each mark `exact` on the walk palette and takes the pixel desk's dark tile off it (`tools/mapmark-tile.mjs`). A mark with no sign line from the pixel desk is not brought in.

## The palette

The walk view's 256 colours are entry 0 of `walk.pack` and are one table source, `assets/walk/palette.json`. Beside the numbers it has `ranges`: each a name, `spans` (first and last number, inclusive), what the range is `for` and who may `writer` there. `tools/check-assets.mjs` fails when a number is in no range or in two (a number nobody can place is put in a range named `not placed`, never left out).

| Range | Numbers | Says |
| --- | --- | --- |
| `core` | 0 to 47 | the reference page's own colours; nobody writes there |
| `tile set` | the drawn ones from 48 | the tile set's colours the baked places draw |
| `explorer` | 251 to 255 | the colours of the explorer's frames that the page's palette lacked |
| `kinds` | 19 numbers | the wild kinds' colours, put on these numbers when the game loads `creature.pack`; this table still holds the tile set's colour there |
| `dusk-lit` | none | none today: every number holds a colour |
| `free` | 47 numbers | no baked place draws them and no colour has taken one |

A job that needs a number takes it from `free`, writes the colour in the table and moves the number to its range in the same commit. `parity/palette-free.mjs` reads `kinds` and `free` from this source (`free_slots`) and `tools/palette-free.test.mjs` holds those numbers to the baked places (`undrawn_slots`): a place baked later that draws one fails there. The explorer's frames are `exact` on this palette: a colour it lacks stops the bake until a number is given to it.

## A kind comes in

`tools/bake-creature-art.mjs` stays: it reads the reference's code and, for the Loika's 17 idle-beat pictures, the pixel desk's marks folder (`--beats <folder>`; the page's own token of each beat row must be the file's pixels). It also reads her 24 game frames (idle 4, walk 6, sleep 4, the art director's signed pictures: `--frames <folder>`; eat 4: `--eat <folder>`; alert 2 and shake 4: `--poses <folder>`; flee 4, her dash: `--flee <folder>`; each file's sha256 checked against the ledger's) in place of her idle, step and two curled tokens. The Untuva's idle 4 and walk 6 (`--untuva <folder>`, signed the same way, her colours her token's) are the second kind drawn from game frames; her eat 4 (`--untuva-eat <folder>`) and sleep 4 (`--untuva-sleep <folder>`) are signed the same way, and her other poses keep her idle. The Azkon's sleep 4 (`--azkon-sleep <folder>`, signed the same way) are her curled frames, and her eat 4 (`--azkon-eat <folder>`; the bite held for two) her eat frames. The Tuikis's pictures are all in one folder of the art desk's, named as the game names them (`--tuikis <folder>`, signed the same way, each under its own slot's ledger id): her idle 4 and walk 6, her eat 4 and curled sleep 4, her drink 3 (the frames she shows at a dew cup), her flee 4 (her scuttle) and her dig-in, and her 12 x 12 mini (her own colours only); her other poses keep her idle. They are in her page's coat: the three coat colours are not the reference token's, so they have no page colour and her dusk and night take the nearest colours the palette holds, as the Peplos's; every other colour of hers keeps its page number. The Rupar's idle 4 and walk 6 (`--rupar <folder>`, signed the same way, her colours her token's; kind 7, so the rows table runs to 7) too: her eat 4 and sleep 4 (`--rupar-eat <folder>`, `--rupar-sleep <folder>`, signed the same way) are her eat and curled frames, her 12 x 12 mini is the art desk's signed file (`--rupar-mini <folder>`, her own colours only; the fifth mini), and her go-to-ground 4 (`--rupar-ground <folder>`, signed the same way; the first three are her going down, the fourth is the hole that stays) and her other poses keep her idle. The Azkon's idle 4 and walk 6 (`--azkon <folder>`, signed the same way, her colours the reference token's) are a third; her 12 x 12 mini is the art desk's signed file (`--azkon-mini <folder>`, its pixels checked against the reference's token of her). The rows table has a row for each kind number up to hers (6), a row of zeros for a kind with no pictures, and every reader goes through `creature_row_get`. The home kinds' colours take the free palette numbers first; the Azkon's dusk colours then take the nearest colour the palette holds, and her night colours the page's night table's. A species job that adds a kind runs it where the reference is (`--ref <tree>` and `--beats <folder>`): it writes each frame and mini as a picture and its tables as one table source into `assets/creature/` (`tables.json`: the rows, the dusk and night tables, the colours the palette lacks and the numbers they take, the name tag's top), with their source rows and sha256 in the manifest. The job commits those files and adds the entries' rows (`node tools/check-assets.mjs --rows creature`), `from` the picture and `colours` `exact`; `tools/art-pack.mjs` makes the pack from `assets/creature/` alone and the gate checks it everywhere. The reference is needed only to run the baker; `--check` bakes again and says the files are what it gives. The numbers the kinds' colours take must be the `kinds` range of the palette's source: the baker says so when they are not, and `tools/check-assets.mjs` fails.

## The tile set

`assets/tiles/` holds the tile set `ninja-test` (the 48 px terrain tiles and the sprites of the land: trees, stones, reeds, cliff pieces). The tile set's 208 pictures stay behind the pin (docs/maintainability.md 7.3): they are baked by the old repository's tools into one binary, `prototypes/places/baked/ninja-test.mbtiles` of the game at the pinned commit, and what is here is what the reference's reader gives of it. `tools/bake-place.mjs --ref <tree>` (with `tools/bake-place-ref.mjs` and `tools/tileset-source.mjs`) writes the files and their rows where the reference is; with `--check` it says each file is what the reference gives. The pack (`tiles.pack`, 16 entries) is made from these files on every machine.

| Source | File | Holds | Row |
| --- | --- | --- | --- |
| `tiles/atlas` | `atlas48.bin` | the 384 tile frames, 48 x 48, one byte a pixel, numbers of the palette | origin `game`, `path` the binary, `path_sha256` the binary's hash, `sign` `pending` |
| `tiles/sprite-atlas` | `sprite-atlas48.bin` | the 198 sprites' frames, in rows of (skip, n, n numbers) ended by (0, 0) | the same |
| `tiles/tileset` | `tileset.json` | the metadata below | the same; `sign` `table` |
| `tiles/told` | `told-table.json` | the pixel desk's 256 numbers for told land (docs/map.md); the file is the signed one, byte for byte | origin `pixel-desk`, `sign` its ledger row |
| `tiles/blocks` | `blocks.json` | the tile kinds of the reference (`kinds`) and which of them block a step (`tables`, 21 numbers) | origin `rewrite`, `by` names the baker |

The row of a file made from the binary carries one field more, `path_sha256`: the hash of the object at `path` in the origin. `sha256` is the file's own. Row 22 holds the object to `path_sha256` where the origin is, and the file to `sha256` everywhere. Its `licence` is the art director's wording (`mixed: pieces painted or recoloured by Miniature Beasts (ours); pieces modified from the Ninja Adventure Asset Pack (CC0, used as a base, never as is), credited in website/credits.json`); each piece's own licence is in `tileset.json`, which is why the row does not say one word. The two atlases' `sign` is `pending` (they are on `sources_without_record` of the floor file by name) until the art director signs their hashes as class `cut-of-signed` ('atlas re-baked from the signed set pieces, layout only', as `sprites.png` of the old repository).

`tileset.json`'s fields (the baker's names stay where a reader had them):

| Field | Says | Read by |
| --- | --- | --- |
| `format`, `reference`, `id`, `tile` | the file's version, the commit it was taken from, the set's id, the tile's size in pixels (48) | |
| `kit` | the kit's licence record: SPDX name, author, source address, date fetched, hash of the archive | review |
| `palette` | the set's 208 colours, `0xRRGGBB` | `tiles.pack` entry 0, the page palette |
| `lightTables` | `[{ name, map }]`: the 256-number tables by name (`dark`, `light`, `dark2`, `fog`, `fade`, `storm`, `veil`) | `tiles.pack` entries 12 and 15; the light baker |
| `tiles[]` | each tile: `name` (`tile-<number>`: the reference gives a tile no name, only its number), `kind` (`ground`), `frames` (the atlas frames; the pack carries the first), `desk`, `licence`, and `kit` where the piece is modified from the kit | `tiles.pack` entry 11 |
| `sprites[]` | each sprite: `name` (its `kind`, with `-<group>` where two share one), `kind` (the reference's word, which the pack tool reads for family and flags), `group` (`prop`, `decal` or `canopy`), `w48`, `h48` (size), `anchor48` (the foot, from the top left), `footprint`, `frames48` (the first is its place in the sprite atlas), `canopy` (the sprite number of the crown drawn over it, -1 for none), `desk`, `licence`, `kit` | `tiles.pack` entries 3 to 10; the land rules |
| `pairs[]` | `lower`, `upper` (terrain values), `mode`, and the tile numbers of the pair (`tiles`, `fullVariants`, `emptyVariants`) | the land rules, and the licence of a tile |

`licence` is `ours` (painted or recoloured by the art desk) or `CC0-1.0` (modified from the Ninja Adventure Asset Pack: a part of the set's cliff, whose fill and overlay pictures are cut from its relief sheet); `kit` then names the kit's file. The 28 tiles of the pairs that hold the cliff have it, read off the set's own `DESK.json` (a picture whose `from` is a kit file) and its pairs; the other 307 tiles and all 198 sprites are ours (the five wall pictures, `cliff-face-1` to `-3`, `cliff-cap-w` and `cliff-cap-e`, were drawn new by the art desk on 2026-12-22, bytes in place in `sprite-atlas48.bin`, and are ours; the six Hills heather clumps, `shrub-heather`, `-b`, `-c` and their mirrors, are the art desk's signed pictures of 2026-12-26 (sign 07db250b71, files d1-heather-a to -c-m), exact in the set's palette, spliced into the atlas where the old two were, and are ours). A tile is the kit's when any pair that holds it has a cliff.

**How it maps to the tile set file of a map editor** (docs/maintainability.md 7.2: the idea, not a third party's format). Tiled's tileset has the tile size, the tile count, the image, and for each tile an id, a `class` and properties; LDtk's has the grid size, the image and tags. Here: `tile` is the tile size; `tiles.length` the count; the atlas is the image (a file of palette numbers, not one an editor opens); `tiles[]` and `sprites[]` hold each piece's name, size, anchor and its properties (`kind`, `group`, `licence`), as Tiled's per-tile properties do. Not taken over: their file shapes, Wang sets and rule layers (the land maker's own layering rules are the edges), animation frames with times (the draw's rules, in `src/data/`).

**What is left out.** The 24 px half (`w24`, `h24`, `anchor24`, `frames24` and its atlas), the frame times (`frameMs`) and the cycles (the set has none) of the reference's file, and the two atlases' own hashes and sizes (a source row holds them).

**A reader outside `assets/`.** `src/store/tiles.test.mjs` compares the pack's told table with `baked/tiles/told-table.json`, the pixel desk's signed file. It is left where it is (no change under `src/`); `assets/tiles/told-table.json` is the same bytes, the source the pack is made from.

## The light tables

`assets/light/tables.json` holds the light pack's eight tables, which only the reference's code makes. Four are over the palette's numbers (`night`, `dusk`, `dusk-lit`, `lit-near`): the job that moves a palette number runs `parity/bake-light.mjs` where the reference is (`REF_TREE=<tree> node parity/bake-light.mjs`), which writes the file and its row, and then the creature baker, which reads these tables. The other four (`dark`, `dark2`, `storm`, `fog`) are the tile set's own and are copied. The saved numbers are the ones taken before the explorer's colours took numbers 251 to 255: a run of the baker today gives other numbers there, and where a table sends a colour to one of those five, so taking them again changes what a player sees and is a job of its own, with stills. The veil's table is made by `cover_table` of `src/render/veil-cover.mjs`.

## Which row of the gate reads what

`tools/check-all.sh` runs `tools/check-assets.mjs` (under a second). It reads `baked/pack/*.pack`, `assets/` (the manifests and every source file), the text of the bake scripts, and, where the old game's repository is, its objects through git.

| Row of section 2 | Fails when |
| --- | --- |
| 21 | An entry has no row, a row has no entry, two rows have one entry, or a row's `kind`, `w`, `h`, `dx` or `dy` is not the directory's. Always hard. Also: the number of rows with no `from` is above `entries_without_source` in `tools/assets-floor.json` |
| 22 | A source row lacks a field or has an empty one (`licence` too), its origin is no key of `origins.json`, its file is missing or not the row's `sha256`, a file of `assets/<pack>/` has no row, a row is `none` or `not recorded` and is not on `sources_without_record`; where the origin is: the origin's object at `path` is not the row's hash, or the signed list at the pin does not hold that hash under the row's `sign` (and the name is not on `sources_signed_after_pin`). Always hard |
| 23 | `tools/art-pack.mjs` reads a file of `baked/`: the list `art_pack_reads_outside_assets` is empty, so any name fails, or a read in a way no name can be told. Always hard |
| 24 | A name (an entry's or a source's) is not in the grammar, its pack is not the manifest's, two names are the same, or two differ only by `-` and `_`. Always hard |
| 25 | A bake script of `tools/` or `parity/` opens a picture (the list `bake_scripts_that_open_a_picture` is empty: any name fails). A script opens a picture when its text has a `.png` file name, `Image.open`, `decodePNG`, `png_read`, `PROP_ART` or `STONE_ART`, a comment included. Always hard |

Row 26 is `node tools/check-assets.mjs --row 26` (about 0.1 second; its own line in `tools/check-all.sh`, because it runs the loaders). It has two halves.

By machine: each loader of `src/store/` is run on its pack in `baked/pack/` with `tools/pack-reads.mjs` in place of `src/store/pack.mjs` (`tools/pack-reads-hook.mjs` points the loaders' import of `./pack.mjs` there; no loader is edited), and the entries each asks for are counted. An entry no loader asks for fails by its manifest name; a pack with no loader row in `tools/check-assets-reads.mjs` fails; a loader that refuses its pack fails.

By reading (a person, not the machine): an entry a loader reads but nothing draws or uses is on `loaded_never_drawn` of `tools/assets-floor.json`, entry name to one line of why (what follows the loader's result, and what `docs/dead-code.md` says of it). A picture's `_colours` entry is read with it and is not listed apart. The machine holds the list to real entries a loader reads, to a reason on each name and to `loaded_never_drawn_floor` (the list is never longer than that). It cannot see whether an entry on the list is drawn now: a name stays until a person who has read the drawing code takes it off, and a name taken off while the entry is still not drawn is not a fault it can find. Listing is not deleting: the entry stays in its pack and its loader until its own job.

The same tool checks the palette's ranges (above): a number in no range, or in two, or a range without its `for` or `writer`, fails. Always hard.

The floor file only falls: when rows get a `from`, or a list's name is no longer needed, run `node tools/check-assets.mjs --write-floor` in the same commit (after the rebase, as every floor). Row 20 (the packs are what their sources give: `tools/art-pack.mjs --check`) is that tool; row 27 is the next section.

## Sound, words and type: `assets/data.json` (row 27)

The sound table, the words and the fonts stay where the game imports them (`src/data/`, `spike/src/`); `assets/data.json` is one row for each file: `{ "format": 1, "rows": [...] }`.

| Field | Says |
| --- | --- |
| `name` | `sound/table`, `words/<the file's name without .mjs>`, `type/<the font's name>` |
| `file` | The file, from the root of this repository. The sound table is `src/data/effects.mjs` whole, so any edit of that file changes the hash |
| `sha256` | The file's hash |
| `origin` | A key of `origins.json` (`game`: the old game at its pinned commit), `ours` (words the editor or the copywriter wrote and the reference never held) or `not found` |
| `path` | Where the file was written from at the pin: one path of the old game's repository, or a list of them. Where the repository is here, each is read at the pin and a path that is no file fails |
| `given_by` | For origin `ours`: the brief, bus line or decision that gave the words |
| `made` | `typed`, or `written by a script, <the script>` (`parity/bake-species.mjs` for the kinds' names, `tools/bake-font.mjs` for the fonts and the widths) |
| `check` | The one or more scripts of `tools/check-words-parity.mjs` (comma between) that compare it with its origin, or `none` |
| `licence` | A font's licence: never empty; `not found` where neither the tool nor the reference's file says one |
| `note` | Optional: what an origin or a check lacks, in a line |

The files the row finds are the sound table, every `src/data/*words.mjs` and `src/data/loika-names.mjs` (the rule `runs/rewrite-architect-20/count-assets.mjs` used to count 22), `spike/src/ref_font*.c` and `src/data/ref-type.mjs`. Row 27 (`node tools/check-assets.mjs --row 27`, 0.1 second, its own line in `tools/check-all.sh`) fails on: a file with no row, a row whose file is not there, a row whose `sha256` is not the file's, a missing field, an origin that is not a key of `origins.json`, `ours` or `not found`, a `check` that is not one of the scripts below, and a `path` that is not a file of the old game at the pin. Always hard.

**Editing a file means updating its row's hash in the same commit.** The one command: `node tools/check-assets.mjs --row 27 --write-hashes` (it writes each row's `sha256` from its file; read the diff of `data.json` before the commit).

The comparisons with the reference run in `tools/check-words-parity.mjs` (its own line in `tools/check-all.sh`): `parity/check-sound.mjs` (all 11 sounds and the tally's tick against the reference's `blips.mjs`), `parity/check-probe-words.mjs`, `check-words-11b.mjs`, `check-words-acts.mjs`, `check-words-diet.mjs`, `check-words-ease.mjs`, `check-words-lines.mjs` (dark, dock, riding, wait, names), `check-words-habit.mjs` (habit, prints), `check-words-night.mjs` (night, stones), `check-words-end.mjs` and `check-words-own.mjs` (back, map, boot, save: what the reference also says is compared, the rewrite's own words are pinned by a hash, `parity/words-ref.mjs` holds what the checks share), and `parity/check-type.mjs` (the glyph table and the three baked fonts). The reference is found at `REF_TREE`, else at `.scratch/refx`; where it is not, the line prints `SKIPPED: the reference is not here` and the gate stays green. `parity/check-words-note.mjs` is a seventh that compares lines the UI builds, not a words file, and is not run here.

The floor file has three lists of row names, `data_origin_not_found`, `data_check_none` and `type_licence_not_found`: the rows that lack what the list says. A row that lacks it and is not listed fails, so the lists only fall; `node tools/check-assets.mjs --row 27 --write-floor` (after the rebase) drops the names that no longer need to be there. A check is added by writing it in `parity/`, putting it in `tools/check-words-parity.mjs` and naming it in the row.
