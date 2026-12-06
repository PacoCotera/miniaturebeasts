#!/bin/bash
# The land gate: runs every land checker (tools/land/check-*.mjs that compares the port with the reference), one at a time, and prints each one's result lines and the parts it ran.
# It FAILS (exit 1, with the reason) when a checker exits non-zero, prints a different list of parts than the table below, prints no list, or says it skipped something or lacks a tap.
# The reference copy the checkers read is LAND_REF, else ${TMPDIR:-/tmp}/land-ref; tools/land/ref-make.sh makes it (unpack, exports, taps) when it is missing or has none.
# Default seeds: a few a checker (tools/land/ref.mjs seeds_of); --all runs the 48 (hours: the decor, levels-1 and levels-2 checkers take 15 to 45 minutes each).
# The lead's order (12-03): levels-2 stays in the default run, about 16 minutes in all: the gate runs at the end of a land job, not at each commit; do not trim it.
# usage: tools/check-land.sh [--all]
t=$(dirname "$0")
case "${1:-}" in
  "" | --all) ;;
  *) echo "usage: tools/check-land.sh [--all]" >&2; exit 2 ;;
esac

# The parts each checker owes, as it prints them ("<name> parts run: <parts>", tools/land/ref.mjs parts_line). A part missing from a checker's line fails the gate.
CHECKERS="realm-1 realm-2 roads features region terrain-1 passes passes-2 terrain-2 terrain-3 levels-1 levels-2 decor bake layout num"
owed() {
  case "$1" in
    realm-1) echo "biome, shape, raw" ;;
    realm-2) echo "none, tries, high tries" ;;
    roads) echo "roads, graph" ;;
    features) echo "planCuts, realmFeatures" ;;
    region) echo "laid, whole" ;;
    terrain-1) echo "ctx, chunk, stairs, trails, ports, ground, streams, taps" ;;
    passes) echo "majority, minFeature, breakBanks, dropPools, smoothBays, fillPockets, tiles, pairs, wander" ;;
    passes-2) echo "openGates, pondCauseways, cutThicketGaps" ;;
    terrain-2) echo "fields, ground, bays, shore, wide-water shore, smooth, coast, raised, cliff, streams, trails, settle, fade, gates, gap rounds, spurs, fords+tidy, lips+wander, chain" ;;
    terrain-3) echo "tops, cell, cache, tone, world, sea" ;;
    levels-1) echo "coast, field, raster" ;;
    levels-2) echo "cache, seeds, stages" ;;
    decor) echo "cells, hollow, tiles" ;;
    bake) echo "cells, words" ;;
    layout) echo "files, layout" ;;
    num) echo "num, noise-q, simplex, heap, stream" ;;
  esac
}

export LAND_REF="${LAND_REF:-${TMPDIR:-/tmp}/land-ref}"
if ! bash "$t/land/ref-make.sh" "$LAND_REF" > /dev/null 2>&1; then
  echo "check-land: FAILED, no usable reference copy in $LAND_REF (bash tools/land/ref-make.sh $LAND_REF says why)"
  exit 1
fi

out=$(mktemp)
failed=""
for name in $CHECKERS; do
  start=$(date +%s)
  node "$t/land/check-$name.mjs" "$@" > "$out" 2>&1
  code=$?
  echo "== $name ($(($(date +%s) - start)) s)"
  grep -E "seeds equal|: equal" "$out" | cut -c1-200
  reason=""
  [ "$code" -ne 0 ] && reason="exited $code"
  ran=$(grep "^$name parts run: " "$out" | tail -1 | sed "s/^$name parts run: //")
  want=$(owed "$name")
  if [ -z "$ran" ]; then
    reason="$reason; printed no parts line"
  elif [ "$ran" != "$want" ]; then
    reason="$reason; ran parts [$ran] but owes [$want]"
  else
    echo "   parts: $ran"
  fi
  said=$(grep -E "skipped|FAILED|no tap" "$out" | head -1 | cut -c1-200)
  [ -n "$said" ] && reason="$reason; it says: $said"
  if [ -n "$reason" ]; then
    echo "FAIL $name:${reason#;}"
    tail -3 "$out" | cut -c1-200
    failed="$failed $name"
  fi
done
rm -f "$out"
if [ -z "$failed" ]; then
  echo "check-land: ok"
  exit 0
fi
echo "check-land: FAILED:$failed"
exit 1
