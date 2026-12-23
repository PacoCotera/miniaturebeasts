# The art files as bytes: one pack format, one reader

Architect's decision, 2026-12-03 (rewrite-architect-12), with `docs/place-format-3.md`, for the lead's order of 12-02 20:38: "F1, place format 2 and binary art, is the C port's first job". Read at main `1a134fd`. **Built** in `rewrite-art-bin-1`: the format `ca62371`, `40788a3`; the entry numbers, `tools/art-pack.mjs` and the fifteen packs `5df5a7c`; the new loaders beside the old `dfa578f`; the game on the packs, the JSON loaders deleted `80568f0`; the tile set and the walk table on the pack's tables `899a6e5`; the page's staging and this page, the commit after it. The tables below are the files as they were when it was decided; the packs are in `baked/pack/` (`<family>.pack`, names in `data/pack-file.mjs`), and `node tools/art-pack.mjs --check` is the standing check that each pack is what the bakers' JSON makes.

The cause is `runs/rewrite-arch-review-1/final.md` 6.2 and 1.8: every art file is JSON, each with its own loader that checks it field by field (5 of the 30 most complex functions of the code), and `main-load.mjs` repeats "load, compare, throw" fourteen times. On the device that is a JSON parser in flash, or fifteen formats.

## In short

1. **One format, the pack:** a header, a directory of numbered entries, then the entries' numbers. An entry is a picture (width, height, where it is laid, its pixels) or a table (a row of numbers). Nothing else is in an art file today.
2. **One reader,** `store/pack.mjs`. It checks the file once and hands out typed arrays that point into the file's bytes. Each family keeps a small module that says which entry is what.
3. **No names in the file.** An entry is found by its number; the numbers are in the family's `data/` file. The words (`'dark'`, `'tree-hollow'`, `'cliff-'`) are read by the converter and become codes.
4. **Pixels are stored raw,** one number a pixel, as each drawer reads them today. Not packed in rows, not deflated. The sprite atlas keeps the row form its blitter already draws from.
5. **The bakers are not rewritten.** They go on writing their JSON, which becomes a source. One tool makes the packs from it. The game loads packs only, and its JSON loaders are deleted in the same job.

## The files today, measured

`runs/rewrite-architect-12/measure-art.mjs` (its output is `measure-art.txt` beside it). "Raw" is one byte a pixel, two where a number passes 255. "Rows" is the pictures packed as rows of (run, colour) pairs, the way `map.bin` packs its pictures.

| File | Bytes | Written by | Read by | What the reader builds | Pictures | Raw | Rows |
| --- | --- | --- | --- | --- | --- | --- | --- |
| none: `assets/tiles/` (the two atlases as they are, `tileset.json` with the palette, the light tables and each tile and sprite by name, size, anchor and licence, the pixel desk's told table, and `blocks.json`, which tile kinds block: 21 bytes) | 4 files and 2 table sources, and `baked/tiles/told-table.json` kept for `src/store/tiles.test.mjs` | `tools/bake-place.mjs --ref <tree>` writes them where the reference is (`tools/bake-place-ref.mjs`, `tools/tileset-source.mjs`); `tools/art-pack.mjs` makes the pack from the manifest | `store/baked.mjs` `baked_tiles_load` | the palette as numbers; the light tables as a list found by name; sprites and tiles by number, a sprite's `kind` word read for cliff, family and hollow | tables only | 5,748 (the atlases: 792,576 and 170,623, binary already; 344 tile frames, 192 sprites) | |
| none: `assets/walk/` (the 256 colours in `palette.json` with what each range of numbers is for; the explorer's nine frames, the bush four ways, the fruit; the mirror table) | 11 files and 2 table sources | none: `tools/art-pack.mjs` makes the pack from the manifest (the explorer `exact` on the palette, the bush and the fruit `nearest`) | `store/walkart.mjs` | the 256 colours, the pawn's frames, the bush four ways, the fruit | 5 and the frames | 12,194 | |
| none: `assets/creature/` (the kinds' 13 frames (the Loika's 4 idle and 6 walk) and 5 minis as pictures, the Loika's 4 sleep, 4 eat, 2 alert, 4 shake and 4 flee frames, the Untuva's 4 eat and 4 sleep frames, the Azkon's 4 sleep and 4 eat frames, the Tuikis's 4 eat, 4 sleep, 3 drink and 4 flee frames, the Untuva's flinch and sniff frames, the Azkon's 2 planted frames, the Tuikis's 4 tail-ember pictures and her dig's 3 grits, head-in picture and 2 rocks (44 px wide), the Rupar's 4 eat and 4 sleep frames and her 4 go-to-ground pictures (the hole that stays is the fourth), and `tables.json`) | 8 files and a table source | `tools/bake-creature-art.mjs` writes them where the reference is; `tools/art-pack.mjs` makes the pack from the manifest (`exact` on the walk palette with the kinds' colours put on it) | `store/creatureart.mjs` | three frames, two tables, colours written into the palette | tables | 3,584 | |
| none: `assets/hud/` (18 pictures) | 18 files | none: `tools/art-pack.mjs` makes the pack from the manifest | `store/hudart.mjs` | 18 pictures of 4 bytes a pixel | 18 | 5,890 | 2,430 |
| none: `assets/look/` (20 pictures: the marks, the wind marks twice, the dark's edge) | 20 files | none: `tools/art-pack.mjs` makes the pack from the manifest | `store/lookart.mjs` | 7 marks, 4 wind marks (the dark's edge is in no pack) | 11 | 17,144 | 6,836 |
| none: `assets/fx/` (the glint; the three icons are `assets/hud/` pieces; the 32 frames of the carry ring at 48 px a tile, kept as their lit pixels: `sparse`) | 1 file | none: `tools/art-pack.mjs` makes the pack from the manifest | `store/fxart.mjs` | the glint, three icons | 4 | 848 | 554 |
| none: `assets/weather/` (the rain, two bolts, the fog's mark, the six puffs with their share in sixteenths as alpha, `puff-tone.json`, and `fog-steps.json`: the fog's whole table at dusk and at night and the storm's at dusk) | 10 files and 2 table sources | none: `tools/art-pack.mjs` makes the pack from the manifest (`exact` on the walk palette; `share` for a puff) | `store/weatherart.mjs` | four pictures, six share maps, four tables | 10 | 98,768 | 15,306 |
| none: `assets/mapmarks/` (16 marks of the pixel desk, 11 at 20 px and 5 at 40 px) | 16 files | none: `tools/art-pack.mjs` makes the pack from the manifest (`exact` on the walk palette, the desk's dark tile taken off: `tools/mapmark-tile.mjs`) | `store/mapart.mjs` | 16 marks | 16 | 24,800 | not measured |
| none: `assets/hold/` (12 pictures: the slab, six pods, the crate's two, three menu icons) | 12 files | none: `tools/art-pack.mjs` makes the pack from the manifest (the pods again at 2x, `scale` 2) | `store/holdart.mjs` | the slab, the pods at 1x and 2x, the crate, three icons | 18 | 10,728 | 5,664 |
| none: `assets/pieces/` (27 pictures and `shadow-blend.json`) | 28 files | none: `tools/art-pack.mjs` makes the pack from the manifest | `store/piecesart.mjs` | 23 pictures, four blend tables | 23 | 44,830 | 11,234 |
| none: `assets/light/tables.json` (eight tables of 256; `parity/bake-light.mjs` stays and writes it where the reference is) and the veil's table, made by `cover_table` of `src/render/veil-cover.mjs` (the entry's row has `by`, no file) | 1 table source | `tools/art-pack.mjs` | `store/light.mjs`, `render/veil.mjs` | eight tables of 256, the veil's 73,728 bytes | tables | 2,051 | |
| none: `assets/daystrip/` (the six day pictures and the 20 pictures of the strip: the frame, the overlay, 18 strips) | 26 files | none: `tools/art-pack.mjs` makes the pack from the manifest (the strips' rows name in `from` the day pictures they hold; colour 0 is clear) | `store/daystrip.mjs` | 20 pictures of 4 bytes a pixel | 20 | 165,320 | 21,912 |
| none: `assets/faces/` (the Log's sketch) and the six day faces of `assets/daystrip/` (7 pictures) | 7 files | none: `tools/art-pack.mjs` makes the pack from the manifest (each day face at 1x and at 2x, `scale` 2) | `store/faceart.mjs` | 13 pictures of 4 bytes a pixel | 13 | 14,472 | 5,754 |
| none: `assets/cards/` (3 pictures of 450 x 600) | 3 files | none: `tools/art-pack.mjs` makes the pack from the manifest, the colour list in the order the colours first show | `store/cardart.mjs` | a colour table and the pixels of each card | 3 | binary already | 66,556 for the dusk card |
| none: `assets/probe/` (48 pieces: the 36 sign tiles, her cut, the six day pictures on the bar's ink, the ground, three free places, the Energy icon; and the 8 icons) | 56 files | none: `tools/art-pack.mjs` makes the pack from the manifest (the pieces by `own`, the icons by `exact` on the walk palette with the creature art's colours) | `store/probeart.mjs` | 48 pictures of 4 bytes a pixel, 8 icons | 56 | 73,988 + 1,568 | 27,086 + 712 |
| **All of it** | **2,900,732** (1,053,805 of JSON, 1,846,927 binary) | | 17 loaders, 23 files | | 178 pictures the script finds | **about 2.31 MB as packs** | |

- **Not files:** the words are `src/data/*-words.mjs`, code, and the font is built into the LVGL module. `baked/realm.json`, `baked/creatures.json`, `baked/places/` and `baked/seeds/` are older sets that tests and tools read; the page does not.
- **The seed's files** (the places, the realm, the manifest, the roam, the stones, the map) are in `docs/place-format-3.md`.

## The pack

Little-endian. Offsets are from the file's first byte.

### Header (16 bytes)

| Offset | Bytes | Field |
| --- | --- | --- |
| 0 | 4 | the letters `MBPK` |
| 4 | 2 | `format`: 1 |
| 6 | 2 | `family`: which pack this is (`PACK_*` of `data/pack-file.mjs`), so a file handed to the wrong loader is refused |
| 8 | 2 | `entry_n` |
| 10 | 2 | 0 |
| 12 | 4 | `bytes`: the file's whole length |

### Directory (20 bytes an entry, from byte 16)

| Offset | Bytes | Field |
| --- | --- | --- |
| 0 | 4 | `at`: where the entry's numbers start, a multiple of 4 |
| 4 | 4 | `n`: how many numbers. For a picture, `w * h` |
| 8 | 1 | `wide`: bytes a number: 1, 2 or 4 |
| 9 | 1 | `kind`: 0 a table, 1 a picture |
| 10 | 2 | `w`: a picture's width; 0 for a table |
| 12 | 2 | `h` |
| 14 | 2 | `dx`: where the page lays the picture in its box, signed; 0 where a family has none |
| 16 | 2 | `dy` |
| 18 | 2 | 0 |

### Entries

- **A picture** is `w * h` numbers, row by row from the top. The numbers are the ones the JSON holds today, unchanged, so each drawer reads what it reads now:
  - a number of the walk palette, with the family's own number for "nothing here" (0 in most families; 256 in the look, effects and map marks, which is why those are 2 bytes a pixel);
  - or a number into the picture's own colours, for the pictures LVGL shows (the HUD, the day strip, the faces, the Probe's pieces, the wind marks, the cards).
- **A picture's own colours** are a table of 4-byte numbers, the entry after the picture.
- **A table** is `n` numbers of `wide` bytes: a light table, a blend table, the palette, a share map's tone, the sprites' widths.
- **Which entry is what** is the family's list in `data/`: the HUD's entry `2 * i` is piece `i` of `HUD_NAMES` and `2 * i + 1` its colours. The file does not say.
- Each entry's numbers are padded to a multiple of 4.

### The tile set's pack

The one family whose record changes shape, because today it carries words:

| Today | In the pack |
| --- | --- |
| `sprites[k].w48`, `h48`, `anchor48`, `frames48[0]`, `canopy` | one table each, 192 numbers: `sprite_w`, `sprite_h`, `sprite_ax`, `sprite_ay`, `sprite_at`, `sprite_crown` (-1 as 65,535 for none) |
| `sprites[k].kind` read as words: `startsWith('cliff-')`, `'way-up'`, `'tall-grass'`, `'tree-'`, `'boulder'`, `'reed'`, `=== 'tree-hollow'` | two tables: `sprite_fam` (`FAM_*`), `sprite_flag` (bit 0 the cliff's own, bit 1 hollow). The converter reads the words once |
| `tiles[id].frames[0]` | `tile_at`: one number a tile |
| `lightTables`, the one named `'dark'` found by a loop | the `dark` table, by its number. The other six are in the pack only if a reader is found for them |
| `palette` | a table of 4-byte numbers |
| `pairs`, `cycles`, `sprites[k].group`, `w24`, `h24`, `anchor24`, `footprint`, `frames24`, `frameMs`, `tiles[id].frameMs` and the frames after the first | not carried by the pack: nothing reads them. `assets/tiles/tileset.json` keeps `pairs`, `group`, `footprint` and every frame (the land rules read them: `tools/land/rules-read.mjs`), and leaves out the 24 px fields, `frameMs` and `cycles` (none) |
| the two atlases | two tables of bytes, as they are (sources `tiles/atlas` and `tiles/sprite-atlas`) |
| the kinds that block (`T_BLOCK` of the reference's `logic/world.mjs`) | a table of 21 bytes (source `tiles/blocks`) |

## Raw, and why

| | Raw | Rows of (run, colour) | Deflated |
| --- | --- | --- | --- |
| The 178 pictures of the JSON files | 428,326 | 99,284 | 27,780 |
| One card (dusk), 450 x 600 | 270,000 | 66,556 | 17,141 |
| The tile atlas | 792,576 | not measured | 16,319 |
| The sprite atlas, in its rows | 170,623 | it is rows already | 22,228 |

- **Raw is what the drawers draw from.** The tile blitter copies a frame from the atlas at `tile_at * 2,304`; LVGL shows a picture from its bytes; a stone is blitted from its numbers. Stored raw, a picture is drawn straight from the file, from flash on the device, and costs no RAM and no unpacking code.
- **Rows would save flash and cost RAM.** About 330 KB on the small pictures and about 600 KB on the cards (from the dusk card's measure), of 2.31 MB. Each packed picture would need a buffer to unpack into before it is drawn, and a second way of reading art. The device has 8 MB of file space beside the two region slots and 256 KB of internal memory for the game: flash is not what is short.
- **Deflate is not used here.** A region's places are deflated because they must pass a 4 MB line on the dock's wire; the art is flashed once with the program.
- **The sprite atlas stays in rows** (skip, n, n numbers): `blit_rle` draws from that form directly and skips the clear runs.
- **If flash gets short,** the cards go first: 810 KB, each shown a few times a day.

## The reader

`store/pack.mjs`:

- `pack_open(bytes, family, out)` checks the magic, the format, the family, the length, and that every entry lies inside the file. A code comes back, never a throw.
- `pack_table(p, id)` gives the entry's numbers as a typed array over the file's bytes (1, 2 or 4 bytes a number).
- `pack_pic(p, id, out)` fills a picture record: `w`, `h`, `dx`, `dy` and the same typed array as `pixels`.
- The bytes must start on a multiple of 4 in their buffer; byte order as in `docs/place-format-3.md`, 'The reader'.
- **One code for "not whole"** for every family, and the family's number says which: `main-load.mjs`'s fourteen compares become one.

Each family's module (`store/hudart.mjs` and the rest) keeps its name and what it returns, and becomes a few lines: open the pack, take the entries by their numbers, check each picture is the size `data/` says. The pictures LVGL shows are still made into 4 bytes a pixel there, as today. `baked_tiles_load`, `baked_walk_load` and every `*_ERR_*` list of the art loaders go.

## The writer and the sources

- **`land/pack-write.mjs`:** one pure function from a list of entries to a pack's bytes. It is in `land/` because the Station writes the seed's packs with the same function (`docs/place-format-3.md`, 'The seed's other files'); the tests may make a pack with it, as `store/mapfile.test.mjs` does with `land/map-pack.mjs`.
- **`tools/art-pack.mjs`:** reads the pictures and tables in `assets/<pack>/` through the pack's manifest for a pack that has moved (today every pack but `mapmarks`: `docs/assets.md`, 'How a pack is made from its manifest'), and the map baker's JSON for that one, and writes the fifteen packs to `baked/pack/`: `tiles`, `walk`, `creature`, `hud`, `look`, `fx`, `weather`, `mapmarks`, `hold`, `pieces`, `light` (with the veil's table), `daystrip`, `faces`, `cards`, `probe` (with the icons). `--check` makes them again and compares byte for byte.
- **The baker's JSON stays in git as a source** for the one pack not yet moved (`mapmarks`), and is no longer staged into the page; its baker runs when a picture changes. The fourteen packs that have moved have no JSON (and no baker, but `creature`'s, which a species job runs, `light`'s, which the job that moves a palette number runs, and `bake-place.mjs --ref`, which writes the tile set's sources): their pictures are in `assets/<pack>/`, and a pack's move ends with its baker and its JSON deleted. A job that adds a picture to a moved pack brings the picture and its rows, then runs `tools/art-pack.mjs`, and adds the entry's number in `data/`.
- **The other way** is for each baker to write its pack itself. It removes the JSON from git and costs thirteen scripts changed, a pack writer in Python, and nothing for the device. Not recommended; it is the lead's to say.

## The check

1. **Every family's record the same** (first commit of the job): with both loaders in the tree, a tool builds each family's record from the JSON and from the pack and compares them number for number. The tile set's is compared field by field through its table above.
2. **The same pictures** (second commit, the game on packs): `tools/bake-map.mjs --check` for the 48 seeds (it draws every place of every seed with the game's own drawer, so a wrong tile, sprite, anchor or crown changes a byte of `map.bin`), the 83 replays and the 69 parity runs, and the lead's stills pairs unchanged.
3. **After that** `tools/art-pack.mjs --check` is the standing check that the packs in git are what the sources give; it is a row of the gate now (`tools/check-all.sh`).

## Not verified

- That LVGL on the device takes these pictures from flash as they are (a palette picture with its colour table). The page makes them 4 bytes a pixel today; the C port's job says.
- The tile atlas packed in rows was not measured.
