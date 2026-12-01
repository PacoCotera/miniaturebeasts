# Review 1: the rewrite read against the architecture controls

Architect's review, 2026-12-01. Read: all of `src/`, `tools/`, `parity/` and `docs/` at commit `08d9942`, then step 6's three commits (to `6dddbf6`) as a diff. The controls are the seven of the ways-of-working page and the layer table of `docs/rewrite-plan-2.md`. No code was changed. Every `file:line` below is at `08d9942`; step 6 moved a few lines in the files it touched.

## In short

1. **The rewrite matches the reference everywhere it is checked.** 88 of 88 unit tests, 69 of 69 save tests, 40 of 40 core replays (13,120 presses) and the 18,000 satchel states pass on `6dddbf6`.
2. **Two bugs that no check covers**, both confirmed by running them: a step past the Probe's reach says "A Loika is there" (item 1), and a bush picked in one place does not bear again when the night passes while he is in another (item 2).
3. **The layers hold above the core and leak inside it.** Only `ui/` calls the screen library, only `platform/` touches the page, `render/` draws no widget. But twelve rules files import `store/`, which the table forbids.
4. **The core is C-shaped in its records and not yet in its habits.** State is plain numbers in fixed arrays with one writer a field. Against that: per-call lists, closures in the drawing loop, and whole-place pictures of 1.8 MB each where the plan budgets a 239 KB view.
5. **The code is growing by build step, not by behaviour.** Each step adds its own constants file, its own number range for codes, its own words file and its own branch in the shared files. That is where the duplicates and both bugs come from.
6. **Steps 6 and 7 need not wait.** Step 6 landed while this was read. Three fixes (items 1 to 3) touch files every step shares and need one quiet window after steps 7 and 8 land; the rest can run beside any step, by folder.

## What was run

| Check | Result |
| --- | --- |
| Unit tests, 11 files (`src/rules`, `src/store`, `src/render`) | 88 of 88 |
| Save converter tests (`src/store/save/test.mjs`, the 55 real saves read from disk) | 69 of 69 |
| Core replays against the reference's recordings, steps 1b to 6 | 40 of 40 replays, 13,120 presses, every compared field (the 41st file, the slab journey, is the page's) |
| Satchel stacks against the reference's own functions | 18,000 of 18,000 states |
| Not run | The played tests on the page, the stills, `check-haunts.mjs` (each needs a browser or the reference's page) |

## The controls, one line each

| Control | Holds? | Count |
| --- | --- | --- |
| 1. Layer map | Partly | 22 imports of `store/` from 12 rules files; `platform/` imports `lvgl/` (the module loader, allowed in spirit, not in the table); 0 screen-library calls outside `ui/` and the binding; 0 page or clock reads outside `platform/` and `main` |
| 2. C-shaped core | Partly | 0 classes, 0 `try`, 0 throws in the core; 13 closures and about 35 per-call lists in `rules/` and `render/`; the save converter (JSON tools) sits inside `store/` |
| 3. One state record | Partly | One writer a field holds. Three ways of keeping a place's state (four with step 6); `main` writes fields into records after they are made; events are emitted and read by nobody |
| 4. Sizes | Mostly | Largest file 363 lines (limit 500); 2 functions over 60 lines (both record makers); 48 functions over complexity 10 by a text count; 337 lines over 160 characters |
| 4. No copied blocks | No | 1 copied block in `src/` by machine (in two tests), about 20 duplicated rules and tables by reading (item 8); 24 copied runs, 260 lines, in `parity/` |
| 5. Comments | Mostly | 1 excuse comment; 91 of 934 comment lines are step tags ("step 4:"), history not decisions; 7 stale notes |
| 6. Tests | Mostly | Four rules modules have no test of their own at `08d9942` (`call-next`, `front`, `left`, `notes`), all are replayed; no replay comes from a save or a playthrough yet; two reachable cases are not replayed |
| Screen API one-to-one | Yes, one break | Every `ui/` call is a name from `api.json`; `platform/` lays out one library record by hand (item 12) |

## The list to fix, in order

Size: S under an hour, M a job, L more than one job. "Beside" says whether it can run while a step job is working in the repo.

### 1. Two messages share the number 60 (bug). S. Beside: the one-line fix yes, the durable fix no.
- **Where:** `src/data/creatures.mjs:107` (`MSG_BLOCK_LOIKA = 60`), `src/data/expedition.mjs:39` (`MSG_RANGE = 60`); `src/ui/lines.mjs:87` answers first. Run: the message box says "A Loika is there" for a step past the Probe's reach.
- **Control:** no copied tables. The codes of messages, events and check labels are spread over five constants files (six with step 6), each step picking its own range by hand: 0 to 9, 40s, 60s (twice), 100s, 140s. It collided once before (step 4's report).
- **Smallest fix:** give `MSG_BLOCK_LOIKA` a free number today. Then one file, `data/codes.mjs`, holding every `MSG_`, `EV_`, `CHECK_` and `ACT_` code as one dense list each, and one test that no two codes of a family are equal. The words then become one table by code and the three chains of `if` in `ui/lines.mjs:71`, `ui/hold-lines.mjs:45`, `ui/lines-map.mjs:22` (and step 6's) fold into a lookup.
- Also here: `rules/call-next.mjs:55` ranks messages by `msg_kind < 40`, a second priority scheme beside `rules/notes.mjs`; it breaks the day the numbers move. Use the notes' priority.

### 2. A place's state is kept three ways, and the world only turns where he stands (bug). M. Beside: no.
- **Where:** `src/state/game.mjs:221-232`. The explored flag and the bushes are copied out and in at a crossing (`slot_walked`, `slot_bare`); the veil rows and the Loikas are views moved onto another part of one array (`:229`, `:283-302`); slabs and pods are a record swapped by reference (`:227-228`). `src/rules/day.mjs:35-40` (now `rules/turn.mjs`) turns only the copies of the place he is in. Run: pick a bush, cross, let the night pass, come back: the bush is still bare. Step 6 added a fourth way for her pod (a day stamp, caught up on arrival, `rules/night.mjs` `night_arrive`).
- **Control:** one state record, each fact in one place.
- **Smallest fix:** keep every per-place fact only in its per-place array, read through `g.slot` (no copies, no views to re-point); and one `turn_place(g, slot)` that the world turn runs for the place he is in and an arrival runs for a place whose stamp is behind `g.days`. Step 6's stamp is the right scheme; make it the only one.
- **For step 8:** places are numbered by load order (`main.mjs:39`, four slots), the save by realm cell (320). The loader and writer of the save should be written against the fixed shape, or they will be written twice.

### 3. Rules import `store/`. M. Beside: no (it moves imports in most rules files).
- **Where:** `rules/walk.mjs:14`, `finds.mjs:12`, `front.mjs:4`, `slabs.mjs:10`, `creatures.mjs:11`, `sites.mjs:10-11`, `expedition.mjs:14-16`, `map.mjs:10-11`, `call-next.mjs:6`; step 6's `night.mjs`.
- **Control:** layer map (rules may import data and state).
- **Smallest fix:** the records the rules read and their pure queries move to `state/` as read-only records: the level (`level_feat_at`), the world (`world_slot`), the realm (`realm_neighbour`, `realm_cheb`, `realm_start_index`), the site list (`sites_new`). `store/` keeps only the readers that fill them from files. In C that is the split between the header and the flash reader.
- Also here: `store/level.mjs:4,49` puts a player word in the level record and `store/world.mjs:14` keeps one nobody reads; words are looked up by `ui/` from a code.

### 4. Five answers to "what stands on this tile". S. Beside: yes after step 7 (rules only).
- **Where:** `rules/walk.mjs:26-36` with `:70-74`; `rules/slabs.mjs:45-53`; `rules/creatures.mjs:44-51` and `:54-62`; `rules/sites.mjs:126-128`; step 6's `tile_taken` in `rules/night.mjs`. `rules/front.mjs:19-33` is the reference's `occupant()` and already knows bushes, slabs, pods and, since step 6, Loikas.
- **Control:** the same rule in two places. Read, not run: `creatures.mjs:49` asks only for a bush, so a Loika may step onto a slab or a pod (no baked place has both yet).
- **Smallest fix:** `front_at` is the one; add the explorer's tile; the others call it.

### 5. Memory is not held to the plan's budget, and no build prints it. M. Beside: yes (`render/`, the boot in `main`).
- **Where:** `render/ground.mjs:13` makes a whole place's picture, 1,248 x 1,440 bytes (1.8 MB); `main.mjs:167` makes one for each of the four places at boot (7.2 MB). `render/veil.mjs:14-19` holds four grids of eighths (135 KB) and `:115` a cache that grows to 74 KB. The plan's table: a 239 KB view, one place in memory, 512 KB of RAM until a board is named, and "each build prints its own budget".
- **Control:** C-shaped core (fixed sizes a device can take); the plan's part (b).
- **Smallest fix:** first a script that prints the bytes of every fixed array of state, render and store, so the number exists. Then draw the ground into the view from the tiles at the camera (about 130 tiles a layer) and drop the place picture; the veil's cover table baked as a file.

### 6. Closures and per-call lists in the core. M in all, S a file. Beside: yes, one job for `render/`, one for `rules/creatures`, `haunts`, `sites`.
- **Control:** C-shaped core (no closures holding state, fixed arrays).
- **Where and fix:**
  - `render/world.mjs:85-91`: a closure made each frame and called for every crown pixel (`render/blit.mjs:15`, `:38`). Pass the cut's centre to the blitter.
  - `render/world.mjs:179-207`: lists grown each frame, sorted with a comparator, drawn by a closure over ten variables. Fixed arrays of `1 + CR_MAX + FEAT_MAX` and the insertion sort of `rules/notes.mjs:20`.
  - Small closures to make plain functions: `render/world.mjs:30`, `:129`; `render/slabs.mjs:16`; `render/veil.mjs:65`, `:108`, `:120`; `rules/finds.mjs:69`; `rules/haunts.mjs:12`, `:90`. `render/world.mjs:77-82` returns a new record a draw.
  - `rules/sites.mjs:265-270`: a list of walking-distance fields, one a site (up to 160 x 896 x 2 bytes). One scratch field and a table of which site reaches which.
  - `rules/creatures.mjs:110-120`: the field cache is a list that grows and is emptied by `length = 0`. A fixed table, or none (measure first).
  - Lists made inside calls: `rules/haunts.mjs:88` (of a length that varies), `:111`, `:126-148`, `:158-169`, `:204-240`; `rules/sites.mjs:81-83`, `:134`, `:177`, `:234-239`; `rules/creatures.mjs:64-70`, `:76`, `:90`, `:93`. Statics of fixed size.
  - `rules/seen.mjs:81`: a default argument. `rules/haunts.mjs:231`, `:243`: a dice tag built by joining strings; write it into a fixed buffer.

### 7. A creature is thirteen arrays named in four functions. S to M. Beside: no (state).
- **Where:** `state/game.mjs:68-72`, `:283-302`, `:309-326`, and step 6's `game_cr_remove`; pods the same in `state/hold.mjs:24-34`, `:93-102`.
- **Control:** one writer a field. A field missed in one of the four is a silent bug.
- **Smallest fix:** one `cr_copy(g, to, from)` that add, remove and swap all use; or a fixed array of plain records, which is what the C will have.

### 8. Duplicated rules and tables. S each; three jobs (rules, ui, data with store). Beside: yes by folder, after items 1 and 3.
- **Control:** no copied blocks; a new path removes the old one.
- Tile kinds never stood on: a table in `data/hold.mjs:39` and a function in `rules/sites.mjs:16` over `data/creatures.mjs:90-95`.
- Water's tile kinds twice: `data/walk.mjs:149,152`, `data/creatures.mjs:97-98`.
- The four directions' steps again: `rules/creatures.mjs:18-19`, `rules/sites.mjs:170-171` (`data/walk.mjs:40-41` has them).
- An action's direction three times: `input/keys.mjs:29` (unused), `rules/press.mjs:15-18`, `rules/expedition.mjs:28-34`.
- The Call's reach by night twice (`rules/call.mjs:21`, `rules/expedition.mjs:201`), because the Call is split: its next-door part is called from `expedition.mjs:203`. Hand the world to `call_press`.
- A tile's refusal words twice: `rules/walk.mjs:49-53`, `rules/edge.mjs:51-57` (line 57 cannot be reached).
- The rim-line test three times: `rules/walk.mjs:30`, `rules/edge.mjs:41-42`, `rules/sites.mjs:161-167`.
- The distance along the longer axis four times: `rules/finds.mjs:86`, `rules/left.mjs:21`, `store/realm.mjs:48`, `rules/haunts.mjs:52`.
- A tile as one number three ways: times 256 (`rules/edge.mjs:43`, `rules/expedition.mjs:62`), times `TILE_KEY` 64 (`rules/creatures.mjs`), a bare 64 in step 6's `night.mjs`, and 32 in the comment of `data/creatures.mjs:110`.
- The press's opening three lines (clear events, clear the message, count the press) ten times: `rules/walk.mjs:65-67`, `call.mjs:17-19`, `finds.mjs:56-58`, `slabs.mjs:79-81`, `:98-106`, `pods.mjs:22-24`, `map.mjs:48-50`, `expedition.mjs:136-138`, `:182-184`, `:192-194`. One `press_begin`.
- The test "is (x, y) on the grid" written out at least 18 times in `rules/`, `store/`, `render/`. One `grid_has`.
- Magic numbers where a name exists: `rules/map.mjs:39` (1, 3), `rules/expedition.mjs:83` (0), `rules/status.mjs:14` (2), `render/map.mjs:8` (32), `:29` (16), `:86-90` (4, 2, 0, with a comment that says "the same as the world view's", which uses frames 8, 7, 6).
- `ui/`: `bar_make` and `rect_make` are one function (`ui/screen.mjs:34-57`, again at `:102-107`); colours and letter sizes typed in three files (`ui/screen.mjs:13-22`, `ui/cargo.mjs:22-28`, `ui/daystrip.mjs:12-13`, with two different text colours); the capital-letter function twice (`ui/lines.mjs:21`, `ui/lines-map.mjs:29`) and passed as an argument to dodge an import (`ui/hold-lines.mjs:45`).
- `store/`: nine "OK" codes and nine copies of the same refusal in `main.mjs:114-159`; `store/save/limits.mjs:7-9`, `:49-52` repeat the map's size and the directions, and `:20`, `:24` reuse the names `CR_MAX` and `REACH_MAX` with other numbers (1024 against 12, 64 against 25); `store/creatures.mjs:10` reuses `START_MAX` (256 against 8).
- `lvgl/`: `spike/api.json` and `src/lvgl/api.json` are the same bytes kept by hand; the built module is copied to two folders.
- `parity/`: six checkers, one a step (`check-core*.mjs`), each a copy of the last with more fields; 260 lines in 24 copied runs. One checker that compares what a replay holds.

### 9. Dead code and stale notes. S. Beside: yes.
- **Control:** a new path removes the old one; comments that are wrong.
- Read by nothing: `data/walk.mjs:30-32`, `:83-84`, `:93`; `data/expedition.mjs:18`, `:43`, `:52-53`; `data/creatures.mjs:72`, `:110`; `data/day.mjs:24`; `data/hold.mjs:22`, `:34`, `:74`; `data/cargo.mjs:41-42`; `data/words.mjs:13`; `input/keys.mjs:8`, `:29`; `platform/browser.mjs:119` (reads the page's address; nothing calls it).
- Kept alive only by their tests after `rules/left.mjs` replaced them: `rules/finds.mjs:80`, `:110`; and `store/baked.mjs:71`.
- `src/lvgl/api.json`: the spike's entries nothing uses (`button_create`, `obj_add_event_cb`, `obj_align`, two constants, `ASSET_LOIKA_CURL`, `hello_screen_build`, `plat_pointer`).
- Stale: `main.mjs:1` (says step 1c); `rules/walk.mjs:25`; `data/walk.mjs:29`, `:45`; `src/lvgl/api.json:2` (names a tool and a folder that are the spike's); `docs/place-format.md:13` (the sprite atlas is run-length coded, as step 1b's report said); `render/map.mjs:85`.

### 10. Comments and names carry the build's history. S, with item 8. Beside: yes.
- **Control:** a comment records a decision and why.
- 91 comment lines are tags of the step that added the line (19 of the 25 in `main.mjs`, 12 in `state/game.mjs`). The history is in the commits. One excuse: `ui/screen.mjs:142` ("fixed for now").
- Names by step: `finds_confirm_step4` (`rules/finds.mjs:40`); the constants files (`data/walk`, `day`, `expedition`, `hold`, `creatures`, step 6's `night`); the words in `data/words.mjs` and one more words file a step; `ui/lines.mjs` with one more lines file a step.
- **Smallest fix:** no new step tag; files named for what they hold; tags dropped as files are touched. Decisions are in two places (`DECISIONS.md` by step, `src/store/save/README.md`): one record.

### 11. Sizes. S each. Beside: yes.
- Files: all within 500 lines, but 337 lines are over 160 characters and 74 over 200 (`main.mjs:182` is 308). Agree a line length (140), or the limit measures nothing.
- Functions over 60 lines: `game_new` (`state/game.mjs:9`, 85) and `save_new` (`store/save/record.mjs:6`, 114), both record makers; split by sub-record as `hold_new` is.
- Complexity over 10, by a text count of branches: 48 functions. The six worst: `sites_of` 34 (`rules/sites.mjs:77`), `bed_pick` 28 (`rules/haunts.mjs:125`), `sites_walkable` 28 (`rules/sites.mjs:229`), `eighth_grid` 26 (`render/veil.mjs:60`), `walkart_load` 22 (`store/walkart.mjs:11`), `haunts_night` 20 (`rules/haunts.mjs:203`). Split each at its own comment headings; `grid_has` (item 8) takes three off about twenty others.

### 12. One library record laid out by hand outside `lvgl/`. S to M. Beside: yes.
- **Where:** `platform/browser.mjs:25-40` writes the 28 bytes of an image descriptor with its magic number and colour format.
- **Control:** the screen API one-to-one with the library's calls; only the binding knows the library.
- **Smallest fix:** a `plat_image_make(w, h, pixels)` in the C glue beside `plat_view_image` (one module rebuild), so the C twin has the same call.
- Notes, no break: `label_set_text_fmt` and `color_hex` exist in the binding (`lvgl/lv.mjs:73-74`) but not in `api.json`; `ui/daystrip.mjs:60` and `ui/cargo.mjs:181`, `:208`, `:214` join numbers into strings where `label_set_text_fmt` would port as written. Hiding an object by moving it below the screen (`ui/screen.mjs:133-134`, `ui/cargo.mjs:164`) works and ports; the library's hidden flag is one line in `api.json`.

### 13. Baked files carry words and nested lists into the running records. L. Beside: yes (the bakers, `store/`, the format's page).
- **Where:** `store/baked.mjs:35-44` hands the file's lists on as they are (set pieces, openings, props, decals, the sprite table); `store/level.mjs:9-19`, `:27`, `:49` and `store/creatures.mjs:14-20`, `:63-74` turn words into codes at load, by prefix in places; `render/world.mjs:29` finds a light table by its name.
- **Control:** C-shaped core. A device reads bytes into fixed records.
- **Smallest fix:** the baker writes codes and fixed tables (place format 2); the readers fill fixed records. Not before the owner's look; before the C port. The bakers are in two folders (`parity/bake-*`, six; `tools/bake-*`, three): one.

### 14. `main` holds test tools and patches records. S. Beside: after step 7.
- `main.mjs:176-189`: `spend` and `stand` write state past the rules from the page (`spend` can pass the day's end with no turn). Keep the read-only look; the writers go to a file only the played tests load.
- `main.mjs:146-148`, `:153`, `:157`: fields added to records after they are made, and `rules/press.mjs:21`, `rules/creatures.mjs:103` then ask whether the field is there. Declare them in the makers.
- `main.mjs:43`: four cameras typed out beside `PLACES_MAX`. `main.mjs:114-159`: nine throws for a file that is not whole; one code path, and the boot failure screen when step 11 builds it.

### 15. Events go out and nobody reads them. S. With item 8.
- 17 kinds are emitted (13 at `08d9942`, four more with step 6); only tests read the queue. `rules/press.mjs:11-21` finds out that light was spent by comparing before and after.
- Each rule clears the queue as it starts, so when two rules answer one press (a crossing, then an arrival) the first one's events are gone. `press_begin` (item 8) clears once. Settle it before step 10 reads events.

### 16. Checks that are missing. S. Beside: yes.
- Two replays: a step past the Probe's reach with its message compared (item 1); pick, cross, a night, back (item 2).
- The "next door" line and the edge's cost line are left out of the checkers of steps 1c, 2 and 4 and compared only in step 3's.
- Control 6 asks for replays from the 53 bug-report saves and the two playthroughs: none yet; they come with step 8.

### 17. The save converter is a JSON tool inside the core. S. Beside: only by agreement with step 8, which is in these files.
- **Where:** `store/save/chain.mjs`, `convert.mjs`, `convert_map.mjs`, `scan.mjs`, `dropped.mjs`, `fixtures.mjs`: deep copies, key lists, patterns, about 30 uses a C port cannot take, by design: it reads the old game's save once, in a browser.
- **Smallest fix:** move it out of `src/store/` (to `tools/save-convert/`), keep `record.mjs` and `limits.mjs`. Then "store is C-shaped" can be checked.

## What holds, and should be kept

- **The spine.** A press goes key, action, one rule, state through its writers, a status record, the screen. `ui/` never calls a rule; `render/` never calls the library; time is handed in. That is the plan's design and it is in the code.
- **State.** Plain numbers in fixed typed arrays, the writer named beside each field, no writes from outside `state/` in the rules.
- **Whole-number maths.** The veil's rounding, the lamp, the dice and the entry point are done in integers and each is tested against the reference's own results.
- **The parity habit.** Every step recorded the reference and replays against it press by press; the checks found real differences on the way and the reports say so.
- **Comments.** They say what the reference does and why a number is what it is. Almost no excuses.

## Verdict on steps 6 and 7

- **Step 6 is on main** (three commits during this review). Its rules are tested and replayed (1,226 presses). It also follows the pattern of item 5 of "In short": a fourth code range, a fifth tile-occupancy function, a fourth way to keep a place's state.
- **Step 7 need not wait.** Nothing here makes its work wrong. Ask it only to take the next free numbers for its codes and not to add a copy of per-place state.
- **Step 8 should see item 2 before it writes the loader and writer of the save**, since that item changes the shape of what is saved.
- **One quiet window after steps 7 and 8:** items 1 (the codes file), 3 (the records to `state/`) and 2, in that order, one job each, nothing else running in the repo. They touch the files every step shares.
- **The one-line fix of item 1 can go now.**
- **Everything else runs beside later steps**, by folder: `render/` (5, 6), `rules/` creatures (4, 6), `ui/` (8, 12), data with store (8, 9, 17), `parity/` (8, 16), the bakers (13).
- **If nothing is done,** each further step costs a little more: steps 9 to 11 add three more code ranges, three more words files and more per-place state, and the C port inherits the split by step.

## Not covered

- The page was not played and no still was looked at; the played tests were not run.
- `vendor/` and `spike/` were not reviewed beyond the API list.
- `tools/` and `parity/` were measured (sizes, copies) and sampled, not read line by line.
- Complexity is a text count of `if`, loops, `case`, `&&`, `||` and `?:`, not a parser's.
- Item 4's Loika-onto-a-slab and item 15's lost events are read from the code, not run.
- Whether the reference's own world turn re-grows bushes in every place was not traced; its record of a bare bush is kept by place (`index.html:1416`, `:2996` of the pinned reference).
