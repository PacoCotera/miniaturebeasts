#!/bin/sh
# The part of the gate (tools/check-all.sh) that a CI runner can run from a plain checkout, for the `build` check of a pull request.
# Runs: imports, structure, browser reads, sizes, maintainability, cuts, budget, rules without tests, leftovers, the art packs,
# the asset manifests (their half that reads the old game's repository is skipped there), screen state, the unit tests (all but the three named below), the
# tracked replays and the frozen saves.
# Does NOT run, because each needs a local input a checkout does not hold (they stay in tools/check-all.sh, the gate that
# push-rewrite.sh runs before every push):
#   check-words-parity (reads the pinned reference tree), check-coverage (reads the nightly coverage result outside the repo), check-creatures and check-teach (read the reference
#   replays under .scratch), save-pack-test (reads the handover save pack), and the unit tests bake-roam, bake-realm and
#   place-bare-check (read baked/land, a generated folder the repo does not track).
# A change that touches no path of tools/gate-paths.txt runs only check-imports (the lean check); the `browser` check starts the page either way.
# usage: tools/ci-build.sh <base commit the change is measured from; none or unreadable = the full run>
t=$(dirname "$0")
out=$(mktemp)
failed=""

lane() {
  echo "== ${1#../}"
  node "$t/$1.mjs" $2 > "$out" 2>&1 || failed="$failed ${1#../}"
  tail -3 "$out"
}

if [ "$(sh "$t/gate-paths.sh" "$1")" = lean ]; then
  echo "lean: the change touches no path of tools/gate-paths.txt"
  lane check-imports
  rm -f "$out"
  [ -z "$failed" ] && { echo "ci-build: ok (lean)"; exit 0; }
  echo "ci-build: failed:$failed"
  exit 1
fi

for c in check-imports check-structure check-balance check-browser check-sizes check-maint check-cuts budget check-rules-tests check-leftovers; do lane "$c"; done
lane art-pack --check
lane check-assets
lane check-assets "--row 26"
lane check-assets "--row 27"
lane check-screens

echo "== unit"
node --test --test-concurrency=4 $(find "$t/../src" "$t" -name '*.test.mjs' ! -name bake-roam.test.mjs ! -name bake-realm.test.mjs ! -name place-bare-check.test.mjs) > "$out" 2>&1 || failed="$failed unit"
grep -E '^# (tests|pass|fail)' "$out"
grep -E '^not ok|^    not ok|^        not ok' "$out" | head -30

lane ../parity/run-all
lane save-frozen-test
rm -f "$out"
if [ -z "$failed" ]; then
  echo "ci-build: ok"
  exit 0
fi
echo "ci-build: failed:$failed"
exit 1
