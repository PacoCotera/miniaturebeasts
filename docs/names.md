# Names: one word for one thing

Owner, 12-03 (decisions.md): "one letter names is not human maintainable". A parameter or a local is a word a maintainer reads without decoding it. This page is the glossary: the same thing has the same name in every layer, so a reader who learned `game` in `render/` meets it again in `rules/` and `land/`. Each layer's rename job extends the table with its own names (the layer's column says where the name was used).

## The rule

- A name is the word for the thing: where the reference (`index.html`, commit f901589) names it and the function copies the reference's function, the reference's word; where the reference uses one letter too, the codebase's own word from `data/` and `architecture.md`.
- One letter stays only as `x`, `y` (a tile's or a pixel's coordinates), `i`, `j`, `k` (a loop counter) and `_` (an unused slot). `tools/check-sizes.mjs` counts every other one-letter name (`tools/check-sizes-names.mjs`) in `src/` and in `tools/`, each folder with its own floor in `tools/sizes-floor.json`, and the sum only goes down. The floor is kept per layer (the folder of `src/`, `tools`), so a layer at 0 stays at 0; one-letter keys of object literals and one-letter exports are counted per layer too (`x y w h r` pass in a literal that has both `x` and `y`).
- Not `data`, `info`, `tmp`, `obj`, `val`, `thing`, `item`, unless the thing is exactly that.
- A name for a number says what it counts or measures (`count`, `width`, `radius`, `elapsed`), not that it is a number.

## How a rename is made

`tools/rename-locals.mjs` renames a binding with its uses and proves the file is the same code. `--list <file>` prints the functions and their one-letter bindings; a map `{ "<file>": { "<function>": { "<old>": "<new>" } } }` renames them. The script refuses a name that is already declared in the scope, that would capture a use of another binding or shadow a global or an import, and writes a file only when its tokens, with every binding replaced by the number of its declaration, are identical before and after (`renamed only`). The comments that name a renamed binding are listed and corrected by hand in the same commit. The script's header says what it reads and what it does not.

## The table

| Old | New | What it is | Where |
| --- | --- | --- | --- |
| `g` | `game` | the game record (`state/game.mjs`) | render |
| `w` (a record) | `world` | the record one place is drawn from (`render/world.mjs`: props and crowns as lists) | render |
| `w` (a number) | `width` | a width in pixels or tiles | render |
| `h` | `height` | a height | render |
| `L` | `light` | the day's light record (`render/light.mjs`) | render |
| `c` (a record) | `corner` | the top bar's corner map record (`render/cornermap.mjs`) | render |
| `c` (a number) | `colour` | a palette number | render |
| `c` (a tally) | `count` | how many of something | render |
| `r` (a radius) | `radius` | a circle's radius in pixels | render |
| `r` (a rectangle) | `rect` | a rectangle `{ x, y, w, h }` | render |
| `m` | `mask` | the veil's mask (`render/veil.mjs`) | render |
| `e` (an eighth) | `drawn` | the eighth of the veil being drawn | render |
| `e` (time) | `elapsed` | milliseconds since a start | render |
| `s` (a slide) | `slide` | the pawn's slide record (`render/pawnslide.mjs`) | render |
| `s` (a feature) | `feature_i` | the index of a stone, cup, mark, bush or slab in the level's feature list | render |
| `s` (a neighbour) | `neighbour` | the slot of a place next door in the held world | render |
| `p` (a piece) | `pieces` | the place's stones, marks and tufts (`game_here(game).piece`) | render |
| `p` (a pod) | `pod` | a pod's picture | render |
| `o` | `area`, `at`, `spot` | a clipped rectangle, an offset into a picture, a tag's spot: the word of the thing | render |
| `n` | `count`, `side`, `rank`, `run`, `kept` | the number of: the word says of what | render |
| `a`, `b` | `first`, `second` | the two arguments of an event, two indices or two numbers | render |
| `a` (a table) | `answer`, `rests` | the map's answer record (`render/mapanswer.mjs`), the camera's rests | render |
| `f` | `fruit` | the place's fruit record | render |
| `d` | `distance`, `depth`, `drift`, `decal`, `distances` | the word of the thing measured | render |
| `v` | `colour`, `value`, `state`, `moved`, `chunk_y`, `pixel_y` | the word of the thing | render |
| `g` | `game` | the game record (as in render) | ui |
| `c` (conditions) | `conditions` | the weather conditions record `{ lvl, dir, fog, fdir, wind }` (`rules/conditions.mjs`) | ui |
| `c` (index) | `colour_at`, `cell`, `column` | the offset of a palette entry, a dot's cell, a pixel column | ui |
| `b` (book) | `book` | the game's book rows (`game.book`) | ui |
| `b` (bay) | `bay` | the crates' bay record (`game.bay`) | ui |
| `s` (strike) | `strike` | the strike record that holds what going dark cost | ui |
| `s` (text) | `text`, `clean` | a string being cut or measured | ui |
| `s` (tag spot) | `spot` | the name tag's spot record | ui |
| `m` | `marked` | the entry marked in the Log | ui |
| `e` | `passed` | milliseconds since a start (the glossary's `elapsed`; `passed` where a function of that name is in scope) | ui |
| `n` | `count`, `cell`, `turn`, `number`, `pod_count`, `met_count`, `keep` | the number of: the word says of what | ui |
| `w`, `h` | `width`, `height` | a width or height in pixels | ui |
| `l` (arm) | `arm` | the length of a bracket's arm in pixels | ui |
