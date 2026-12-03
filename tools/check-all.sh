#!/bin/sh
# Runs the checks together: imports, browser reads, sizes, budget, rules without tests, the creatures ratchet (83 replays, about 8 s), the tracked replays (parity/run-all.mjs, about 11 s).
# The save tests (src/store/save/test.mjs) read the real saves of the handover pack ($MB_SAVES or the default folder below); with no pack the lane prints SKIPPED and never passes silently.
# Prints each one's last 3 lines. Each check's exit code is its own ratchet's (sizes: tools/sizes-floor.json, budget: tools/budget-floor.json, browser: RATCHET in the file): 1 only when that ratchet failed.
# Last line: "check-all: ok" or the names of the checks that failed; exit code 1 if any failed.
# usage: tools/check-all.sh
t=$(dirname "$0")
out=$(mktemp)
failed=""
pack="${MB_SAVES:-/home/mb/mb/miniaturebeasts-internal/handover-pack-1/saves}"
lanes="check-imports check-browser check-sizes budget check-rules-tests check-creatures check-teach ../parity/run-all"
if [ -d "$pack" ]; then lanes="$lanes ../src/store/save/test"; else echo "== store/save/test"; echo "SKIPPED: the save pack is not at $pack (set MB_SAVES)"; fi
for c in $lanes; do
  echo "== ${c#../}"
  node "$t/$c.mjs" > "$out" 2>&1 || failed="$failed ${c#../}"
  tail -3 "$out"
done
rm -f "$out"
if [ -z "$failed" ]; then
  echo "check-all: ok"
  exit 0
fi
echo "check-all: failed:$failed"
exit 1
