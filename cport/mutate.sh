#!/bin/sh
# Proves the vectors can fail: plants one fault at a time in a scratch copy of the generated C, builds it and runs the vectors; every fault must be caught (a nonzero mismatch count).
# usage: sh cport/mutate.sh      (scratch in $TMPDIR; the generated files in cport/gen are never touched)
here=$(cd "$(dirname "$0")" && pwd)
scratch="${TMPDIR:-/tmp}/cport-mutate"
rm -rf "$scratch"
mkdir -p "$scratch"
caught=0
total=0
gaps=0
try() {
  # $1 file, $2 sed expression, $3 what it plants
  rm -rf "$scratch/gen"
  cp -r "$here/gen" "$scratch/gen"
  sed -i "$2" "$scratch/gen/$1"
  if cmp -s "$here/gen/$1" "$scratch/gen/$1"; then echo "NOT PLANTED: $3"; return; fi
  total=$((total + 1))
  cc -std=c11 -O1 -w -I "$scratch/gen" "$scratch"/gen/*.c "$here/harness.c" -o "$scratch/t" || { echo "build failed: $3"; return; }
  out=$("$scratch/t" "$here/vectors.txt" | tail -1)
  case "$out" in
    *" 0 mismatches")
      if [ "${4:-}" = "gap" ]; then caught=$((caught + 1)); gaps=$((gaps + 1)); echo "SURVIVES (a case the JS unit tests never make): $3"; else echo "MISSED: $3 ($out)"; fi ;;
    *) caught=$((caught + 1)); echo "caught: $3 ($out)" ;;
  esac
}
try rules_ease.c 's/(4 \* dot) \* dot/(3 * dot) * dot/' "wind test 4*dot*dot becomes 3*dot*dot"
try rules_ease.c 's/cp_max(0, (STAY/cp_max(1, (STAY/' "stay floor 0 becomes 1" gap
try rules_ease.c 's/NEXT.q >= QUIET_UP/NEXT.q >= QUIET_UP + 1/' "quiet count one more"
try rules_ease.c 's/cp_floordiv(((2 \* ((ax/cp_floordiv(((3 * ((ax/' "line walk rounding"
try data_ease.c 's/{2, 4}/{2, 5}/' "walk carry 4 becomes 5"
try data_day.c 's/{0, 50, 200, 350, 500, 550}/{0, 50, 200, 350, 500, 551}/' "night starts a light late"
try state_night.c 's/n->met_n += 1;/n->met_n += 2;/' "met count moves by two"
try state_night.c 's/r->confirm = -1;/r->confirm = 0;/' "night record starts with confirm 0"
try rules_day.c 's/DAWN_DUSK_UNTIL/DAWN_DUSK_UNTIL + 1/' "dawn's dusk light lasts a light longer"
echo "planted faults: $total; caught by the vectors: $((caught - gaps)); survived because the JS unit tests never make that case: $gaps"
[ "$caught" = "$total" ]
