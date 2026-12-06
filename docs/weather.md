# Weather: what the reference does, and how the rewrite takes it (plan step 12, part 2)

Architect's note, 2026-12-02. The reference is the JS game at `f901589`; `index.html:<line>` below is `prototypes/exploration/index.html` of that commit (unpacked by `parity/ref-unpack.sh` to `.scratch/refx/`). Part 1 is built (rewrite-weather-1, on main at `a7b2d1e`): the band and the bank move and are saved. Part 2 landed the same day (`a6c6cb2`). The save replays are recorded twice: with the reference's weather switched off (`.scratch/parity12/`) and left on (`WEATHER=1`, `.scratch/parity12w/`). The parts table below was rewritten by rewrite-architect-4 the same day, when the briefs for parts 2 to 4 were written.

## In short

1. **Weather in the reference is two things on the expedition:** one storm band that crosses the map, and one fog bank that drifts. Everything else (rain, lightning, the Shield's plates, charged stones, what Loikas do in rain, the dark land) reads those two.
2. **The wind is not part of it:** it is built (`rules/wind.mjs`).
3. **It is taken in four parts.** Part 1 is the band and the bank as state, moved once an action, in the save. Parts 2 to 4 (the fog's effects, lightning and the Shield, the look) each read part 1's record and share no file with each other.
4. **One decision breaks a habit of the core:** the band's and the bank's positions are kept as doubles, not whole numbers (below).

**Since rewrite-storm-pace-1 (2026-12-05) the band's pace is no longer the reference's:** it moves per light, its clock counts light, the flash and strike rolls come on a beat of 8 light, and a band comes on about one expedition in two (docs/differences.md). The table below is the reference's own; the rows for "One action", "The flash" and "Covers, rain, peak, lull and level" read in light, not actions, for the rewrite.

## What the reference does

| Thing | Where | What |
| --- | --- | --- |
| The band at set-out | `index.html:1656` `stormAt`, `src/logic/storm.mjs` `stormFor`, `:1718-1721` | Every 'weather' expedition has one. Anchor: the cell the last expedition ended on (`S.ui.lastPos`), else the first start place. West edge `x` three columns upwind of the anchor's column (`col - 6` moving east when the column is 8 or more, else `col + 4` moving west), width 3, speed 0.25 columns an action, clock `t` 0. On expedition 1 it starts two columns further off |
| The bank at set-out | `:1713`, `:1719`, `:1724` | From `makeRng(hash(seed, 'exp', expN))`: on with a share of 0.45; then centre x `2.5 + int(11)`, y `3.5 + int(13)`, radius 2.4, drift dx and dy `(f() - .5) * .16` each, and the action it starts at, `14 + int(16)`. The draws are made in that order |
| One action | `:1743` `advance` | The band moves `0.2 * dir` when it covers the Probe's column, else `0.25 * dir`; `t` goes up one; past the map (`x > 17` or `x + w < -1`) it is gone. The bank, once started, moves by its drift, kept within 1 and the map's size less 1 |
| The flash | `:1759-1764` | While the band is on the map and not in a lull: one cell under it, column by `hash(seed, 'sm', n, actions)`, row by `'smy'`. One in four (`'chg'`) marks the cell for the world turn (`stormCells`); one in seven (`'lit'`) shows the cell on the map if it was not shown |
| Covers, rain, peak, lull, level | `:1634-1653` | Covers a column: `col + 1 > x && col < x + w`. Off: `abs(col + .5 - (x + w / 2))`. Lull: `t % 12 >= 9`. Rain: off under 1.5 and no lull. Peak: off under 0.65. Level at the Probe's column: 3 rain at the peak, 2 rain, 1 covered or the band's leading edge less than 4 columns away, else 0 |
| The trip's flag | `:1638` | Any action with the band over the Probe's column marks the trip (`tripStorm`); the Station reads it |
| In the bank | `:1660-1661`, `:3248` | Started (`actions >= at`) and the cell's centre nearer than the radius. Near: any cell of the 5 x 5 round the Probe is in it |
| The fog's effects | `:1671`, `:2497`, `:3208`, `:3366` | The map's sweep stops; sight in a place is 4 tiles; a Call reaches 4; dew cups fill |
| Lightning and the Shield | `:1746-1780`, `:1856-1892`, `:3367-3400`, `:3869` | A stray strike is rolled one action ahead at level 2 or 3 after a warned strike, and takes a plate if he still stands there in the open under rain; warned strikes land on a neighbouring cell (map) or a stone (place) and charge it; no plates left: the Probe goes dark |
| The world turn | `:4051-4060` | Each marked cell: its stones take charge with a share of 0.6, leaf cups fill, a fresh strike mark |
| Creatures | `:3610-3625`, `:3731` | In rain a Loika shakes or curls and may shed; some go to shelter |
| The look | `:640`, `:1535`, `:5397-5462`, `:5641`, `:5841`, `:6192-6202` | The place under the band takes the storm's light table (its edge worked out a column at a time), rain falls in screen space, bolts flash; the map dims the band's columns and draws the bank; the bottom line's conditions slot shows one to three bolts with the way the band moves, and the fog's mark |
| Said | `:3251-3258`, `:3363` | A wait says what the weather did ("the rain sets in", "the storm moves east", "the fog bank rolls in"); "The rain eases for a moment" |

## What a save holds of it

`exp.storm { x, dir, w, v, t }` or null, `exp.fog { x, y, r, dx, dy, at }` or null, `exp.hadStorm`, `exp.tripStorm`, `exp.stormCells`, `day.pend.storm`, `exp.actions`; for lightning `exp.shield`, `exp.smax`, `exp.stray`, `exp.mstrike`, `exp.passWarned`, `exp.hitAt`, `exp.dark`, `exp.darkRep`, `exp.live{}.strike`, `.struck`, `.rainOn`, `.stormShed`; `lastStorm` (the turn's line); `ui.lastPos` (the anchor). The converter drops all of these on purpose today (`src/convert/dropped.mjs:40-54`, `:110`, `:119`, `:143-144`, `:159-160`); two reasons written there are wrong (`exp.stray` is a strike, not a creature; `exp.mstrike` is a strike on the map, not a mark being read).

## What the rewrite has

- The band and the bank as one record, `g.weather` (`state/weather.mjs`), set at set-out and moved once an action (`rules/weather.mjs`), read only through `state/read-weather.mjs` (`weather_covers`, `weather_lull`, `weather_rain`, `weather_peak`, `weather_level`, `weather_bank_active`, `weather_in_bank`, `weather_bank_near`); the flash's marked cells as a byte a cell, spent in the turn (`rules/turn.mjs` `turn_marks_spent`); the trip's flag set.
- The Probe's plates exist as the dock's fields (`g.dock.exp_shield`, `exp_smax`); nothing takes one.
- One action count for the expedition, `g.acts`, raised in `day_spend` (`rules/day.mjs`), on the map too. Its name still says creatures (rewrite-acts-name-1).
- Since part 2 (`a6c6cb2`): one sight limit (`rules/sight.mjs` `sight_reaches`, `state/night.mjs` `sight_d2`) and one reach for the Call (`sight_call_reach`), both asking the bank; the map's sweep stops in it.
- Nothing else: the light, the words and the plates do not know the weather.
- The dice (`rules/dice.mjs`) is the reference's `hash`. The reference's `makeRng` (`prototypes/core/base/random.mjs`) is not ported.

## The decision on numbers: doubles for the band and the bank

The core keeps whole numbers wherever C would. Here C would not:

- **The reference's own values are doubles and a save holds them.** The band's `x` grows by 0.2 a crawl, which no double holds exactly; the saves carry values like "a whole number and a little".
- **Whole numbers would not give the same game.** In twentieths of a column the sum is exact where the reference's is a hair over or under, and the tests are strict (`col < x + w`). Five crawls from 3 give 4.000000000000001 in the reference and 4 in twentieths: the band covers one more column for one action, which changes its speed, and from there the two never meet again.
- **So:** `x` (band) and `x`, `y`, `dx`, `dy` (bank) are doubles in the game record and in the save, added in the reference's order. The same sums give the same bits in C (`double`, IEEE 754). The chip does doubles in software; it is two additions an action.
- **Everything else is whole:** `dir`, `w`, `t`, the bank's start action, the marks, the level. The constants 0.2, 0.25, 1.5, 0.65, 2.4 are named once in `data/weather.mjs`.
- **One risk kept:** the bank's distance test uses `Math.hypot`; C's `hypot` may differ in the last bit. Only a cell centre within one part in 10^15 of the radius would see it.

## The four parts

| Part | Brief | Makes | Files (new unless said) | Beside |
| --- | --- | --- | --- | --- |
| 1 | `rewrite-weather-1` | The band and the bank: the record, set-out, one action, the flash's marks and the lit cell, the trip's flag, the save and the converter, the replays with the weather left on | `data/weather.mjs`, `state/weather.mjs`, `state/read-weather.mjs`, `state/restore-weather.mjs`, `rules/weather.mjs`, `convert/convert_weather.mjs`; edits `rules/day.mjs`, `rules/expedition.mjs`, `rules/turn.mjs`, `rules/dock.mjs`, the save's record and codec, `parity/` | The fruit and the stone jobs (they share only the save's record and the recorder: keep both sides) |
| 2 | `rewrite-weather-fog-1` | Sight 4 in the bank, the Call's reach 4, the map's sweep shows only his cell; one sight query and one reach query for every caller | `state/read-sight.mjs`, `rules/sight.mjs`; edits `rules/feed.mjs`, `rules/her-screen.mjs`, `rules/call.mjs`, `rules/expedition.mjs`, `main-fx.mjs`, `rules/map.mjs`, the recorder (`FOG_HERE=1`) | Landed (`a6c6cb2`); its recordings with the bank laid over him are `.scratch/parity12g/` (`parity/run-fog-12.sh`) |
| 3a | `rewrite-weather-strikes-1` | Warned strikes on the map and in a place, the stray strike, a plate lost, the square of veil a strike lifts, the top bar's plates by count | `state/strike.mjs`, `state/read-strike.mjs`, `state/restore-strike.mjs`, `rules/strike.mjs`, `convert/convert_strike.mjs`; edits `rules/day.mjs`, `rules/map.mjs`, `rules/expedition.mjs`, `rules/press.mjs`, `rules/seen.mjs`, the level's shelter mask, the save, the recorder (`STORM_HERE=1`) | After rewrite-pieces-1 and rewrite-stones-1 (a strike lands on a stone and charges it). Never beside rewrite-creature-record-1 or rewrite-ram-places-1 |
| 3b | `rewrite-weather-dark-1` | The last plate lost: the Probe goes dark, the pods fall where he stands, what needs the Probe is refused in one table, the break's end card, the skull | `rules/dark.mjs`; edits `state/strike.mjs`, `rules/press.mjs`, `rules/end.mjs`, `data/end.mjs`, `ui/end.mjs`, the save, the recorder (`ONE_PLATE=1`) | After 3a. Never beside rewrite-creature-record-1 or rewrite-ram-places-1 |
| 4a | `rewrite-weather-look-1` | The storm's light on the land and its coming edge, rain, the fog's dark land and puffs, the map's band, bank and flash, the bottom line's bolts and fog mark; the strikes as drawn only if 3a has pushed | `assets/weather/` (the pictures, now sources of the pack; `parity/bake-weather-art.mjs` is gone), `store/weatherart.mjs`, `render/weather.mjs`; edits `render/world.mjs`, `render/light.mjs`, `render/map.mjs`, `ui/line.mjs` | After part 2's `state/read-sight.mjs` is on main. Shares `render/world.mjs` with rewrite-pieces-look-1 in other lines |
| 4b | `rewrite-weather-words-1` | What a wait says of the storm and the bank; "The rain eases for a moment" | `rules/wait-words.mjs`, `data/wait-words.mjs`; edits `rules/idle.mjs` (`idle_still`), one call in `rules/press.mjs` | Now; beside anything (no state, no save) |

Each brief that adds to the save takes the next free format number on main when it pushes its save item, as one commit.

Not in these parts, with the cause:
- **What Loikas do in rain or in the bank** (shake, curl, shed, shelter; her notice in fog): it needs her ease and her habits; only the sleep habit has a brief (rewrite-her-sleep-tell-1).
- **The signs** ("fog", "muffled", "shield", "bank", "dew"): the reference's once-only line with its Probe tile (`fxSign`, `S.found`). The rewrite has only the flag's. One job when the Probe's tiles screen is next touched.
- **The turn's line "A storm charged stones ..."** (`index.html:4121-4124`): the rewrite's turn says no lines yet (herd, bloom, young); it also needs the stones charged in the turn.
- **The map's wait** and its fog line: the rewrite's field menu has no Wait row.

## The stone family's weather reads (part 1 is on main: what each can take now)

| Job | Read | Can it now | How |
| --- | --- | --- | --- |
| rewrite-cups-tufts-1 | A cup fills when the world turns over a marked cell (`index.html:4059`) | Yes | `turn_storm` (`rules/turn-storm.mjs`) fills them as it visits each marked cell, before `turn_marks_spent` (`rules/turn.mjs`); a place not held keeps a bit in the far-place record (rewrite-far-place-1). No draw is made. A marked cell can be any cell of the map; the game holds a level only for places visited: say what is kept for a place not held |
| rewrite-cups-tufts-1 | A cup fills under the bank, three actions after it was emptied (`:3366`) | Yes | `weather_in_bank(g.weather, g.acts, g.cell)` and the cup's own 'emptied at' against `g.acts`. It is asked every action in a place: one call in the place's tick of `rules/press.mjs`, which rewrite-pieces-1's brief does not name (it names the turn's call): the cups job adds it |
| rewrite-stones-1 | A stone of a marked cell takes charge with a share of 0.6 (`:4056-4058`) | Built (rewrite-turn-stream-1: `rules/turn-storm.mjs`; the held places' stones take the charge, equal to the reference's on the 83 saves; the far places keep none, docs/differences.md). Was: the marks yes, equal draws no | The share is drawn from the turn's own stream, `makeRng(hash(seed, 'turn', t))` (`:4036`), after the roaming creatures' draws (`:4037-4050`), which the rewrite's turn does not make. Until the turn's stream is ported, `stones_turn` cannot draw the same stones: it waits, and says so |
| rewrite-marks-1 | A fresh strike mark in a marked cell (`freshStrike`, `:1380`, `:4062`) | Built (rewrite-turn-stream-1: the pick drawn on the stream, after the cell's stones; rewrite-bare-bit-1: the tile placed, a place not held keeps the draw until it is first held, docs/differences.md). Was: no | The same stream, after the stones' draws of the same cell |

The order the turn visits the marked cells is the day's kept cells first, then this expedition's in rising cell order (`turnPending`, `:3882`). The rewrite's marks are a byte a cell and keep no order: the job that ports the turn's stream keeps the first list too, or proves the order never shows. Built by `rewrite-turn-stream-1`: the weather record keeps the day's kept cells in their order (`wx_kept`, save format 11), written when an expedition ends by camp, and the turn visits them first. That job is `rewrite-turn-stream-1` (the realm's creatures roam between cells, then the storm's half of `stones_turn` and `marks_turn`); it starts after rewrite-stones-1 and rewrite-marks-1.

## How it is checked

- **The band alone, against the reference's own code:** `parity/check-weather.mjs` runs `stormFor` and the lines of `advance` beside `rules/weather.mjs` for every seed and start, over paths that sit under the band and leave it, and compares `x` bit for bit, `t`, the level and the flash's cell at every action.
- **The save replays with the weather left on:** the recorder takes `WEATHER=1` (the save's band and bank stay), records the band, the bank, the level, the marks and the trip's flag after each press, into `.scratch/parity12w/`. Until parts 2 to 4 and the stones land, other fields differ after a strike or in the bank; part 1 is judged on the weather's own fields up to the first press where the tile or the light differs.
- **The weather-off run stays as it is** (77 of 83 whole today): no job on the weather may lower it.
