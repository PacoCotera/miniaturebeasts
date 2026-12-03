#!/usr/bin/env bash
# Records the note's recordings on the reference (parity/record-ref-12.mjs with NOTE=<range>) and plays the rewrite's side on each (parity/check-core-12.mjs), one result line each
# (rewrite-habit-note-2, the architect's 4.2 table: which save reaches which branch). The recordings hold his games, so they stay under .scratch/.
# usage: parity/run-note-12.sh <folder> [<name> ...]      a name is <save label>-<range>[-<switch>], from the list below; with none: all of them
# The list: name, the range, the switches (KNOWN=1: the Station knows the Loika's kind; WEATHER=1 STORM_HERE=1: the band stands over him).
here="$(cd "$(dirname "$0")/.." && pwd)"
out="$1"; shift
mkdir -p "$out"
LIST="
loop-04-near near
loop-27-near near
loop-41-near near
loop-48-near near
loop-49-near near
bug-01-mid mid KNOWN=1
bug-11-mid mid KNOWN=1
bug-53-mid mid KNOWN=1
loop-48-mid mid KNOWN=1
bug-01-far far KNOWN=1
bug-11-far far KNOWN=1
bug-53-far far KNOWN=1
loop-48-far far KNOWN=1
bug-26-near near
bug-26-far far
bug-33-mid mid
bug-33-near near
bug-34-mid mid
bug-34-near near
loop-09-mid mid
loop-09-near near
loop-28-mid mid
loop-28-near near
loop-29-mid mid
loop-29-near near
loop-34-mid mid
loop-34-near near
loop-35-mid mid
loop-35-near near
loop-42-mid mid
loop-42-near near
loop-43-mid mid
loop-43-near near
loop-53-mid mid
loop-53-near near
loop-54-mid mid
loop-54-near near
loop-04-near-storm near WEATHER=1 STORM_HERE=1
"
if [ "$#" -eq 0 ]; then set -- $(printf '%s\n' "$LIST" | awk 'NF {print $1}'); fi
export REF_TREE="$here/.scratch/refx"
printf '%s\n' "$@" | xargs -P 4 -n 1 bash -c '
  name="$0"; here="'"$here"'"; out="'"$out"'"
  row=$(printf "%s\n" "'"$LIST"'" | awk -v n="$name" "\$1 == n")
  [ -z "$row" ] && { echo "unknown: $name"; exit 0; }
  set -- $row; range="$2"; shift 2; for sw in "$@"; do export "$sw"; done
  label="${name%%-$range*}"; family="${label%-*}"; num=$((10#${label##*-}))
  case "$family" in bug) list="$here/.scratch/bugsaves.txt" ;; loop) list="$here/.scratch/loopsaves.txt" ;; owner) list="$here/.scratch/owner-saves.txt" ;; esac
  file=$(sed -n "${num}p" "$list")
  NOTE="$range" node "$here/parity/record-ref-12.mjs" "$file" 150 12 "$out/$name.json" > "$out/$name.rec" 2>&1
  [ -f "$out/$name.json" ] && node "$here/parity/check-core-12.mjs" "$file" "$out/$name.json" > "$out/$name.line" 2> "$out/$name.err"
  echo "$name"
' > "$out/_log.txt" 2>&1
echo "done: $(ls "$out"/*.line 2>/dev/null | wc -l) result lines in $out"
