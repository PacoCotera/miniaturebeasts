# Architecture

How the code under `src/` is divided, who may import whom, and what one key press does. Every claim names the file that shows it; `tools/check-imports.mjs` and `tools/check-structure.mjs` fail the gate when the layer table below is broken.

## The layers

Each folder of `src/` is one layer. The files directly in `src/` (`main.mjs` and the `main-*.mjs` it is split into) are the composition root, the layer `main`.

| Layer | Owns | May import |
| --- | --- | --- |
| `data` | Constants, codes, limits and word tables: plain numbers and strings, no behaviour (`data/codes.mjs`, `data/save-limits.mjs`, `data/effects.mjs`) | nothing |
| `state` | The one game record and the setters that change it (`state/game.mjs`); the save's load and write (`state/restore.mjs`) | `data` |
| `rules` | What a press does: whole-number functions that read and write the record through `state/` (`rules/press.mjs`); the seeded dice (`rules/dice.mjs`) | `data`, `state` |
| `store` | Reads of the baked files into the shapes the rules read: places, realm, art packs (`store/set.mjs`, `store/pack.mjs`); the save record and its bytes (`store/save/`) | `data`, `state` |
| `convert` | The one-way converter of an old save file into the save record; browser only, never ported (`convert/convert.mjs`) | `data`, `state`, `store` |
| `lvgl` | The binding of JS calls to LVGL's C calls in WebAssembly (`lvgl/lv.mjs`) | nothing |
| `render` | The world view: one indexed picture written from the baked place by our own blitter (`render/world.mjs`) | `data`, `state`, `lvgl` |
| `ui` | The screens laid out on LVGL: bars, boxes, menus (`ui/screen.mjs`) | `data`, `state`, `render`, `lvgl` |
| `input` | Key codes to actions, and the key timings (`input/keys.mjs`, `input/pan.mjs`) | `data` |
| `sound` | The event-to-sound queue (`sound/sound.mjs`) | `data` |
| `platform` | Everything the browser gives the game: canvas, keys, clock, fetch, storage, audio (`platform/browser.mjs`); the only code that touches the page | `lvgl` (the adapter of the old Station files reads `data` as well) |
| `land` | The land maker, the port of the reference's baker; run by `tools/` only, no layer imports it, `main` included (`docs/land-maker-port.md`) | `data`, and `rules/dice.mjs` |
| `main` | Boot, the frame loop, the save; the one place that sees every layer | every layer but `land` |

The table is `MAY` in `tools/check-imports.mjs`. A layer never imports one that is not on its row, so `rules` cannot reach `render` or `platform`, and `state` cannot reach `rules`. The rule that matters most for the port to C: `data`, `state`, `rules` and `store` run in node with no page and no LVGL. The page, clock, storage and timers belong to `platform/` alone; `tools/check-browser.mjs` counts every read of them outside it (the few left are in `main*.mjs`) and fails when the count rises.

## What `main` does

`main.mjs` holds the page's clock, the one record of the game and what is open, and hands each job to a sibling named for it: `main-keys.mjs` (a press by screen), `main-screen.mjs` (which screen is up), `main-fx.mjs` (effects and sounds), `main-load.mjs` and `main-land.mjs` (files), `main-boot.mjs` (the screens outside the game), `main-page.mjs` and `main-dock.mjs` (the Station's side), `main-faces.mjs` (the Probe screen and her page). What a press means is decided in `rules/`; `main` calls it and carries the result to the view.

## The data flow of one press

1. `platform/browser.mjs` turns a browser key or a pad button into a small key code.
2. `input/keys.mjs` turns the code into an action (`ACT_*` of `data/codes.mjs`).
3. `main.mjs` takes the action; `main-keys.mjs` hands it to whichever screen is open.
4. `rules/press.mjs` `press_action` sends it to the one rule that answers it, which reads and writes the game record only through the setters of `state/`, draws its chance from `rules/dice.mjs`, and records what happened as events (`state/game.mjs` `game_emit`) and one message. A rule calls no sound, no effect and no drawing.
5. `main-fx.mjs` passes the press's events through the table in `data/effects.mjs`: what is seen goes to `render/fx.mjs`, what is heard to `sound/sound.mjs`, which only fills a queue that `platform/audio.mjs` plays.
6. `main.mjs` writes the game into the save record (`state/restore.mjs` `restore_write`) and stores its bytes (`store/save/codec.mjs` through `platform_store_set`) under one key.
7. The frame loop draws: `render/world.mjs` writes the world picture and `ui/screen.mjs` shows it and the bars through `lvgl/lv.mjs`.

The replay checks of `parity/` play the same path without the page: `rules/press.mjs` is the one entry, so a replay and the page press the same function.

## Where the save and the packs sit

- **The save.** The record is `store/save/record.mjs` (plain fields and fixed typed arrays, so it is a C struct in waiting); `store/save/codec.mjs` reads and writes its bytes and `store/save/migrate.mjs` moves an older version of the rewrite's own save up. The browser holds it under the key `STORE_KEY` of `main.mjs`. `state/restore.mjs` is the only writer of the game record at load. The converter in `convert/` turns the reference's save file into this record when the player opens one (`docs/differences.md` lists what it does not carry).
- **The art packs.** The 15 packs of `baked/pack/*.pack` are made from the pictures in `assets/` by `tools/art-pack.mjs`; `tools/art-pack.mjs --check` fails when a pack is not what its sources make, byte for byte (`docs/assets.md`). `main-load.mjs` fetches them and the `store/*art.mjs` readers cut them into the pictures the layers draw.
- **The land.** `baked/land/<version>/seeds/<seed>/` holds a seed's realm and its places (`places/<cell>.bin`, `docs/place-format-3.md`); the version in force is `SET_LAND_VERSION` of `data/sets.mjs`. The page fetches a place when a walk comes near it (`main-land.mjs` asks `store/land.mjs` which are wanted); `store/set.mjs` makes them into what the rules read. The land itself is made by `land/` and baked by `tools/`; the game only reads the result.
- **Words.** Every sentence the player reads is a table in `data/` (the `*words.mjs` files), never a literal in a rule.

A turn of the world is not a clock: it runs inside the press that spends the light (`act_turn` of `rules/act-turn.mjs`, called from `rules/press.mjs`, runs the turn's files, `rules/turn*.mjs`), so a replay and the page see the same turns.

## Save versions

`SAVE_FORMAT` of `data/save-limits.mjs` is the version of the rewrite's own save (40 today). A change to the record raises it and brings, in the same commit, a step in `store/save/migrate.mjs`, a `migrate-<n>.test.mjs` beside it and a frozen record, the bytes of the version before in `parity/fixtures/saves/<format>.bin`. `store/save/frozen.test.mjs` fails when a format has none, so an old save always loads.

## The Companion and the Station

The Companion is everything in `src/` outside `land/` and `platform/`'s adapter of the Station's files: the game on the device. The Station is the other half of the page (the dock, the Caddy, the tabs) and is not ported. Its code lives in `station/` (the app in `station/station`, its tests in `station/station/tests`, the face's C source in `station/face`, p-queue in `station/node_modules`; it began as the reference's files at the tag `js-final` and has been this repository's own since); `tools/stage-station.sh` lays it beside the page and `tools/build-station-face.sh` builds its face from `station/face` and `vendor/lvgl`, kept with a source stamp in `tools/station-face/`. The gate counts `station/` as its own folder in the size and maintainability floors, runs its tests in the unit row, and checks the face's stamp; it asks nothing of the Companion's layers there. The Station may import named files of `src/`, in one direction only: the Station's tree calls the Companion's code (the map room will draw with `render/mappane.mjs`, as `tools/bake-map.mjs` joins `store/`, `render/` and `land/`), and `src/` never imports the Station. That is how there stays one map drawer and one idea of what is known. `tools/stage-web.sh` lays the Station at `station/` beside `src/` on the served page, so the same relative import reaches `src/` there as in the tree, and the Station's page is at `/play/station/station/`. `check-leftovers` counts the calls from `station/station/src`; `check-imports` stays `src/`-only. `land/` is the one piece of the Station's reference code the rewrite carries: the land maker, run by the bakers in `tools/` and checked against the reference by bits (`tools/land/`); the game reads only what it baked.

### The cassettes

A realm holds a set of cassettes for each kind that has them (the Loika and the Untuva; the other six kinds follow): 3 to 5 ordinary ones of one to three looks each, and for a kind whose frame has a reach, one rare one (`station/station/src/realm-cassettes.mjs` makes a kind's set from its frame and the realm's seed alone; no wild one is read). A cassette's number is its kind's block x 6 + its place in the set, the Loika's block first, 48 numbers in all. The Companion may not import the Station, so `platform/cassettes.mjs` (not C-shaped, never ported) asks the Station's own files for every kind's set once for each game that is opened and hands `main.mjs` a table of numbers, kinds and the words of their looks; a land crossing carries the sets over, it does not make them again. `state/cassette.mjs` keeps the table beside where each cassette is (waiting, on a tile of a place, or in the satchel) and whose it is: its state, owner, land (the trip's atlas slot), spot (by her place, or where she stops), cell and tile are what is saved (format 60). `rules/cassette.mjs` lays the next cassette of a kind when he knows enough of that kind: cassette n waits until he knows 1, 3, 6, 10 or 15 of it, the rare one 21 (`CASSETTE_KNOWN_STEPS`, one row to tune). He knows a Loika when all three of her habits are noted, any other kind when one is; how many he knows is counted from the habit records, not saved. It lies by a known wild one of that kind who is in his place, who is not gone home with him and who owns none: a Loika's by her bed, an Untuva's beside the bush of her last stop, else beside where she stands. At most one lies in a place at a time. ✓ opens its card and a second ✓ takes it into one place of the satchel. A cassette in the satchel is the Companion's own record, not a sample of the hold, so the end of the hold leaves it where it is. The card (`ui/cassette-card.mjs`) shows the title in the bigger type, the signed 32 px picture on a darker square, and the looks in a lighter blue; the check button marks the cassette's tile with the amber corners, as it does for everything it acts on. At nightfall a cassette in the satchel says one line (`MSG_NIGHT_CASSETTE`), first of the night's lines, and the message box lies over the night card so the line stands on the painting. At a dock the Companion writes every cassette it carries, and every one already home, into the shared save's `cassettes` (`cassette_dock_rows`, with its owner, spot and the genes the Station made); once the write is kept the carried ones become `CASSETTE_HOME`: out of the satchel, nowhere else, and not shown. The Station's dock keeps each once, by realm and number, in `st.cassettes` (`keepCassettes`); it waits there for the shelf.

## The checks

One line each; `tools/check-all.sh` runs them and fails the gate when any of them fails.

- `check-imports`: a file imports a layer not on its row of the table above.
- `check-structure`: an import cycle, a file read by more than 50 others, a fan-in score below its floor, more duplicated lines than the floor.
- `check-browser`: a read of the page outside `platform/` above its count.
- `check-sizes`, `check-maint`: a new function over the size, complexity or parameter limits, a name or a comment line over its rule; floors in `tools/sizes-floor.json` and `tools/maint-floor.json`.
- `check-cuts`: a function cut in pieces only to pass a limit (a one-caller function, a bag of parameters), per layer, floors in `tools/cuts-floor.json`.
- `budget`: RAM above `tools/budget-floor.json`; `check-rules-tests`: a rule file with no test; `check-leftovers`: code left after it stopped being needed (a function nothing calls, a re-export-only file).
- `art-pack --check` and `check-assets`: a pack that is not what its sources make, byte for byte; a source with no manifest row or no sign.
- `check-words-parity` and `check-screens`: the reference's own words, type and sound checks find a difference; which screen is up is asked outside `main-screen.mjs`.
- `unit`: any `*.test.mjs` fails. `check-creatures`, `check-teach` and `parity/run-all`: the replays against the reference rise above their baselines.
- `save-pack-test` and `save-frozen-test`: a real save does not convert; a frozen format does not load.

The floors and what each measures are in `docs/maintainability.md`; the names rule is `docs/names.md`.

## What the port to C keeps

Kept: `data`, `state`, `rules`, `store`, whose functions take and return whole numbers and plain records; `cport/` translates them to C and `cport/REPORT.md` says how far it goes. The record is a struct of fixed arrays. The packs and the save bytes are read as they are.

Not kept: `convert/` (a browser-only step), `land/` (made at build time; only its baked files go to the device), `lvgl/` (the binding is replaced by LVGL's own C calls), `platform/` (the device's drivers replace it) and the `main*.mjs` files that wire the page.
