#!/usr/bin/env bash
# economy-flows-2: the lever table, one line a player and lever. usage: lever-table.sh <folder>
# columns: lever, player, "pile seeds / stall seeds" a currency (E energy, D data, S essence), biggest sink share a currency, first young, first pair, mibis at day 14
dir=${1:?folder}
here=$(dirname "$0")
echo '| lever | player | piles / stalls (seeds of 48; En energy, Da data, Es essence) | top sink share En, Da, Es | day of first young (median, p80; seeds that had one) | day of first pair (median, p80; seeds) | mibis at day 14 (median) |'
echo '| --- | --- | --- | --- | --- | --- | --- |'
for l in played pair-cross-s1-sinks2 pair-cross-s1-mend2 pair-cross-e3-s1-sinks2 pair-cross-s1-repeat-d pair-cross-s1-cup2 lever-cup2 lever-tuft2 lever-resess lever-cross-s1 lever-cross-e3-s1 lever-repeat-d lever-newkind-d lever-mend2 sinks2; do
  node "$here/numbers.mjs" "$dir" "$l" --row "$l"
done
