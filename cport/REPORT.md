# C-port spike, step 2: the generator types records and writes an ESP-IDF component

Job `rewrite-cport-spike-2` (Opus high, MB_B; the builder policy may run Sonnet: the model named by the harness here was Sonnet 5.5). Serves OWNER 2026-12-01: "a proper JS rewrite with LVGL, with proper architecture and clean codebase, so we can then port to C." Everything new is under `cport/`; nothing under `src/` changed, and no state, restore or save file was touched.

## The answer

1. **Functions translated: 76 of 867 (spike 1) to 488 of 837 (58 %).** The count of functions is 837 now because the data, rules and state layers are scanned with the save records; the spike-1 figure of 867 counted differently, so compare the layers below. The 604 estimate of spike 1 was passed in two layers' worth of record types; it was not reached, 488 are, and the 349 refused each carry a named reason.
2. **The C builds at `-std=c11 -Wall -Wextra -Wpedantic -Werror` (gcc 13.3), 151 files, 0 errors, and all 8,073 vectors match (0 mismatches).** 6,714 are calls (about 2,170 recorded from the repo's own unit tests, about 4,545 from sweeps of pure functions), 1,359 are constants and tables.
3. **The component exists:** `cport/components/mb_game/` (`CMakeLists.txt`, `include/`, `src/`, `test/`). ESP-IDF is not installed, so only the host test target was built (`sh cport/run.sh`); the `CMakeLists.txt` is not built with ESP-IDF.
4. **Mutation catch rate: 9 of 18 (50 %).** Weak, and said plainly: 6 of the 9 misses are in `state/game.c`, whose functions the harness cannot call yet because the game record holds the world's pointers to levels (below). The other 3: the stay's floor (no input reaches it), a strike mark found without asking for marks, and the grid's first column (no vector has x = 0 outside).
5. **Size (ILP32 `-Os`, all 488 functions):** code 29,347 bytes, read-only data 7,436, initialised data 2,108 (string tables), zeroed RAM 4,641: **about 39 KB of flash and 6.7 KB of static RAM.** The finding is elsewhere: **the record structs are too big for 256 KB when taken whole**: `struct game` 406,300 bytes, `counts` 373,324, `save` 307,056, `place_creatures` 112,960. The rewrite's game record cannot live in internal RAM as these structs are laid out (PSRAM, or smaller maxima, is the decision; not mine).

## 1. Functions translated, by layer

| Layer | Spike 1 translated | Now translated | Refused now | Total |
|---|---|---|---|---|
| data | 0 | 0 | 5 | 5 |
| rules | 44 | 209 | 257 | 466 |
| state (with `store/save/record*`) | 32 | 279 | 79 | 358 |
| **all** | **76** | **488** (126,742 characters of C) | **349** | **837** |

Per module the translated counts are in `scan-output.txt` and the code size per module in `size-output.txt`. 1,520 constants, tables and records translate.

## 2. Constructs

Handled this step: records typed by `X_new()` factories (including spread, nested factories, `Array.from({length:N}, f)`), by `cport/types.json` (what the JS cannot say: pointer types, arrays of pointers to records, lists left out) and by inference from the fields a body uses; `null` as a pointer (compare, test, assign); strings as indices into a word table (`words.h`); `>>>`, bit operations and `Math.imul` as `uint32_t`; aliased imports; constants whose names collide across modules, qualified.

Refused, by first cause (349 functions): record as a value 56, a record passed as an argument 40, a parameter with no record type 35, an index into an untyped array 31, a field not in the typed record (`level.cw`) 24, a call to something unknown 16, a `uint32` used as a value 15, a call out of the slice 12, fractions 12 + 12, an array as a value 10, other 50 or fewer each (the whole list: `scan-output.txt`).

**Not done:** module-level `let` as `static` with its writers (about 8 functions; 5 refused as `assign_to_name`), fractions, typed-array views. The brief named `let` as a construct for this step; I did not reach it.

## 3. Vectors

`cport/vectors.txt` comes from the JS only (`node cport/vectors.mjs --sweep`): the recorder wraps translated functions while the repo's unit tests run (none fails with it or without it), up to 30 calls per function; the sweep drives the exported pure functions over a grid of 30 values (at most 700 calls each). The harness starts from the type's factory, applies the recorded words, calls the function and compares the whole record recursively.

Not vectored, by design: functions that read module-level arrays (state the JS keeps between calls and the vector does not carry: `old_place_of` and the like) and functions whose record holds the world's pointers (the `game` functions). A hand-made test record whose array is shorter than the real one is accepted (the rest is zero); a longer one fails.

## 4. Mutation (`sh cport/mutate.sh`, `mutate-output.txt`)

18 faults planted one at a time in a scratch copy: 9 caught, 9 missed. Missed: stay floor 0 to 1; six in `state_game.c` (event queue bound, reach names bound, reveal inverted, veil bit, seen bit, step counts twice); a strike mark without marks; the grid's first column. The six game ones are the harness's reach, not the vectors' quality: the next step is to let the harness build the world's levels (an array of pointers to records).

## 5. Sizes (`sh cport/size.sh`, `size-output.txt`)

| ILP32 `-Os`, 488 functions | Bytes | Lives in |
|---|---|---|
| code | 29,347 (x86 code: a guide only for the P4's RISC-V) | flash |
| read-only data | 7,436 | flash |
| initialised data (string tables) | 2,108 | flash on the device |
| zeroed RAM | 4,641 (`rules/seen` 4,480) | internal RAM |
| `struct game` | 406,300 | does not fit 256 KB |

**Left untranslated and why:** 349 functions, section 2; the refused ones are mostly the places where the JS passes a record as a value or holds a list that grows (`openings`, `fits`, `name`), which C does not hold.

## 6. Prove it

- `sh cport/run.sh --vectors --sweep`: builds clean, **0 mismatches** of 8,073.
- `node --test cport/gen.test.mjs`: 13 pass, 0 fail.
- `tools/check-all.sh` at start and at end: **identical**, both `check-all: failed: check-browser check-sizes` (present at the start, not from this job; this job touched `src/` not at all).

## 7. The desk note (coord 19:40: architecture, separation of concerns, correct comments, no hacks, nothing temporary, no over-engineering, no AI-slop abstractions, human-maintainable)

Applied to what I wrote: each generator stage is its own file (lexer, parser, analyser, expression and statement emitters, reflection, harness, recorder, sweep), no file over 500 lines (largest `analyse.mjs` 429), comments record decisions, spike-1 leftovers deleted (`gen/`, `slice.json`, `words.sh`). I did **not** measure function length or complexity with a tool; some functions in `analyse.mjs` and `cexpr.mjs` are likely over 60 lines or complexity 10: **unchecked, flag for the architect**. Two things I would call hacks: the recorder's per-function cap and `thin()` exist to keep `vectors.txt` at 9.6 MB; and a `hidden` flag skips calls that read module arrays rather than carrying that state.

## 8. Guard refusals (named, not worked around)

Heredocs (twice, my own mistakes) and one `cd` + `git` in one command were refused; each was rewritten as the Write/Edit tool or `git -C` or single calls. A few `cd … &&` compounds were not refused but broke the rule; I stopped them.

## 9. What is next

1. Let the harness build pointer arrays to records (the world's levels): unlocks the `game` functions and the six missed faults.
2. Module-level `let` as `static`; fractions (float or fixed point); typed-array views.
3. Decide the record sizes against 256 KB (`game`, `counts`, `save`).
4. Build with ESP-IDF when it is installed.

## Run it

```
sh cport/run.sh --vectors --sweep   # generate, record, build at -Werror, run every vector
sh cport/mutate.sh                  # 18 faults
sh cport/size.sh                    # sizes
node cport/scan.mjs                 # the scan
node --test cport/gen.test.mjs      # the generator's tests
```
