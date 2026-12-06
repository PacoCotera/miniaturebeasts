#!/usr/bin/env bash
# Records the rest at camp on the reference (parity/record-ref-12.mjs with REST=1) and plays the rewrite's side on each (parity/check-core-12.mjs), one result line each
# (rewrite-domain-rules-5): the nine saves that stand at camp by day, the architect's 4.2 table. The recordings hold his games, so they stay out of the repo.
# usage: parity/run-rest-12.sh <folder> [<name> ...]      a name is <save label>[-<range>], from the list below; with none: all of them
# The list: name, the switches. REST=1 passes the page's clock until the rest has ended; KNOWN=1 makes the Loika's kind known (the idle site of the check button
# asks for it); WAIT=1 presses the menu Wait row (menuWait) on one key in eight; NOTE=<range> walks toward the nearest Loika and presses the check button on any "Keep still" (the label at camp reads "Keep still · until <part>").
here="$(cd "$(dirname "$0")/.." && pwd)"
out="$1"; shift
mkdir -p "$out"
LIST="
bug-04 REST=1 KNOWN=1
bug-05 REST=1 KNOWN=1
bug-49 REST=1 KNOWN=1
loop-07 REST=1 KNOWN=1
loop-20 REST=1 KNOWN=1
loop-39 REST=1 KNOWN=1
loop-40 REST=1 KNOWN=1
loop-50 REST=1 KNOWN=1
loop-52 REST=1 KNOWN=1
loop-20-near REST=1 KNOWN=1 NOTE=near
loop-20-mid REST=1 KNOWN=1 NOTE=mid
loop-20-far REST=1 KNOWN=1 NOTE=far
loop-07-far REST=1 KNOWN=1 NOTE=far
bug-49-near REST=1 KNOWN=1 NOTE=near
bug-49-mid REST=1 KNOWN=1 NOTE=mid
bug-49-far REST=1 KNOWN=1 NOTE=far
loop-20-wait REST=1 KNOWN=1 WAIT=1
loop-07-wait REST=1 KNOWN=1 WAIT=1
bug-04-wait REST=1 KNOWN=1 WAIT=1
loop-39-wait REST=1 KNOWN=1 WAIT=1
"
if [ "$#" -eq 0 ]; then set -- $(printf '%s\n' "$LIST" | awk 'NF {print $1}'); fi
export REF_TREE="$here/.scratch/refx"
printf '%s\n' "$@" | xargs -P 4 -n 1 bash -c '
  name="$0"; here="'"$here"'"; out="'"$out"'"
  row=$(printf "%s\n" "'"$LIST"'" | awk -v n="$name" "\$1 == n")
  [ -z "$row" ] && { echo "unknown: $name"; exit 0; }
  set -- $row; shift; for sw in "$@"; do export "$sw"; done
  label=$(printf "%s" "$name" | awk -F- "{print \$1 \"-\" \$2}")
  family="${label%-*}"; num=$((10#${label##*-}))
  case "$family" in bug) list="$here/.scratch/bugsaves.txt" ;; loop) list="$here/.scratch/loopsaves.txt" ;; owner) list="$here/.scratch/owner-saves.txt" ;; esac
  file=$(sed -n "${num}p" "$list")
  node "$here/parity/record-ref-12.mjs" "$file" 150 12 "$out/$name.json" > "$out/$name.rec" 2>&1
  [ -f "$out/$name.json" ] && node "$here/parity/check-core-12.mjs" "$file" "$out/$name.json" > "$out/$name.line" 2> "$out/$name.err"
  echo "$name"
' > "$out/_log.txt" 2>&1
echo "done: $(ls "$out"/*.line 2>/dev/null | wc -l) result lines in $out"
