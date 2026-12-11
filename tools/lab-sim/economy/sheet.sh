#!/usr/bin/env bash
# economy-verify-1: the price sheet's lever set on the "as played" bots. usage: sheet.sh <out folder> [worlds folder]
# scenarios: sheet (48 seeds x 14 days), sheet28 (16 seeds x 28 days), sheet-cas (sheet plus the cassettes). Each of the three players runs in parallel.
out=${1:?out folder}
worlds=${2:-}   # economy-verify-2: a folder made by near-worlds.mjs (the option on); empty: the baked worlds as they are
[ -n "$worlds" ] && export ECON_BAKED="${worlds%/}/"
mkdir -p "$out"
here=$(dirname "$0")
LEVERS="LEVER_CROSS_E=1 LEVER_CROSS_S=1 LEVER_CUP2=1 LEVER_HOME_POD=1 LEVER_WATCH_D=2 SINK_SECONDPOD=2 SINK_SHARPEN=1 SINK_LENS=1 SINK_FEATURE=3"
for who in stroller chaser builder; do
  env $LEVERS node "$here/run.mjs" $who "$out/sheet-$who.json" all --played > "$out/sheet-$who.log" 2>&1 &
  env $LEVERS DAYS=28 node "$here/run.mjs" $who "$out/sheet28-$who.json" all --n=16 --played > "$out/sheet28-$who.log" 2>&1 &
  env $LEVERS SINKS_CAS=1 node "$here/run.mjs" $who "$out/sheet-cas-$who.json" all --played > "$out/sheet-cas-$who.log" 2>&1 &
done
wait
