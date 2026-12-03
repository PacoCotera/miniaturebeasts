# Stills: the reference and the rewrite, side by side from the same save

One driver, `parity/pair.mjs`, makes every still the screens reviews look at. For each still it writes one picture: the reference (f901589) on the left, the rewrite on the right, 450 x 600 at 2x, a thin label on each. Both sides start from the same save and take the same presses, so the two show the same land, the same place and the same names, and a difference in the picture is a difference between the games.

## Taking stills

    bash parity/ref-unpack.sh                                    # once: the reference into .scratch/refx
    bash tools/worktree-ready.sh <this worktree>                 # once, in a worktree: links .scratch and baked/land
    node parity/pair.mjs parity/stills/screens-3.mjs <out folder> [scene id prefix]
    bash parity/stills/run-all.sh <out folder>                   # every scenario file of this folder

`PW_DIR` names Playwright's folder (default `~/pw156`), `REF_TREE` the unpacked reference. One browser runs at a time; read `uptime` first and leave it alone while another job's browser runs and the load is over 20.

Each still is `<scene id>-<shot>.png`. Each run also writes `verdicts-<scenario file>.tsv`, one line per still: its name, `pair ok` or `pair DIFFERENT: ...`, and the pixels of the 450 x 600 canvas that differ by more than 8 in a colour channel (the reference's colours sit 1 to 4 units off the rewrite's on most pixels: a difference to list, not counted here).

## A scenario file

`parity/stills/*.mjs` each export a list of scenes. A scene is:

    { id: 'her-page', save: FIRST_PLACE, keys: [...menu_to('her'), 'confirm', 'shot:her-page'] }

- `id`: the scene's name; the prefix of its pictures.
- `save`: where both sides start.
  - Left out: a fresh page on both sides (the reference's `?seed=1`; the rewrite with its random pinned to the same first seed). Use this for the set-out screens, which only a fresh page shows.
  - `{ seed, keys }`: a fresh reference game that takes `keys`, then saved. The reference opens that save as it is; the rewrite opens the same bytes through the converter (`src/convert/`) with its Open save. Scenes that name the same `save` share one. `FIRST_PLACE` in `lib.mjs` (set out, gone in, on seed 1) is the usual one.
  - A path: a save file of the reference's, for example one of the bug reports' saves. It is only read.
- `keys`: the presses both sides take, in order:
  - `up down left right confirm back call`: a press (the reference through its own `act`, the rewrite as a keyboard key);
  - `wait:<ms>`; `until:<js>`: wait for a condition in the page (up to a minute) and a moment after;
  - `eval:<js>`: run code in the page;
  - `shot:<name>`: take the still;
  - any step with `ref:` or `rw:` in front runs on that side only. Use it where the games differ on purpose: the reference builds its expedition behind "The Probe is reading the land" and needs an `until:`; the place menu has different rows (`menu_to` in `lib.mjs` counts them).

The rewrite's page is read through `window.__mbw` (`src/main-test.mjs`), the reference's through `window.__mb`. The driver adds no code under `src/`.

## How a pair is checked

At each `shot` the driver reads both states (`parity/pair-state.mjs`) and compares:

- the place (cell) and the tile he stands on, when both are on foot;
- the names of the Loikas met. The rewrite's page holds a name as a number; the driver makes the names the rewrite's own rule (`src/rules/loika-names.mjs`) gives its met list, and compares them with the reference's `S.named`. This needs a list of the seed's Loikas: `parity/fixtures/loika-ids-s1.json` holds seed 1's, so for another seed the names are not compared and the line says so.

The line printed is `pair ok`, or `pair DIFFERENT: place 196 vs 29`, or `name differs: the reference's X, the rewrite's Y (Loika 94)`. The verdict is written on the picture's labels, red when different. A pair that is different is not comparable: the pictures show two games, not one.

A pair that is `pair ok` is the same game; what the two pictures differ in is what the review lists. If the rewrite will not open the save, the pair says so and has no rewrite picture.

## Limits worth knowing

- `pair ok` is about the state the two pages report, not the pixels. Look at every picture.
- The rewrite has no set-out "Start here" screen: its first ✓ shows the reach view. Fresh scenes press once more on the reference's side only.
- The Station's own page and the page's Options, dock and phone-sized sheets are not pairs of the Companion's canvas; they are not taken here.
