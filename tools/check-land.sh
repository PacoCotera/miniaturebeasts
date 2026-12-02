#!/bin/sh
# Runs every land checker (tools/land/check-*.mjs) and prints each one's last line; exit code 1 if any failed. Three seeds each; pass --all for the 48.
# usage: tools/check-land.sh [--all]
t=$(dirname "$0")
out=$(mktemp)
bad=0
n=0
for c in "$t"/land/check-*.mjs; do
  [ -e "$c" ] || continue
  n=$((n + 1))
  node "$c" "$@" > "$out" 2>&1 || bad=1
  tail -1 "$out"
done
rm -f "$out"
[ "$n" -eq 0 ] && echo "check-land: no checker yet (tools/land/check-*.mjs)"
exit $bad
