# The Companion rewrite on LVGL: the plan

Architect's plan, 2026-12-01, for the lead to judge. Serves OWNER 2026-12-01 12:0x: "a proper JS rewrite with LVGL, with proper architecture and clean codebase, so we can then port to C"; "don't overwrite what we have ... play elsewhere, in another url"; "make it agile, don't bog it down with an innecesary CI pipeline before we even take a look at it".

Read for it: `rewrite-ways` (it wins where this differs), handover-pack-1 (ARCHITECTURE, COMMENTS-REVIEW, DECISIONS, STRUCTURE, the walkthrough, port-plan-3, next-project-ways-of-working), and the game repo read-only. "The reference" below is the JS game.

## In short

1. **The route works.** LVGL 9.6.0 runs from JS in the browser at 450 x 600, and the same screen written in C draws the same pixels (`spike/README.md`).
2. **The next job is a playable slice at its own URL:** walk one place, the Call, one find. No pipeline before the owner has looked.
3. **Then the loop grows in the order a player meets it,** each step a small job checked against the reference by replaying the same key presses.
4. **The game core is written in JS that reads like C** (records, fixed arrays, whole numbers), and every screen calls LVGL by its C names, so the later port is a translation, checked by the same replays and by framebuffer hashes.

## (a) What it keeps and what it drops

| Keeps from the reference | How |
| --- | --- |
| The rules of play, as the live game plays them and as the walkthrough says | Re-written module by module; where two recorded rulings disagree (DECISIONS K1 to K9) the later one is taken |
| The land | The game reads baked places and never makes one. The places were first baked by the reference's own baker, so the same seed is the same land by construction; since 2026-12-02 the maker is being ported into `src/land/`, proven equal to the reference, and it runs on the Station ('The Station makes, the Companion plays' below) |
| The dice (seeded hash, whole-number maths) | Ported first, checked on its recorded results |
| Content tables: tuning, the day's parts, kinds, palette, words | Moved to data files; words keyed by a code, as the editor wrote them, none new |
| The art | The same signed files, drawn 1:1, as 8-bit indexed pictures |
| The screen contract | 450 x 600, top bar 32, view 532, bottom line 36, 48 px tiles, one fixed palette of up to 256 colours |
| His saves | Read once through a converter (step 8); never written back in the old shape |
| The Station | Its code is in this repository as `station/` (moved from the reference's tag `js-final` on 2026-12-07, unchanged); Station steps land as changes to it. Its own gate row is in the architecture's "The Companion and the Station" |

| Drops | Why (ARCHITECTURE.md section) |
| --- | --- |
| The one-file page, its 170 test exports and test hooks | 3.1, 3.11 |
| The save as a dump of memory (screen, cursors, caches, logs in it) | 3.10 |
| Sentences as reasons, rules that draw, sound, save or set timers | 3.2, 3.6 |
| A second record for one thing (creature and token, pod copies, Shield and hold twice) | 3.4 |
| The walk grid rebuilt at play time and changed by play | 3.5 |
| "Is the place here yet" inside rules; art loaders and ready flags inside play | 3.7, 3.14 |
| Retired paths: land makers 1 to 5, 32 px tiles, stand-in art paths, unreachable code | 3.12, COMMENTS-REVIEW section 5 |
| Scaling at run time | The game never scales its pictures, and LVGL will not scale an indexed picture without a full copy (spike) |

## (b) The module layout

Layers as `rewrite-ways` names them. Imports go down this table only.

| Layer (folder) | Holds | May import | Shaped like C |
| --- | --- | --- | --- |
| `data/` | Constant tables and codes: tuning, kinds, the day, palette, asset and font ids, event and reason codes, words by code. Made from JSON files with schemas | nothing | yes |
| `state/` | The one game record, its schema with the writer of each field, the only functions that change it, read-only queries | data | yes |
| `rules/` | One module per behaviour: an action and the state in; changes made through `state/` and events out. Also the dice and whole-number maths | data, state | yes |
| `store/` | The save (schema, version, one migration per step), the reader of baked places, the asset list | data, state | yes |
| `lvgl/` | The thin screen API: `api.json` (the allowed LVGL calls), the binding, the generated constants | nothing | it is the C API |
| `render/` | The world view: our own indexed blitter into one 450 x 532 picture, camera, light tables, effects on the frame clock; the cover, the picture a menu's box is painted on | data, state (read), lvgl | yes |
| `ui/` | The LVGL screens: top bar, bottom line, message box, menus, cards, in named layers (the faces', the cover's words, the message box, the top). Holds the screen's own state (which screen, cursors) and looks words up by code | data, state (read), render, lvgl | yes |
| `input/` | Keys to a short list of actions; hold and repeat | data | yes |
| `sound/` | A table from event to sound, one player | data | later |
| `platform/` | Everything the browser gives: canvas, storage, timers, fetch, audio, key events, loading the WebAssembly module | nothing of the game | replaced per device |
| `main` | Boot, the frame loop, one press: input, then one rule, then its events to ui, render, sound, then one save | all | yes |

- **The core is `data`, `state`, `rules`, `store`:** no drawing, no clock, no DOM, no LVGL. Time is handed in. The same presses give the same state, so it runs in node for tests and replays.
- **The screen API is LVGL's own names.** `lv.label_set_text(label, text)` in JS is `lv_label_set_text(label, text)` in C: same arguments, same order. A screen file holds top-level functions, one module record and calls from `lvgl/api.json` only, so it is ported line by line. The spike did this for one screen and got equal pixels. A new LVGL call enters by adding one line to `api.json`, which the architect reviews.
- **The world view is not LVGL widgets.** `render/` writes palette numbers into one 8-bit picture (239,400 bytes) that LVGL shows under the top bar; night is a change of the 256-colour table. Measured in the browser: 0.24 ms for LVGL to draw it whole. The top bar, bottom line, menus and cards are LVGL objects. A box laid over a screen (the menu) is painted by `render/` on the cover, a second indexed picture the view's size with one see-through number, which lies over the screens' words and under the box's own; so its dither dims the words behind it and its box covers them, as the reference's one canvas does. The screen's layers (the faces', the cover's words, the message box, the top layer for the cards) are made once in `ui/screen.mjs`.
- **Input bypasses LVGL.** The device has keys, not touch: a key becomes an action, the rule answers, the screen redraws. Focus inside a menu is the screen's own small code, which ports with it. On the web page the on-screen keys are the page's, outside the 450 x 600 frame.
- **Assets and fonts are baked before play:** one asset pack of indexed pictures with a list (id, size, hash against the signed list), and the Companion's bitmap type as a 1-bit LVGL font. One "ready" gate in `main`; no rule can meet a missing picture or place.
- **C-shape rules** (rewrite-ways control 2) apply to every layer but `platform`: plain records with fixed fields, fixed-size arrays with a count, integer ids and codes, `(state, ...)` as arguments, no classes, no closures that hold state, no exceptions for flow, no dynamic keys, no library imports. Events are a fixed queue of small integer records.

**How the device's size and memory shape this.** From the pack: 450 x 600, 256 colours, the ESP32-P4 as target. **The board is the P4** (owner 2026-11-13: "esp32p4 it is"; 2026-12-02: "ESP32-P4 has 768KB RAM"). The 512 KB that stood here was the earlier ESP32-S3's budget (game repo `design/proposals/technical-architecture.md` 4.1), kept only until a board was named; it is retired. The P4 has two memories (`docs/ram-plan.md` has each figure with its source):

- **Internal memory, 768 KB.** The chip's L2 cache takes 128 KB of it; of the 640 KB left, the system, the stacks, the radio link, LVGL's draw buffer and 77 KB of headroom take the rest. **The game's budget is 256 KB**, for what every press and every frame touch. Today that is 156 KB.
- **PSRAM, 32 MB** in the chip's package on the shortlisted boards. The view picture, the other view-sized pictures, the veils, every place's facts, LVGL's heap and the panel's frame buffer sit there: about 3.5 MB, 11 % of it.

**Still missing:** which P4 board (the hardware desk's shortlist), its flash, the panel and its link, and the frame time on the chip. The choices below were made for the tighter budget and stay, because they keep the hot data small:

| Choice | Because |
| --- | --- |
| One byte a pixel everywhere in our code; 16-bit only at LVGL's output | A view is 239 KB, not 958 KB; a 48 px tile is 2.3 KB |
| Pictures drawn through LVGL's line decoder, no picture cache | No copy in RAM (measured: LVGL's heap peaks at 6.5 KB with the full-view picture) |
| LVGL with a fixed heap (256 KB as set; 176 KB from the measured peak, in PSRAM on the device), no theme, only the widgets used | The spike's screen uses 4.1 KB; the module is 260 KB |
| Fixed-size state: every list has a maximum in `data/` | The C record is fixed; a save is the record |
| Every place's facts held (321 records, PSRAM on the device), one level in play; places read whole before play | No place is made on the Companion: the Station makes it (owner 2026-11-13 21:3x) and the region arrives whole at the dock, so none is awaited in play either. The window of nine places (`rewrite-ram-places-1`) is dropped: it freed only PSRAM |
| Each build prints its own budget against the P4's two lines: the internal rows of 256 KB, the PSRAM rows of 32 MB (`tools/budget.mjs`) | The floor file keeps both the total and the internal sum; neither rises without a reason |

## The Station makes, the Companion plays

Added 2026-12-02 19:0x (rewrite-architect-8). OWNER 2026-12-02 18:4x: "weren't we going to move the map maker to the station? and upload ready made maps to the companion?" It rests on his rulings of 2026-11-13 21:3x ("so the caddy is storage and archival. the processing will happen at the station, like map generation and packaging it") and 2026-11-14 03:0x ("move to integers"; made regions are still stored at the Station). The whole of it, with every figure and its source, is the section of the same name in `docs/land-maker-port.md`; in short:

- **What changes:** where the land maker runs. It runs on the Station (a Raspberry Pi 4 with 1 GB, in Node), never on the P4; the dev machine's baker is the same code, run for the checks and for the rewrite's web page. Its memory, 150 to 223 MB as coded, is set against the Station's board, where it fits.
- **What does not change:** the maker itself (JS that reads like C, whole numbers where the reference has them, proven equal to the reference stage by stage: that proof is done for thirteen stages and stays), the game the Companion runs, and the Companion's budget.
- **The Companion's budget counts only what the Companion plays:** the places it holds, the rules, the state. 256 KB of internal memory, the rest PSRAM (`docs/ram-plan.md`). The maker is not in it.
- **The Companion holds the land in play:** one seed's region, 320 places, about 5.4 to 6.2 MB packed (an estimate; 2.9 MB deflated by the hardware desk's measure), in its flash. Not the 48 seeds.
- **How it arrives:** the Station makes and packs the region, hands it to the Caddy over the Caddy's Wi-Fi link, and the Companion fetches it over the dock's four pins when seated: about 20 s on the wire and about 80 s to write to flash for a packed region (the hardware desk's estimates; nothing has run on a board).
- **A place the Companion does not hold** it cannot make. The rules already say "This land is not on the Companion yet"; the land comes at the next dock.
- **The C port** is the Companion's game and its reader of places. The maker needs no C port: the Station runs Node.

## (c) The order of steps

Each row is one job unless it says otherwise. "Parity" means the replay check of part (d). Steps 1a to 1c are the slice; nothing is scripted as a pipeline before the owner has seen it.

| Step | After it you can | Modules | Done means |
| --- | --- | --- | --- |
| 0 | (this job) plan and spike | | The spike's hashes are equal |
| **1a** | Open the rewrite's URL and see the spike page there | `platform`, `tools/` (deploy; a tool that writes one baked place of his realm and its tiles from the reference) | The URL answers with its build stamp; the live game's files and config are byte-for-byte as before |
| **1b** | Walk one real place: the pawn moves a tile a press and stops where the reference stops | spike moved into `lvgl/` and `platform/`; `data`, `state`, `rules/walk`, `store/place`, `render`, `input`, `main` | 200 recorded presses in that place end on the same tile as the reference at every press; the view matches the reference's still by eye |
| **1c** | Make the Call and take one find; the top bar and bottom line say so | `rules/call`, `rules/finds`, `rules/seen`, `ui` (top bar, bottom line, message box) | Parity on the same replay with seen tiles and the hold added; the owner takes a look |
| 2 | Spend the day's light: six parts, dusk, night | `rules/day`, `ui` day strip | Parity on light and part of day |
| 3 | Set out from the map, cross a place's edge, come back | `rules/expedition`, `rules/map`, `render` map | Parity over 3 places; an edge costs 10 light |
| 4 | Fill the satchel: stacks, slabs and what lies under them | `rules/hold`, `rules/slabs`, `ui` Cargo | Parity on the hold and each pushed slab |
| 5 | Meet wild Loikas: they keep their haunts and move by the day | `rules/creatures`, `render` sprites | Parity on who is where at each part of day |
| 6 | Feed her, take her pod at night, see first light | `rules/feed`, `rules/night`, `rules/turn` | Parity through one night; the pod is one record that moves |
| 7 | End the expedition: the tally, the crate sealed into the Bay | `rules/end`, `ui` tally | Parity on the crate and the tally |
| 8 | Reload and carry on; open his 178, 180 and 182 saves | `store/save`, migrations, a converter from the old save | Each of the three saves converts, plays 50 presses in parity, reloads to the same state |
| 9 | Dock at the existing Station, hatch, pair, and set out again (Expedition 2) | `rules/dock` (messages each way), the page that frames both | The walkthrough's six lines played end to end on the rewrite's URL |
| 10 | See and hear it: bursts, counters, sounds, wild ones alive | `render` effects, `sound`, the event-to-effect table | Each event of the loop has its row; no rule calls a sound or an effect |
| 11 | Use the remaining screens: Probe, her page, the Log, cards, boot and failure screens | `ui` | Each screen beside the reference's still; whole-loop parity on every replay |
| 12 | (later, in this order) weather, the checks as scripts where review kept missing things, then the land maker (started 2026-12-02: `docs/land-maker-port.md`; it is the Station's) | | Decided when reached |

- Steps 2 to 7 follow the walkthrough and ARCHITECTURE 1.4. A rules job and its screen job can run side by side; they share no file.
- The layer map, size limits and C-shape rules are the architect's review until step 12. One local script that lists imports against the table can be written the first time review misses one.

## (d) How it is checked against the reference

1. **Same start.** A fresh game on the reference's playtest seeds; from step 8 also his 178, 180 and 182 saves and the 53 bug-report saves of the pack.
2. **Same presses.** A replay is a start and a list of keys. The first lists come from loop-playthrough-7 and -8 and from each bug report.
3. **Both games are driven by their buttons** in headless Chromium: the reference built from a pinned commit (unpacked from the game repo into scratch, never changed), and the rewrite's page.
4. **After each press both are reduced to one small record:** place and tile, light and turn, seen tiles, the hold, pods and where each is, creatures and where each is, and the reason code of a refusal. The reference's is read from the save it already writes after every action; the rewrite's from its state. The reference needs no change.
5. **A difference is a task,** or a line in the rewrite's list of wanted differences with its ruling (the K1 to K9 choices, things placed once and not per player, picture-only idle acts, real-clock growth). The daily number is replays that match out of all.
6. **Land cannot differ:** both read the same baked bytes.
7. **Rules modules also have unit tests in node** (state in, changes and events out), and one played test presses the real page.
8. **Pictures:** the world view is compared with the reference's still (same tiles, 1:1). LVGL screens are judged by eye beside the reference; their text will not be pixel-equal.
9. **The C port later runs the same replays** on the C core, and each C screen must give the framebuffer hash of its JS twin, as the spike shows.

## Where it lives and how it is played

- **Repo:** `companion-lvgl`, branch `main`. Its own repository; the game repo, its `main` and its releases are not touched. It has no remote yet (question 1).
- **URL: its own hostname, recommended,** through the same tunnel as the live site. A separate hostname is a separate browser store, so a rewrite save can never meet a live save. A path on the live hostname would share the store and would need a block in the game's own Caddyfile, which ships from the game's `main`.
- **How the live game is served today** (read-only look at `mbweb`, nothing changed): one Caddy on port 80 with one site; static files from `$MB_ROOT/current`, a link to the newest `sandbox-*` release that `deploy.sh` pulls from GitHub; that script also re-installs `/etc/caddy/Caddyfile` from each release. In front, a the tunnel run from a token, so its hostnames are set on Cloudflare's side, not in a file on the machine.
- **How the rewrite is served:** static files only. Its own folder outside `$MB_ROOT` (`/srv/companion-lvgl/releases/<commit>`, with a `current` link), its own small Caddy unit with its own config file on its own local port, and one more hostname on the tunnel pointing at that port. Nothing in `/etc/caddy/Caddyfile`, `$MB_ROOT` or the game's releases changes, and a game release cannot overwrite it.
- **The deploy step** (`tools/deploy.sh`, step 1a, run from dev): copy `web/` to `mbweb` under the commit's name, write `build.json`, switch `current`, keep the last five, then fetch `build.json` once from the public URL. Going back is pointing `current` at the release before.
- **How it is played:** the page shows the 450 x 600 frame scaled once to the phone, with the on-screen keys below it, like the live play page. From step 9 the same page frames the existing Station beside it.
- **Needed from the lead:** the hostname on the tunnel, and root on `mbweb` for the unit and the folder (question 2). Nothing was deployed by this job.

## (e) Risks and open questions, one list

**For the owner (one each, with a recommendation):**
1. **A board.** The chip is the P4 and the RAM budget is its own (part b: 256 KB of internal memory for the game, the rest in PSRAM). Which P4 board is the hardware desk's shortlist; none is on the bench, so flash, the panel's link and the frame time on the chip are still unknown.
2. **His saves.** Recommend: they must load (a converter, step 8), because the replays need them anyway.
3. **Left out of the first version:** caves, a second region, and anything on the Companion that runs on the real clock (a mibi's growing stays the Station's). Recommend: yes to all three.
4. **The land maker runs on the Station** (settled by his rulings of 2026-11-13 21:3x and 2026-11-14 03:0x, asked again 2026-12-02 18:4x). It is being ported (the lead's order of 2026-12-02; `docs/land-maker-port.md`). The Companion never makes land: it plays the places the Station uploads to it at the dock, one region at a time, not the 48 seeds. "Move to integers" (2026-11-14 03:0x) is done in part: the port keeps the reference's doubles where the reference still has them, so that it can be proven equal; when the rest moves to whole numbers is the one open decision (`runs/rewrite-architect-8/final.md`).

**For the lead:**
1. A private remote for the repo? Without one there is no copy off the dev machine and "push after every item" cannot be met.
2. The rewrite's hostname, and who adds it to the tunnel and the unit on `mbweb`. Public and unlisted like `/play`, or behind the admin login?
3. The slice as three jobs (1a beside 1b, then 1c), or one. Recommend three: 1a touches the web machine, 1b and 1c do not.
4. Which commit of the game is the reference: the pack's af25f24, or today's `main` (f901589fb, five commits later). Recommend today's `main`, re-pinned only by decision; every JS fix after the pin becomes a replay.
5. The standing rules ask each job for a draft PR with `hold`; rewrite-ways says builders commit straight to this repo's `main`. The slice briefs should say which holds.

**Risks, each with what we do:**
1. **The walk grid.** The reference builds it at play time from six inputs and moves things by who walks with him. The rewrite bakes one grid per place with the reference's own code for a plain player; where things then sit on other tiles, the tiles are listed. There is no design desk here, so the list goes to the lead.
2. **Reaching Expedition 2 needs the Station,** which reads and writes the old shared save. Step 9 exchanges messages at the dock and leaves the Station's code alone; it is the step most likely to need a second round.
3. **Screens will not look the same as the canvas ones** (text, spacing). Same glyphs through a baked 1-bit font; judged by eye. Baking the font needs `lv_font_conv` (PROPOSE TOOL: `lv_font_conv` 1.5.3, already used for the Station's fonts) or a script that writes the font table from the reference's glyph rows.
4. **The colour argument of the binding rests on how WebAssembly passes a small struct.** The hash check against native C catches a break at once.
5. **Frame cost is measured in a desktop browser only** (3.2 ms a frame at 60 frames a second, `rewrite-pawn-anim-2`). The view picture in PSRAM adds about half a megabyte a frame over the PSRAM bus, by the vendor's formula about a millisecond; by the datasheet's own benchmark figure one core of the chip is of the order of twenty times slower than the dev machine's (an estimate), so the frame's work, not the memory, is the likely limit (`docs/ram-plan.md`, "What PSRAM costs in speed"). A measure on a board decides between redrawing only what changed, a 33 ms refresh and the second core.
6. **The reference keeps moving** while both live. The pin and the rule "a JS fix is a new replay" keep the two from drifting unseen.
7. **Art sizes.** With no scaling, a picture needed at a size the sheets lack goes to the art desk; none is known yet.
8. **Unsigned pictures.** The rewrite ships the game's signed files; the asset list carries each hash so it can be checked against the signed list before a deploy.
9. **LVGL is 39 MB of vendored source** in the repo (the same pinned tree the game repo holds). Accepted; nothing is downloaded at build.
10. **The toolchain is on this machine only** (Emscripten 4.0.23 at `~/emsdk`). The built module is committed, so only a job that changes `api.json` or the C glue needs it.
