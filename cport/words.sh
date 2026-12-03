#!/bin/sh
# One-off: the words of the screens (src/data/words.mjs, text by code) through the same generator, built, checked against the JS and measured. Not part of the slice.
# usage: sh cport/words.sh
here=$(cd "$(dirname "$0")" && pwd)
scratch="${TMPDIR:-/tmp}/cport-words"
rm -rf "$scratch"
mkdir -p "$scratch"
node "$here/gen.mjs" --slice data/words --out "$scratch/gen" | tail -1
node "$here/vectors.mjs" --constants-only data/words "$scratch/vectors.txt"
cc -std=c11 -Wall -Wextra -Wpedantic -Werror -O2 -I "$scratch/gen" "$scratch"/gen/*.c "$here/harness.c" -o "$scratch/t" || exit 1
"$scratch/t" "$scratch/vectors.txt"
cc -std=c11 -m32 -Os -w -ffreestanding -DCP_FREESTANDING -DCP_NO_REFLECT -I "$scratch/gen" -c "$scratch/gen/data_words.c" -o "$scratch/w.o" || exit 1
size -A "$scratch/w.o" | awk '/^\.(rodata|data)/ {print "  " $1, $2, "bytes"}'
echo "text in the JS: $(grep -o "'[^']*'" "$here/../src/data/words.mjs" | wc -c) bytes of quoted strings"
