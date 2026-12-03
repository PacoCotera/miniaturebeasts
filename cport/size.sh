#!/bin/sh
# What the generated C costs: code, read-only data, initialised data and zeroed RAM of each module as an object file, with the harness's tables left out (CP_NO_REFLECT).
# Built twice: -m32 (ILP32 like the P4's RISC-V: the data sizes are exact, the code size is x86's, so only a guide) and the host's 64-bit. Also the size of each record's struct.
# usage: sh cport/size.sh [opt-level, default -Os]
here=$(cd "$(dirname "$0")" && pwd)
opt="${1:--Os}"
scratch="${TMPDIR:-/tmp}/cport-size"
rm -rf "$scratch"
mkdir -p "$scratch"
for arch in -m32 -m64; do
  echo "== $arch $opt"
  printf '%-18s %8s %8s %8s %8s\n' module text rodata data bss
  tt=0; tr=0; td=0; tb=0
  for c in "$here"/gen/*.c; do
    name=$(basename "$c" .c)
    [ "$name" = registry ] && continue
    cc -std=c11 $arch $opt -w -ffreestanding -DCP_FREESTANDING -DCP_NO_REFLECT -ffunction-sections -fdata-sections -I "$here/gen" -c "$c" -o "$scratch/$name.o" || exit 1
    row=$(size -A "$scratch/$name.o" | awk '/^\.text/ {t+=$2} /^\.rodata/ {r+=$2} /^\.data/ {d+=$2} /^\.bss/ {b+=$2} END {print t+0, r+0, d+0, b+0}')
    set -- $row
    printf '%-18s %8s %8s %8s %8s\n' "$name" "$1" "$2" "$3" "$4"
    tt=$((tt + $1)); tr=$((tr + $2)); td=$((td + $3)); tb=$((tb + $4))
  done
  printf '%-18s %8s %8s %8s %8s\n' TOTAL "$tt" "$tr" "$td" "$tb"
done
printf '#include "state_night.h"\nconst char sz_night[sizeof(struct night)];\n' > "$scratch/sz.c"
cc -std=c11 -m32 -w -ffreestanding -DCP_FREESTANDING -I "$here/gen" -c "$scratch/sz.c" -o "$scratch/sz.o"
echo "struct night (the record of state/night.mjs), ILP32: $(size -A "$scratch/sz.o" | awk '/^\.(bss|data|rodata)/ {s+=$2} END {print s}') bytes"
echo "generated source: $(cat "$here"/gen/*.c "$here"/gen/*.h | wc -c) bytes of C in $(ls "$here"/gen/*.c "$here"/gen/*.h | wc -l) files"
