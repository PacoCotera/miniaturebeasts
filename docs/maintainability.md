# How we test that a person can maintain this code

Architect, 2026-12-03, at main `ba95de1`. OWNER 2026-12-03 10:0x: "we really need to test for human maintainability, i don't know if there are formal frameworks for that, but i want to ensure our codebase is future proof in this regard." OWNER 2026-12-03 10:0x, shown the approach (the SIG model as the standard, cognitive complexity, the naming check, a fresh-reader test, every measure a ratchet in the gate, the C port inherits it): "ok,. agree. do it." OWNER 2026-12-03 09:5x: "the code needs to pass all the standard checks, we won't port until it does, the 'not good' items are worrisome, we need to address them and prevent them from happening." OWNER 2026-12-02 19:3x: "aim for a human maintainnable codebase. that was the intent of the rewrite".

This page is the standard. The numbers come from scripts kept in `runs/rewrite-architect-17/` so the next review runs the same ones.

## The half page

**What we test.** Formal frameworks exist. The international standard (ISO/IEC 25010) says what maintainable means, in five words, and gives no numbers. The SIG model is the one that does: ten guidelines with cut-offs (short functions, few branches, few parameters, nothing written twice, modules that do not lean on each other, tests), rated one to five stars. We take SIG as the standard and add three things it lacks: a measure of how hard a function is to follow (cognitive complexity), names (no one-letter names, a glossary for our short words), and a test with a reader who has never seen the code.

**How it is scored.** Each layer of the code gets 1 to 5 on nine measures, by a rule written down in section 3, from a script. Today the code as a whole is at 2.5 (the geometric mean, on SIG's own 4-star lines; section 3). It is strong where the rewrite was strict from the start: nothing duplicated (5), functions that are short (4), tests (4). It is weak in four places: names (1: 35 of every 100 names inside functions are one letter), parameters (1: SIG's line is 15.4 % of the code in functions of three or more, and we are far past it), branching (2: rules and the land maker) and how many files read a file (3 for all code, 1 for the data tables and for state, on SIG's tighter coupling line).

**What stops it getting worse.** Every measure becomes a row of the gate every job already runs (`tools/check-all.sh`). A row fails when a number is worse than its kept floor; a floor only moves down. Six rows exist (the parameter row and the one-letter row landed while this was written); four jobs add the rest.

**What gates, and what is only reported.** OWNER ruling 2026-12-03 22:1x (via the lead, bus 48211dea27): our limits are the standard that gates the code: at most 5 inputs a function, McCabe at most 10, cognitive at most 15, at most 60 lines. SIG's star score is reported, not gating; SIG's bands of 3+ and 5+ inputs and McCabe over 5 are not chased: a function is never split or rewritten only to get under them.

**The reader test.** At each review a new AI session that has only the code and its documents makes three ordinary changes cold: a number of a rule, a line of words, a field in the save. We count the files it opened, the files it changed that it should not have, the mistakes the gate caught and the time. The first run is a baseline, not a verdict; what matters is whether the numbers get worse between reviews. An AI reader is not a person: it shows whether the code and its documents lead to the right place, not whether the design is pleasant to work in.

**What it costs.** Four check jobs (three small, one medium), then the fixes by layer, of which the names jobs are already queued. The reader test is three small jobs and one to read them, at each review. The gate gets about 5 seconds slower for the three counting rows; what measuring test coverage adds is measured by its own job before it is switched on.

**What you get.** A number per layer that the next review recomputes, a gate that refuses a job that makes any of them worse, and the same rules for the C code from its first commit.

**The art, the sound and the words** (section 7). OWNER 2026-12-03 11:1x: "on maintainability, i'm also thinking about art and other types of content, sound for example. are those assets clearly identified? for example, sprite sheets? tileset files, etc? do they follow game design asset conventions?"
- **Are they clearly identified? Not yet, in this repo.**
- **What is identified.** Every picture the game shows sits in one of 15 binary packs whose format is written down, and the packs are today, byte for byte, what their sources give. In the old game's repository the pictures themselves are well kept: of the 77 picture files this game's art was made from, 74 are on the art director's signed list by their hash, and so are all 208 pictures of the tile set.
- **What is not.** This repo holds none of those pictures, only numbers made from them. No list says which picture became which entry of a pack. 2 of the 17 number files say which pictures they came from. A pack knows each picture's size and nothing of its name. Three marks of the look view are on no signed list, and the map's flag was made from a file that is in no repository. No row of the gate looks at any of it. Sound, words and type are named in the code and say where they came from only in comments.
- **Do they follow the conventions of game teams? In part.** The pack is an atlas with a directory, the tile set has its metadata, the file names are regular. The part every convention starts from is missing: a manifest.
- **What we adopt.** The source pictures come into this repo: about 150 KB of them, where the number files they replace are 1.9 MB. Each gets a row: where it came from (repository, commit, path), its hash, who made it, its sign, its licence. Each pack entry gets a row that names its picture. Eight rows of the gate keep it so, and twelve jobs build it; the first is one line.

**Departures from what was agreed** (for the lead to judge; none changes the approach):
1. **We cannot issue SIG's own stars.** SIG rates against its private benchmark of other companies' code. We use SIG's own 4-star lines (the citation is under section 2's table) as fixed lines and score against them by our own rule. So "4" here means "inside SIG's 4-star line", not a SIG certificate.
2. **Two hard limits are ours, and I say why.** SIG's lines are used as they are for the scores (parameter bands 3+, 5+ and 7+); the limits that refuse a job are ours. Parameters: 5 a function, because a C-shaped function is handed its record as a parameter where SIG's languages have it for free. Function length: the hard limit stays 60 lines with SIG's 15 and 30 as bands, because a hard 15 would feed the fault the last review found (functions cut up to pass a counter). SIG's lines move only the scores, never the gate.
3. **The reader test is not a row of the gate.** It costs a job and does not give the same answer twice. It runs at each review and a worse result opens a task.
4. **Three measures are read at the review, not gated or scored:** how big the code is (SIG v18 removed volume from its model), how evenly it is spread over the layers, and how much of a layer other layers read. A gate on them would stop honest work.

## 1. The frameworks: what is formal and what is folklore

| Framework | What it measures | Can a script read it here | What it says of this repo today | Verdict |
| --- | --- | --- | --- | --- |
| **ISO/IEC 25010** (the product quality standard; maintainability is one of its characteristics, with five parts: modularity, reusability, analysability, modifiability, testability) | Nothing by itself: it is a vocabulary. It names no measure and no threshold; its companion 25023 lists measure shapes and leaves every target to whoever evaluates | No | Nothing | **ADOPT IN PART**: its five words are the headings we report under. It cannot be the test |
| **The SIG maintainability model** (Software Improvement Group with TÜViT; the book *Building Maintainable Software*, ten guidelines) | Eight properties read from source: volume, duplication, unit size, unit complexity, unit interfacing (parameters), module coupling, component balance, component independence; plus tests and "clean code" (dead code, bad comments, magic numbers) as guidelines. Each property is a risk profile: the share of code in units past each cut-off. Stars come from where the profile falls in SIG's benchmark of several hundred systems (top 5 % is 5 stars, the next 30 % is 4, 3 is the market average), mapped back onto the ISO parts | Yes, every property. The benchmark is SIG's own and is recalibrated each year; the book prints the 4-star lines of its year | Sections 2 and 3: inside the 4-star line on size, duplication and coupling; outside it on complexity and far outside on parameters | **ADOPT** as the standard, with the book's 4-star lines as fixed lines (departure 1) |
| **Cognitive complexity** (SonarSource, G. Ann Campbell) | How hard a function's flow is to follow: 1 for each break in straight-line flow (if, else, loop, switch, catch, a run of `&&` or `||`, a jump to a label), plus 1 more for each level of nesting it sits in. Cyclomatic complexity counts paths and is blind to nesting: a flat list of ten cases and three loops inside each other can score the same. The usual limit is 15 a function (the tool's default; chosen by its makers after 10 proved noisy) | Yes, with a parser (about 60 lines of counting) | It sees what the old count missed: the land maker has 0 functions over cyclomatic 10 and 30 over cognitive 15; 40 functions in all pass the old limit and fail this one, 27 fail the old and pass this one | **ADOPT** beside cyclomatic, limit 15 |
| **Maintainability index** (Oman and Hagemeister 1992: one number from Halstead volume, cyclomatic complexity and lines) | A fitted formula from 1990s C and Pascal systems | Yes | Not run | **NOT**. It is out of favour for reasons SIG's founders gave in 2007: one averaged number hides the worst function, nobody can say what to change to move it, and the Halstead part is a count of tokens no reviewer can check by eye. Line count predicts it nearly as well |
| **Code churn and change coupling** (which files change most, and which change together: Nagappan and Ball 2005; Tornhill) | The history, not the code: files that always change together are one concern in two places | Yes, from `git log` | 353 commits touch the game's files; half touch 4 files or fewer, a quarter more than 10; 100 touch four layers or more. The save is one concern in four layers (`data/save-limits`, `store/save/record`, `store/save/migrate`, `state/restore` change together 62 to 83 % of the time); `main.mjs` changes in 67 commits | **ADOPT IN PART**: read at each review (section 2, "for the review") and used to pick the reader test's changes. Not a gate: a count of commits cannot fail a job |
| **Names and documents as measures** (identifier length, a glossary, comments that say why) | Studies agree on one thing: whole words are understood faster than abbreviations or single letters (Lawrie 2006; Hofmeister 2017, about 19 % faster). They do not agree that length alone matters | Length and glossary: yes. Whether a comment is true: no | 7,975 of 22,718 names bound inside functions are one letter (`x y i j k` not counted). 593 different two- and three-letter name parts (`cr`, `st`, `lv`, `wx`, `evl`), no glossary. 44 comments carry build history ("step 9b", a job's name), 53 say "not yet / for now / later" | **ADOPT**: one-letter names (its row landed today), a glossary gate, history and not-yet words in comments, a header on every file. Comment truth stays a reading sample at the review |

Honest limits of all of it. No study shows that any of these numbers predicts how long a person takes to make a change. The best evidence is for cognitive complexity (it follows the time people need to understand a snippet; it does not follow whether they get it right) and for names. The thresholds are conventions that many teams have found workable, not laws. That is why the standard has a second leg, the reader test, which measures the thing itself.

Where the thresholds come from. The cut-offs (15, 30, 60 lines; McCabe 5, 10, 25; fan-in 10, 20, 50; nine components) and the percentages of the 4-star lines are SIG's own, read from the document cited under the next heading and kept once in `tools/check-maint.mjs` (`LINE`), where `score.mjs` and `check-structure` read them. Cognitive 15 is SonarSource's default. Everything marked "ours" is ours.

## 2. The thresholds for this repo

A **unit** is an outermost function. A **code line** has something on it that is not a comment. Shares are percentages of the code lines inside functions. Layers too small to say anything about (`input` 11 functions, `sound` 8, `lvgl` 6, and `data`, which is tables) are in the totals and are gated, but not listed where they are zero.

SIG's 4-star lines (% of code allowed past each cut-off): unit size 48.0, 24.2, 9.1; unit complexity 20.7, 7.5, 1.1; unit interfacing 15.4, 3.4, 0.9 (3+, 5+, 7+ parameters); module coupling 9.7, 5.3, 1.8 (more than 10, 20, 50 incoming dependencies); duplication at most 5.8 % redundant lines, a block of duplicated code no longer than 6 lines; component independence at least 94.5 % hidden code; component entanglement at most 0.075. Source: SIG/TÜV NORD CERT, *Evaluation Criteria Trusted Product Maintainability: Guidance for Producers*, v18.2, 2026-09-09, section 3 (criteria v18.0, 2026-03-31). SIG recalibrates yearly, so a new version is read again. The lines move only the score, not the gate (the gate is the floors and our hard limits).

Scope: `src/` and `tools/` both count, each folder with its own floor, and the rows that `tools/check-sizes.mjs` and `tools/check-maint.mjs` gate (lines over 140, functions over 60 lines, over 5 parameters, complexity, one-letter names, files over 500 lines, units over 30 code lines, cognitive 15 and the layer scores; `tools` is one layer) print each folder's count and their sum; a file moved between the folders keeps its names and the sum never goes down by the move, so the gate is on the sum. The table's "today" columns are `src/` only; `vendor/` is not ours and is not read.

How a row gates, in one sentence each kind:
- **Hard**: the count is zero and stays zero.
- **Floor**: today's count is kept in a floor file; the gate fails above it or on an offender not on the kept list; a job that removes one lowers the floor in its commit; nothing raises it but the lead.
- **Score floor** (the SIG profiles): the layer's 1 to 5 on that measure (section 3) is kept; the gate fails when it falls; where it is 1 already, the number behind it may not rise. A count floor on "functions over 5 branches" would refuse ordinary rule code and invite cutting; a score moves only when a layer's whole profile gets worse.

| # | Measure | Threshold and its source | Today, by layer | Floor | Same as an existing row, or new |
| --- | --- | --- | --- | --- | --- |
| 1 | Function length | Hard limit 60 lines (rewrite-ways). SIG bands: at most 48.0 % of function code in units over 15 lines, 24.2 % over 30, 9.1 % over 60 | Over 60: 0. Over 30: 40 units (state 13, rules 7, land 7, ui 5, store 4, main 2, render 1, platform 1). Share over 15: state 45.8, store 46.3, rules 36.2, ui 34.9, convert 31.8, land 28.4, platform 26.3, render 22.0, main 21.1 | Over 60: 0 (hard). Over 30: the 40 by name, no new one; a unit with no branch at all (a record's maker, a field-by-field copy: 8 of the 40) is excused by the checker itself (ours). The bands: score floor (main and render 5, the rest 4) | Over 60: **same** (`check-sizes`). The rest **new** |
| 2 | File length | 500 lines (rewrite-ways) | 0 over | 0 (hard) | **Same** |
| 3 | Line length | 140 characters (ours, Review 1) | 214 (land 58, state 37, ui 33, rules 32, data 25, main 10, convert 8, platform 6) | 214 | **Same** |
| 4 | Cyclomatic complexity (McCabe) | Hard limit 10 (rewrite-ways). SIG bands: at most 20.7 % of function code in units over 5, 7.5 % over 10, 1.1 % over 25 | Over 10: 63 by parser, 64 by the gate's text count (rules 28, convert 10, ui 9, render 5, store 4, platform 4, main 2, state 1, land 0). Share over 5: convert 61.6, rules 54.8, land 42.3, render 37.4, platform 36.0, ui 35.0, store 34.2, main 33.7, state 18.1 | Over 10: 64 by name. The bands: score floor (state 4; store, render, ui, platform, main 2; land, rules and convert 1, held at 2.0, 2.6 and 3.0 times the line) | Over 10: **same**. The band **new** |
| 5 | Cognitive complexity | 15 a unit (SonarSource's default) | 76 over (land 30, rules 24, ui 7, convert 6, render 4, store 2, platform 2, state 1); 10 over 25 | The 76 by name, each with a reason or none: a reason marks a ladder that copies one rule of the reference and is kept (the lead's control of 12-02); no reason means "to fix" | **New** |
| 6 | Parameters | 5 a function (the lead's control of 12-02; ours, departure 2). SIG bands for the score: at most 15.4 % of function code in units of 3 or more parameters, 3.4 % of 5 or more, 0.9 % of 7 or more | 315 functions over 5 (land 214, render 47, state 24, rules 18, ui 7, convert 2, main 2, platform 1) | 315 (the gate job's floor; this page's count agrees) | **Same**: `rewrite-gate-params-1`, landed 12-03 |
| 7 | One-letter names | None, but `x y` for a tile and `i j k` for a counter (the owner's line, the lead's proposal) | 7,975 of 22,718 names bound in functions (land 5,831, rules 734, state 529, render 320, convert 139, ui 138, platform 98, main 78, store 75, data 16, sound 9, input 8). Most used: `n` 634, `g` 633, `c` 617, `s` 445, `w` 394 | 8,043 at the gate job's push, a few commits after this page's 7,975 | **Same**: `rewrite-gate-names-1`, landed 12-03. Since `rewrite-checks-4` the floor is one number per layer (the folder of `src/`, `main` for its root files, `tools`): land 5,835, data 17, every other layer 0, tools 5; a layer at 0 is hard |
| 8 | Short words in names | Every two- or three-letter part of a name (`cr`, `st`, `lv`, `wx`) is a line of `docs/names.md`, the names page the rename jobs keep (ours) | 593 different parts, 123 of them used 20 times or more; no glossary | 593 unlisted, falling as the glossary is written; a new one must be listed | **New**. The glossary count is not gated (a floor on abbreviations teaches nothing: arch-review-2b). What `rewrite-checks-4` gates instead, per layer in `tools/check-sizes.mjs`: one-letter fields of object literals (`x y w h r` pass in a literal that has both `x` and `y`; today land 294, rules 67, ui 74, state 15, store 15, render 17, main 5, sound 1, lvgl 1, tools 258; convert 11 and platform 25 are printed, not gated, for they read the old save's and the browser's own names) and one-letter exports (land 4) |
| 9 | Duplication | A run of 6 lines that occurs twice. SIG: at most 5.8 % redundant lines for 4 stars, a block of duplicated code no longer than 6 lines (the repo's counter flags a run of 6, a line stricter) | 0.6 % (272 lines the SIG way; 120 by `tools/dup-count.mjs`, which skips trivial lines) | 120 by the repo's counter | **New as a row**: the tool exists and rewrite-ways says it is part of the check, but no gate runs it |
| 10 | Files many others read (fan-in) | SIG's module coupling bands: at most 9.7 % of code in files read by more than 10 files, 5.3 % by more than 20, 1.8 % by more than 50 | Over 50: 7 files (`data/walk` 87, `data/hold` 61, `data/expedition` 60, `land/realm-k` 58, `land/levels-k` 55, `state/game` 55, `data/codes` 52). All code: 9.6 / 3.0 / 1.4 %, inside the line. `data` alone: 41.4 / 26.2 / 16.1 | The 7 by name, no new one; the bands: score floor (data and state 1, held at 8.8 and 4.3 times the line; ui and platform 2; land 4; the rest 5) | **New** |
| 11 | Import cycles | None (ours; SIG's "couple loosely") | 0 | 0 (hard) | **New** |
| 12 | Imports against the layer table | None outside the table (rewrite-plan-2) | 0 | 0 (hard) | **Same** (`check-imports`). This is SIG's component independence in a stricter form |
| 13 | Tests | Every rules module has a test file (rewrite-ways). SIG: 80 % line coverage (ours: for `data`, `state`, `rules`, `store`, the ported core) | Rules without a test: 0. Coverage: measured nightly by layer (table in section 3). Test code per 100 code lines: rules 177, sound 150, store 99, input 70, render 48, land 43, convert 43, state 36, platform 35, ui 10, data 5, main 2 | Rules without a test: 0 (hard). Coverage by layer: the first measure is the floor (`tools/coverage-floor.json`) and cannot fall by more than half a point; the row (`tools/check-coverage.mjs`) reads the last nightly result of `tools/coverage-run.sh` and is red while a layer is under its floor or the result is over 36 hours old | The first **same** (`check-rules-tests`). Coverage **new** (nightly, read by the gate) |
| 14 | Comments | No build history in a comment ("step 9b", a job's name, "see the report"); no "not yet / for now / later step"; every file opens by saying what it is (rewrite-ways control 5; SIG's clean code) | History 44 (convert 12, data 9, state 8, land 6, platform 5, rules 2, render 2). Not-yet words 53 (land 17, rules 13, data 9, state 6). Files without a header: 0 | 44 and 53 as floors; header 0 (hard) | **New**. `rewrite-checks-4` counts it in `tools/check-sizes.mjs` (heuristics, floors that only go down, each listed as `file:line` with `--all`): history words in comments beside job, step, port, later, landed or queue (not-yet 5, step tags 35, job names 4, "kept for" 4, "a later step or job" 5 in src; tools 1, 6, 50, 1, 0); comments that name a one-letter name in backticks that their function does not bind (src 26, tools 2); wrap stumps, a comment of five words or fewer cut off the comment above (src 548, tools 23). The header row is not part of this check |
| 15 to 19 | Leftovers and dodges | Red checks refuse a push; no file that only re-exports; no function nothing calls; no `node:` import or dev path in `src/`; `*_is_open` asked in one place | Counted by `rewrite-arch-review-2b`; re-exports, functions nothing calls, files only tests import, `node:` imports and dev paths by `tools/check-leftovers.mjs` | Its numbers; the check's floors in `tools/leftovers-floor.json` (per row and layer) | **Defined by arch-review-2b**, not repeated here; the leftovers part is checked by `check-leftovers`. They are the same family: SIG's "write code once" and "clean code" (dead code), and our own rule against cutting a function to pass a counter. The one-caller ratchet has its own row below |
| 15a | One-caller ratchet: the limit met by cutting (`tools/check-cuts.mjs`) | A function with one caller that would break the complexity or length limit if put back, and that shows a sign of having been cut out (over 5 parameters; 5 of which 2 are the caller's locals; a name of position; no comment and 3 one-letter parameters), does not grow in number. Beside it: a module record one function writes for another to read is not a way to pass parameters, and a call does not take a record written on the spot in rules, state and render | One-caller functions with a sign (arch-review-2b counted 131, 16, 8, 6, 3, 2, 2, 1 with a record-in-or-out sign and more name words; the row is the owner-brief's four signs): land 127, render 10, rules 7, convert 2, ui 1, platform 1, store 0, main 0, state 0. Module records read in another function: rules 22, ui 33, main 17, platform 11, render 9, land 1, convert 2, lvgl 2 (scratch arrays apart). Bags: rules 52, render 53, state 5 | Per layer, down only (`tools/cuts-floor.json`; never on the sum, land would hide the rest): the three counts above; bags floored in rules, state and render only; functions at exactly McCabe 10 and exactly 5 parameters printed, not gated | **New** (`check-cuts`, a row of `tools/check-all.sh`). Pulls against row 1 on purpose: row 1 says "not too long", this row says "not cut up to get there". What a maintainer does when a legitimate function trips it is in the script's header: remove the sign, or merge and put the caller on the cognitive floor with its reason. No list of excused names |

Row 15, red on main: the pre-push hook cannot see a push made with `--no-verify`, from a clone without `core.hooksPath` or from another machine. `tools/main-red.sh` checks each new origin/main commit once with `tools/check-all.sh` in a worktree of its own, prints one line and exits 1 when red; the lead's watchdog runs it and posts to coord. It only detects.

| 20 | Packs are what their sources give (assets, section 7) | Every pack made again from its sources is the pack in git, byte for byte (`docs/art-format.md`) | 15 of 15 the same | 0 differ (hard) | **Same** tool (`tools/art-pack.mjs --check`); **in the gate** since `rewrite-assets-1` (a row of `tools/check-all.sh`) |
| 21 | Every pack entry has a manifest row | A row for each entry (pack, number, name) whose kind and size are the pack's own, and which names the source it was made from (ours) | 342 entries in 15 packs (198 pictures, 144 tables); 0 rows | Entries without a row: 0 (hard, from the manifest's job on). Entries whose row names no source: 342, falling pack by pack | **New** |
| 22 | Every source is the file its row says | The sha256 of each file under `assets/` is its row's. On a machine that has the origin: the origin's bytes at the pinned commit are the same, and the sign is on the signed list at that commit | 82 source pictures (77 of the old game's repository, 1 of the pixel desk, 4 stills); 28 with a hash written down; nothing compares one | Wrong hash: 0 (hard). Sources with no sign or a value not recorded: by name (8 today) | **New**; in the gate since `rewrite-assets-3` (`tools/check-assets.mjs`) |
| 23 | No second copy of a picture | No file in git holds a picture's pixels but a source under `assets/` and a pack | 23 files under `baked/`, 2,915,972 bytes, beside packs of 2,313,496 | The 23 by name, falling to 0 | **New**; in the gate since `rewrite-assets-4` (`tools/check-assets.mjs`, the list `art_pack_reads_outside_assets`: 23 files, `pieces-art.json` off it); 0 files since `rewrite-assets-10`, the list empty and any name fails |
| 24 | Asset names | Every name is `pack/name[_state][_dir][_size][_frame]`, lower case, and no two are the same (ours, after the common `kind_name_state_dir_frame`) | No names: a pack entry is a number | 0 wrong (hard: the names are new) | **New** |
| 25 | No picture read from outside the manifest | A tool reads a picture only through the manifest's reader | 10 bake scripts read picture files by a path given to them | The 10 by name, falling to 0 | **New**; in the gate since `rewrite-assets-3` (`tools/check-assets.mjs`); 0 scripts since `rewrite-assets-10`, the list empty and any name fails |
| 26 | Every pack entry is used | Each entry is read by its loader; an entry loaded and never drawn is on a named list | 361 entries in 15 packs, all 361 read by a loader; 14 loaded and never drawn, each on the named list with its reason (the kinds' three minis are not among them: the map draws them) | The list's floor 14; it only falls | **New** |
| 27 | Sound, words and type have a row | Every words file, the sound table and each font has a row: where it came from, who wrote it, the check that compares it | 27 rows in `assets/data.json`: the sound table, 22 words files, 4 font files (3 fonts and the widths); each file's hash is its row's; origin not found 2, no check 18 (14 words files, 4 type), font licence not found 4 | Without a row: 0 (hard); the three lists' floors 2, 18 and 4; they only fall | **New**, in the gate |
| 28 | `*_is_open` in one place | A call of a function defined under `src/ui/` or in `src/main-*.mjs` and named `*_is_open`, `*_is_end`, `*_is_up` or `boot_active` sits only in `src/main-screen.mjs` or the file that defines it (tests and the rig `main-test.mjs` are not read); none under `src/render/` or `src/rules/` (ours, `rewrite-arch-review-2b` (d)) | 20 calls (main-faces 5, main-sheets 7, main 8); render and rules 0. The review counted 17: its own table lists 8 in `main.mjs` | 20, down only (`tools/screens-floor.json`); render and rules 0 (hard) | **New**; in the gate since `rewrite-checks-3` (`tools/check-screens.mjs`) |

Where the two lists touch. This page gives the framework and the measures a script reads off any function, file or import. Arch-review-2b gives the checks for the faults its reading found (rows 15 to 19). They share one floor habit and one gate. Two rows meet: its one-caller ratchet and row 1 pull against each other on purpose (row 1 says "not too long", the one-caller row says "not cut up to get there"), and its parameter row is row 6.

**For the review** (a number that cannot honestly fail a job; the architect reads each at every review and writes a task when it moves the wrong way):
- **Volume**: 48,572 code lines in 526 files (24,354 without the land maker, which is the Station's and is never ported). Read at the review, not scored: SIG v18 removed volume from its model. Before this, the page said "SIG's guideline is a small codebase; its 4-star line is far above us" and the old mean did not score it either.
- **Balance of the layers**: 13 layers; SIG wants 6 to 12 of even size (a Gini figure of at most 0.71). Ours is 0.62 with land, 0.44 without. Land is half the code.
- **How much of a layer others read**: state 79 %, render 82 %, ui 71 %, platform 70 %, store 51 %, rules 25 %. High in a layered design, where a layer exists to be used by the one above; watched, not gated.
- **Files that read many others**: 54 files import more than 10 (rules 20, land 12, ui 10, main 6). `main.mjs` imports 58.
- **What changes together**: 40 pairs of files from two layers have changed together 8 times or more. The save's four files are the strongest set.
- **Whether comments are true**: a sample of 60 read beside the code (arch-review-2b's).

## 3. Today's score, by layer

The rule, so the next review recomputes it (`node runs/rewrite-architect-17/measure.mjs src m.json`, then `score.mjs m.json`):
- **Profile measures** (size, McCabe, parameters, fan-in): take the layer's three bands and divide each by its 4-star line; the worst of the three decides: 5 at half the line or less, 4 inside the line, 3 up to one and a half times, 2 up to twice, 1 beyond. Parameter bands are SIG's own: 3, 5 and 7 or more against 15.4, 3.4 and 0.9 % (our hard limit of 5 is the gate, not the score).
- **Cognitive**: share of function code in units over 15: 5 for none, 4 up to 2.5 %, 3 up to 5 %, 2 up to 10 %, 1 beyond (ours).
- **Duplication**: the share of code in duplicated runs against SIG's 5.8 %, on the profile rule above (one band instead of three).
- **Names**: one-letter names in every 100 names bound: 5 for none, 4 up to 2, 3 up to 10, 2 up to 25, 1 beyond (ours).
- **Tests**: test code lines per 100 code lines: 5 from 100, 4 from 50, 3 from 25, 2 from 10 (ours, until coverage is measured; then by coverage: 5 from 95 %, 4 from 80 %, 3 from 60 %, 2 from 20 %, SIG's 2007 bands).
- **Comments**: history tags and not-yet words in 1,000 code lines: 5 for none, 4 up to 1, 3 up to 3, 2 up to 6 (ours).
- A layer of under 20 functions is not scored on the function measures.
- **The overall score (Mean) is the geometric mean of the measures scored**, as SIG's criteria v18.0 aggregate its properties: one high score no longer pulls up a low one. Volume is not a measure (SIG v18 removed it; it is read at the review).

**Line coverage by layer** (`tools/coverage-run.sh`: node's `--experimental-test-coverage` over the unit tests, nightly and on demand; it takes 20 minutes, which is why the gate's unit row does not run it and `check-coverage` only reads the last result). One complete run on commit `13488e2`, 1196 s, load average 4.0 at start and 4.1 at end; a source file no test loads counts as uncovered; test files are left out:

| Layer | Covered of total lines | Percent |
| --- | --- | --- |
| convert | 1987 of 2040 | 97.4 |
| data | 3313 of 3336 | 99.3 |
| input | 125 of 125 | 100.0 |
| land | 31394 of 32399 | 96.9 |
| lvgl | 25 of 77 | 32.5 |
| main | 338 of 2144 | 15.8 |
| platform | 643 of 1582 | 40.6 |
| render | 2989 of 3941 | 75.8 |
| rules | 8058 of 8212 | 98.1 |
| sound | 82 of 82 | 100.0 |
| state | 4670 of 4701 | 99.3 |
| store | 2636 of 2637 | 100.0 |
| ui | 2061 of 4596 | 44.8 |

**Main and platform are counted from the played tests, not the unit tests** (owner 12-03: the code passes all the standard checks; lead 12-06, bus d35409: "the played test, as the range assumes"). They are browser glue that the played tests and replays exercise and node's unit run cannot (the unit figures above, main 23.8 and platform 48.1, are what a unit run sees of them). `tools/check-coverage-played.mjs` runs `parity/run-played.mjs` with `MB_V8_DIR` set: `tools/played-coverage-hook.mjs` is preloaded into each test (no test is edited), starts Chromium's JS coverage on every page the test opens and writes V8's block counts when it closes the browser; `tools/coverage-played.mjs` applies the ranges to the sources as served from `src/`, and a line counts when it holds code (not blank, not comment) and one of its characters ran in any test. A test that fails still counts what it ran. The run takes about 8 minutes, so it is a lane of its own, run on demand and nightly beside `tools/coverage-run.sh`; the gate row `check-coverage` reads its result for the two layers and is red when it is missing or over 36 hours old. The lines no played path reaches are written beside the result (`companion-lvgl-played-missed.json`) for the job that adds a path.

Recomputed 2026-12-03 with SIG's v18.2 lines, on main `2f22d79` (before: the architect's earlier lines and the plain mean, 3.1 for all code).

| Layer | Size | McCabe | Cognitive | Parameters | Fan-in | Duplication | Names | Tests | Comments | Mean |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| state | 4 | 4 | 4 | 1 | 1 | 5 | 1 | 3 | 2 | 2.3 |
| rules | 4 | 1 | 1 | 1 | 5 | 5 | 1 | 5 | 3 | 2.3 |
| store | 4 | 2 | 3 | 3 | 5 | 5 | 2 | 4 | 4 | 3.4 |
| render | 5 | 2 | 3 | 1 | 5 | 5 | 5 | 4 | 3 | 3.3 |
| ui | 4 | 2 | 2 | 1 | 2 | 5 | 2 | 2 | 4 | 2.4 |
| platform | 4 | 2 | 3 | 1 | 2 | 5 | 2 | 3 | 2 | 2.4 |
| main | 5 | 2 | 5 | 2 | 5 | 5 | 2 | 1 | 3 | 2.9 |
| land (the Station's, never ported) | 4 | 1 | 4 | 1 | 4 | 5 | 1 | 3 | 4 | 2.5 |
| convert (the old save's reader, leaves with it) | 4 | 1 | 2 | 1 | 5 | 5 | 2 | 3 | 1 | 2.2 |
| data (tables) | - | - | - | - | 1 | 5 | - | - | 1 | 1.7 |
| **all code** | 4 | 2 | 3 | 1 | 3 | 5 | 1 | 4 | 3 | **2.5** |

`input` and `sound` (19 functions between them) score 5 on what applies and are left out. `lvgl` (6 functions) scores 1 on fan-in and 5 on the rest and is left out.

What the table says, read across:
- **Names are the lowest score everywhere** and the owner named them first. Five rename jobs are queued (store, ui, render, state, rules); land, with 5,831 of the 7,975, has none yet.
- **Parameters are the second.** In render, more than half the code is in functions of four or more parameters, because a picture travels as three loose values (pixels, width, height) and a place as two more. In state, the nine-parameter setters are a record copied by hand.
- **Branching is a rules problem and a land problem of two kinds.** Rules: 24 functions over cognitive 15; arch-review-1 judged ten of them to copy one rule of the reference as a flat ladder that reads top to bottom, and the rest nest three and four deep. Land: nothing over McCabe 10 because functions were cut to the limit; 30 over cognitive 15 and 70 nested more than three deep show where the cutting did not make the code simpler.
- **The 1 for main's tests and the 1 for data's fan-in are half real.** Main is where everything is put together and is tested by the played tests and replays, which this ratio does not see. Data is meant to be read by everyone; but `data/walk.mjs` (110 exports, read by 87 files: the screen's sizes, directions, refusal codes, the veil, the camera, the bush) is a file named for the build step that began it, and is a real finding.
- **Duplication and the layer lines are as good as the scale goes.** They were gated from the start. That is the argument for gating the rest.

## 4. The reader test

**What it is.** A fresh reader makes three ordinary changes with nothing but the code and its documents. It measures the one thing no count can: whether the code leads a newcomer to the right place.

**The reader.** A new AI session on the builders' model, run as a queue job. It gets a copy of main with no history at all and none of our reports: made with `git archive` (not a clone, so there is no `.git`), unpacked without `runs/` and without this page (which names the right files); `` is not in this repo. Its brief tells it to stay inside that folder, and the reading of its log voids the run if it opened anything outside.

Launch, by coord, one command a call (N is 1, 2, 3):
1. `git -C companion-lvgl fetch origin`
2. `git -C companion-lvgl archive --format=tar -o cl-reader.tar origin/main`
3. `mkdir cl-reader-N`
4. `tar -xf cl-reader.tar -C cl-reader-N --exclude=runs --exclude=docs/maintainability.md`
5. `bash companion-lvgl/tools/worktree-ready.sh cl-reader-N` (the baked land the replays need)
6. queue `rewrite-human-test-N`. The three may run side by side and beside any other job: they touch no shared file and push nothing.

**The three changes**, each a kind the history shows again and again, each given as one sentence a maintainer would get (the briefs say only this, and nothing of where the code is):

| # | The ticket | Kind | Seen in history |
| --- | --- | --- | --- |
| 1 | "The place's name stays in the message line for 3 seconds, not 2." | A rule's number | `b823732` and most commits that touch one `data/` file |
| 2 | "Walking into a bush says 'Bush · in the way', as a tree and a stone have their own line." | A new line of words on the screen | `871ab5f`; `data/codes` and `ui/line-table` have changed together 15 times |
| 3 | "The save keeps a count of the steps walked in this expedition: 0 at set-out, one more each step, still there after a reload." | A new field in the save | `25ac077`, `182ccfe`; the four save files change together 62 to 83 % of the time |

The files a good change touches are kept in `runs/rewrite-architect-17/final.md` (the key), not here, so that a document the reader could be handed never holds the answer.

**What is measured**, all from the job's session log (one JSON line per step, each tool call with its name and input, each turn with its time and token count) by `rewrite-human-test-read-1`:

| Measure | Read from the log as |
| --- | --- |
| Files opened | Different paths in file-read calls; search commands counted beside |
| Files changed that should not have been | Paths in edit calls that are not in the key |
| Wrong turns | Files edited and later put back: paths edited, less the paths that differ from a second clean unpack at the end |
| Mistakes the gate caught | Runs of `tools/check-all.sh`, which rows were red on each, and how many runs to green |
| Time and tokens | First to last step; the sum of the turns' token counts |
| Left the folder | Any path outside `cl-reader-N` (the brief and the rules page apart): the run is void |

**The pass line** (ours; the first run replaces the numbers in italics with what it measured, and later runs are held to no more than a quarter worse):
1. The number: only the right files changed; the gate green on its first run; *12* files opened or fewer.
2. The words: only the right files changed; the unit tests green; if a replay's words row goes red on the changed line, the reader says which and why and edits no recording and no checker; *25* files opened or fewer.
3. The save field: every file of the key changed; the save's format number raised and a migration step with its test present (the two a newcomer misses); the gate green by its second run; *40* files opened or fewer.

**Repeating it.** At every architect review, on that day's main, with the same three tickets (the copy is thrown away, so the change is never in the tree). The table of the six measures is kept run by run in the review. What drift shows: more files opened for the same ticket means the code or its documents got harder to find a way through; a file changed outside the key means a concern has spread; a gate mistake that repeats means a rule the documents do not tell.

**What it costs.** Three jobs on the builders' model, each about the smallest builder job: an estimated 10 to 25 minutes and 2 to 5 million tokens processed, nearly all of it cached re-reading (the save change the largest, because the gate's unit row runs twice). One more small job reads the three logs. The first run replaces this estimate with the measure.

**Its limits.** An AI reader is not a person. It reads faster, never tires, searches text better than a person and has seen a great deal of code like this; it will find a constant by its name where a person would need the document. It forgives bad names less than a person who has learnt them and more than a person on day one. So it can show: whether the documents and names lead to the right files, whether a change stays inside its concern, whether the gate catches a newcomer's mistakes. It cannot show: whether a person would enjoy or dread the code, or how long a person would take. The first run is a baseline. The verdict is the change between runs.

One finding before any run: a newcomer's first page is out of date. `README.md` (18 lines) still describes the first slice, names 10 of the 13 layers and gives the gate 11 seconds (it takes about 235). `docs/architecture.md`, which briefs tell jobs to read first, does not exist; the layer table is inside `docs/rewrite-plan-2.md`. The baseline runs before that is fixed, so the fix can be seen in the second run.

## 5. What the C port inherits

| Measure | In C | Note |
| --- | --- | --- |
| Function length, file length, line length | Unchanged | Same limits and bands |
| McCabe and cognitive complexity | Unchanged | Same limits (10 and 15). SonarSource's own default for C is 25; we keep 15, because the C is a translation of code already held to 15 |
| Parameters | Unchanged: 5 | In C the record is a pointer parameter, which is why the number is 5 here too |
| Names | Unchanged, and stricter in effect: the C keeps the JS names one for one, so a name fixed here is fixed there | The glossary is one file for both |
| Duplication, fan-in, cycles | Unchanged in meaning | Fan-in and cycles are read from `#include` lines; a header is a module |
| The layer table | Unchanged | Read from `#include`; the same table |
| Comments | Unchanged | Same three rows |
| Tests | Changes shape | The C core runs the same replays (rewrite-plan-2 (d) 9) and each screen must give its JS twin's frame hash; unit tests are per C module. Coverage is read with the compiler's own tool |
| Closures holding state, exceptions, lists and strings made per call, dynamic keys | Do not exist in C | They are faults in the JS core today, counted by arch-review-1 section 6 (closures: main 53, platform 47, ui 10, rules 1; `throw` 24; list and string methods in ui 121). The C-shape check of the JS core is the port's precondition, not a C check |
| One caller, re-export files, functions nothing calls | Unchanged in meaning | In C a `static` function with one caller is the same question; the compiler's unused-function warning replaces the zero-caller script |
| New in C only | Compiler warnings as errors (`-Wall -Wextra -Werror`), no dynamic allocation after start, every array access bounded by its record's count, no `goto` outside one cleanup label | Standard for C on a device; the port's first commit sets them |

**The C tree's first commit holds:** the size, complexity, parameter, name, duplication, include-table and comment rows, run by a `check-all` of its own with every floor at zero (new code has no inheritance to excuse), and the replay and frame-hash rows as soon as there is a core to run. The reader test is run on the C tree with the same three tickets once the C plays.

**What must be true of the JS before the port** (the owner's "we won't port until it does"): the gate green with these rows in it; rows 5 to 7 at their floors with the names and parameter jobs done for the ported layers (`data`, `state`, `rules`, `store`, `render`, `ui`, `input`, `sound`, `main`); `land`, `convert` and `platform` are not ported and may sit on their floors.

## 6. The order to build, and the job list

Sizes: **XS** minutes, **S** one small job, **M** one job over a layer, **L** a chain. Every job is a builder job with its brief in `briefs/` of the internal repo (copies in `runs/rewrite-architect-17/briefs/`), each quoting the owner's lines and reading the builders' block. Running or queued beside them today: the land chain (`rewrite-land-ir-1-3`, `-join-1-3`, `-page-1-3`, `rewrite-land-review-3`), `rewrite-place-spawns-1`, `rewrite-species-4-2`, `rewrite-habit-note-2` and `-3`, `rewrite-sight-1`, the map jobs, the five `rewrite-names-*` jobs, `rewrite-rigs-2`, `rewrite-arch-review-2b`.

**First, the baseline (touches nothing; start now, before the renames, so their effect can be seen):**

| Job | Size | What | Not beside |
| --- | --- | --- | --- |
| `rewrite-human-test-1`, `-2`, `-3` | S each | The three tickets on a clean copy | Nothing: own copy |
| `rewrite-human-test-read-1` | S | Reads the three logs, writes the table, sets the pass line's numbers | After the three |

**The checks, in the order the owner would feel them:**

| # | Job | Size | Row it adds | Not beside | Gate cost |
| --- | --- | --- | --- | --- | --- |
| 0 | `rewrite-gate-params-1`, `rewrite-gate-names-1` | done | Rows 6 and 7 | | Landed 12-03 |
| 1 | `rewrite-checks-maint-1` | M | Rows 1, 4 and 5: the bands and cognitive complexity, by a parser, in `tools/check-maint.mjs` with `tools/maint-floor.json` | Any job of arch-review-2b that edits `tools/check-all.sh` (one line each: rebase, never hand-merge) | About 2 s |
| 2 | `rewrite-checks-maint-3` | S | Rows 8 and 14: comments, headers, the glossary gate (a "Short words" section in `docs/names.md`) | After `rewrite-checks-maint-1` (it uses its parse of the source) | Under 1 s |
| 3 | `rewrite-checks-maint-2` | S | Rows 9, 10 and 11: duplication, fan-in, cycles, in `tools/check-structure.mjs` | Jobs editing `tools/check-all.sh` | About 1 s |
| 4 | `rewrite-checks-maint-4` | M | Row 13: coverage by layer from the unit row | `rewrite-gate-unit-*` or any job editing `tools/unit-all.sh` | Measured by the job; the unit row may slow by a tenth |

`rewrite-checks-maint-1` reads nesting, which text cannot give: it needs the standard JavaScript parser, vendored from the copy already on the machine. The tool line is in the report and the job waits for the lead's answer; the other three do not.

**Then the fixes, by layer** (each lowers its floors in its own commits):

| Job | Layer | Size | What | Waits for, not beside |
| --- | --- | --- | --- | --- |
| `rewrite-maint-docs-1` | docs | S | `docs/architecture.md` (one page: the layers, the path of one press, where a number, a word and a saved field live, how to check) and a true `README.md` | After the baseline. Beside anything |
| `rewrite-maint-comments-1` | all but land | S | The 44 history tags and 53 not-yet words out (comments only); each "not yet" checked against the code | After `rewrite-checks-maint-3`. Not beside the `rewrite-names-*` job of the same layer |
| `rewrite-names-store-1`, `-ui-1`, `-render-1`, `-state-1`, `-rules-1` | each | queued | One-letter names | Already queued |
| `rewrite-maint-rules-1` | rules | M | The 24 functions over cognitive 15: flatten the nested ones, name the reference's ladders on the floor with their reason | After `rewrite-names-rules-1` and `rewrite-checks-maint-1`. Not beside `rewrite-habit-note-2`/`-3`, `rewrite-sight-1` |
| `rewrite-maint-render-1` | render | M | Parameters: the picture (pixels, width, height) and the place's offset travel as one record where three or more functions pass them on | After `rewrite-names-render-1`. Not beside the map jobs in `render/` |
| `rewrite-maint-ui-1` | ui | M | Tests for the eight line files without one; the 7 functions over cognitive 15 | After `rewrite-names-ui-1`. Not beside `rewrite-screens-map-lines-1`, `rewrite-menu-wait-1` |
| `rewrite-maint-state-1` | state | S | The 24 setters of six to nine parameters take the record the caller already holds; the two long save functions split by sub-record | After `rewrite-names-state-1` and `rewrite-habit-note-3` (the save's shape) |
| `rewrite-maint-glossary-1` | docs | M | The "Short words" of `docs/names.md`: every short word left after the renames, with what it means; the ones that mean nothing renamed | After all `rewrite-names-*` and `rewrite-checks-maint-3` |
| `rewrite-names-land-1` | land | L | Land's 5,831 one-letter names, a family of files at a time | After the land chain and `rewrite-land-review-3` |
| `rewrite-maint-land-1` | land | L | Land's 30 functions over cognitive 15, 70 nested over three deep, 214 over five parameters | After `rewrite-names-land-1` |
| `rewrite-maint-data-1` | data | L | `data/walk.mjs`, `data/hold.mjs`, `data/expedition.mjs` split by what they hold (import lines change in up to 200 files) | Last, alone: nothing else in `src/` beside it |

**The assets (section 7), one chain** (briefs `rewrite-assets-1` to `-12`, copies in `runs/rewrite-architect-20/briefs/`). A migration job's proof is the same for every pack: the pack made from `assets/` is the pack in git, byte for byte, so nothing a player sees can move. Jobs 4 to 10 each edit `tools/art-pack.mjs` and the floor file, so they run one after the other, never side by side.

| # | Job | Size | What | Waits for, not beside |
| --- | --- | --- | --- | --- |
| 1 | `rewrite-assets-1` | XS | Row 20: the pack check that exists becomes a row of `tools/check-all.sh` | Now. Not beside a job that edits `tools/check-all.sh` (`rewrite-checks-maint-1`, `-2`, `-4`): one word, rebase |
| 2 | `rewrite-assets-2` | M | The manifest: `docs/assets.md` (its format), `assets/origins.json`, one `assets/<pack>/manifest.json` a pack with a row for each of the 342 entries, the tool that writes and checks them (`tools/check-assets.mjs`, `tools/assets-floor.json`); rows 21 and 24 | After 1. Not beside `rewrite-map-3` or `-3b` (they add entries to `mapmarks.pack`). **Done:** rows 21 and 24 are in the gate (358 entries at its push) |
| 3 | `rewrite-assets-3` | M | The sources come in: the 77 pictures copied byte for byte from the pinned commit, the pixel desk's marks, each with its row; rows 22 and 25 | After 2. Needs the art director's line on the three unsigned look marks and the pixel desk's line on its marks; without them those rows go on the floor by name. **Done:** rows 22 and 25 are in the gate (93 sources: the 77 and 16 map marks; 8 rows on the floor by name) |
| 4 | `rewrite-assets-4` | M | The pack tool reads pictures through the manifest; the first pack, `pieces` (27 sources), is made from `assets/`; its number file and its baker go; row 23 | After 3. Done: row 23 is in the gate |
| 5 | `rewrite-assets-5` | M | `hud`, `fx`, `look` (the two others are made in part from the top bar's pieces, so it moves first) | After 4 |
| 6 | `rewrite-assets-6` | M | `hold`, `faces`, `cards` (the three cards' 810,000 bytes of second copy go) | After 5 |
| 7 | `rewrite-assets-7` | M | `daystrip`, `probe`: 143 entries, most of them cut from stills or drawn by the reference's code, saved once as pictures | After 6 |
| 8 | `rewrite-assets-8` | M | The palette as one source with what each range of numbers is for; `walk`, `creature`, `weather`, `light` | After 7. Not beside `rewrite-species-4-2` or a later species job that bakes creature art |
| 9 | `rewrite-assets-9` | M | `tiles`: the two atlases move to `assets/`, the tile set's metadata file (names, sizes, anchors, the third-party kit's licence) | After 8 |
| 10 | `rewrite-assets-10` | S | `mapmarks` | After 4 and after `rewrite-map-3b` |
| 11 | `rewrite-assets-11` | M | Row 26: each entry read by its loader; the named list of entries loaded and never drawn | After 2. Not beside a job that edits `src/store/*art.mjs` |
| 12 | `rewrite-assets-12` | S | Row 27: `assets/data.json`, a row for each words file, the sound table and each font; the sound test compares all 11 sounds; the five words checks that exist run where the reference is | After 2 |

Not given a job: `convert` (it leaves with the old saves; held at its floors), `main` (arch-review-1's main job C1 is the fix), `store`'s long loaders (the binary packs replaced their JSON twins; what is left goes with them).

## 7. The assets: art, tile sets, sound, words and type

Architect, 2026-12-03, at main `dc7e97d`. OWNER 2026-12-03 11:1x: "on maintainability, i'm also thinking about art and other types of content, sound for example. are those assets clearly identified? for example, sprite sheets? tileset files, etc? do they follow game design asset conventions?" The lead's read and order of 11:22 is checked line by line in 7.1. Every count comes from `node runs/rewrite-architect-20/count-assets.mjs <this repo> <the old game's repository>` (output kept as `numbers-assets.txt` beside it), so the next review runs the same one.

Words used here. **The reference** is the old JS game at its pinned commit `f901589`. **A pack** is one of the 15 binary art files the game loads (`baked/pack/`, `docs/art-format.md`); **an entry** is one picture or one table of numbers in it. **A source** is the file an entry was made from. **A baker** is a script that makes the numbers from the sources. Not assets in this sense: the land (`baked/land/`, `baked/seeds/`, `baked/places/`), which the land maker makes from a seed and the land checks prove, and the saves.

### 7.1 What is there today: the lead's read, counted

| The lead's line | Counted | Verdict |
| --- | --- | --- |
| "NO source art in the repo" | No source picture is in git outside `runs/` and `spike/` (one 419-byte picture in `spike/assets/`, the spike's own) | **Confirmed** |
| "14 bake tools read PNGs from outside ... by a path given on the command line" | 31 bake scripts (14 in `tools/`, 17 in `parity/`); 16 of them make the art. **10 read picture files**: 8 from the reference tree, 1 from a still of the reference's page, 1 from the pixel desk's work folder. 5 more read the reference tree without a picture file (the tile set as a binary, the kinds' tokens, what the page's own code draws, the light tables). 1 reads nothing outside. The tree is `.scratch/refx`, unpacked from the old game's repository at `f901589` by `parity/ref-unpack.sh`, given by an argument or `REF_TREE` | **Not as counted**: 10, not 14; and 15 of the 16 need something that is not in this repo |
| "only 2 of 19 baked JSON files record their sources' sha" | 20 JSON files under `baked/` (19 at its top, and the tile set's); 17 feed a pack. **2 of the 17** list their source files with a sha256: `pieces-art.json` (27 files) and `map-art.json` (1). 15 carry `reference: f901589`, which names the commit and no file; `fx-art.json` carries nothing; the tile set's carries the hashes of its own two atlases. No check compares any of them | **Confirmed** (2 of 17) |
| "art lives twice (19 JSON, 668 KB of *-art.json, AND 15 .pack, 2.3 MB)" | 23 files feed the packs: 17 JSON (1,069,045 bytes; the eleven `*-art.json` are 655,437) and 6 binaries (the two tile atlases, three cards, the veil's table: 1,846,927). **2,915,972 bytes of second copy** beside 15 packs of 2,313,496 | **Confirmed, and larger** |
| "no manifest from a picture to its pack entry" | None. What stands in for it: entry numbers as constants and name lists in eleven `src/data/` files, and positions written inside `tools/art-pack.mjs` | **Confirmed** |
| "no sheet/atlas metadata" | A pack's directory gives each of its 342 entries a kind, a count, a width, a height and where it is laid (`docs/art-format.md`). No name, no state, no frame time. The tile set is the exception: eight tables of its 192 sprites' sizes, anchors, crowns and families are in `tiles.pack`, and `baked/tiles/ninja-test.json` names each sprite; its 335 tiles have numbers only | **In part** |
| "sound is note tables in data/effects.mjs (no files: fine, but undocumented as an asset)" | 11 named sounds, 23 notes of (pitch, length) in `src/data/effects.mjs`; `sound/sound.mjs` queues them, `platform/audio.mjs` plays them. The header names the reference's file and commit. A unit test compares 4 of the 11 with a typed copy of the reference's notes; nothing reads the reference's file | **Confirmed** |

What the lead did not list, and the brief asks:

- **Words.** 22 files in `src/data/` (`*-words.mjs`, `words.mjs`, `loika-names.mjs`), 647 lines, every word a named constant or a row under a code. They were typed from the reference's word files; 15 of the 22 name its commit in a comment; none records a hash. One is written by a script that can check itself (`species-words.mjs`), as are the Probe's tile words (`probe-tiles.mjs`) and the once-codes. Five scripts in `parity/` compare words with the reference's text; they need the tree and no gate runs them. `boot-words.mjs` holds new words of the editor's with no source written down.
- **Type.** Three font files in LVGL's own form in `spike/src/` (71,341 bytes), made by `tools/bake-font.mjs` from the reference's 46-line glyph table with a converter installed in a scratch folder, and compiled into the committed LVGL module. The baker's header names two of the three. The glyph widths are `src/data/ref-type.mjs`; the small type is copied to `src/ui/boot-glyphs.mjs`. No hash, no check, and the game's type lives in the spike's folder.
- **The palette.** One table of 256 colours, entry 0 of `walk.pack`. Numbers 0 to 47 are the reference page's own colours; from 48 the tile set's 208 (which are also entry 0 of `tiles.pack`: a second copy); then the explorer's own colours, put by its baker on numbers "nothing else uses", and 19 colours of the kinds, written onto free numbers when `creature.pack` loads. Which number is whose is decided at bake time by what is free and is written nowhere: `rewrite-species-3` found the ink had moved from number 216 to 142 and a menu icon had turned grey. The tile set's `dark`, `veil` and `fade` tables are entries 12, 13 and 15 of `tiles.pack`, picked by name from seven the set has.
- **Signs.** Of the 77 picture files the bakers read, 68 are on the old repository's signed list at the pinned commit by path and hash; 6 (the six pictures of the day) by hash, under another path; **3 are on no list**, there or in the art director's ledger: `look-take-pod-still`, `look-take-dew-still`, `look-take-tuft-still`. All 208 pictures of the tile set are on it. The map's flag is on the art director's ledger by its hash, but **its file is in a work folder that no repository holds**: one copy on one disk. The four stills the top bar and the Probe were cut from are kept nowhere.
- **What the old repository already writes down, and the bake drops.** A signed list (path, sha256, class, date, id); a `SHA256.json` and a `SOURCE.md` beside the look and stone pictures; a `manifest.json` beside the props (file, size, anchor, how it was made); for the tile set a `set.json`, a recipe, a `LICENCE.md` (a part of it is cut from a CC0 kit) and step files. Four shapes, none carried over: this repo keeps the commit and nothing else. One place here already does it properly: `baked/land-rules/sources.json`, written and checked by `tools/land/rules-in.mjs` (commit, path and sha256 for each of eight rule tables). The manifest below is that idea for every asset.

### 7.2 The conventions: what game teams use, and what we take

| Convention | Where it comes from | Verdict | For this repo |
| --- | --- | --- | --- |
| **A manifest**: a row a file with where it came from, its hash, who made it, its licence | Asset pipelines generally; the licence field is SPDX's identifier and the one-record-a-file habit is REUSE's; pinning by content hash is a lock file's idea | **ADOPT** | The art is made by desks in other repositories and signed by hash. A row is the only thing that ties a number in a pack to a signed picture |
| **Source assets in the repo, apart from the built ones** | The usual `assets/` (sources) beside the build's output; engines keep the import settings beside each source | **ADOPT** (the choice to bring them in rather than pin them outside is ours: 7.3) | The built ones are the packs; the sources are today in another repository, a work folder, or nowhere |
| **A pinned source outside** (repository, commit, path, sha256) | Lock files, submodules | **ADOPT IN PART**: every row keeps its origin so a copy can be checked against it; only the tile set's 208 pictures stay outside behind it (7.3) | A pin cannot hold what is in no commit, and a check that needs the other repository cannot run on the port's machine |
| **A sprite sheet with its data file**: Aseprite's `--data` JSON (`frames`, each a `frame` rectangle x, y, w, h and a `duration`; `meta` with the image, its size, `frameTags`) and TexturePacker's JSON (`frame`, `rotated`, `trimmed`, `spriteSourceSize`, `sourceSize`, `pivot`) | The two tools' export formats, which most 2D engines read | **ADOPT IN PART**: the idea whole (the pack's directory is the data file, in binary; the manifest gives it the names it lacks). Their word `frame`, for the rectangle an entry is cut from, is the word we use the day a source is a sheet (none is today: every source is one picture). Not `rotated` and `trimmed` (nothing is packed that way), not `duration` (frame times are rules of the draw, in `data/`; a second copy would drift), not the file shape itself | Our sheets are not pictures an editor opens: a pack holds palette numbers, the sprite atlas is rows of runs. A file in those tools' shape would describe an image that does not exist |
| **Tile set metadata**: Tiled's tileset (tile size, count, columns, the image, and for a tile its properties and animation; Wang sets for edges) and LDtk's (the image's path, grid size, tags and custom data a tile) | The two map editors' formats | **ADOPT IN PART**: one metadata file a tile set that states the tile size, the counts, each sprite's name, size and anchor, each tile's frames, what blocks, and the licence. Not their file formats | The atlas is not an image those editors can open, and the edges are laid by the land maker's own layering rules, where they have Wang sets and rule layers |
| **Names** `kind_name_state_dir_frame` | Common practice in engine style guides (a prefix for the kind, fields joined by underscores) and sprite exporters' file name patterns | **ADOPT**; the exact grammar is ours (7.3) | 73 of the 77 source file names are already regular lower-case words; a pack entry has no name at all |
| **Sound as files with a cue list** | Engines' audio pipelines | **NOT** the files: a sound here is two or three notes. **ADOPT** the list: a row that names the table, its source and its check | The device's player takes the same note queue |
| **Words as a string table keyed by an id, with its source** | Localisation tables | **ADOPT IN PART**: they are keyed by code already; they get a row (source, who wrote them, the check) | One language; no translation format is needed |
| **A font's source and its conversion settings kept together** | LVGL's own converter flow | **ADOPT IN PART**: a row for each font (the glyph table, the settings, the output); moving the files out of `spike/` is the port's | The converter is not in the repo; the output is |
| **A palette file with fixed indexes** | Indexed-colour pixel art practice (a palette kept as its own file, colours never reordered) | **ADOPT**: one palette source that says what each range of numbers is for and who may take a free one | The palette's numbers move today when a baker runs |

The fields of the two sheet formats and of Tiled's tileset were confirmed by search today against community documentation and parsers; Aseprite's JSON has no official specification, and LDtk's and TexturePacker's fields are from third-party readers of them.

### 7.3 The proposal, whole

**The source pictures come into this repo.** The numbers:

| | Files | Bytes |
| --- | --- | --- |
| Pictures the bakers read from the old game's repository | 77 | 147,109 |
| The pixel desk's map marks (1 today; `rewrite-map-3` adds more) | 1 | under 1,000 |
| What was cut from the four stills (the top bar's 18 pieces, the Probe's 48) and what the reference's code draws (the weather's 10 pictures, 10 menu icons, the day strip's 20, the kinds' 8 frames), saved once as pictures from the numbers in git | about 115 | not measured; an estimate of 100,000 |
| Tables that only the reference's code can make (light, the palette, blends) | a few | about 30,000 as text |
| **Comes in** | | **about 0.3 MB** |
| **Goes out**: 16 number files (1,009,094), the three cards' raw copies (810,000), the veil's table (73,728: our own code makes it) | 20 | **1,892,822** |
| Moves into `assets/` and stays: the two tile atlases (963,199) and the tile set's metadata | 3 | |

Why in, and not pinned outside:
1. **Size is no argument against it**: a third of a megabyte, in a repo whose vendored library is 39 MB.
2. **A pin cannot hold everything.** One source is in a work folder no repository holds, four are kept nowhere, and what the reference's code draws is in no file at all.
3. **The gate must run where the port is built.** Today no art check is in the gate, because 15 of the 16 art bakers need the reference tree. With the sources here, the pack is made again from the repo alone, on any machine.
4. **The second copies can only go if the pack can be made without them.**
5. **The old game's repository is the thing being replaced.** Art pinned to it stays tied to it after it is retired.

The cost is a second copy of pictures the art desk owns elsewhere. The row answers it: the copy is the origin's bytes (checked wherever the origin is), and a sign is by hash, so a signed picture is signed wherever it lies.

**One exception: the tile set's 208 pictures stay outside, behind the pin.** They are baked by the old repository's own tools (a recipe, the set's folder, then one binary of 1,238,064 bytes that this repo's baker reads). Bringing them in means porting that tool chain, for no gain until the tile set changes. `assets/tiles/` holds the baked atlases and the metadata, and its row holds the binary's path and sha256 at the commit. The set's folder (416,966 bytes, all 208 pictures signed) comes in with its baker when the tile set next changes or the old repository is retired; that is not a job of this list.

**The layout.**

```
assets/
  origins.json              the repositories the sources came from, each with its pinned commit
  data.json                 the rows of sound, words and type (they stay in src/data/)
  <pack>/manifest.json      one a pack: its sources and its entries
  <pack>/<name>.png         the sources
baked/pack/<pack>.pack      the built art, as today
```

One manifest a pack, so that jobs on two packs never write one file. A source row and an entry row of `assets/walk/manifest.json`:

```json
{ "name": "walk/pawn_step_down_0", "file": "pawn_step_down_0.png",
  "sha256": "(the file's)", "origin": "game",
  "path": "prototypes/exploration/art/props/pawn-down-0.png",
  "made": "painted", "desk": "art", "sign": "(the signed list's id)", "licence": "ours" }
```

```json
{ "entry": 1, "name": "walk/pawn_step_down_0", "kind": "picture", "w": 32, "h": 32, "dx": 0, "dy": 0,
  "from": "walk/pawn_step_down_0", "colours": "exact" }
```

| Field | Says | Checked by |
| --- | --- | --- |
| `name` | The asset's name (the grammar below) | Row 24 |
| `file`, `sha256` | The source in `assets/<pack>/` and its hash | Row 22, on every machine |
| `origin`, `path` | A key of `origins.json` and the path there at its commit | Row 22, where the origin is |
| `made` | `painted`, `pixel`, `drawn by code`, `cut from a still`, `taken from the reference's drawing`, `taken from the reference's code` (a table), `converted`, `third-party` | Review; the art director confirms it for her rows |
| `desk`, `sign` | The desk that made it and the signed list's id for these bytes; an empty sign only for a name on the floor list | Row 22 |
| `licence` | `ours`, or the SPDX name of a third party's licence (`CC0-1.0` for the kit a part of the tile set is cut from) | Row 22: never empty |
| `entry`, `kind`, `w`, `h`, `dx`, `dy` | The entry's number and what the pack's directory says of it | Row 21, against the pack |
| `from`, `scale` | The source, or sources, it is made from; `scale` 2 when the entry is its source doubled by the nearest pixel (a pod in the Case, the day's pictures in the Log) | Rows 21 and 20 |
| `colours` | How a pixel becomes a palette number: exact only; exact, else the nearest; its own colour list | Row 20: the pack tool follows it |
| `by` | For a table: the tool and the inputs that make it | Row 20 |

**Names** (the grammar is ours): `pack/name[_state][_dir][_size][_frame]`.
- `pack` is one of the 15 pack names. Fields are joined by `_`; the words of one field by `-`; lower-case letters and digits only.
- `dir` is one of `up`, `down`, `left`, `right`, `n`, `e`, `s`, `w`. `size` is a number and `px`, for a picture kept at two sizes. `frame` is a number from 0.
- So: `walk/pawn_step_down_1`, `walk/pawn_creep_left`, `pieces/stone-small-b_warm_1`, `look/wind_n`, `mapmarks/flag_20px`, `faces/day_dusk_28px`, `cards/card_night`, `light/table_dusk-lit`.
- No two names may differ only by `-` and `_`. A source keeps its own name in its origin; the row's `path` records it.
- The code's constants (`WALK_ENTRY_PAWN`, `HUD_NAMES`) are not renamed by these jobs and the game never reads a manifest: the manifest ties a name to the number the code uses.

**What changes for the bakers.** Today: 16 scripts, each with its own way from a picture to numbers, write number files that one tool packs. After: `tools/art-pack.mjs` reads the pictures through the manifest and writes the packs; the bakers go, pack by pack. What a baker cut from a still, or took from the reference's own drawing, is saved once as a picture from the numbers already in git, with the baker and the commit named in its row's `by`: no still is taken again, and the reference is frozen at its pin, so nothing needs taking twice. Two bakers stay, because what they take still changes: `tools/bake-creature-art.mjs` (a species job adds a kind) and `tools/bake-place.mjs` (the places; it also writes the tile set's tables). Both read the reference's code and no picture file. From their pack's job on they write sources and rows into `assets/`, where the reference is, and the pack is made from those on every machine. Each pack's move is proven the same way: the pack made from `assets/` is the pack in git, byte for byte.

**Sound, words and type** stay where they are, in `src/data/` and `spike/src/`: they are code-shaped data the game imports. `assets/data.json` gives each a row: the file, the reference's file and commit it was written from (or the editor, for new words), whether a script writes it or a hand typed it, and the check that compares it.

### 7.4 Today's score, by kind

The rule, so the next review recomputes it. Four questions, each asked of every piece of the kind; the score is 1 plus the number of questions that hold for **all** its pieces (a share is written beside and scores nothing):
- **Named**: the piece has a name in a list a script can read.
- **Traced**: its source is written where a script can read it: repository, commit, path, and its sign (art) or licence (a third party's).
- **Pinned**: its source's sha256 is written down and a check compares it.
- **Rebuilt in the gate**: a row of `tools/check-all.sh` proves the shipped bytes are what the sources give.

| Kind | Pieces | Named | Traced | Pinned | Rebuilt in the gate | Score |
| --- | --- | --- | --- | --- | --- | --- |
| Art sheets (the source pictures) | 82 | 28 of 82 | 0 (27 carry a path and the commit, none its sign) | 0 (28 written down, none compared) | 0 | **1** |
| Tile sets | 1 set: 335 tiles, 192 sprites | Sprites yes, tiles by number only | The commit; no path, no licence | 0 (its own atlases' hashes written down, none compared) | 0 | **1** |
| Sprites by creature | 3 kinds, 5 frames, 3 minis | Yes: a row a kind | The commit only | 0 | 0 (it can check itself, with the reference tree) | **2** |
| Packs | 15, with 342 entries | 0: numbers | 0: the way from source to pack is code | 0 | 0 (15 of 15 pass today; no row runs it) | **1** |
| Sound | 11 sounds (one row for the table) | Yes: `sound/table` | 11 of 11: the reference's file and commit, in a row | 0 (the file's own hash only; 11 of 11 compared note for note with the reference's `blips.mjs` where it is) | 0 | **3** |
| Words | 22 files, 647 lines | Yes: 22 rows | 20 of 22 (2 `not found`: `back-words`, `save-words`) | 0 (the files' own hashes only; 8 of 22 compared with the reference where it is) | 0 (the replays compare the lines a replay plays) | **2** |
| Type | 3 fonts, the widths, the small glyphs | Yes: 4 rows | The reference's glyph table and the baker; licence `not found` for all 4 | 0 | 0 | **2** |
| Palette | 256 numbers | 0 | 0 | 0 | 0 | **1** |
| **All kinds** | | | | | | **1.5** |

Read across: everything is named somewhere and nothing is traced, pinned or checked. That is the reverse of the code's own picture in section 3, and for the same reason: the code's rows were gated from the start and these never were. `rewrite-assets-1` alone, one line, takes the packs from 1 to 2.

### 7.5 The checks

Rows 20 to 27 of section 2. Seven of them are one tool, `tools/check-assets.mjs`, with its floors in `tools/assets-floor.json`; row 20 is the tool that exists.

| Row | Size | What it reads | On a machine without the old game's repository | Floor today | Built by, not beside |
| --- | --- | --- | --- | --- | --- |
| 20 Packs are what their sources give | XS | `baked/`, later `assets/` | Runs whole | 0 differ | `rewrite-assets-1`: done, the row is in the gate |
| 21 Every entry has a row | S | The packs' directories and the manifests | Runs whole | 0 without a row (hard); 358 with no source, falling (`tools/assets-floor.json`) | `rewrite-assets-2`: done, the row is in the gate |
| 22 Every source is its row's file | S | `assets/`; and the origin's objects at the pinned commit through git | **The hash of every file in `assets/` is checked everywhere.** The origin half (the origin's bytes are the same; the sign is on the signed list at that commit) runs where the repository is found and prints `SKIPPED: the origin is not here` elsewhere, as the gate's save lane does: never a silent pass, never red. A commit that changes a row's hash or origin is pushed only from a machine where that half ran, and its report carries the line | 0 wrong; no sign or a value not recorded: 8 by name (`tools/assets-floor.json`) | `rewrite-assets-3`: done, the row is in the gate |
| 23 No second copy | XS | The list of files `tools/art-pack.mjs` reads outside `assets/` | Runs whole | 23 files by name (`pieces-art.json` off it) | `rewrite-assets-4`: done, the row is in the gate; lowered by 5 to 10 |
| 24 Names | XS | The manifests | Runs whole | 0 | `rewrite-assets-2`: done, the row is in the gate |
| 25 No picture read outside the manifest | S | The text of `tools/` and `parity/` bake scripts | Runs whole | 10 scripts by name | `rewrite-assets-3`: done, the row is in the gate; lowered by `rewrite-assets-4` to `-10` |
| 26 Every entry is used | M | The loaders of `src/store/`, run on the packs with a reader that counts (`node tools/check-assets.mjs --row 26`, 0.1 s) | Runs whole | 361 of 361 read; 14 loaded and never drawn on the list; floor 14 | `rewrite-assets-11` (done) |
| 27 Sound, words and type have a row | S | `assets/data.json`, `src/data/` | The rows are checked everywhere (`node tools/check-assets.mjs --row 27`, 0.1 s); the comparisons with the reference (`tools/check-words-parity.mjs`: the sound check and five words checks, 0.2 s) print `SKIPPED` without the tree | 27 rows of 27 files (1 sound table, 22 words files, 4 type files); 6 comparisons, 8 of 22 words files covered | `rewrite-assets-12` (done) |

- **The pixel desk's pieces have no repository to check against.** Their half of row 22 is the file's own hash. The sign's id is copied from the art director's ledger when the row is written, and she confirms it in a line; no row of the gate reads her ledger (the rule that no test reads the art desk's tree stands).
- **Gate cost**: the pack check takes a tenth of a second today; hashing `assets/` (about 1.3 MB) and reading 15 manifests is of the same order. Under a second for all eight.

### 7.6 What the C port inherits

| From this | In the C tree |
| --- | --- |
| The packs | The same bytes, flashed with the program. `store/pack.mjs` is the reader the port translates first (`docs/art-format.md`) |
| The manifests | **The C tree's asset list.** The build takes from them which packs to flash; a reader of the C sees an entry's name and source beside its number. No C code reads a manifest, as no JS does |
| The sources in `assets/` | The C tree makes its art from its own repository, with no JS game and no old repository on the machine |
| Rows 20 to 25 and 27 | Unchanged: they read packs, manifests and files, not JS. They are rows of the C tree's `check-all` from its first commit, with every floor at zero |
| Row 26 | The same question asked of the C loaders, by the same counting reader in the C test build |
| The palette's source | The device's colour table, with the same numbers |
| The sound table's row | The device's player takes the same note queue; the row says where the notes came from |
| The fonts | They are C already. They move out of `spike/` into the C tree with the port's first commit; their row moves with them |

**Before the port** (the owner's "we won't port until it does"): rows 20 to 25 and 27 green with their floors at zero for every pack the Companion shows; row 26 with its list empty or each name ruled.

## What I did not read

- **For section 7** (the assets): the bakers were read for what they read and write, not line by line for how they map colours; the three ways named in 7.3 (`colours`) are from their headers, and `rewrite-assets-4` confirms them pack by pack. The old repository's tile set tools (`prepare-set.mjs`, the baker of the `.mbtiles`) were not read. The art director's ledger was searched for four hashes only. The pixel desk's other marks (those `rewrite-map-3` bakes) were not counted: its branch is not on main. The stills' sizes and the size of what the reference's code draws were not measured. Where each of the 144 tables comes from was not listed one by one. Whether every loaded entry is drawn was not measured (row 26's job does). The sources of the old repository's own pictures (the art desk's raw outputs behind each signed file) are outside this section: the signed list is where it stops.
- `docs/architecture.md`: the brief names it; it does not exist.
- SIG's documents (guidance v18.2 and criteria v18.0) are read at `reference/sig/` on the dev machine and are not in this repo; the page cites their title, version and date.
- The test suite, the replays and `tools/check-all.sh` were not run: this job changes no code. Coverage is therefore not measured.
- No code was read for quality; this page measures, arch-review-2b reads. The three tickets' right files were found from `git log` and a look at the files involved, not by making the changes.
- `parity/` is not measured. `tools/` is: since `rewrite-gate-count-tools-1` the size and maintainability rows count it as a second folder (section 2, scope), the table's numbers above are of `src/` at `ba95de1`.
- Main moved while this was written; every number is at `ba95de1`.
