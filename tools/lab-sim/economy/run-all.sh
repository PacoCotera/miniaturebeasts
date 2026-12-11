#!/usr/bin/env bash
# economy-flows-1: the three players over the 48 seeds, as the game is, and with the what-if sinks. usage: run-all.sh <out folder>
out=${1:?out folder}
mkdir -p "$out"
here=$(dirname "$0")
for who in stroller chaser builder; do
  node "$here/run.mjs" $who "$out/base-$who.json" all > "$out/base-$who.log" 2>&1
  node "$here/run.mjs" $who "$out/whatif-$who.json" all --whatif > "$out/whatif-$who.log" 2>&1
  node "$here/run.mjs" $who "$out/founders-$who.json" all --founders > "$out/founders-$who.log" 2>&1
  node "$here/run.mjs" $who "$out/founders-whatif-$who.json" all --founders --whatif > "$out/founders-whatif-$who.log" 2>&1
done
