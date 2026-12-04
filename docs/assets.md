# Assets: how to add or change a picture

For whoever adds an entry to a pack or changes a picture. This is the how-to; the standard, the reasons and the score are in [`docs/maintainability.md`](maintainability.md) section 7 and are not copied here. The pack's own bytes are in [`docs/art-format.md`](art-format.md). Words: a **pack** is one of the 15 binary art files in `baked/pack/`; an **entry** is one picture or one table of numbers in it; a **source** is the picture an entry is made from.

## The layout

```
assets/
  origins.json              the repositories the sources came from, each with its pinned commit
  <pack>/manifest.json      one a pack: { "format": 1, "pack": "<name>", "sources": [...], "entries": [...] }
  <pack>/<name>.png         the source pictures (none yet: the job that brings them in says so here)
baked/pack/<pack>.pack      the built art
```

One manifest a pack, so two jobs on two packs never write one file. The game never reads a manifest: the code finds an entry by its number, and the manifest ties the number to a name and, later, to a source.

`assets/origins.json` has one key a repository. Today: `game`, the old JS game (repository `miniaturebeasts`, commit `f901589fbd52b3c181288b4ac6e1eef909d53dc7`, its signed list `art/signed.json`). A source row's `origin` is one of its keys.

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

Empty in this job: no source picture is in the repository yet. The fields a source row will have are in section 7.3 of the standard: `name`, `file`, `sha256`, `origin`, `path`, `made`, `desk`, `sign`, `licence`. `made` is one of `painted`, `pixel`, `drawn by code`, `cut from a still`, `taken from the reference's drawing`, `taken from the reference's code` (a table), `converted`, `third-party`.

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

## Which row of the gate reads what

`tools/check-all.sh` runs `tools/check-assets.mjs` (about a tenth of a second). It reads `baked/pack/*.pack` and `assets/<pack>/manifest.json`.

| Row of section 2 | Fails when |
| --- | --- |
| 21 | An entry has no row, a row has no entry, two rows have one entry, or a row's `kind`, `w`, `h`, `dx` or `dy` is not the directory's. Always hard. Also: the number of rows with no `from` is above `entries_without_source` in `tools/assets-floor.json` |
| 24 | A name is not in the grammar, its pack is not the manifest's, two names are the same, or two differ only by `-` and `_`. Always hard |

The floor file only falls: when rows get a `from`, run `node tools/check-assets.mjs --write-floor` in the same commit (after the rebase, as every floor). Rows 20 (the packs are what their sources give: `tools/art-pack.mjs --check`) and 22, 23, 25 to 27 are other tools and other jobs (section 7.5).
