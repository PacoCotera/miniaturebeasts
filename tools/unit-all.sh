#!/bin/sh
# Runs every unit test of src/, tools/ and the Station (station/station/tests): the *.test.mjs files and prints the summary and the names of the failing tests.
# At most 4 test files run at once: check-all runs this on every job's gate and the host is shared.
# usage: tools/unit-all.sh
t=$(dirname "$0")
out=$(mktemp)
node --test --test-concurrency=4 $(find "$t/../src" "$t" "$t/../station/station/tests" -name '*.test.mjs') > "$out" 2>&1
code=$?
grep -E '^# (tests|pass|fail)' "$out"
grep -E '^not ok|^    not ok|^        not ok' "$out" | head -30
rm -f "$out"
exit $code
