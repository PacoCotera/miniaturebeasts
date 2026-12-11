#!/usr/bin/env bash
# economy-flows-2: the three players "as played" (the fed-Loika route and the watch at home on, no founders), the levers one at a time, the proposed sinks.
# usage: run-all2.sh <out folder>   (runs the jobs in parallel; each job one player and one scenario)
out=${1:?out folder}
mkdir -p "$out"
here=$(dirname "$0")
job() { # name, env..., then who
  name=$1; shift; who=$1; shift
  env "$@" node "$here/run.mjs" $who "$out/$name-$who.json" all --played > "$out/$name-$who.log" 2>&1
}
for who in stroller chaser builder; do
  job played $who &
  DAYS=28 node "$here/run.mjs" $who "$out/played28-$who.json" all --n=16 --played > "$out/played28-$who.log" 2>&1 &
  job lever-cup2 $who LEVER_CUP2=1 &
  job lever-tuft2 $who LEVER_TUFT2=1 &
  job lever-resess $who LEVER_RES_ESS=1 &
  job lever-cross-s1 $who LEVER_CROSS_S=1 &
  job lever-repeat-d $who LEVER_REPEAT_D=1 &
  job lever-newkind-d $who LEVER_NEWKIND_D=1 &
  job lever-mend2 $who LEVER_MEND=2 &
  job lever-cross-e3-s1 $who LEVER_CROSS_E=3 LEVER_CROSS_S=1 &
  job sinks2 $who SINKS2=1 &
  wait
done
