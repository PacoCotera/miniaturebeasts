# Decisions

One entry a decision, newest last: what, and why. Comments in the code say what a line does; the reason it is so lives here.

## Step 1b: walking one place (2026-12-01)

1. **The walk reads step 1a's baked grid and nothing else of the land.** `grid.tiles` (the page layout's tile kind), the walk table's `T_BLOCK` and `grid.rimSteps` are what the reference's `patchStepRun` asks of a plain explorer. The rule order is the reference's: edge (a rim line there first), range line, rim line, the tile. Why: the same bytes the reference reads make a difference between the two games a difference of rules, never of land.
2. **A plain place for the replays.** The reference is made plain before a replay is recorded: no creatures, no partner, no pods, and the place's finds (feats: bushes, cups, stones, strike marks) taken out of the layout (`parity/ref-plain.mjs`). Why: finds, pods and the partner are step 1c's and later; a replay that kept them would test rules this step does not have. Each of them comes back as its own replay when its step lands.
3. **A press across the place's edge is an edge refusal here.** The reference crosses into the next place on an open edge; that is step 3's. The recording puts the reference back on the tile it pressed from (same place) and records `edge`, so one replay can run on past the edge.
4. **The start tile and facing are given, not made.** The reference's arrival tile is its entry rule (`entryPoint`), which is step 3's; here they are two constants in `data/walk.mjs` that the replay's start must agree with (the played test checks it).
5. **The camera cuts.** Anchors and the margin rule are the reference's (`places/src/camera.mjs`, whole numbers); the half-screen slide between rests is the reference's reduced-motion path left out, a later step's.
6. **The world view is drawn from the tile set, in our own blitter** (`render/`): the ground at clock 0 with its decals, props and the pawn sorted by their feet, then the crowns dithered away in a disc round the pawn, as the reference's `renderView`. The reference's day light, veil, fog, storm and the fade past a place's edge are later steps'.
7. **The pawn and the 256-colour palette are baked by `parity/bake-art.mjs` into `baked/walk-art.json`.** The palette is the page's own rule: core colours 0 to 47 from the page, the tile set's from 48. The tile set's sprites use the core colours, which step 1a's tile-set file does not carry. The pawn is the art desk's signed file (`pawn-<view>-<frame>`), each colour put on that palette; 214 of its pixels have no exact colour on it and take the nearest (the reference draws full colour there).
8. **`platform/` takes the game's numbers as arguments** (the screen size, the key codes): it imports nothing of the game.
9. **The page's on-screen pad is the tap.** Four buttons below the 450 x 600 frame, as on the live play page; they give the same key codes as the keyboard.
