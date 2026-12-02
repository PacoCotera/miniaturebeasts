#!/bin/sh
# Runs the checks together: imports, browser reads, sizes, budget, rules without tests. Prints each one's last 3 lines; exit code 1 if any failed.
# usage: tools/check-all.sh
t=$(dirname "$0")
out=$(mktemp)
bad=0
for c in check-imports check-browser check-sizes budget check-rules-tests; do
  echo "== $c"
  node "$t/$c.mjs" > "$out" 2>&1 || bad=1
  tail -3 "$out"
done
rm -f "$out"
exit $bad
