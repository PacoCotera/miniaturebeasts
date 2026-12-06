# land: the land maker

This layer is the land maker of the reference game, ported to the rewrite's own JS.
It makes the realm, its regions, a place's terrain, decor, hold, bake and layout.
It is written C-shaped: records and fixed arrays, whole numbers where the reference has them, its doubles fenced in named files.
It is never on the device and never in the staged page; only the baker in tools/ imports it.
It may import `data/` and the one file `rules/dice.mjs`; no layer may import it.
Every module has a test of its own (a `*-k.mjs` file is a table of constants and needs none).
Each module has a checker in tools/land/ that runs the reference beside it and compares by bits.
The rule tables it is built against are copied at the pin into baked/land-rules/; no module here reads a file.
docs/land-maker-port.md holds the rules of the layer and the list of its jobs.
