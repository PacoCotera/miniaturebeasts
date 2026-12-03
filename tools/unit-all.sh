#!/bin/sh
# Runs every unit test of src/ and tools/ (the *.test.mjs files) and prints the summary and the names of the failing tests.
# usage: tools/unit-all.sh
t=$(dirname "$0")
out=$(mktemp)
node --test $(find "$t/../src" "$t" -name '*.test.mjs') > "$out" 2>&1
code=$?
grep -E '^# (tests|pass|fail)' "$out"
grep -E '^not ok|^    not ok|^        not ok' "$out" | head -30
rm -f "$out"
exit $code
