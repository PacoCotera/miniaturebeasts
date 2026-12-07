#!/bin/sh
# Runs the checks together: imports, structure (import cycles, files read by more than 50, the fan-in scores, duplicated lines: tools/structure-floor.json), component balance (check-balance: layer count and Gini figure of the layers, tools/balance-floor.json), browser reads, sizes, maintainability (unit length and cognitive complexity offenders, the layers' size and McCabe scores: tools/maint-floor.json), budget, rules without tests, leftovers (check-leftovers: re-exports, functions nothing calls, files only tests import, `node:` imports and dev paths; floors per layer in tools/leftovers-floor.json), line coverage by layer (check-coverage: reads the last nightly result of tools/coverage-run.sh, runs no test; red when a layer is under its floor in tools/coverage-floor.json or the result is over 36 hours old), the art packs (art-pack.mjs --check: the baked packs and hud-art.json agree), the asset manifests (check-assets.mjs: every pack entry has a row in assets/<pack>/manifest.json with the directory's kind and size, every name fits the grammar; floor tools/assets-floor.json; docs/assets.md; then `check-assets.mjs --row 26`: every entry of every pack is read by its loader, and the entries loaded and never drawn are on the named list `loaded_never_drawn`, about 0.1 second), screen state (check-screens.mjs: a `*_is_open` ask outside src/main-screen.mjs and the file that defines it counts, floor tools/screens-floor.json; none under render/ or rules/), the unit tests (tools/unit-all.sh), the creatures ratchet (83 replays, about 8 s), the tracked replays (parity/run-all.mjs, about 11 s), the frozen saves (save-frozen-test: one old record for each format 2 to 27, kept as bytes in parity/fixtures/saves, read up to the format in force and compared with a direct build; under a second).
# The unit row sits after the cheap static rows and before the replays: it fails fast on a red test without paying for the replays first. A red unit test fails the gate (a test that no gate ran stayed red on main for hours).
# The unit row runs no coverage (coverage made it several times slower, runs/rewrite-checks-maint-4/final.md); tools/coverage-run.sh runs it nightly and check-coverage reads the result; for main and platform it reads the played result of tools/check-coverage-played.mjs (8 minutes in a browser, so a lane of its own, not a row here).
# unit-all runs at most 4 test files at once; the unit row takes about 210 seconds; the whole gate about 235 (the gate was 25 seconds without it). Measured 12-03 on the shared dev host with other jobs running beside: with the cap 230, 232 and 176 s at load averages of 15, 9 and 6; before the cap (all files at once) 188, 204 and 258 s at load averages of 18 to 31. The cap is for the load, not the time: six jobs' gates at once no longer starve each other.
# The save tests (tools/save-pack-test.mjs) read the real saves of the handover pack ($MB_SAVES or the default folder below); with no pack the lane prints SKIPPED and never passes silently.
# The cuts row (check-cuts: the one-caller ratchet, module records as arguments, parameters in a bag; floors per layer in tools/cuts-floor.json) takes about 1 second.
# Prints each one's last 3 lines. Each check's exit code is its own ratchet's (sizes: tools/sizes-floor.json, budget: tools/budget-floor.json, browser: RATCHET in the file): 1 only when that ratchet failed.
# Last line: "check-all: ok" or the names of the checks that failed; exit code 1 if any failed.
# At most 2 runs go at once on the host (tools/check-lock.sh: a flock on /tmp/mb-check-all.slot.1 or .2, held for the whole run and dropped by the kernel when the run ends or dies); a third waits, says so, and gives up after 90 minutes. CHECK_ALL_NO_LOCK=1 skips the lock, for a human at a terminal debugging one row.
# A change from origin/main that touches no path of tools/gate-paths.txt runs only check-imports (the lean check).
# usage: tools/check-all.sh
t=$(dirname "$0")
if [ "$(sh "$t/gate-paths.sh" origin/main)" = lean ]; then
  echo "check-all: lean, the change from origin/main touches no path of tools/gate-paths.txt"
  if node "$t/check-imports.mjs" > /tmp/mb-check-all-lean.$$ 2>&1; then rm -f /tmp/mb-check-all-lean.$$; echo "check-all: ok (lean)"; exit 0; fi
  tail -3 /tmp/mb-check-all-lean.$$; rm -f /tmp/mb-check-all-lean.$$
  echo "check-all: failed: check-imports"
  exit 1
fi
. "$t/check-lock.sh"
take_slot
out=$(mktemp)
failed=""
pack="${MB_SAVES:-/home/mb/mb/miniaturebeasts-internal/handover-pack-1/saves}"

lane() {
  echo "== ${1#../}"
  node "$t/$1.mjs" $2 > "$out" 2>&1 9>&- || failed="$failed ${1#../}"
  tail -3 "$out"
}

# unit-all.sh prints "# tests N", "# pass N", "# fail N" and the failing test names.
unit() {
  sh "$t/unit-all.sh" > "$out" 2>&1 9>&- || failed="$failed unit"
  tests=$(sed -n 's/^# tests //p' "$out")
  passed=$(sed -n 's/^# pass //p' "$out")
  echo "== unit"
  echo "unit: ${passed:-0} of ${tests:-0} pass"
  grep 'not ok' "$out"
}

for c in check-imports check-structure check-balance check-browser check-sizes check-maint check-cuts budget check-rules-tests check-leftovers check-coverage; do lane "$c"; done
lane art-pack --check
lane check-assets
lane check-assets "--row 26"
lane check-assets "--row 27"
lane check-words-parity
lane check-screens
echo "== check-station-face"
bash "$t/check-station-face.sh" > "$out" 2>&1 9>&- || failed="$failed check-station-face"
tail -3 "$out"
unit
for c in check-creatures check-teach ../parity/run-all; do lane "$c"; done
if [ -d "$pack" ]; then lane save-pack-test; else echo "== save-pack-test"; echo "SKIPPED: the save pack is not at $pack (set MB_SAVES)"; fi
lane save-frozen-test
rm -f "$out"
if [ -z "$failed" ]; then
  echo "check-all: ok"
  exit 0
fi
echo "check-all: failed:$failed"
exit 1
