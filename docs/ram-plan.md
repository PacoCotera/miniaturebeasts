# RAM: what the game holds, and the cuts to 512 KB

Architect's note, 2026-12-02, at main `917b270`, measured on a clean checkout. The budget is the plan's (`docs/rewrite-plan-2.md` part b): 512 KB of RAM until a board is named. Review 2 item 5 asked for this page. Nothing here is built.

## In short

1. **The script's figure is too low.** `tools/budget.mjs` prints 688 KB. It counts only the fixed arrays it can reach from five records; what it cannot reach is larger than what it counts.
2. **Counted by hand, the game holds about 1,590 KB of fixed arrays**, before LVGL's own heap (256 KB as set) and before the places it keeps for the session.
3. **The cuts below bring it to about 430 KB**, LVGL included. Three of them are most of it: four spare view-sized pictures (958 KB), every place's facts in RAM (207 KB), the veil's four grids (135 KB).
4. **The first two jobs:** make the script count everything, so each later cut is measured (`rewrite-ram-count-1`); then all places' facts in the save and nine places in RAM (`rewrite-ram-places-1`).
5. **The plan's own two choices nearly fill the budget:** the view picture (239 KB) and a fixed LVGL heap of 256 KB are 495 KB. The heap has to be set from a measurement, not from the spike's ceiling.

## What was measured

| What | Bytes | Counted by the script |
| --- | --- | --- |
| The view picture (450 x 532, one byte a pixel) | 239,400 | yes |
| The crossing's slide: two more view-sized pictures (`render/panview.mjs:10-11`) | 478,800 | no |
| Look around: two more view-sized pictures (`render/peek.mjs:21-22`) | 478,800 | no |
| Every place's facts: 321 records of 644 bytes (`state/game.mjs` `place`) | 206,724 | yes |
| The veil: four grids of eighths of a tile, 33,792 each, and the far mask (`render/veil.mjs:30-31`) | 137,280 | yes |
| One level (the walk grid 6.7 KB, the creatures' part 7.0 KB, the fits 1.3 KB, three masks) | 17,854 a place | only the 4 the test set loads (71 KB) |
| The creatures' walking-distance fields: up to 40 a level, 1,344 bytes each (`rules/creatures.mjs:132`) | up to 53,760 a level | no |
| 320 cameras of 64 bytes (`main`) | 20,480 | yes |
| The drawing lists of one place (`render/world.mjs`) | 16,384 | yes |
| The rest of the game record (dock, her, bay, night, hold, weather, book, the map's two masks) | 12,160 | yes |
| Scratch arrays of the rules and the drawing (`rules/seen`, `sites`, `haunts`, `dock-return`, `render/peek` far, `fx`) | about 22,000 | no |
| The save's record, made whole each time a save is written | 241,165 | no |
| LVGL's heap (`spike/lv_conf.h:19`) | 262,144 fixed | no (the binding can report its peak: `plat_mem_max`) |
| Places kept for the session: the page keeps every level and place it fetched | no limit (320 levels would be 5.7 MB) | no |

Fixed arrays, without LVGL and the save's record, with one level: 1,629,882 bytes, about 1,590 KB. With LVGL's heap as set: about 1,850 KB.

## The cuts, in order

| # | Cut | From | To | Buys | Size |
| --- | --- | --- | --- | --- | --- |
| 0 | The script counts everything: each module's fixed arrays, the levels held, the save's record, LVGL's measured peak; a ratchet line in `tools/check-all.sh` | 688 KB printed | the true figure | Nothing, and every cut after it is measured | S |
| 1 | All places' facts in the save; in RAM the place he is in and its eight neighbours | 206,724 | 9 x 644 = 5,796 | 201 KB today; and each fact a later job adds to a place (stones, cups, fruit, tufts) costs nine records, not 321. It also ends parity 1's F1 for good | M to L |
| 2 | The cameras: one a place held, not one a cell | 20,480 | 576 | 20 KB | with 1 |
| 3 | No spare view pictures: the slide draws both places straight into the view (each clipped to its side), look around draws each place's cut into the view a band at a time | 957,600 | 0, or one band of 48 rows (21,600) | 936 to 958 KB | M, two jobs (`render/panview`, `render/peek`) |
| 4 | The veil's grids only for what the view shows (the view is 75 x 89 eighths) | 135,168 | 4 x 6,675 = 26,700 | 108 KB | M |
| 5 | One whole level; a neighbour keeps only what a step, a Call and the edge ask of it (its edge rows, the veil's mask as bits, its set pieces): about 1 KB. The distance fields capped at what one part of day uses | 17,854 a place, no limit | 17,854 + 8 x about 1,000, fields 8 x 1,344 | Bounded at about 37 KB where today it grows with the walk | M |
| 6 | LVGL's heap set from the peak measured over a played run through every screen, with half again as room | 262,144 | to be measured; the spike's screen peaked at 6.5 KB, so 64 KB is the guess | about 198 KB | S |
| 7 | The save is written a place at a time from the record the store keeps; no whole record is made per save | 241,165 for a moment | one place's part | 241 KB of peak | with 1 |

## Where that lands

| | KB |
| --- | --- |
| The view picture | 234 |
| Nine places' facts (at about 1.2 KB each once stones, cups and fruit are in) | 11 |
| The veil's grids for the view, and its far mask | 28 |
| One level, eight neighbours' parts, the fields | 37 |
| The drawing lists, one camera a place held | 17 |
| The rest of the game record, the weather | 13 |
| Scratch arrays | 22 |
| LVGL's heap (guess, cut 6 measures it) | 64 |
| **Total** | **about 426** |

That leaves about 85 KB under 512 KB. The view picture is then more than half of what is held; the plan chose it (one byte a pixel, drawn whole), and nothing here asks to change it.

## Cut 1, as it is to be built (`rewrite-ram-places-1`)

- **The record.** `g.place` becomes ten records: nine held and "no place". A small table says which realm cell each held record is of. `game_place(g, cell)` answers the held record of that cell, or "no place" for a cell not held; a write to a cell not held is refused and counted, never silently lost.
- **The window.** The nine are the cell he is in and its eight neighbours (fewer at the map's edge). A step moves him at most one cell, so the place he steps into is always held already. After the press `main` moves the window: the records leaving it are written to the save's record, the ones entering are read from it. No rule and no state function reads a file: the store is asked by `main`, as today.
- **The save's record is the flash image.** It already keeps a place's part at its realm cell (format 2 on). In the browser it stays whole in memory; on the device it is flash, read and written a place at a time.
- **What reads a far place today, and what it reads instead:**
  - The night's line counts the bushes that bear again in every place stamped today (`rules/turn.mjs` `turn_borne`): one counter in the game record, raised by a pick and cleared by the turn.
  - The check button's lead looks for something left to take in other places of the reach (`rules/idle-lead.mjs`): one byte a cell, written when he leaves a place.
  - A Loika fed today in another place closes at her bed, a returned pod is buried in its cell, a place is turned when he comes back: each already waits for his arrival, or is made to (a stamp or a short list, taken up by the arrival).
  - The warm stones are chosen over the whole reach (`rewrite-stones-1`): from the seed's baked list of stones and one bit a stone, not from the places' records.
- **Done means:** the script's place figure is nine records; the 83 save replays, the tracked replays and the played tests are as before; a save written, read and written again is the same bytes; a walk across twenty places and back finds every place as it was left.

## Not decided here

- Whether the view picture may live in the board's extra memory (PSRAM), which would free half the budget. It waits for the board (the plan's owner question 1).
- Place format 2 (Review 1 item 13): the places as read are counted as flash here; today they are JSON turned into lists, which no device reads. It is a job for the C port's start, not for the 512 KB.
