# Land patches (build time)

The ground of "Your land" is eight fixed meadow patches, cut once from the game's own land and shipped as pictures in `station/ui/assets/land/` with a data file each. Nothing is made in the browser and no land file is read at run time. The land's seed (`station/station/src/land.mjs`) picks one.

```
node tools/land-patches/scan.mjs <dir> <seed>...          # fetch each seed's places into <dir>, count the ground classes of every two side-by-side places, list those with a path, rock, pond and shore
node tools/land-patches/render.mjs <dir> <seed>:<cell>... # draw each pair (the place of <cell> and the one east of it; a rock patch also `<seed>:<cell>:stone|arch|split[:ring|shadow]`, the landmark at its spot with a base) at 48 px a tile with the game's own drawer (render/placepic.mjs); writes r-<seed>-<cell>.rgb/.json
python3 tools/land-patches/patch.py <dir> <out> <seed>:<cell>... [--sheet file.png]   # resample once to 18.2857 px a tile, set on mist, write land-<seed>-<cell>.png (1024 x 512) and .json; the contact sheet
```

A patch with rock ground a fifth or more, or wood floor a fifteenth or more, is dressed by `dress.mjs` when `render.mjs` draws it:
lighter and darker rock, pieces of the world's picture set (pebbles, rocks, boulders, dry tufts, heather, shrubs, stumps, leaves,
trees) in clusters and singles, the bank and reeds the grass shore has laid on rock shore, ringed sand taken off. A patch listed
in `WATER_HOMES` (dress.mjs) gets the riverbank (`dress-water.mjs`): lily pads in a few groups on open water, reed-water clumps in
shallow water beside the shore, the reed shore denser than a meadow's; grass stays open. A meadow patch is drawn exactly as before
(the eight shipped come out byte for byte the same).

The ground class of a tile is read from the game's own place: the tile kind says reeds, deep water, a bank and what blocks, the ground picture's colour at the tile's centre says the rest (`classes.mjs`, `ground.mjs`): g grass, p path, r rock ground (stone a mibi can stand on), x blocked (boulder, trunk), w wall (cliff, cliff wall, face, lip, scree), e reeds, s shallow water, d deep water, h shore (a bank, or grass, path or rock touching water). The patches have no reeds and no deep water. The data file holds `tiles` ([48, 28]), `at` (where the patch's top left is in the 1024 x 512 picture), `tile` (px a tile) and `classes` (28 rows of 48 letters).

The rules a patch must pass (`rules.mjs`, counted by `scan.mjs` and by the land test): grass 4 tenths or more with a 6 x 6 square of open grass, no wall tile, boulders, trunks and fences under 3 in 100, grey ground under a fifth, path ground at most 12 in 100, at least 40 tiles of water, no straight run of water longer than a third of the patch (16 tiles along, 9 across). Over the eight at least two have a pond (`ponds_of`: a body of 20 tiles or more, 6 tenths of its box, not more than three times as long as wide). What a count cannot say (a pale second ground, stone that looks glued on) is judged by eye on the contact sheet. 7-26, 3-289 and 2-222 are kept by art and design's verdict, whatever the count says (7-26 and 2-222 run water straight across).

The eight: 7-26, 1-75, 3-289, 7-98, 2-222, 6-198, 2-266, 6-199 (seed-cell, the land `f901589-7`; the five after 2a's swap come from `scan.mjs`'s list of seeds 1, 2, 3, 4, 6 and 7). Places come from `https://miniaturebeasts.com/play/baked/` (`LAND_HOST` to change it). The pictures are not signed masters (they are not in `station/ui/assets/masters`).
