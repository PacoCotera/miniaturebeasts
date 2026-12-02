#!/bin/sh
# Runs the checks together: imports, browser reads, sizes, budget, rules without tests, the tracked replays (parity/run-all.mjs, about 11 s).
# Prints each one's last 3 lines. Each check's exit code is its own ratchet's (sizes: tools/sizes-floor.json, budget: tools/budget-floor.json, browser: RATCHET in the file): 1 only when that ratchet failed.
# Last line: "check-all: ok" or the names of the checks that failed; exit code 1 if any failed.
# usage: tools/check-all.sh
t=$(dirname "$0")
out=$(mktemp)
failed=""
for c in check-imports check-browser check-sizes budget check-rules-tests ../parity/run-all; do
  echo "== ${c#../parity/}"
  node "$t/$c.mjs" > "$out" 2>&1 || failed="$failed ${c#../parity/}"
  tail -3 "$out"
done
rm -f "$out"
if [ -z "$failed" ]; then
  echo "check-all: ok"
  exit 0
fi
echo "check-all: failed:$failed"
exit 1
