# How we test that a person can maintain this code

Architect, 2026-12-03, at main `ba95de1`. OWNER 2026-12-03 10:0x: "we really need to test for human maintainability, i don't know if there are formal frameworks for that, but i want to ensure our codebase is future proof in this regard." OWNER 2026-12-03 10:0x, shown the approach (the SIG model as the standard, cognitive complexity, the naming check, a fresh-reader test, every measure a ratchet in the gate, the C port inherits it): "ok,. agree. do it." OWNER 2026-12-03 09:5x: "the code needs to pass all the standard checks, we won't port until it does, the 'not good' items are worrisome, we need to address them and prevent them from happening." OWNER 2026-12-02 19:3x: "aim for a human maintainnable codebase. that was the intent of the rewrite".

This page is the standard. The numbers come from scripts kept in `runs/rewrite-architect-17/` so the next review runs the same ones.

## The half page

**What we test.** Formal frameworks exist. The international standard (ISO/IEC 25010) says what maintainable means, in five words, and gives no numbers. The SIG model is the one that does: ten guidelines with cut-offs (short functions, few branches, few parameters, nothing written twice, modules that do not lean on each other, tests), rated one to five stars. We take SIG as the standard and add three things it lacks: a measure of how hard a function is to follow (cognitive complexity), names (no one-letter names, a glossary for our short words), and a test with a reader who has never seen the code.

**How it is scored.** Each layer of the code gets 1 to 5 on nine measures, by a rule written down in section 3, from a script. Today the code as a whole is at 3.1. It is strong where the rewrite was strict from the start: nothing duplicated (5), layers that do not tangle (5), functions that are short (4), tests (4). It is weak in three places: names (1: 35 of every 100 names inside functions are one letter), parameters (1: a third of the code sits in functions of four or more), and branching (2: rules and the land maker).

**What stops it getting worse.** Every measure becomes a row of the gate every job already runs (`tools/check-all.sh`). A row fails when a number is worse than its kept floor; a floor only moves down. Six rows exist (the parameter row and the one-letter row landed while this was written); four jobs add the rest.

**The reader test.** At each review a new AI session that has only the code and its documents makes three ordinary changes cold: a number of a rule, a line of words, a field in the save. We count the files it opened, the files it changed that it should not have, the mistakes the gate caught and the time. The first run is a baseline, not a verdict; what matters is whether the numbers get worse between reviews. An AI reader is not a person: it shows whether the code and its documents lead to the right place, not whether the design is pleasant to work in.

**What it costs.** Four check jobs (three small, one medium), then the fixes by layer, of which the names jobs are already queued. The reader test is three small jobs and one to read them, at each review. The gate gets about 5 seconds slower for the three counting rows; what measuring test coverage adds is measured by its own job before it is switched on.

**What you get.** A number per layer that the next review recomputes, a gate that refuses a job that makes any of them worse, and the same rules for the C code from its first commit.

**Departures from what was agreed** (for the lead to judge; none changes the approach):
1. **We cannot issue SIG's own stars.** SIG rates against its private benchmark of other companies' code. We use the 4-star lines printed in SIG's book as fixed lines and score against them by our own rule. So "4" here means "inside the line the book gives for 4 stars", not a SIG certificate.
2. **Two SIG numbers are adapted, and I say why.** Parameters: 5, not SIG's 4, because a C-shaped function is handed its record as a parameter where SIG's languages have it for free. Function length: the hard limit stays 60 lines with SIG's 15 and 30 as bands, because a hard 15 would feed the fault the last review found (functions cut up to pass a counter).
3. **The reader test is not a row of the gate.** It costs a job and does not give the same answer twice. It runs at each review and a worse result opens a task.
4. **Three SIG measures are read at the review, not gated:** how big the code is, how evenly it is spread over the layers, and how much of a layer other layers read. A gate on them would stop honest work.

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

Where the thresholds come from. The cut-offs (15, 30, 60 lines; McCabe 5, 10, 25; fan-in 10, 20, 50; nine components) and the percentages of the 4-star lines are the book's (its 2015 criteria), written here from the architect's reading of it: the cut-offs were confirmed by search today, the percentage rows were not re-read. The first check job confirms them against the book before they go into the checker, and reruns `score.mjs` if one differs. Cognitive 15 is SonarSource's default. Everything marked "ours" is ours.

## 2. The thresholds for this repo

A **unit** is an outermost function. A **code line** has something on it that is not a comment. Shares are percentages of the code lines inside functions. Layers too small to say anything about (`input` 11 functions, `sound` 8, `lvgl` 6, and `data`, which is tables) are in the totals and are gated, but not listed where they are zero.

How a row gates, in one sentence each kind:
- **Hard**: the count is zero and stays zero.
- **Floor**: today's count is kept in a floor file; the gate fails above it or on an offender not on the kept list; a job that removes one lowers the floor in its commit; nothing raises it but the lead.
- **Score floor** (the SIG profiles): the layer's 1 to 5 on that measure (section 3) is kept; the gate fails when it falls; where it is 1 already, the number behind it may not rise. A count floor on "functions over 5 branches" would refuse ordinary rule code and invite cutting; a score moves only when a layer's whole profile gets worse.

| # | Measure | Threshold and its source | Today, by layer | Floor | Same as an existing row, or new |
| --- | --- | --- | --- | --- | --- |
| 1 | Function length | Hard limit 60 lines (rewrite-ways). SIG bands: at most 43.7 % of function code in units over 15 lines, 22.3 % over 30, 6.9 % over 60 | Over 60: 0. Over 30: 40 units (state 13, rules 7, land 7, ui 5, store 4, main 2, render 1, platform 1). Share over 15: state 45.8, store 46.3, rules 36.2, ui 34.9, convert 31.8, land 28.4, platform 26.3, render 22.0, main 21.1 | Over 60: 0 (hard). Over 30: the 40 by name, no new one; a unit with no branch at all (a record's maker, a field-by-field copy: 8 of the 40) is excused by the checker itself (ours). The bands: score floor (state 3, store 3, main 5, the rest 4) | Over 60: **same** (`check-sizes`). The rest **new** |
| 2 | File length | 500 lines (rewrite-ways) | 0 over | 0 (hard) | **Same** |
| 3 | Line length | 140 characters (ours, Review 1) | 214 (land 58, state 37, ui 33, rules 32, data 25, main 10, convert 8, platform 6) | 214 | **Same** |
| 4 | Cyclomatic complexity (McCabe) | Hard limit 10 (rewrite-ways). SIG bands: at most 25.2 % of function code in units over 5, 10.0 % over 10, 1.5 % over 25 | Over 10: 63 by parser, 64 by the gate's text count (rules 28, convert 10, ui 9, render 5, store 4, platform 4, main 2, state 1, land 0). Share over 5: convert 61.6, rules 54.8, land 42.3, render 37.4, platform 36.0, ui 35.0, store 34.2, main 33.7, state 18.1 | Over 10: 64 by name. The bands: score floor (state 4; store, render, ui, platform, main 3; land 2; rules and convert 1, held at 2.2 and 2.4 times the line) | Over 10: **same**. The band **new** |
| 5 | Cognitive complexity | 15 a unit (SonarSource's default) | 76 over (land 30, rules 24, ui 7, convert 6, render 4, store 2, platform 2, state 1); 10 over 25 | The 76 by name, each with a reason or none: a reason marks a ladder that copies one rule of the reference and is kept (the lead's control of 12-02); no reason means "to fix" | **New** |
| 6 | Parameters | 5 a function (the lead's control of 12-02; SIG's 4 plus the record, departure 2) | 315 functions over 5 (land 214, render 47, state 24, rules 18, ui 7, convert 2, main 2, platform 1) | 315 (the gate job's floor; this page's count agrees) | **Same**: `rewrite-gate-params-1`, landed 12-03 |
| 7 | One-letter names | None, but `x y` for a tile and `i j k` for a counter (the owner's line, the lead's proposal) | 7,975 of 22,718 names bound in functions (land 5,831, rules 734, state 529, render 320, convert 139, ui 138, platform 98, main 78, store 75, data 16, sound 9, input 8). Most used: `n` 634, `g` 633, `c` 617, `s` 445, `w` 394 | 8,043 at the gate job's push, a few commits after this page's 7,975 | **Same**: `rewrite-gate-names-1`, landed 12-03 |
| 8 | Short words in names | Every two- or three-letter part of a name (`cr`, `st`, `lv`, `wx`) is a line of `docs/names.md`, the names page the rename jobs keep (ours) | 593 different parts, 123 of them used 20 times or more; no glossary | 593 unlisted, falling as the glossary is written; a new one must be listed | **New** |
| 9 | Duplication | A run of 6 lines that occurs twice. SIG: at most 4.6 % of code for 4 stars | 0.6 % (272 lines the SIG way; 120 by `tools/dup-count.mjs`, which skips trivial lines) | 120 by the repo's counter | **New as a row**: the tool exists and rewrite-ways says it is part of the check, but no gate runs it |
| 10 | Files many others read (fan-in) | SIG bands: at most 21.6 % of code in files read by more than 10 files, 13.8 % by more than 20, 6.6 % by more than 50 | Over 50: 7 files (`data/walk` 87, `data/hold` 61, `data/expedition` 60, `land/realm-k` 58, `land/levels-k` 55, `state/game` 55, `data/codes` 52). All code: 9.6 / 3.0 / 1.4 %, inside the line. `data` alone: 41.4 / 26.2 / 16.1 | The 7 by name, no new one; the bands: score floor (data 1, state 3, ui and platform 4, the rest 5) | **New** |
| 11 | Import cycles | None (ours; SIG's "couple loosely") | 0 | 0 (hard) | **New** |
| 12 | Imports against the layer table | None outside the table (rewrite-plan-2) | 0 | 0 (hard) | **Same** (`check-imports`). This is SIG's component independence in a stricter form |
| 13 | Tests | Every rules module has a test file (rewrite-ways). SIG: 80 % line coverage (ours: for `data`, `state`, `rules`, `store`, the ported core) | Rules without a test: 0. Coverage: not measured yet. Test code per 100 code lines: rules 177, sound 150, store 99, input 70, render 48, land 43, convert 43, state 36, platform 35, ui 10, data 5, main 2 | Rules without a test: 0 (hard). Coverage by layer: the first measure is the floor and cannot fall | The first **same** (`check-rules-tests`). Coverage **new** |
| 14 | Comments | No build history in a comment ("step 9b", a job's name, "see the report"); no "not yet / for now / later step"; every file opens by saying what it is (rewrite-ways control 5; SIG's clean code) | History 44 (convert 12, data 9, state 8, land 6, platform 5, rules 2, render 2). Not-yet words 53 (land 17, rules 13, data 9, state 6). Files without a header: 0 | 44 and 53 as floors; header 0 (hard) | **New** |
| 15 to 19 | Leftovers and dodges | Red checks refuse a push; no file that only re-exports; no function nothing calls; no `node:` import or dev path in `src/`; the one-caller ratchet; `*_is_open` asked in one place | Counted by `rewrite-arch-review-2b` | Its numbers | **Defined by arch-review-2b**, not repeated here. They are the same family: SIG's "write code once" and "clean code" (dead code), and our own rule against cutting a function to pass a counter |

Where the two lists touch. This page gives the framework and the measures a script reads off any function, file or import. Arch-review-2b gives the checks for the faults its reading found (rows 15 to 19). They share one floor habit and one gate. Two rows meet: its one-caller ratchet and row 1 pull against each other on purpose (row 1 says "not too long", the one-caller row says "not cut up to get there"), and its parameter row is row 6.

**For the review** (a number that cannot honestly fail a job; the architect reads each at every review and writes a task when it moves the wrong way):
- **Volume**: 48,572 code lines in 526 files (24,354 without the land maker, which is the Station's and is never ported). SIG's guideline is a small codebase; its 4-star line is far above us.
- **Balance of the layers**: 13 layers; SIG wants 6 to 12 of even size (a Gini figure of at most 0.71). Ours is 0.62 with land, 0.44 without. Land is half the code.
- **How much of a layer others read**: state 79 %, render 82 %, ui 71 %, platform 70 %, store 51 %, rules 25 %. High in a layered design, where a layer exists to be used by the one above; watched, not gated.
- **Files that read many others**: 54 files import more than 10 (rules 20, land 12, ui 10, main 6). `main.mjs` imports 58.
- **What changes together**: 40 pairs of files from two layers have changed together 8 times or more. The save's four files are the strongest set.
- **Whether comments are true**: a sample of 60 read beside the code (arch-review-2b's).

## 3. Today's score, by layer

The rule, so the next review recomputes it (`node runs/rewrite-architect-17/measure.mjs src m.json`, then `score.mjs m.json`):
- **Profile measures** (size, McCabe, parameters, fan-in): take the layer's three bands and divide each by its 4-star line; the worst of the three decides: 5 at half the line or less, 4 inside the line, 3 up to one and a half times, 2 up to twice, 1 beyond. Parameter bands are 4, 6 and 8 or more against the book's 13.8, 2.7 and 0.7 % (the book's 3, 5, 7 moved by one, departure 2).
- **Cognitive**: share of function code in units over 15: 5 for none, 4 up to 2.5 %, 3 up to 5 %, 2 up to 10 %, 1 beyond (ours).
- **Duplication**: 5 up to 3 % of code, 4 up to 5 %, 3 up to 10 %, 2 up to 20 % (SIG's 2007 bands).
- **Names**: one-letter names in every 100 names bound: 5 for none, 4 up to 2, 3 up to 10, 2 up to 25, 1 beyond (ours).
- **Tests**: test code lines per 100 code lines: 5 from 100, 4 from 50, 3 from 25, 2 from 10 (ours, until coverage is measured; then by coverage: 5 from 95 %, 4 from 80 %, 3 from 60 %, 2 from 20 %, SIG's 2007 bands).
- **Comments**: history tags and not-yet words in 1,000 code lines: 5 for none, 4 up to 1, 3 up to 3, 2 up to 6 (ours).
- A layer of under 20 functions is not scored on the function measures. The mean is of the measures scored.

| Layer | Size | McCabe | Cognitive | Parameters | Fan-in | Duplication | Names | Tests | Comments | Mean |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| state | 3 | 4 | 4 | 1 | 3 | 5 | 1 | 3 | 2 | 2.9 |
| rules | 4 | 1 | 1 | 1 | 5 | 5 | 1 | 5 | 3 | 2.9 |
| store | 3 | 3 | 3 | 5 | 5 | 5 | 2 | 4 | 4 | 3.8 |
| render | 4 | 3 | 3 | 1 | 5 | 5 | 2 | 3 | 3 | 3.2 |
| ui | 4 | 3 | 2 | 3 | 4 | 5 | 2 | 2 | 4 | 3.2 |
| platform | 4 | 3 | 3 | 2 | 4 | 5 | 2 | 3 | 2 | 3.1 |
| main | 5 | 3 | 5 | 3 | 5 | 5 | 2 | 1 | 3 | 3.6 |
| land (the Station's, never ported) | 4 | 2 | 4 | 1 | 5 | 5 | 1 | 3 | 4 | 3.2 |
| convert (the old save's reader, leaves with it) | 4 | 1 | 2 | 2 | 5 | 5 | 2 | 3 | 1 | 2.8 |
| data (tables) | - | - | - | - | 1 | 5 | - | - | 1 | 2.3 |
| **all code** | 4 | 2 | 3 | 1 | 5 | 5 | 1 | 4 | 3 | **3.1** |

`input`, `sound` and `lvgl` (25 functions between them) score 5 on what applies and are left out.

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

Not given a job: `convert` (it leaves with the old saves; held at its floors), `main` (arch-review-1's main job C1 is the fix), `store`'s long loaders (the binary packs replaced their JSON twins; what is left goes with them).

## What I did not read

- `docs/architecture.md`: the brief names it; it does not exist.
- The book and SIG's criteria document were not open today (no copy on the machine); section 1 says which numbers that touches.
- The test suite, the replays and `tools/check-all.sh` were not run: this job changes no code. Coverage is therefore not measured.
- No code was read for quality; this page measures, arch-review-2b reads. The three tickets' right files were found from `git log` and a look at the files involved, not by making the changes.
- `tools/` and `parity/` are not measured (the measures are of `src/`).
- Main moved while this was written; every number is at `ba95de1`.
