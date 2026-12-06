#!/usr/bin/env bash
# The full-loop parity pass (rewrite-parity-1): every save of a list through parity/run-one-12.sh, a few at a time. The recordings and result lines go under .scratch/parity12/ (git-ignored).
# usage: parity/run-all-12.sh <family> <list file: one save path per line> [presses] [rng seed] [jobs]      the labels are <family>-<line number>
here="$(cd "$(dirname "$0")/.." && pwd)"
family="$1"; list="$2"; n="${3:-150}"; rng="${4:-12}"; jobs="${5:-3}"
i=0
while IFS= read -r file; do
  i=$((i + 1))
  [ -z "$file" ] && continue
  bash "$here/parity/run-one-12.sh" "$family-$(printf '%02d' $i)" "$file" "$n" "$rng" &
  while [ "$(jobs -r | wc -l)" -ge "$jobs" ]; do sleep 1; done
done < "$list"
wait
