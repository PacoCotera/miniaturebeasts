#!/bin/sh
# Line coverage by layer: runs the same test files as tools/unit-all.sh, with the same cap of 4 at once, under node's --experimental-test-coverage, then writes THE RESULT for tools/check-coverage.mjs (the gate row reads it).
# Meant to run nightly (the lead installs the cron line, see runs/rewrite-checks-maint-6/final.md) and on demand. It is a separate script because coverage made the unit row far slower (runs/rewrite-checks-maint-4/final.md): the gate's unit row stays as it is.
# Takes a slot of the host-wide check lock like a check-all (tools/check-lock.sh), so it never adds a third heavy run beside two gates.
# The result: <RESULT_DIR in tools/coverage-result.mjs>/<repo-name>-last.json (the directory is made when missing): the commit, the UTC time, covered / total / percent per layer, node's version, the run's seconds.
# It is written only after a complete run: node exits 0 (every test file ran and passed). A failing or killed run writes nothing, leaves the old result in place and exits 1.
# usage: tools/coverage-run.sh
t=$(dirname "$0")
. "$t/check-lock.sh"
take_slot
lcov=$(mktemp)
out=$(mktemp)
start=$(date +%s)
echo "coverage-run: load average at start: $(cut -d' ' -f1-3 /proc/loadavg)"
node --test --test-concurrency=4 --experimental-test-coverage --test-reporter=lcov --test-reporter-destination="$lcov" --test-reporter=tap --test-reporter-destination="$out" $(find "$t/../src" "$t" -name '*.test.mjs') > /dev/null 2>&1 9>&-
code=$?
seconds=$(($(date +%s) - start))
echo "coverage-run: load average at end: $(cut -d' ' -f1-3 /proc/loadavg), $seconds seconds"
if [ "$code" -ne 0 ]; then
  grep -E '^# (tests|pass|fail)|^not ok|^    not ok|^        not ok' "$out" | head -30
  rm -f "$lcov" "$out"
  echo "coverage-run: the unit tests did not all run and pass (node exit $code): no result written"
  exit 1
fi
node "$t/coverage-read.mjs" "$lcov" --result "$seconds"
code=$?
rm -f "$lcov" "$out"
exit $code
