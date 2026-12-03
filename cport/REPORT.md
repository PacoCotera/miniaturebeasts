# C-port spike: data, rules and state compiled to C by a generator

Job `rewrite-cport-spike-1` (Sonnet high, MB_B). Serves OWNER 2026-12-01 12:0x: "a proper JS rewrite with LVGL, with proper architecture and clean codebase, so we can then port to C." A spike: it adds only `cport/` (and `runs/rewrite-cport-spike-1/final.md`); nothing under `src/` changed, the JS game (f901589) is untouched, and no save, restore or state file was touched.

## The answer in six lines

1. **The road is open.** A generator of about 1,300 lines (`cport/*.mjs`, no libraries) reads the JS of six modules and writes C that builds at `-std=c11 -Wall -Wextra -Wpedantic -Werror` with gcc 13.3 with no warnings, and all **2,417 vectors match** (2,347 recorded calls of the repo's own unit tests, 70 constants and tables).
2. **The style carries.** Across all 147 modules of `src/rules`, `src/state`, `src/data` (13,032 lines) the constructs the style forbids are nearly absent: 1 arrow function, 1 `for...of`, and none of: classes, template literals, `try`/`throw`, `typeof`, `?.`, `==`.
3. **What stops a full port today is one thing: types of records.** 76 of 867 functions translate whole as the generator is today; **604 of 867 (70 %)** would if every record type (`g`, `lv`, `pl = game_here(g)`) were known to it. The generator types only records made by an `X_new()` factory.
4. **The rest (263 functions) is a short list of named gaps**, each with a count (below): null as a pointer, strings in rules, `>>>`, fractions, module-level `let`, typed-array `.set` / `.subarray`, a hash with `Math.imul` and `Uint32Array`.
5. **Size:** the slice is 1,247 bytes of code and 946 bytes of read-only data (ILP32, `-Os`) and 3.6 KB of RAM (the `night` record 2,628 B, the ease view 920 B, the ease state 12 B): 1.4 % of the P4's 256 KB internal budget.
6. **The vectors are only as good as the JS unit tests**: 8 of 9 faults planted in the C were caught; the 9th (the stay's floor at 0) is a case no JS test makes. That is a finding for the JS tests, not for the port.

## 1. The slice

Six modules, 538 lines of JS (a record, tables and rules, all whole numbers):

| Module | What it is | Lines |
|---|---|---|
| `data/day` | the day's constants and the two tables `PART_LEN`, `PART_FROM` | 53 |
| `data/ease` | the carry table, the ease codes, the stay | 54 |
| `state/read-day` | `day_part`, a loop over a table | 9 |
| `state/night` | the night's record (`night_new`, 8 byte arrays of 320, 2 int16 arrays) and its 12 writers | 89 |
| `rules/day` | `day_to_next`, `day_level` (and the day's spend: refused, below) | 57 |
| `rules/ease` | the carry, the line of sight, hearing, the stay, the ease's step; a module record `ENV` and `NEXT` | 276 |

Of the 41 functions and factories in them, **28 are translated** (27 functions and the factory `night_new`) and 13 refused, each with its construct:

| Refused | Because |
|---|---|
| `ease_tick`, `ease_step`, `ease_stay_left`, `stay_tick`, `ease_gone_step` | they call `game_here(g)`, the accessor that returns the place's record (`state/game.mjs`, outside the slice) |
| `ease_env_fill` | `game_here(g).cr_n`: a member of a call's result |
| `env_marks`, `day_night_close`, `ease_part`, `step_heard`, `hears`, `bolt_key` | their parameter (`cw`, `g`, `x`) is a record whose type is not in the slice |
| `day_spend` | a default parameter `on_map = 0` (C has none), and it writes through `game_*` |

The first two groups are the same fact: the **game record `g` and the place record are not typed**. They are what the next step is (section 5).

## 2. What the generator reads and refuses

Files: `lex.mjs` (tokens), `parse.mjs` (the subset's grammar), `module.mjs` (a module's top level), `analyse.mjs` (what each name is), `cexpr.mjs` and `cstmt.mjs` (expressions and statements as C), `emit.mjs` and `reflect.mjs` (headers, sources, the harness tables). `node cport/gen.mjs` writes `cport/gen/`. A construct it cannot take is a **refusal with the construct's name and the line**, never a guess; a function that calls a refused one is refused too ("callee_refused").

**Reads:** `export const` numbers (macros), strings (macros), arrays of whole numbers (a `const` table in the smallest of int8/uint8/int16/uint16/int32) and of strings (`const char *const`), `new Uint8Array(n)` (and Int8/Uint16/Int16/Int32) as a fixed array, an object literal of numbers, typed arrays and one `null` as a record (a struct; a module-level one is a `static` struct), `X_new()` returning an object literal as a struct plus `void X_new(struct X *)`, functions of whole numbers, and `X_*` functions whose first parameter is the record `X` (by the repo's naming: that parameter becomes `struct X *`). Statements: `const`/`let` (several names in one), `if`/`else if`, `for`, `while`, `break`, `continue`, `return`, `=` and `+= -= *= %= &= |= ^= <<= >>=`, `++`/`--` (also inside an index: `buf[n++]`), `array.fill(v)` on a fixed array. Expressions: `+ - * % & | ^ << >>`, comparisons with `===`/`!==`, `!`, `?:`, `&&`/`||` in a test (and as a value between booleans), `Math.max/min/abs`, `Math.floor(a / b)` (as `cp_floordiv`: JS rounds down, C's `/` toward zero: the two differ for negatives), `(a / b) | 0` (C's `/`).

**Reads from outside the slice:** a number constant a slice module imports from another module (`PLACE_MAX_W`, `ID_MAX`, ...) is read from that module's **source** (never run) and written as a macro in `gen/pulled.h`. That is how the slice stays six modules.

**Needs a hint** (one, in `cport/slice.json`): the C type behind a record field that starts as `null` (`ENV.tiles` is a `const uint8_t *`): the JS does not say. That is the one thing the JS cannot give.

**Refuses** (with the construct named in the output): arrow and function expressions, classes, template literals, spread/rest, destructuring, `for...of`/`in`, `try`/`throw`, `switch`, `typeof`/`instanceof`/`in`, `?.`, `??`, `==`, `>>>`, `**`, fractional numbers, plain `/` of numbers, strings and `null` as a value inside a function, arrays and objects made inside a body, `new` of anything but the typed arrays, methods other than `fill` (`.slice`, `.map`, `.set`, ...), a default parameter, an assignment to a module-level `let`, a member or index on something it has not typed, a call to something not translated.

**Conventions the C needs that the JS does not have** (checked, not hidden): all numbers are `int32_t` (a JS double beyond 2^31 would differ; none in the slice); a comparison is an `int` 0/1 where JS has `true`/`false` (the vectors record both as 0/1); a record is a struct the caller owns (`night_new(&n)` fills it where the JS returns one); `uint8_t`/`int16_t` fields wrap on store as JS's typed arrays do.

## 3. Vectors and results

`cport/vectors.txt` is made from the JS only (`node cport/vectors.mjs`). A loader hook (`cport/rec/`) wraps, in memory, each translated function of the six modules while the repo's own unit tests run (all `src/rules/*.test.mjs` and `src/state/*.test.mjs`, 77 files, each run once with the hook; **none failed with it, none fails without it**) and records every distinct call: arguments, the record it takes before and after, the module's own records before and after, the result. Constants and tables are read from the JS modules. Nothing in `src/` is edited: the wrapper exists in memory only.

| | Vectors |
|---|---|
| Calls recorded from the JS unit tests | **2,347**, every one of the 28 translated functions has at least 1 (`day_part` 600, `cheb` 510, `day_level` 287, `next_quiet` 175, `ease_carry` 156, `wind_row` 150, `ease_heard` 140, `night_woke_take` 55, `ease_los` 10, `ease_stay_at` 6, `day_to_next` 5, `night_new` 1) |
| Constants (K) and tables (T) of the JS slice modules | 70 |
| **Matching in the C build** | **2,417 of 2,417, 0 mismatches** |

`sh cport/run.sh [--vectors]` is the whole chain (generate, record, build at `-Wall -Wextra -Wpedantic -Werror`, run). `cport/harness.c` knows no game name: it walks the descriptor tables the generator writes.

**Can the vectors fail?** `sh cport/mutate.sh` plants nine single faults in a scratch copy of the generated C (a wrong constant, an off-by-one in the quiet count, the line walk's rounding, the wind test, a record's starting value, ...): **8 are caught** (1 to 21 mismatches each). **1 survives**: the stay's floor `Math.max(0, STAY - 2 * carry)` becomes 1, because no JS unit test makes a carry of 6 or more. The C is as covered as the JS tests are, and no more. Output: `mutate-output.txt`.

**`tools/check-all.sh`**, run once at the start and once at the end: **the two outputs are identical**. Both runs end `check-all: failed: check-browser check-sizes`; those two failures were there at the start and are not from this job (`check-browser`: 16 browser reads outside `platform/` against a ratchet of 15; `check-sizes`: lines over 140 rose from 1,705 to 1,772). `check-imports` (1,752 imports, 0 not allowed), `budget` (within the floor), `check-rules-tests` (0 of 63 without a test) and the replays (69 of 69 pass, 3 skipped) pass in both. These checks read `src/` only, which this job did not touch.

## 4. How far the style carries (scan counts)

`node cport/scan.mjs` runs the generator over every module of `src/rules`, `src/state`, `src/data` (147 modules, 867 functions, tests excluded) and counts tokens; `sh cport/scan-grep.sh` asks the same with `grep` as a cross-check. Whole outputs: `scan-output.txt`, `scan-grep-output.txt`.

**Functions translated whole:** 76 of 867 as the generator is today; **604 of 867** if record types and names of other modules are taken as known (`--assume-records`: a fact about the whole program, not a construct of the style). 1,516 constants, tables, records and factories translate; 59 constants are refused (10 built by a call, 10 tables of fractions, 9 above 2^31, 9 fractions, 5 built with `new`, 4 two-dimensional tables, 12 other).

**Why the other 791 are refused today, by the first construct that stops each** (a caller counts under what stopped the function it calls): **record types not known 678** (362 a parameter used as a record, 166 an index into one, 89 a nested member, 29 a member of a call's result, 12 a member of something untyped, 12 a record passed on, 6 a member of a local, 2 a record as a value), a record factory whose fields are not plain numbers 24 (below), names of other modules 23, `>>>`/`**` 21, default parameter 8, strings 6, `new` in a body 4, `.set` 3, `null` 3, fractions 3, other 18. The record types come first in 678 of the 791; but 528 translate once typed, because the other 263 meet a second construct behind it (this is why the scan is run twice).

**With record types known, the 263 left, by root cause:**

| Functions | Construct | Tokens in the source (scan) | Lines (grep) |
|---|---|---|---|
| 56 | `>>>` / `**` (hashing, seeds) | 24 `>>>`, 1 `**` | 21 |
| 46 | `null` as a value (a pointer: `lv.cw = null`, `x === null`) | 27 lines | 27 |
| 34 | a string inside a function (names, words, tags) | 1,244 lines of strings, most in data tables | 1,244 |
| 25 | fractions (`Float64Array`, `0.5`, `Math.hypot`, `Math.sign`) | 14 literals, 2 `Float64Array` | 26 |
| 12 | assigning a module-level `let` (mutable module state) | 8 `let`s | 8 |
| 24 | a record made by `X_new()` whose fields are not plain: a field set from a named constant (10), from another factory (9: a nested record, `night: night_new()`), `new Float64Array`/`Uint32Array` (4), an array (1) | | |
| 10 | `new` or a literal made inside a body | 16 `Uint32Array`, 2 `new Array`, 3 objects | 19 + 16 |
| 8 | a default parameter (`on_map = 0`): C has none; callers pass it | 8 | 8 |
| 7 | `.set()` of a typed array into another (a copy) | 24 `.set(` | 27 methods |
| 7 | the hash: `Math.imul`, `.charCodeAt`, `TextEncoder`, `TextDecoder`, `.subarray` | 14 `Math.imul` | |
| 66 sites | `.fill(v)` on a record's array (supported when the type is known) | 45 `.fill(` (tokens) | 72 |

**Constructs in the whole scan, as counts of tokens:** 369 typed-array allocations (supported), 69 `/` (all but one are written `(a / b) | 0`), 56 `Math.abs`, 24 `>>>`, 20 `Math.max`, 16 `while`, 14 `Math.floor`, 13 `Math.min`, 7 spread, 1 arrow function, 1 `for...of`, no classes, no template literals, no `try`/`throw`, no `typeof`, no `?.`, no `==` (grep's higher counts of backticks and `try` are in comments).

The **modules**: `data` is constants and tables: only 5 functions, 2 translate once typed. `rules` 467 functions (44 translated, 286 with record types known), `state` 360 (32; 316 with record types known): the state layer is the one the generator reaches best once records are typed, as the style asks (writers of one record, whole numbers, no closures).

## 5. Sizes against the P4 budget

`sh cport/size.sh` builds each generated module as an object file without the harness's tables (`-DCP_NO_REFLECT`), twice: `-m32` (ILP32 as the P4's RISC-V is, so data sizes are exact; the code is x86's, so a guide only) and the host's 64-bit. `-Os`.

| The slice (ILP32, `-Os`) | Bytes | Where it lives on the device |
|---|---|---|
| Code, 27 functions | 1,247 | flash (code from the flash cache), not the 256 KB |
| Read-only data (`CARRY_*`, `PART_*`, ...) | 946 | flash |
| `struct night` (the record) | 2,628 | internal RAM, one instance, inside the game record (the JS budget's row "the game record, without its places", 33,518 bytes) |
| `ENV` (the ease view: `mark` 896 + 24) | 920 | internal RAM: the JS budget already counts the 896 (`rules/ease.mjs Uint8Array(PLACE_MAX_W * PLACE_MAX_H)`) |
| `NEXT` | 12 | internal RAM |
| Generated C source | 28,899 | 15 files; build artefact, not on the device |

So the slice adds **no row** the JS budget does not already count, and its RAM (3,560 bytes) is 1.4 % of the 256 KB and 2.2 % of today's 161,042 bytes of internal rows. **Estimate, not measured beyond the slice:** the 604 functions the scan could translate are 132,159 characters of C against 5,279 for the slice's 27 (which compile to 1,247 bytes), so **about 31 KB of code** at the slice's ratio (0.24 byte a character); flash, not the 256 KB. The tables the generator took (the whole-number ones) are 682 bytes and the string tables 8,115 bytes: small, because the style keeps its numbers as named constants. One caution: `gcc -Os` placed `ENV` in read-only data (920 bytes) because no translated function writes it yet (`ease_env_fill` is refused); on the device it is RAM, and the figure above counts it as RAM.

The words (`src/data/words.mjs`, text by code) through the same generator: `sh cport/words.sh`: its string constants become macros and its lists of words string tables; it builds clean and **all 55 vectors match**; the tables cost 387 bytes of text and 196 of pointers (a string constant costs its text where it is used, not where it is defined).

## 6. What a full port needs first, in order

1. **Types for the records** (678 functions, plus 24 factories whose fields are a named constant or another factory). The generator knows a record only from an `X_new()` factory of plain numbers and arrays. `state/game.mjs` builds the game record and its places; it needs: fields set from a named constant, nested records (`g.night` is a struct inside `struct game`), the accessor that returns a record (`game_here(g)` as a function returning `struct place *`), a local that holds one (`const pl = game_here(g)`), and a type for a parameter that is not the first (`lv`, `cw`, `x`). Two routes: the architect writes the rewrite's record list once (names and the parameter each name means: `g`, `lv`, `pl`, `cw`), or the generator infers them from the `X_new()` factories and the repo's parameter names. The first is a few dozen lines of data and no change to `src/`. **This one step takes 76 translated functions to about 600.**
2. **`null` as a pointer, and strings inside functions** (46 and 34 functions): `null` becomes `NULL` on a pointer field with a hint (the spike's hint mechanism, one line each); strings become `const char *` for the words; both are small to add.
3. **Unsigned arithmetic**: `>>>` and `Math.imul` with `Uint32Array` (the hash and seeds): `uint32_t` locals; 56 functions. The semantics are plain C's.
4. **Module-level `let`** (8): a `static int32_t` plus its writers in the same module; the style's "one writer per field" already names who writes.
5. **Fractions** (25 functions, 14 literals, 2 `Float64Array`): decide per site between `float` (the P4 has an FPU) and fixed point; the rewrite plan's "whole numbers where C uses integers" says which sites are wrong in the JS, not in the generator.
6. **Typed-array copies and views** (`.set`, `.subarray`, `.charCodeAt`, `TextEncoder`: 7 + 7 functions): `memcpy` and pointers; the save and the pod-id code.
7. **Then**: the unit tests' calls cover a function only where a test makes the case (the survivor of the mutation test). A port that wants more than the JS tests give needs vectors made by sweeping the pure functions' inputs on the JS side: the recorder is already the mechanism. And a full port replays the parity replays on the C core (rewrite plan, point 9): the generator's output is the C core, the replays' state records are the check.

## Run it

```
node cport/gen.mjs                  # C into cport/gen/ (prints each refusal with its construct)
node cport/vectors.mjs              # cport/vectors.txt from the JS unit tests (about a minute)
sh cport/run.sh [--vectors]         # build at -Wall -Wextra -Wpedantic -Werror, run every vector
sh cport/mutate.sh                  # plants 9 faults; the vectors must catch them
sh cport/size.sh                    # sizes
node cport/scan.mjs                 # the scan; sh cport/scan-grep.sh for the grep cross-check
node --test cport/gen.test.mjs      # the generator's own tests (8)
```

Nothing here ships: no file of `src/` changed and nothing under `cport/` is imported by the game.
