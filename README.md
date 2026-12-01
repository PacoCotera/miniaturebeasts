# The Companion on LVGL

A clean rewrite of the Miniature Beasts Companion in JS on LVGL, written so it can be ported to C. The JS game stays live and is the reference; this is a separate repository and plays at its own URL.

- `docs/rewrite-plan-2.md`: the plan (what is kept, the module layout, the order of steps, how it is checked against the reference, where it lives, the open questions).
- `spike/`: LVGL 9.6.0 compiled to WebAssembly and driven from JS at 450 x 600, with the same screen in C for comparison. Start at `spike/README.md`.
- `vendor/lvgl/`: LVGL v9.6.0, unmodified (see its `PROVENANCE.md`).

How the work runs is set in the internal repo, `rewrite-ways.md`.
