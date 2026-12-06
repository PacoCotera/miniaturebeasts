#!/bin/sh
# Compiles each source of the component on its own, as it ships (object only, nothing linked, no test tables), at -Wall -Wextra -Wpedantic -Werror, and prints the first lines of each error,
# so a generator mistake shows by file.
# usage: sh cport/compile-check.sh <component folder>      exit code 0 when every file compiles clean
dir="${1:?usage: compile-check.sh <component folder, cport/components/mb_game>}"
log="${TMPDIR:-/tmp}/cport-cc.txt"
fails=0
n=0
for f in "$dir"/src/*.c; do
  n=$((n + 1))
  if ! cc -std=c11 -Wall -Wextra -Wpedantic -Werror -Os -c -I "$dir/include" "$f" -o /dev/null 2> "$log"; then
    fails=$((fails + 1))
    echo "== $(basename "$f")"
    head -n 4 "$log" | cut -c1-240
  fi
done
echo "compiled $n files as they ship, $fails with errors"
[ "$fails" = "0" ]
