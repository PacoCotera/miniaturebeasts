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

---

# Review 2: names-1 and everything since Review 1, against the controls

Architect's review, 2026-12-02. Read at commit `3fbe98c` (main, after rewrite-names-1 and rewrite-d1-pods-1), on a clean checkout. Since Review 1 (`ec333e7`) the repo grew by 23,558 lines in 406 files: steps 7 to 11c, the six fix jobs, the 48-seed bake, the names and the converter's pods. No code was changed by this review. Every `file:line` is at `3fbe98c`. rewrite-d4-creatures-1 landed while this was read (`1a92b5f`; by its report 68 of 83 save replays whole, 11,287 presses): it is not reviewed here, and the figures below are from before it.

## In short

1. **The fix jobs did what Review 1 asked.** Codes are one file with a test (item 1), a place's facts are one record (item 2), no rules or state file imports `store/` (item 3), `render/` has no closure or per-frame list (items 5, 6), the image record is made by the module (item 12), and three check scripts exist (`tools/check-imports.mjs`, `check-sizes.mjs`, `budget.mjs`).
2. **One thing is broken on main and no job saw it:** 11 of the tracked night replays fail since the names commit `c7741b4`. The state is equal on every press; the words name every Loika "Alder" (item 1 below).
3. **The save replays stand where rewrite-d1-pods-1 left them:** 62 of 83 whole on state, 10,870 of 12,533 presses. Replayed here on the clean checkout, same figures.
4. **The layers hold in the core and leak at the top.** `rules/`, `state/`, `data/` are clean by the import check. Five `ui/` files call rules, and the `main` files read the page and the clock.
5. **The sizes are drifting.** `main.mjs` is 599 lines (limit 500). Functions over complexity 10 went from 48 to 82. The RAM budget prints 660 KB against 512 KB.
6. **Tests per rules module fell behind:** 20 of 39 rules modules have no test file of their own (4 at Review 1). All are replayed.

## What was run

| Check | Result |
| --- | --- |
| Unit tests, `node --test "src/**/*.test.mjs"` | 265 of 265 |
| Save converter tests, `src/store/save/test.mjs` (the real saves) | 69 of 69 |
| Tracked core replays (`parity/replays/`, each through its own checker) | 57 of 68 pass. The 11 that fail are the night replays: `night-s1-*` (5) and `end-night-s1-*` (6), on the words only (item 1) |
| Save replays (`parity/rerun-all-12.sh`, the 83 recordings of parity 1) | 62 of 83 whole on state; 10,870 of 12,533 presses equal on state; 1,389 equal on state and words; 0 replays whole on words |
| Names against the reference (`parity/check-names.mjs`, its ten default seeds) | all names equal |
| `tools/check-imports.mjs` | 808 imports read, 5 not allowed (item 2) |
| `tools/check-sizes.mjs` | 1,310 over (item 6) |
| `tools/budget.mjs` | RAM 676,228 bytes against 524,288: over (item 5) |
| Not run | The played tests and the two dock replays (they need the browser and the staged Station). rewrite-d1-pods-1 reports `parity/play-8.mjs` and `parity/play-arrows.mjs` failing before and after its change (item 9) |

## The controls, one line each

| Control | Holds? | Count |
| --- | --- | --- |
| 1. Layer map | Mostly | 0 imports of `store/` from rules or state (22 at Review 1); 5 imports of `rules/` from `ui/`; 0 screen-library calls outside `ui/` and the binding (249 in `ui/`); 14 page or clock reads in the `main` files; the import check does not read 51 imports written over several lines (none of them breaks the table) |
| 2. C-shaped core | Mostly | `data/`, `state/`, `rules/`: 0 classes, 0 `try`, 0 throws, 1 closure (`rules/near.mjs:5`), 0 list methods, 0 dynamic keys. `store/` readers: 28 list methods, 2 `try`. The old-save converter is still inside `src/store/save/` and grew (1 more file, 299 lines) |
| 3. One state record | Mostly | One record a place holds. The names' rank and order are kept twice (item 3). The Probe's range is read from the realm's baked figure, not from the expedition (item 4) |
| 4. Sizes | No | 1 file over 500 lines (`main.mjs` 599); 2 functions over 60 lines (`save_new` 279, `game_new` 67); 82 functions over complexity 10; long lines in 186 files, most of them a file's first comment line |
| 4. No copied blocks | `src/` yes, `parity/` no | `src/` outside tests: 3 copied runs, 22 lines. `parity/`: 57 copied runs, 545 lines (24 runs, 260 lines at Review 1) |
| 5. Comments | Mostly | 0 excuse comments; 64 comment lines carry a step tag again (91 at Review 1, dropped by fix 3, grown back with steps 9 to 11) |
| 6. Tests | Partly | 20 of 39 rules modules without their own test; 68 tracked replays and 83 save replays exist; 2 played tests reported failing |
| Screen API one-to-one | Yes | Every `lv.` call is in `ui/` |

## The list to fix, in order

Size: S under an hour, M a job, L more than one job. "Beside" says whether it can run while another job works in the repo.

### 1. The night replays fail on the Loika's name. S. Beside: yes (`parity/` only).
- **Where:** `parity/check-core-6.mjs:45-69` builds its game by hand (`creatures_load`, `creatures_enter`, `feed_name_sight`) and never sets the names; the page sets them in `rules/resume.mjs:35-36`. `rules/loika-names.mjs:30` gives a Loika with no rank the first rank, so every one reads "Alder" (reference: "Mallow", "Poppy").
- **Control:** tests (a parity replay per rules module must pass on main); a job ran only its own new checks.
- **Smallest fix:** the checker sets the names as `resume_open` does (the realm's ranks from the tracked manifest, `names_order`, `night_names_set`). Then one `parity/start.mjs` that every `check-core-*.mjs` uses to make its game, so the next start-up fact is added once (this is also most of the 545 copied lines).
- **For every job from now:** run the `parity/` replays of the modules it touched, not only its own new check. The repo has no script that runs all 68 (the one used here was scratch); `parity/start.mjs` should come with one.

### 2. Five `ui/` files call rules. S to M. Beside: yes after the D2 jobs (`ui/`, `rules/end`, `rules/day`, `rules/book`).
- **Where:** `ui/card.mjs:8` and `ui/log.mjs:16` (`day_part`), `ui/menu.mjs:14` (`end_can_send`), `ui/end.mjs:14` (`end_branch`, `end_seals`, `end_tally`, `end_tally_shown`, `end_sleeper`), `ui/log.mjs:15` (`book_from`).
- **Control:** layer map (`ui/` may import data, state, render, lvgl); the spine "a screen never calls a rule".
- **Smallest fix:** each of these is a read. Either it moves to `state/` as a read-only query, or `main` asks the rule and hands the answer to the screen in its status record, as the walk's lines do.

### 3. The names' tables are kept twice. S. Beside: yes after rewrite-d4-creatures-1 (`rules/loika-names`, `state/night`, `rules/status`).
- **Where:** `state/night.mjs:13-14`, `:26-28` copies the realm's `loika_rank` (`store/realm.mjs:18`) and the seeded order into the game's night record at every load; `rules/status.mjs:33`, `:61` copies all 320 name numbers into the status record on every press; `rules/loika-names.mjs:7` keeps 32-bit draws in a `Float64Array`.
- **Control:** one state record, each fact in one place; C-shaped core (whole numbers).
- **Smallest fix:** the order is a fact of the realm: keep it beside `loika_rank` in the realm record and have `names_free` read the realm. The screens read `g.night.name_no` (state, read-only) and the copy goes. `Uint32Array` for the draws.

### 4. The Probe's range is the bake's, not the expedition's. S to M. Beside: no; it is part of the D2 fit job (`briefs/rewrite-d2-fit-1.md`).
- **Where:** `rules/map.mjs:34`, `rules/probe.mjs:33`, `:45-46`, `render/map.mjs:98-104` and `store/land.mjs:29` read `realm.range`, which `parity/bake-realm.mjs:21` writes from a fresh game's tier. `store/save/convert.mjs:170` reads a save's own `exp.range` into the record and `store/save/leftout.mjs:29` then tells him it was left out.
- **Control:** one state record (a fact of the expedition kept in a read-only record of the land).
- **Smallest fix:** the range is a field of the game, written at set-out (from the tier) and at load (from the record), read through one query.

### 5. RAM is over the plan's budget. M. Beside: yes after the D2 jobs (`state/game`, `render/veil`).
- **Where:** `tools/budget.mjs` prints 676,228 bytes against 524,288: the view 239,400, `game.place` 187,464 (32 places of 5.9 KB each, `PLACES_MAX`), four veil grids of 33,792.
- **Control:** C-shaped core (fixed sizes a device can take); the plan's "one place in memory plus its neighbours' border rows".
- **Smallest fix:** decide where a place's facts live on the device: all places' facts in the save (flash), and in RAM the place he is in and its eight neighbours. That also answers parity 1's F1 (19 saves need more than 32 places). An architect's note before a job; nothing else waits for it.

### 6. Sizes. S each. Beside: yes, by folder.
- `main.mjs` is 599 lines (limit 500); `on_key` (`main.mjs:260`) has complexity 22. Move the test hooks (`main.mjs:577-599`, Review 1 item 14, still there and still used by played proofs) to a file only the played tests load, and the key handling by screen into the `main-*.mjs` files that already exist.
- `save_new` is 279 lines (`store/save/record.mjs:13`), `game_new` 67 (`state/game.mjs:16`): split by sub-record, as Review 1 item 11 asked.
- Complexity over 10: 82 functions. The worst: `sites_of` 34 (`rules/sites.mjs:95`), `sites_walkable` 29 (`:243`), `bed_pick` 28 (`rules/haunts.mjs:177`), `idle_way_of` 23 (`rules/idle-way.mjs:7`), `holdart_load` 23 (`store/holdart.mjs:17`), `on_key` 22. Split a function when a job next touches it; no job of its own.
- Long lines: 186 files, nearly all the file's opening comment. Wrap them at 140 as files are touched, or have `tools/check-sizes.mjs:45` count code lines only; as it is, the figure of 1,310 hides the real offenders.

### 7. The checks have gaps. S. Beside: yes (`tools/`).
- `tools/check-imports.mjs:44` reads an import only when it is on one line; 51 imports are written over several lines (20 in `rules/`, 21 in `ui/`). None breaks the table today. Join the lines before matching.
- The page and clock reads in the `main` files are not checked: `main.mjs:399`, `:440` (`Date.now`), `main.mjs:486`, `:502-505`, `main-page.mjs:23-25`, `:88-114`, `main-fx.mjs:29` (the page's elements). The table gives the browser to `platform/` alone: `main` should ask `platform/` for the time and hand it element ids, not elements.
- No script lists the rules modules without a test (item 8) or runs the tracked replays in one go (item 1).

### 8. Twenty rules modules have no test of their own. M. Beside: yes (new files only).
- **Where:** `rules/call-next`, `edge`, `feed`, `finds`, `front`, `haunts`, `her-screen`, `idle-lead`, `idle-way`, `left`, `map`, `near`, `notes`, `press`, `resume`, `seen`, `sites`, `slabs`, `status`, `turn`. Some are tested inside another module's file (`idle.test.mjs`, `expedition.test.mjs`); `edge`, `seen`, `resume` and `sites` are the ones the D2, D3 and D5 work changes.
- **Control:** tests (every rules module has unit tests).
- **Smallest fix:** the D2 and D3 briefs ask for the tests of what they touch. The rest: one job, a test file a module, the cases taken from the replays.

### 9. Two played tests are reported failing. S to M. Beside: yes (`parity/`).
- **Where:** `parity/play-8.mjs` (its recordings are older than the later steps; the page asks for land the save needs and gets none) and `parity/play-arrows.mjs` (23 differences in held-arrow timing), by rewrite-d1-pods-1's report. Not run here.
- **Control:** tests (one played test presses keys on the real page).
- **Smallest fix:** record `play-8` again on today's main or retire it for `parity/play-bake-all.mjs`, which opens the same three saves; give `play-arrows` its timing from the page's own clock hook. A played test that fails for weeks tells nobody anything.

### 10. The old-save converter is still in the core's folder, and larger. S to M. Beside: only after rewrite-d4-creatures-1 (it edits `convert_map.mjs`).
- **Where:** `src/store/save/chain.mjs`, `convert.mjs`, `convert_map.mjs`, `convert_hold.mjs` (new, 299 lines), `scan.mjs`, `dropped.mjs`, `fixtures.mjs`, `leftout.mjs`: 11 closures, 28 dynamic-key or JSON uses, 27 list methods. Review 1 item 17.
- **Control:** C-shaped core; it also hides whether `store/` itself is C-shaped.
- **Smallest fix:** the page opens old saves, so it cannot go to `tools/`: give it its own folder `src/convert/` and its own row in the layer table (browser only, never ported; may import data, state and the save's record). `store/save/` keeps `record`, `codec`, `migrate`.
- Also here: "an id of no known spelling takes the realm's next count as a laid pod" is written twice (`store/save/convert_hold.mjs:40`, `store/save/migrate.mjs:5`).

### 11. Copied blocks. S each. Beside: yes.
- `src/`: `data/end.mjs:31` = `data/walk.mjs:96` (8 lines), `store/hudart.mjs:12` = `store/lookart.mjs:31` (8), `state/dock.mjs:277` = `store/save/record.mjs:275` (6).
- `parity/`: 57 runs, 545 lines. The recorders (`record-ref-3` = `record-ref-acts`, 27 + 21 + 15 lines; `record-ref-12` = `record-ref-8`, 18) and the checkers (`check-core-1c` = `check-core-2`, 26). One start (item 1) and one recorder library (`ref-play-lib.mjs` exists; the older recorders do not use it).

### 12. Still open from Review 1, unchanged.
- **Item 4** (what stands on a tile): `rules/creatures.mjs:58`, `:68`, `rules/sites.mjs:145`, `rules/night.mjs:61` and `rules/dock-return.mjs:54` each answer it themselves. The D3 job (`rewrite-d2-lines-1`) puts the blocked-tile read behind one query and should take these with it.
- **Item 3, second part:** a player word in the level record (`store/level.mjs:4`, `:48`).
- **Item 13** (baked files carry words and nested lists): `render/ground.mjs:16`, `:21` compare strings for every decal on every draw (`startsWith('cliff-')`, `'pearl'`). Before the C port, with place format 2.
- **Item 10** (step tags): 64 lines again, 18 in `store/`, 14 in the `main` files. No new tag; drop them as files are touched.
- **Item 7** (a creature as thirteen arrays) was not looked at again.

## What holds, and should be kept

- **The fix jobs were real fixes.** Each replaced what it fixed: no second codes file, no second per-place store, no leftover import.
- **The core's shape.** 39 rules modules, 3,893 lines, with one closure, no list method, no exception and no dynamic key between them.
- **names-1's rule is the reference's:** equal on all 48 seeds by its report (`parity/check-names.mjs`; ten seeds run again here); no name is baked per seed; no save field was added.
- **d1-pods-1 added no rule:** the pod in the way was already refused by `rules/walk.mjs`; the converter was the whole cause. Its before and after figures were reproduced here.
- **The save replays are now the measure.** 83 saves, one command, a comparison script. Every D job below is judged on it.

## Verdict

- **Item 1 goes first and alone:** main has failing replays. It is an hour in `parity/`.
- **Nothing here blocks the D2 and D3 jobs** (`docs/layout-fit.md`). Item 4 is inside them.
- **Items 2, 3, 5, 6, 10 wait for the D jobs to land,** then run beside each other by folder: `ui/` (2), names (3), `main` (6, 7), the converter (10), `parity/` (1, 9, 11).
- **If nothing is done:** the next job that adds a start-up fact breaks the replays again without seeing it, and `main.mjs` becomes the one-file page the plan dropped.

## Not covered

- The page was not played and no still was looked at.
- `ui/`, `platform/` and the `main` files were counted and sampled, not read line by line; the new screens of steps 9 to 11 were not reviewed for how they are built.
- Complexity and the C-shape counts are text counts.
- Review 1 item 7 and item 15 (events) were not looked at again; step 10's effect table reads the events now.
- The dock, the Station adapter and the save's migrations (steps 9a to 9h) were not reviewed.

# Review 3: the commits since Review 2, against the controls (a short list)

Architect's review, 2026-12-02. Read at commit `50f1cd4` (main, with the first weather commits, fruit on the ground and the landing), on a clean checkout. Since Review 2 (`3fbe98c`): 206 files of `src/`, `parity/` and `tools/`, 9,150 lines added, 1,509 taken out. No code was changed by this review. Weather, fruit and the stone family were being built while this was read; what they have not pushed is not reviewed.

## In short

1. **Review 2's list is done.** Items 1 to 4 and 6 to 12 landed as jobs; each was checked here by its count (table below). Item 5 (RAM) is now a page, `docs/ram-plan.md`, and two briefs.
2. **One thing was broken on main for two commits:** 10 of the 68 tracked replays failed from the weather commit `1beb6e3` (item 1). The weather job closed it in `84aea04` while this was written: 68 of 68, run here. The save replays are better than ever: 78 of 83 whole.
3. **The budget script tells less than half.** It prints 705 KB; the game holds about 1,590 KB of fixed arrays before LVGL's heap (item 2).
4. **The core's shape holds:** `data/`, `state/`, `rules/` have 1 closure, 1 list method, no exception, no class, no dynamic key in 45 rules modules, every one with its own test file.

## What was run

| Check | Result |
| --- | --- |
| Unit tests, `node --test "src/**/*.test.mjs"` | 617 of 617 (265 at Review 2) |
| Tracked replays, `parity/run-all.mjs` | At `50f1cd4`: 58 of 68 pass, 10 fail, 3 skipped (item 1). At `84aea04`: 68 of 68, 3 skipped |
| Save replays, `parity/rerun-all-12.sh` | 78 of 83 whole on state (62 at Review 2); 12,218 of 12,533 presses equal on state; 2,446 equal on state and words. Still different: bug-03, 04, 05 (buried pods), bug-20 (her tell), bug-49 (fed today) |
| `tools/check-all.sh` | imports: 968 read, 0 not allowed; browser reads outside `platform/`: 15 (ratchet 15); sizes: 1,401 over; budget: 705.2 KB against 512 KB, over; rules modules without a test: 0 of 45 |
| `tools/dup-count.mjs` | `src/`: 38 lines in 4 runs (22 lines at Review 2); `parity/`: 474 lines (545) |
| Not run | The played tests |

## The controls, one line each

| Control | Holds? | Count |
| --- | --- | --- |
| 1. Layer map | Yes | 0 imports not allowed (5 at Review 2); the converter has its own folder and row; 15 page reads in the `main` files, held by a ratchet |
| 2. C-shaped core | Yes | 1 closure (`rules/near.mjs:5`), 1 list method (`state/level.mjs:19`, a record maker); the weather's band and bank are doubles on purpose (`docs/weather.md`) |
| 3. One state record | Mostly | One action count for the creatures and the weather (`rules/day.mjs:35`); a level still keeps `other` and `strikes` as loose lists until rewrite-pieces-1; a creature's arrays are named in seven places (item 4) |
| 4. Sizes | Mostly | 0 files over 500 lines, 0 functions over 60; 80 functions over complexity 10 (82); four shared files within 80 lines of the limit (item 3) |
| 4. No copied blocks | Mostly | 4 runs in `src/` (item 5) |
| 5. Comments | Mostly | 22 comment lines with a step tag in 12 files (64 at Review 2), 9 of them in the converter |
| 6. Tests | Yes, at `84aea04` | Item 1: main had failing replays for two commits |

## The list to fix, in order

### 1. Ten tracked replays failed after the weather's set-out (closed in `84aea04`). S. Beside: yes (`parity/` only).
- **Where:** `acts-s1-c196-random-a` to `-d` and the six `expedition-s1-c196*`. First: random-a, press 2, the map's cells: the rewrite has one more. The tracked recordings were made with the reference's weather taken out (`parity/ref-play-lib.mjs:69`); since `1beb6e3` the rewrite's set-out starts the band and the bank (`rules/expedition.mjs:133`) and a flash lights a cell.
- **Control:** tests; Review 2 item 1's rule for every job (run the tracked replays, not only your own check).
- **Smallest fix:** the checkers' one start (`parity/start.mjs`) takes the weather out after set-out, as the recorder does. The weather job did this in its next commit (`84aea04`). What stays open is the rule: `1beb6e3` was pushed with the tracked replays failing; `parity/run-all.mjs` belongs in `tools/check-all.sh`, so a push cannot skip it.

### 2. The budget script counts what it can reach, not what is held. S. Beside: yes (`tools/`).
- **Where:** `tools/budget.mjs` walks five records. It misses four view-sized pictures (`render/panview.mjs:10-11`, `render/peek.mjs:21-22`: 958 KB), the creatures' distance fields, the save's record and LVGL's heap. Its figure rose 660, 676, 688, 705 KB over four reads with no line that stops it.
- **Control:** C-shaped core (fixed sizes a device can take).
- **Fix:** `docs/ram-plan.md`; briefs rewrite-ram-count-1 (count everything, a ratchet) and rewrite-ram-places-1 (nine places in RAM).

### 3. Four shared files are near the limit and every queued job adds to them. S. Beside: with item 4.
- **Where:** `state/game.mjs` 488 lines, `main.mjs` 475, `state/restore.mjs` 464, `store/save/record.mjs` 423. Fruit, the stone family, buried pods and the fog each add a fact to a place and to the save.
- **Control:** sizes.
- **Smallest fix:** the briefs give each its own files (`state/fruit.mjs`, `state/pieces.mjs`, `restore-fruit.mjs`, `restore-pieces.mjs`); hold them to it. Item 4 takes about 130 lines out of `state/game.mjs`.

### 4. A creature is seventeen arrays named in seven places (Review 1 item 7, thirteen then). S to M. Beside: no (`state/`).
- **Where:** the maker (`state/place.mjs:20-40`), two adders that differ in five values (`state/game.mjs:357`, `:397`; the tool finds them as copies), the remover (`:461`), the load and the write (`state/restore.mjs:39`, `:269`), the save's record (`store/save/record.mjs:272`).
- **Control:** one state record; no copied blocks. A field added and missed in one of the seven is a bug no check sees until a save is read back.
- **Smallest fix:** one file, `state/creature.mjs`, holds the maker, one "set every field of a slot", one "copy a slot", and the slot's load and write; the others call it. A pure move. Brief rewrite-creature-record-1, after the jobs that add to a place's record and before rewrite-ram-places-1.

### 5. The landing's search is written twice. S. Beside: yes.
- **Where:** `rules/expedition.mjs:80` (`entry_point`, the way in from the Station) and `rules/landing.mjs:25` (`nearest`, added by rewrite-landing-1 for a crossing) walk the edge the same way.
- **Smallest fix:** `entry_point` asks `rules/landing.mjs`. When a job next touches either.

### 6. The list of what an old save loses gives wrong reasons. S. Beside: yes (`convert/`).
- **Where:** `convert/dropped.mjs`: `:143` `exp.stray` "a creature that strayed" (it is the strike that strays), `:144` `exp.mstrike` (a strike seen on the map), `:55` `exp.warm` "art warm in the cache" (the warm stones), `:154` `exp.live{}.tf` "fruit tree state" (the tufts), `:45` `exp.callsAt` "a cache" (the check button's lead reads it), `:109` `day.hab` "step 6" (step 6 landed without it: the cause of replay bug-49).
- **Control:** comments say why; this list is also what the page tells him was left out.
- **Smallest fix:** each job that carries a field takes its row out (rewrite-pieces-1, rewrite-fed-today-1); the others are corrected by the next job in the file.

### 7. Small.
- `g.cr_acts` and `game_cr_act` are now the expedition's action count, read by the weather too (`rules/weather.mjs:53-63`): the name says creatures. Rename when `state/game.mjs` is next quiet.
- `tools/stage-web.sh` stages into one `.scratch/web-stage` for every job (rewrite-d7a-labels-1's report): two played tests at once read each other's build. A folder a job.
- `render/ground.mjs:17` still compares a decal's name as text on every draw (Review 1 item 13).

## Review 2 item 12: what is in rewrite-leftovers-1 and what is not

- **In it, and landed (`3cc4b19`):** Review 1 item 4 (one query for what stands on a tile, `rules/stand.mjs`; fruit and the landing already use it), item 3's second part (no player word in the level record), item 10 in `store/` and the `main` files.
- **Not in it:** item 10's tags in `rules/`, `state/`, `platform/` and the converter (22 lines; dropped as files are touched, no job). Item 7: item 4 above, a brief. Item 13 (baked files carry words and nested lists, place format 2): **not now.** Nothing but the one text compare above costs anything in play; the places as read are flash, not RAM; the format is best cut once the C port names what reads it. It is the C port's first job, with `docs/place-format.md`.

## Not covered

- The played tests were not run and the page was not played.
- `ui/`, `platform/`, `render/` and the reports of the jobs were sampled, not read line by line; the weather's and fruit's unpushed work was not read.
- Complexity and the C-shape counts are text counts.

# Review 4: the commits since Review 3, against the controls (a short list)

Architect's review, 2026-12-02. Read at commit `235b68c` (main), in a worktree of its own with the scratch folder and the baked land linked. Since Review 3 (`50f1cd4`): 211 files of `src/`, `parity/` and `tools/`, 8,711 lines added, 707 taken out: fruit on the ground, the fog, the weather's look and words, the stone family (pieces, cups and tufts, marks, stones, their look), buried pods, the creature's record, the turn's stream, the first three commits of the land layer. No code was changed by this review. The architect's fourth round read `7691242..a7b2d1e` and had nothing to add; this covers the rest.

## In short

1. **The controls hold.** No import is out of its layer, the core is still C-shaped, every rules module has its test, the tracked replays pass, and the save replays are the best yet: 81 of 83 whole.
2. **Two rules are written, tested and never called** (item 1): dew cups under the fog bank and a warm stone's ring. Each job left the one call to "the weather job"; no brief had it.
3. **Three checks say less than they seem to** (items 2 to 4): the save replays read older land without a word when a worktree lacks a link; the RAM ratchet is raised by each job that meets it; `tools/check-all.sh` has failed on every run since it was written, so its exit code tells a job nothing.

## What was run

| Check | Result |
| --- | --- |
| Unit tests, `tools/unit-all.sh` | 741 of 741 (617 at Review 3) |
| Tracked replays, `parity/run-all.mjs` | 68 of 68, 3 skipped |
| Save replays, `parity/rerun-all-12.sh` | 81 of 83 whole on state (78 at Review 3); 12,495 of 12,533 presses equal on state; 5,941 equal on state and words (2,446). The same at `11e031b`, `bfc2fbb` and `235b68c`. Still different: bug-20 (36 presses, her sleep tell: rewrite-her-sleep-tell-1) and bug-49 (2 presses, item 5) |
| `tools/check-all.sh` | imports: 1,153 read, 0 not allowed; browser reads outside `platform/`: 15 (ratchet 15); sizes: 1,725 over (1,401); budget: 2,438.2 KB without LVGL against 512 KB; rules modules without a test: 0 of 57. Exit code 1, as always (item 4) |
| `tools/dup-count.mjs` | `src/`: 24 lines in 2 runs (38 lines in 4 at Review 3) |
| Not run | The played tests; the land layer's checkers (none has landed yet) |

## The controls, one line each

| Control | Holds? | Count |
| --- | --- | --- |
| 1. Layer map | Yes | 0 imports not allowed; `land/` is a layer since `f470dcb`: it may import `data/` and `rules/dice.mjs`, and only `tools/` imports it |
| 2. C-shaped core | Yes | Still 1 closure in `data/`, `state/`, `rules/` (`rules/near.mjs:5`); no list method, class, Map, Set or exception |
| 3. One state record | Yes | A creature's fields are named once (`state/creature.mjs`, Review 3 item 4 done: `state/game.mjs` 488 to 356 lines); the realm's creature list is one roster in the game and the save |
| 4. Sizes | Mostly | 0 files over 500 lines; 1 function over 60 (`main-load.mjs:105` `load_files`, 62: the first since Review 2); 85 functions over complexity 10 (80); `store/save/record.mjs` is at 490 lines and `main.mjs` at 485 (item 6) |
| 4. No copied blocks | Yes | 2 runs in `src/` |
| 5. Comments | Not counted this time | |
| 6. Tests | Mostly | Item 1: a function with a test and no caller passes every check |

## The list to fix, in order

### 1. Two rules nobody calls. S. Beside: after the weather's jobs in `rules/day.mjs` and `rules/press.mjs`.
- **Where:** `rules/cups.mjs:59` `cups_fog` (the reference's place tick, `index.html:3366`: cups emptied three actions ago fill again under the bank) and `rules/stones.mjs:125` `stones_act` (`:3389`: a warm stone's ring seen this turn). Each has a test; a search of `src/` finds no call. The cups' and the stones' jobs were told not to open the shared per-action file and wrote "the weather job adds the one call"; no weather brief did.
- **Control:** tests. A rule that is never run is a difference the replays show as someone else's (`docs/differences.md` lines 50 and 64; rewrite-stones-2 measured 4 more replays whole with its line added).
- **Smallest fix:** the two calls where the reference's `patchTick` has them (cups before the creatures' tick, stones after). Brief rewrite-place-tick-calls-1, after rewrite-night-order-1. And the rule for briefs: a job that may not open a shared file names the brief that will make its call, or the call is not left out.

### 2. The save replays fall back to older land without saying so. S. Beside: yes (`parity/`, `tools/`).
- **Where:** `parity/set-files-at.mjs:30-47`. When `baked/land/<version>/seeds/<seed>/` is not there (a job's worktree with the `.scratch` link only), `land_files` answers null and the replay is played on the older sets: no fits, other sides. bug-50 and owner-02 then differ on 96 of 151 presses each. rewrite-creature-record-2 and rewrite-buried-pods-2 reported 79 of 83 for this reason; main was 81. Shown here by a control run with the link taken away.
- **Control:** tests: a number in a report must stand on the land the game ships.
- **Smallest fix:** the save replays stop with one line when the current land is not there; one script makes a worktree ready. Brief rewrite-replay-land-1. `tools/deploy.sh:34` has the same shape: with no `baked/land` it makes a release with no land and goes on.

### 3. The RAM ratchet is raised by every job that meets it. S. Beside: yes (`tools/`).
- **Where:** `tools/budget-floor.json`, written first in `619e217` at 2,356,835 bytes; nine commits since have written it again (three are named "budget floor after the rebase": `ec51e38`, `3767fc3`, `5c39b16`; the others carry it inside a feature: `43dc2d3`, `0e33a08`, `a3c84b0`, `69ab813`, `bfc2fbb`, `1649e42`); it is 2,496,710 now: 140 KB more, against a plan of 512 KB. `tools/budget.mjs --write-floor` says it lowers the file; it writes whatever is held.
- **Control:** C-shaped core (fixed sizes a device can take).
- **Smallest fix:** `--write-floor` refuses a higher total unless it is given `--raise "<why>"`, and the file keeps each raise with its bytes and its reason, so the growth is a list someone reads. The cut itself is rewrite-ram-places-1 (queued) and `docs/ram-plan.md`. Brief rewrite-checks-ratchet-1.

### 4. `tools/check-all.sh` always fails. S. Beside: yes (`tools/`).
- **Where:** `tools/check-sizes.mjs` exits 1 on any offender; it counts 1,725: 1,639 lines over 140 characters in 243 files, 85 functions over complexity 10, 1 function over 60 lines. The budget exits 1 as well while the total is over 512 KB. So the script's exit code is 1 on every commit, a job reads "as before", and a new offender (`load_files` crossing 60 lines) is one line among 300.
- **Control:** sizes; tests.
- **Smallest fix:** a ratchet as the browser reads have (`check-browser`: 15, ratchet 15): the size check fails when a count rises above its kept number (long lines, complexity, functions over 60, files over 500, each its own), and prints only what is new. The budget's exit code is the ratchet's, the plan's line stays printed. And `parity/run-all.mjs` joins `check-all.sh` (Review 3 item 1, still open). Same brief, rewrite-checks-ratchet-1.

### 5. The order of an action's end is not the reference's at nightfall. S. Beside: after the weather's jobs in the same two files.
- **Where:** `rules/day.mjs:46`: `day_spend` closes the sleepers (`night_fall`) inside the act; `rules/press.mjs:27` moves the creatures after. The reference's `advance` moves the place first (`patchTick`, `index.html:1769`) and closes the sleepers after (`closeSleepers`, `:1785`). Replay bug-49: a Loika two tiles from her bed is closed where she stands; her pod lies two tiles off.
- **Smallest fix:** brief rewrite-night-order-1.

### 6. Two shared files are at the limit again. S.
- **Where:** `store/save/record.mjs` 490 lines, `main.mjs` 485. Three queued jobs add a fact to the save (rewrite-weather-strikes-2, rewrite-ram-places-1, rewrite-her-sleep-tell-1).
- **Smallest fix:** as Review 3 item 3: the next job that adds a record to the save gives it its own file under `store/save/`; no job answers the limit by joining lines.

## Not covered

- The played tests were not run and the page was not played.
- The land layer's first commits (`f470dcb`, `71ee1ce`, `0166a49`) were read for the layer's row only; `docs/land-maker-port.md` holds its rules and each land job has its own checker.
- `ui/`, `platform/`, `render/` were not read line by line; the comment tags were not counted.
- Complexity and the C-shape counts are text counts.
