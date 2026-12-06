# Dead code: wire it or delete it (the decisions of review task A4)

OWNER 2026-12-02 19:3x: "ensure you maintain architecture, separation of concerns, correct comments, no hacks, no temporary shit, not overengineeried cyclomatic complexity. Ai slop abstractions and obfuscation. aim for a human maintainnable codebase. that was the intent of the rewrite". OWNER 2026-12-01 12:0x: "a proper JS rewrite with LVGL, with proper architecture and clean codebase, so we can then port to C."

This page decides every item of `runs/rewrite-arch-review-1/final.md` 3.2 (36 functions and three whole files that pass their tests and are called by nothing in the game), 3.3 (`g.habits`, `sleep_got`, the dock's `turn`) and 3.4 (the Log's ✓). Each was read in the rewrite at `0c3cdb9` and in the reference (`index.html` at f901589, every `:line` below is that file unless it names another). Builders act on the table; a row changes only by a new commit of this page.

## The three verdicts

- **DELETE:** nothing in the game or the plan needs it. The function, its tests and every line that exists only for it go. "Maybe later" is DELETE: the file is in git.
- **WIRE:** the reference does this and the rewrite must. The row names the caller and the proof.
- **KEEP:** the input of a step that is named and queued. The row names the step. A KEEP with no step is a DELETE.

A fourth outcome is not a verdict: **not dead**. Main moved after the review: three functions and one file are called today, one function is gone, and one field is in use.

## Counts

43 rows: 36 functions, 3 files, 3 fields, the Log's ✓.

| Verdict | Rows |
| --- | --- |
| DELETE | 28 (26 functions, `g.habits`, the dock's `turn`) |
| WIRE | 6 (5 functions and the Log's ✓; two of the functions are briefs of their own) |
| KEEP | 3 (1 function and 2 files, all one queued step's) |
| Not dead | 6 (3 functions and 1 file called today, 1 function gone, 1 field in use) |

## How "does a replay reach it" was asked

No browser was run. Two read-only scripts, kept in `runs/rewrite-architect-11/probes/`:

- **`labels.mjs` over the 83 recorded reference replays** (`.scratch/parity12/`, 12,450 presses). Every press is in a place. The keys are the four arrows (11,284), Call (1,161) and ✓ (5). No replay opens the menu, the Log, the Case, the map or the end tally, so nothing on those screens has a parity row in the recordings: its proof is a played case on the page.
- **`saves.mjs` over the 114 real saves** (the three lists the parity jobs use). 146 creatures in 30 saves hold haunts nearer than 3 tiles. 89 saves keep habit records, 437 of the records hold a sample, and 72 saves carry samples in the hold. 8 of 45 crates carry world-turn events. No save has a partner along and none has a field habit counted.

## WIRE (6 rows)

| # | Name | The reference | The caller | The proof | Who | Cost |
| --- | --- | --- | --- | --- | --- | --- |
| W1 | `night_her_cancel` `rules/night.mjs:100` | `:7733-7737`: while the "Take her up" confirm is open only ✓ and ← act; ← leaves her asleep and spends nothing (`:7736`). The rewrite's ← opens the menu and the Case key opens the Case, with the confirm still waiting | `field_press` in `main-keys.mjs`: with `game.night.confirm >= 0`, ← calls it and nothing else; the Case key does nothing | No recording opens the confirm (5 ✓ presses in the 83: four on "Pick up the fruit", one on a veiled tile). A played case: `parity/play-6.mjs` after its step "5-confirm" presses ←: confirm -1, light unchanged, her pod on the ground, no menu up | `rewrite-deadcode-1` | XS |
| W2 | The Log's ✓ `main-keys.mjs` `log_press` | `:6743`: ✓ on a marked entry about one met opens her page (`openHer(id, 'log')`); `:6810`: ← from that page is the Log again | `log_press`: on `LOG_HER`, `faces_her_open(log_her())`. The Log stays open under the page, so ← lands on it | No recording opens the Log. A played case on the page and a pair of stills beside the reference's at 450 x 600: the Log with a met entry marked, her page after ✓, the Log after ← | `rewrite-deadcode-1` | XS-S |
| W3 | `log_her` `ui/log.mjs:170` | The id W2 opens | W2 | W2 | `rewrite-deadcode-1` | with W2 |
| W4 | `pieces_mark_ctx` `ui/pieces-lines.mjs:29` | `:2917`: "Read the strike mark" carries two context forms for the bottom line's middle, "strike mark · +N Data" and "+N Data" | `rules/status.mjs` sets `check_a` to `marks_check_a` when the check is `CHECK_READ_MARK`; `middle_forms` in `ui/lines.mjs` leads with the two forms | Replay loop-52, the two presses whose label is "Read the strike mark": the reference's middle ends "strike mark · +2 Data". Those two presses become equal on words; no other press moves | `rewrite-deadcode-1` | S |
| W5 | `haunts_apart` `rules/haunts.mjs:239` | **Wired for a place an old save lists (`spawn_take_list`, rewrite-rules-dayturn-1); not yet for a place already made at a later night (`creatures_keep` of `rewrite-wire-haunts-keep-1`'s patch).** `:2333-2341` `keepHaunts`, `haunts.mjs:133` `hauntsKept`: a save's haunts that stand nearer than 3 tiles, or off the ground she can walk, are drawn again by the seeded walk for this night, one try a night. The rewrite takes a save's haunts as they are (`creatures_take_list`) | `creatures_take_list` in `rules/creatures.mjs`, and the night's turn for a place already made | 30 of the 114 saves reach it (146 creatures). The 83 replays stay whole on state; one new recording from one of the 30 saves that crosses a night | `rewrite-wire-haunts-keep-1` | M |
| W6 | `strike_tile_aimed` `state/read-strike.mjs:8` | `:5815-5818`: the tile a warned strike or a stray is aimed at is outlined one action ahead, yellow, cream on the blink's second frame. It is how he sees where lightning will land. The rewrite draws nothing | The place's drawing in `render/`, read through this function | A pair of stills beside the reference's at 450 x 600 (`parity/shoot-weather-proof.mjs` makes them), a warned strike and a stray | `rewrite-wire-strike-warn-1` (done: the one-answer `strike_tile_aimed` is gone; `render/weather.mjs` and `render/tag.mjs` ask `strike_warned_tile` and `strike_stray_tile`, since both can wait at once) | S |

`marks_check_a` (`rules/marks.mjs:36`) feeds W4. It is already called by `rules/peek.mjs:50`, so it is in "Not dead" below; its comment "the context is not yet fed" becomes untrue with W4 and is corrected there.

## KEEP (3 rows, one step)

The step is **`rewrite-ease-words-1`** (queued; the lead's order, bus d28a251481: the bottom line when a Loika is in sight). Its brief names these as its inputs. They are not wired yet because the save chain runs one job at a time and this is its next.

| # | Name | The reference | Why the step needs it | Cost |
| --- | --- | --- | --- | --- |
| K1 | `ease_stay_left` `rules/ease.mjs:132` | `:2032` `stayLeft` in `hearLineOf`: the "stay N" of the bottom line. 12 of the 83 replays show it ("· grazing · creep heard · walk heard · stay 7") | The step's item 1 | 0 |
| K2 | `rules/diet.mjs` `diet_code`, with `data/diet.mjs` and `data/diet-words.mjs` | `dietLine`, `DIET_TEXT`: the words after an identified kind's name | The step's item 2 | 0 |
| K3 | `rules/hint.mjs` `hint_code` | `hintWord`: the haunt word under a named Loika | The step's item 2 | 0 |

- **`act_code` (`rules/diet.mjs:22`), `ACT_*` and `WORD_ACT` are not kept: DELETE** (row D27). The act tag is paid only by a kind that settles. The rewrite holds the Loika, which eats, so every call returns `ACT_NONE`, and the report of `rewrite-ease-data-1` says its `done` argument has no field to come from. A call that can give one answer is a switch nothing flips.
- **When the step reports,** whichever of K1 to K3 it did not call is DELETE in the same report.

## DELETE (28 rows, and one found on the way)

"Tests" says what the row costs outside `src/`'s game files. A test that used a deleted setter builds its state by the rule's own writers or through the save's reader, never by a new helper in `src/`.

### State setters and readers nobody calls

| # | Name | The reference, and why it is dead here | Tests | Who | Cost |
| --- | --- | --- | --- | --- | --- |
| D1 | `game_set_range` `state/game.mjs:284` | `ex.range` is set at set-out (`game_set_out`) and read from a save by `state/restore.mjs:174`, which assigns it itself | 1 file | `rewrite-deadcode-1` | XS |
| D2 | `trip_set_turn` `state/bay.mjs:207` | `S.turn` moves by the night (`trip_day_turn`) and by an end (`trip_camp`); a save's is assigned in `state/restore-crate.mjs` | 4 files and `parity/check-turn.mjs` | `rewrite-deadcode-1` | S |
| D3 | `hold_pod_put` `state/hold.mjs:40` | A wrapper round `hold_pod_put_her` with no sleeper. The game takes every pod through `hold_pod_put_her` (`rules/pods.mjs:94`) | 9 files | `rewrite-deadcode-1` | S |
| D4 | `weather_kept_put` `state/weather.mjs:95` | `day.pend.storm`: the game keeps cells by `weather_keep`; a save's are assigned in `state/restore-weather.mjs` | 1 file and `parity/check-turn.mjs` | `rewrite-deadcode-1` | S |
| D5 | `evl_put` `state/bay.mjs:183`, and with it `evl_new`, the `evl` argument of `bay_seal` and `no_events` in `rules/end.mjs` | `:3921-3933`: a night-ended expedition puts the world turn's events in its crate (`turned.ev`). The rewrite's turn collects none (`docs/differences.md`, "The turn's lines"), so every crate is sealed with an empty list. The crate's `ev_*` fields stay: a converted save's crates carry events to the Station (8 of 45 crates in the real saves) | 2 files for `evl_put`, 5 for `evl_new` | `rewrite-deadcode-1` | S |
| D6 | `strike_cell_aimed` `state/read-strike.mjs:24` | `:5232`, `:5454`: the map marks the cell a strike is aimed at. The rewrite's map is its own design (`docs/map.md`) and none of its seven steps draws weather | none | `rewrite-deadcode-1` | XS |
| D7 | `strike_plates` `:37` | The top bar reads `g.dock.exp_shield` itself (`main-fx.mjs:86`) | none | `rewrite-deadcode-1` | XS |
| D8 | `strike_plates_max` `:41` | As D7, `g.dock.exp_smax` | none | `rewrite-deadcode-1` | XS |
| D9 | `strike_cost_pods` `:51` | The break card reads `s.dark_pods` itself (`ui/end-lines.mjs:83`) | 1 file | `rewrite-deadcode-1` | XS |
| D10 | `strike_cost_mat` `:55` | As D9, `s.dark_mat` (`ui/end-lines.mjs:90`) | 1 file | `rewrite-deadcode-1` | XS |
| D11 | `strike_plate_lost` `:65` | The blink is fed by the event `EV_PLATE_LOST` (`render/fx.mjs:116`) | none | `rewrite-deadcode-1` | XS |
| D12 | `strike_plate_lost_press` `:69` | As D11 | none | `rewrite-deadcode-1` | XS |
| D13 | `night_sleep_got_set` `state/night.mjs:58` | `:2236`, `:2298`: reading her prints at her bed and noting her habit teach her sleep card. The rewrite builds neither; a save's bits are assigned in `state/restore.mjs:108` | 2 files | `rewrite-deadcode-1` (see decision 1) | XS |

### Rules nobody calls

| # | Name | The reference, and why it is dead here | Tests | Who | Cost |
| --- | --- | --- | --- | --- | --- |
| D14 | `hold_sample_add` `rules/hold.mjs:38`, and with it `hold_sample_room` `:31`, which only it calls | `:2308-2311`: a noted habit leaves a sample when its stack has room. Noting is not built, so a sample enters the hold only from a save | 2 files, `parity/check-stacks.mjs` (the 18,000 satchel states), `parity/check-core-7.mjs` | `rewrite-deadcode-1` (see decision 1) | S |
| D15 | `end_tally_done` `rules/end.mjs:55` | The count-up's end is asked of `TALLY_MS` where it is needed (`ui/end.mjs`, `sound/sound.mjs`) | none | `rewrite-deadcode-1` | XS |
| D16 | `warm_top_cell` `rules/stones-warm.mjs:212` | A reader of a module variable, "for the parity check" (`parity/check-warm.mjs`): a test's way into a rule | the check | `rewrite-tidy-rules-1` | S, one piece of work |
| D17 | `warm_top_id` `:216` | As D16 | | `rewrite-tidy-rules-1` | |
| D18 | `warm_sun_cell` `:220` | As D16 | | `rewrite-tidy-rules-1` | |
| D19 | `warm_sun_id` `:224` | As D16 | | `rewrite-tidy-rules-1` | |

D16 to D19 go with review task D1, which already turns the same module variables into a record the choice fills (review 6.5); the check then reads that record. `rewrite-deadcode-1` does not open `rules/stones-warm.mjs`.

### Store, render, ui, main, convert

| # | Name | Why it is dead | Tests | Who | Cost |
| --- | --- | --- | --- | --- | --- |
| D20 | `baked_tile_blocked` `store/baked.mjs:76` | The walk rules answer what blocks a step; open since Review 1 item 9 | 3 lines of 1 file | `rewrite-deadcode-1` | XS |
| D21 | `world_make` `render/world.mjs:53` | `world_new` then `world_fill`, which the game calls itself | 1 file | `rewrite-deadcode-1` | XS |
| D22 | `card_kind` `ui/card.mjs:25` | A getter nothing asks | none | `rewrite-deadcode-1` | XS |
| D23 | `fail_is_on` `ui/fail.mjs:67` | A getter nothing asks | none | `rewrite-deadcode-1` | XS |
| D24 | `lines_ascii` `ui/lines.mjs:73` | For labels in LVGL's built-in font; every label is in the game's font now | none | `rewrite-deadcode-1` | XS |
| D25 | `link_id` `main-dock.mjs:34` | A getter nothing asks | none | `rewrite-deadcode-1` | XS |
| D26 | `scan_group` `convert/scan.mjs:65` | No part of the old save is read through it | none | `rewrite-deadcode-1` | XS |
| D27 | `act_code` `rules/diet.mjs:22`, `ACT_*` in `data/diet.mjs`, `WORD_ACT` in `data/diet-words.mjs` | See KEEP. If `rewrite-ease-words-1` has landed and calls it, the call goes too and `docs/differences.md` says the act tag waits for a kind that settles | 1 file | `rewrite-deadcode-1` | XS |

### Fields

| # | Name | The reference, and why it is dead here | Who | Cost |
| --- | --- | --- | --- | --- |
| D28 | `g.habits` `state/game.mjs:49`, with `report.habits`, the `habits` argument of `report_set`, the save's `play_habits` and `rep_habits`, `WORD_HABITS` and `ui/end-lines.mjs:69` | `:2972-2979`, `:3913`, `:7373`: "N habits noted" on the end card counts the field habits the partner mibi did on the walk. The rewrite has no partner and the plan has no step for one. No rule writes the field and the converter does not carry it, so it is 0 in every game; none of the 114 saves counts one either | The save chain's next job that takes a format number (see decision 2). Not `rewrite-deadcode-1`: two of its fields are the save's | S |
| D29 | `turn` of the Station's words, `state/dock.mjs:342`, with `platform/station-old-in.mjs:129` | The rewrite's own message field, "kept for the record; no rule reads it". It is not in the save | `rewrite-deadcode-1` | XS |

The 28 are D1 to D26, the review's functions, with D28 and D29. D27 is not one of the review's rows: it was found on the way.

## Not dead (6 rows)

| Name | What changed |
| --- | --- |
| `marks_check_a` `rules/marks.mjs:36` | Called by `rules/peek.mjs:50` since `rewrite-screens-pieces-1`; W4 adds its second caller |
| `mapfile_place` `store/mapfile.mjs:89` | Handed to the map's drawer as `loaded.map_place` (`main.mjs:83`, `render/mapland.mjs:34`) since `rewrite-map-1`. A function held in a record is review 5.6; it is `rewrite-main-1`'s to settle with `loaded_new()` |
| `store/mapart.mjs` `mapart_load` | Called by `main-load.mjs:132` since `rewrite-map-1` |
| `map_picture` `render/map.mjs` | Gone: `rewrite-map-1` replaced the block map |
| `cover_table` `render/veil-cover.mjs:36` | The pack tool's: `tools/art-pack.mjs` calls it to make the veil's table of `light.pack` (no file holds the table) and `render/veil.test.mjs` holds its size. The file's head still names the deleted file. The C port's file list leaves the maker out; the four constants the veil reads stay |
| `sleep_got` `state/night.mjs:20` | In use: a converted save fills it (`convert/convert_day.mjs`), `rules/habit.mjs:51` reads it for her tell's card line (it made replay bug-20's words equal). Only its setter is dead (D13) |

## Decisions left for the lead

1. **Noting a habit has no step.** In the reference, keeping still in sight of a named Loika notes her habit (`keepStill` `:2052`, `noteHabit` `:2290-2318`): it gives Data, teaches her card, and leaves a sample. The real saves show it is played: 437 habit records with a sample. The rewrite has none of it, and `docs/differences.md` lists it with no job. D13 and D14 are its two pieces. It is not a wire: it adds fields to the record and a note to the day, so it starts with an architect's brief in the save chain. **Recommendation: name it as a step.** If it is named before `rewrite-deadcode-1` starts, D13 and D14 become KEEP with that step by a commit of this page; if not, they are deleted and the step writes them again with their caller.
2. **Which save job takes `g.habits` out (D28).** Removing two fields of the save is a format number and a migration. **Recommendation:** the next job of the save chain that takes a format number anyway carries it as one more item. With it, two more fields the review did not list and nothing reads: `strike.lost_i` and `strike.lost_press` (`state/strike.mjs:32-33`, the save's `sk_lost_i` and `sk_lost_press`): the blink they were kept for is fed by the event.
3. **Weather on the map has no step** (D6). The map's seven steps draw no band, bank or aimed cell. **Recommendation:** leave it deleted; ask the map's design for a line on weather before step 3, since the start map of the reference showed the storm's column.
4. **The turn's events in the crate have no step** (D5). The Station draws them and the converter carries a save's. **Recommendation:** leave it deleted; it comes back with the job that collects the turn's lines, which `docs/differences.md` already names as a gap.
5. **`rewrite-tidy-rules-1` needs one line** before it is queued: D16 to D19 go with its record for the warm choice, and `parity/check-warm.mjs` reads that record.
6. **`rewrite-ease-words-1` should not wire the act tag** (D27). Its brief says to; the brief is frozen once queued. **Recommendation:** one note line to that job when it starts.

## What was not checked

- **No browser was run,** so no row was proven on the reference's page. W1, W2, W5 and W6 name the played case or recording their builder makes.
- **"On the ground she can walk"** (the second half of W5's rule) was not probed in the saves: the script tests only the 3-tile rule.
- **Tests were counted by name,** not read. The cost of a DELETE row is the number of files that name it.
