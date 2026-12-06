# Parity 1: the full-loop pass (rewrite-parity-1, plan step 12 part 1)

The rewrite (companion-lvgl main at `da46f18`) against the reference (the JS game, pinned commit `f901589`, unpacked by `parity/ref-unpack.sh`). Nothing was fixed: each difference below is a task for the lead. No value of any save is in this page or in the repo: the replays live under `.scratch/parity12/` (git-ignored); this page holds counts, field names, the game's own words and file:line.

## What was run

Every save starts a game on both sides (the reference loads it through its own `act()` path, the rewrite through `store/save` convert and `rules/resume`), then the same 150 presses (arrows, now and then a Call, now and then the check button ✓) go to both from that state, with the same random walk (rng seed 12). After every press the checker compares, field by field: the screen, the place, the tile, the facing, the reason of the step, the light spent, the nights, the veil's rows, the explored flag, the bushes, what he carries, the hold, the map cells shown and been in, the crossings and Calls, the pods lying in the place and carried, and the three lines of words (the check button's label, the bottom line's middle, the message box). The wild Loikas are stood where the reference has them before each press, as step 8's check does.

| Family | Saves | Run | Not run (and why) |
|---|---|---|---|
| The 53 bug-report saves of handover-pack-1 | 53 | 47 | 6 not on foot in a place when saved (2 on the setup screen, 1 menu, 2 the Case's cargo screen, 1 the Probe): the recorder walks a place |
| loop-playthrough-7 and -8 | 58 checkpoint saves (the saves each run wrote at its checkpoints A/B/C/D/E) | 33 | 25 not on foot (menu, sealed after the end, setup) |
| His 178, 180 and #182 | 3 | 3 | none |
| Total | 114 | 83 | 31 not on foot |

Notes on the three:
- **Bug reports.** All 47 on foot ran; 18 of them stand on land that needs more places than the rewrite's game holds (`PLACES_MAX` 32; the largest needs 103), so they were played on the first 32 places of their need (finding F1 below).
- **loop-playthrough-7/8.** Their `.cmd` files are key-press scripts for the play page (they start a new game through the setup screen, the Station and the dock), not core key lists. Those flows are the page-level replays of steps 9d/9e; here the saves the two runs wrote at their checkpoints were the start states of the same core replay as the other families. The scripted key lists themselves were **not** replayed (time-box; they need the page driver and a per-key comparison of the Station's part, which step 9e's players already do for the dock).
- **His saves (178, 180, 182): counts only.**
- **Seeds with no baked land.** Of the 114 saves, 25 stand on the three seeds the repo bakes (6, 20, 24). The rest were baked into `.scratch/seeds/` by `parity/bake-saves-scratch.mjs` (the same bakers as `tools/bake-save.mjs`, nothing written under `baked/`); rewrite-bake-all-1 runs beside this job and will bake them into the repo. No replay stopped at an unbaked place: the walk only crosses into places the set holds.
- **Check button.** ✓ is pressed only while the reference's label is the fruit's ("Pick up the fruit", "Veiled · Call to see", "Hands full") or empty. The idle acts ("Keep still", "Turn <way>", "Way back") and the acts of a stone, a strike mark, a beat and "Put down the fruit" are not pressed (the left-out presses are counted in the replay lines): their lead is a known gap (docs/differences.md) and on the first run a press on one cost the one light the other side's other word does not, which shifted every press after it (4 of 6 state-different replays of the first run did so from such a press). Their words are still compared at every press.
- **Weather** is off on both sides (step 12's second part).

## The numbers

"Equal on state" = every compared field except the three lines of words; "equal on state and words" = also the words.

| Family | Replays run | Replays equal on state | Replays equal on state and words | Presses compared | Presses equal on state | Presses equal on state and words |
|---|---|---|---|---|---|---|
| Bug reports | 47 | 27 | 0 | 7,097 | 5,309 | 857 |
| loop-playthrough-7/8 | 33 | 13 | 0 | 4,983 | 2,657 | 228 |
| His three | 3 | 2 | 0 | 453 | 357 | 47 |
| **All** | **83** | **42 (51%)** | **0** | **12,533** | **8,323 (66%)** | **1,132 (9%)** |

Of the 114 saves: 42 matched on state out of 83 that could run; 31 could not be run (not on foot).

Fields over all three families (presses where the field was equal out of 12,533 compared): the screen, the facing, what he carries, the hold and the Calls 100%; the nights 99.0%, the bushes 99.1%, the place 96.5%, the explored flag 96.5%, the cells been in 96.4%, the pods lying in the place 95.9%, the cells the map shows 95.5%, the crossings 94.4%, the reason of a step 94.0% (of 11,284); the veil rows 87.7%, the tile 86.3%, the light 84.9%, the pods carried 83.1%; the words: the check button's label 39.3% (4,927), the bottom line 31.1% (3,903), the message 87.5% (10,970). The tile, light and veil figures are low because one early difference carries on through the rest of a replay (a pod in the way, a tile moved at load): by first difference, 27 of 47 bug replays, 13 of 33 loop replays and 2 of 3 of his never differ.

What this says: **the walk itself is faithful** where the start state is: in 42 of 83 saves, 150 presses over crossings, Calls, bushes, veil and light are equal in every field. Every difference in the state is one of the six things below (D1 to D6); the words are almost all the known gaps of docs/differences.md (D7) plus one wrong word (D8).

## The differences, each a task

Size S = a word or a switch, M = a rule or a converter field, L = a rule with new baked data or a redesign. "Replays" = the replay lines of `.scratch/parity12/` named by family and number in the list of saves.

### State differences

**D1. The converter drops the pods the saves hold, so they are not on the ground or in the hand (M).** The reference puts a pod lying in the place (a Loika asleep in hers at night: "Take her up", "A pod is there", "Ash · asleep in her pod") and carries pods in the hold; the rewrite starts with none. At the start: pods on the ground differ in 8 of 33 loop replays and 2 of 47 bug replays (more appear later, bug 03 and 49, when a Loika lays hers), pods carried in 12 of 33 loop and 2 of 47 bug replays. A pod in the way also blocks the reference's step ("A pod is there") and not the rewrite's, so the tile and the light differ from the first press in loop 01, 06, 10, 43. Cause: `src/store/save/dropped.mjs:94` (`regions[].map.pods`, "step 6"), `:122` (`exp.cargo.pods`, "step 6"); the same table still lists `exp.cargo.samples` (step 4), `bay` and `trips` (step 7), `exp.live{}.tf` (fruit trees, step 4) as left out although the rules for pods, samples, crates and trips are built. Suggested job: the converter and `restore_load` take the pods (lying, carried), the hold's samples, the Bay's crates and the trips of a save (rewrite-step-9a, whose files these are, may already hold it: then this is its check). Replays (25): loop 01 06 09 10 15 22 23 28 34 35 39 40 42 43 50 51 52 53 54; bug 02 03 04 05 08 49.

**D2. A place's layout is fitted to the sides shut now; the rewrite's baked place is the fresh game's (L).** The reference lays a place with `layout7In(..., side => crossReason(...))` (`index.html:591`), so set pieces and bushes stand elsewhere when a side is shut (past the tier's range) than in a fresh game's place; the baker bakes with no side shut (`tools/bake-place.mjs:70-71`, `() => false`). Seen on his 180: the wood's bush stands on another tile, "fruit east" on the bottom line (the reference) against "nothing in sight to take"; later the step into the next place goes elsewhere. Confirmed in 3 replays: bug 50, loop 29 and his 180 (the step into the next place goes elsewhere, the bushes of the place differ); in bug 02, 21 and 41 a place differs after a crossing too, with D1 or D4 also in them, so these are not counted until those are fixed. Suggested job: bake each place for its shut-sides signature (at most 16 per place, by the reach of the save's tier) or port `layout7In`'s reachable-only placement; the architect decides which. Size L.

**D3. A saved tile the reference moves at load (S to M).** In 4 bug replays (17, 18, 19, 37; seed 64) the saved tile is on the place's edge toward a side that is shut now, and the reference's page starts him two tiles in; the rewrite keeps the saved tile. Everything after differs (the tile, the light, the place at the next crossing, the nights, the veil). Cause not found in the time: candidates are the page's boot (`index.html:8189-8200`, the `opened` corrections) and `entryPoint` (`:2490`). Suggested job: find the move (probe: `parity/probe-ref-12.mjs <save> <recording> 0 "S.exp.patch"`) and copy it into `rules/resume.mjs`.

**D4. The creatures of a place differ after a load (M).** The reference's place holds a Loika where the rewrite's holds none (bug 41, 45, 47: the step onto her tile is refused "Clover is there", the rewrite walks; bug 47's has `gone` set and state "approach") and the rewrite holds one where the reference has none (bug 21, 29, 40: the rewrite refuses, the reference steps). The creatures are made at a place's first entry after a load (DECISIONS step 8 item 7: a place keeps what the save's tokens name, others are made on first entry); the reference's draw and the rewrite's differ, and the `gone` and hidden flags are not carried. Cause: `src/store/save/convert_map.mjs` (`map_creatures`) and `rules/creatures` entry. Suggested job: parity of the creatures a place holds after a load, from the save's `exp.live{}.cr[]`, which the converter lists as dropped (state, timer, hide, face: step 5).

**D5. The veil's rows differ after a Call at an edge (S to M).** bug 01, 20, 43, 08: the tile and the light are equal and the veil rows differ from the press after a Call (the reference's message "The Call lifted the land next door · no finds"). Not found: candidates `callLift` / `liftRound` (`index.html:1457`) and `tellSeen` (`:1461`: a named Loika's tell lifts the veil on her tile and the line to it within ten tiles).

**D6. Tiles that need a rambler or a digger (S).** bug 29: "Loose scree · needs a rambler" (`index.html:2677`, also "Muddy water · needs a rambler", "Earth bank · needs a digger") where the rewrite says "Steep rock · no way over". Suggested job: the three bump lines and their gate.

**D7. The check button, the bottom line and the message: the known gaps (not new).** Counted over bug, loop and his: the check button's label is equal in 41% of presses, the bottom line in 31%, the message in 87%. The pairs, from the replay lines (reference => rewrite): "Put down the fruit" => nothing (393 in the bug replays alone); "Face the stone / Face the strike mark / Face the beat" => "Turn <way>", "Keep still" or "Way back" (the stone, strike mark and beat are not built); the lead of "Turn <way>" and "Way back: <way>" against "Keep still" (the rewrite's lead does not count the stones, cups, tufts and strike marks: docs/differences.md "The lead of Turn <way>"); "Bracken · a wild Loika" and its like on the bottom line (a wild Loika in sight, docs/differences.md); "a charged stone", "a warm stone", "a strike mark" in the bottom line and "N more to take" counts that include them (rock field and wood replays); "Press on a stone or tree" => nothing; "Read her prints" => nothing; "Take her up" => nothing. Each is a line of docs/differences.md or of the step 4 list (stones, dew cups, tufts, strike marks, beat), so the tasks are those steps'; this pass only measures them. Size: the stone family L (step 4 later parts), the Loika-in-sight word S.

**D8. A wrong word (S).** The wide-water line: the reference says "Water · no way across" for water in the place (`index.html` `WORDS.block.water`) and "Wide water · no way across" (`SHORE_TEXT`, `:2597`) only for a step off the edge into water; the rewrite said the second where the reference said the first in bug 37 (cascade of D3 in that replay, so it may not be a rule difference; confirm after D3). The same 137 and 332 line differences appear in bug 17 to 19 and 37 only.

### Not new, but seen

- **F1. Nineteen of the 53 bug saves need more places than `PLACES_MAX` (32)** (18 of the 47 that were played): their entered, been and reach cells number 46 to 103 (data: `parity/survey-saves.mjs`). They cannot be opened whole; the pass played them on the first 32 places of their need. rewrite-bake-all-1's on-demand fetch is the way out; the cap is `src/data/save-limits.mjs`.
- **F2. The first press.** The not-on-foot saves (31 of 114: setup, menu, sealed, the Case's cargo, the Probe) were not played; the screens they stand on are the page replays' of steps 9e to 11c.

### The reference's own bugs

None found in this set. Candidates that were looked at and are the reference's design, not bugs: the layout fitted to the shut sides (D2); the creatures the reference keeps with `gone` set (D4).

## Where the cause is a mistake of this pass, not of the rewrite

On the first run the walk pressed ✓ on every label and 4 of 6 state-different replays diverged from a ✓ "Keep still" costing a light the rewrite's "Turn <way>" does not (the lead gap of D7). The recorder now presses only the fruit's labels (above); `IDLE_ACTS=1` presses the idle acts too where the place holds nothing unbuilt.

## Re-running

```
bash parity/ref-unpack.sh                                   # the pinned reference, once
node parity/bake-saves-scratch.mjs <list of saves>          # land of seeds baked/seeds does not hold -> .scratch/seeds/
bash parity/run-all-12.sh <family> <list of saves> 150 12 4 # recordings and result lines -> .scratch/parity12/
node parity/report-12.mjs <family>                          # the numbers; states-12.mjs, summary-12.mjs, first-12.mjs, at-12.mjs for causes
```
`parity/probe-ref-12.mjs`, `probe-new-12.mjs`, `probe-cr-12.mjs`, `probe-fresh-12.mjs`, `probe-start-12.mjs`, `why-12.mjs` and `dropped-12.mjs` were the tools of the causes above; they print words and small differences, never a save's values.

## The page a played test reads (rewrite-review3-small-1)
`tools/stage-web.sh [name]` stages the page into `.scratch/web-stage-<name>` (the name is the first argument or the environment's `STAGE`; with none, `.scratch/web-stage` as before), and the Station beside it into `.scratch/station-stage-<name>`. `parity/play-7.mjs` reads the folder `STAGE` names, so two played tests started at once each stage and read their own: `STAGE=a tools/stage-web.sh; STAGE=a node parity/play-7.mjs <out>`. `tools/deploy.sh` takes the folder the script prints.
