#!/usr/bin/env bash
# economy-flows-2: pairs of levers (the lever table's own env names), 48 seeds, "as played". usage: run-pairs.sh <out folder>
out=${1:?out folder}
here=$(dirname "$0")
job() { name=$1; who=$2; shift 2; env "$@" node "$here/run.mjs" $who "$out/$name-$who.json" all --played > "$out/$name-$who.log" 2>&1; }
for who in stroller chaser builder; do
  job pair-cross-s1-sinks2 $who LEVER_CROSS_S=1 SINKS2=1 &
  job pair-cross-s1-mend2 $who LEVER_CROSS_S=1 LEVER_MEND=2 &
  job pair-cross-e3-s1-sinks2 $who LEVER_CROSS_E=3 LEVER_CROSS_S=1 SINKS2=1 &
  job pair-cross-s1-repeat-d $who LEVER_CROSS_S=1 LEVER_REPEAT_D=1 &
  job pair-cross-s1-cup2 $who LEVER_CROSS_S=1 LEVER_CUP2=1 &
  wait
done
