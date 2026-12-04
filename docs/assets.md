# Assets: how to add or change a picture

For whoever adds an entry to a pack or changes a picture. This is the how-to; the standard, the reasons and the score are in [`docs/maintainability.md`](maintainability.md) section 7 and are not copied here. The pack's own bytes are in [`docs/art-format.md`](art-format.md). Words: a **pack** is one of the 15 binary art files in `baked/pack/`; an **entry** is one picture or one table of numbers in it; a **source** is the picture an entry is made from.

## The layout

```
assets/
  origins.json              the repositories the sources came from, each with its pinned commit
  <pack>/manifest.json      one a pack: { "format": 1, "pack": "<name>", "sources": [...], "entries": [...] }
  <pack>/<name>.png         the source pictures, named by the grammar below (93 today: the 77 the bakers read from the old game, the 16 map marks)
baked/pack/<pack>.pack      the built art
```

One manifest a pack, so two jobs on two packs never write one file. The game never reads a manifest: the code finds an entry by its number, and the manifest ties the number to a name and, later, to a source.

`assets/origins.json` has one key an origin. Today: `game`, the old JS game (repository `miniaturebeasts`, commit `f901589fbd52b3c181288b4ac6e1eef909d53dc7`, its signed list `art/signed.json`), and `pixel-desk`, the pixel desk's work folders (no repository of their own and no signed list: a row of that origin is checked against its own file only). A source row's `origin` is one of its keys.

## An entry row (`entries`)

One row for every entry of the pack, in the entry's order. In this job's state each is `{ "entry": 1, "name": "walk/pawn_step_down_0", "kind": "picture", "w": 32, "h": 32, "dx": 0, "dy": 0 }`.

| Field | Says | Row of the gate |
| --- | --- | --- |
| `entry` | The entry's number in its pack (the number the code uses) | 21 |
| `name` | The asset's name (the grammar below) | 24 |
| `kind` | `picture` or `table`, as the pack's directory says | 21 |
| `w`, `h`, `dx`, `dy` | A picture's size and where the page lays it, as the directory says. A table has none of the four | 21 |
| `from` | The source, or sources, it is made from (a source row's `name`). Absent until the entry has a source | 21 (counts the rows without it) |
| `scale`, `colours`, `by` | Later jobs': 2 where the entry is its source doubled, how a pixel becomes a palette number, the tool and inputs that make a table | not read yet |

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

`made` and `desk` are read from the old repository's records (the signed list's class, `props/manifest.json`, the `SOURCE.md` files, a picture's steps file) and not guessed: where they do not say, the value is `not recorded`, and the row is named on `sources_without_record` in `tools/assets-floor.json` until the desk answers.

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

The origin half of row 22 runs where the old game's repository is (`MB_ORIGIN_GAME`, else where the dev host keeps it); elsewhere it prints `SKIPPED: the origin is not here (set MB_ORIGIN_GAME)`, and a commit that changes a row's hash or origin is pushed only from a machine where it ran.

## Which row of the gate reads what

`tools/check-all.sh` runs `tools/check-assets.mjs` (under a second). It reads `baked/pack/*.pack`, `assets/` (the manifests and every source file), the text of the bake scripts, and, where the old game's repository is, its objects through git.

| Row of section 2 | Fails when |
| --- | --- |
| 21 | An entry has no row, a row has no entry, two rows have one entry, or a row's `kind`, `w`, `h`, `dx` or `dy` is not the directory's. Always hard. Also: the number of rows with no `from` is above `entries_without_source` in `tools/assets-floor.json` |
| 22 | A source row lacks a field or has an empty one (`licence` too), its origin is no key of `origins.json`, its file is missing or not the row's `sha256`, a file of `assets/<pack>/` has no row, a row is `none` or `not recorded` and is not on `sources_without_record`; where the origin is: the origin's object at `path` is not the row's hash, or the signed list at the pin does not hold that hash under the row's `sign` (and the name is not on `sources_signed_after_pin`). Always hard |
| 24 | A name (an entry's or a source's) is not in the grammar, its pack is not the manifest's, two names are the same, or two differ only by `-` and `_`. Always hard |
| 25 | A bake script of `tools/` or `parity/` opens a picture and is not on `bake_scripts_that_open_a_picture`. A script opens a picture when its text has a `.png` file name, `Image.open`, `decodePNG`, `png_read`, `PROP_ART` or `STONE_ART`, a comment included. Always hard |

The floor file only falls: when rows get a `from`, or a list's name is no longer needed, run `node tools/check-assets.mjs --write-floor` in the same commit (after the rebase, as every floor). Rows 20 (the packs are what their sources give: `tools/art-pack.mjs --check`) and 23, 26 and 27 are other tools and other jobs (section 7.5).
