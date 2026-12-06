#!/bin/sh
# What the generated C costs: code, read-only data, initialised data and zeroed RAM of each module of the component as an object file, as it ships (no test tables).
# Built twice: -m32 (ILP32 like the P4's RISC-V: the data sizes are exact, the code size is x86's, so only a guide) and the host's 64-bit. Also the size of each record's struct (ILP32).
# usage: sh cport/size.sh [opt-level, default -Os]
here=$(cd "$(dirname "$0")" && pwd)
comp="$here/components/mb_game"
opt="${1:--Os}"
scratch="${TMPDIR:-/tmp}/cport-size"
rm -rf "$scratch"
mkdir -p "$scratch"
for arch in -m32 -m64; do
  echo "== $arch $opt"
  printf '%-30s %8s %8s %8s %8s\n' module text rodata data bss
  tt=0; tr=0; td=0; tb=0
  for c in "$comp"/src/*.c; do
    name=$(basename "$c" .c)
    cc -std=c11 $arch $opt -w -ffreestanding -DCP_FREESTANDING -ffunction-sections -fdata-sections -I "$comp/include" -c "$c" -o "$scratch/$name.o" || exit 1
    row=$(size -A "$scratch/$name.o" | awk '/^\.text/ {t+=$2} /^\.rodata/ {r+=$2} /^\.data/ {d+=$2} /^\.bss/ {b+=$2} END {print t+0, r+0, d+0, b+0}')
    set -- $row
    printf '%-30s %8s %8s %8s %8s\n' "$name" "$1" "$2" "$3" "$4"
    tt=$((tt + $1)); tr=$((tr + $2)); td=$((td + $3)); tb=$((tb + $4))
  done
  printf '%-30s %8s %8s %8s %8s\n' TOTAL "$tt" "$tr" "$td" "$tb"
done
echo "== the size of each record's struct, ILP32 (bytes)"
{
  echo '#include "records.h"'
  grep -o '^struct [a-zA-Z0-9_]* {' "$comp/include/records.h" | sed -e 's/^struct //' -e 's/ {//' | while read -r name; do echo "char sz_$name[sizeof(struct $name)];"; done
} > "$scratch/sz.c"
cc -std=c11 -m32 -w -ffreestanding -DCP_FREESTANDING -I "$comp/include" -c "$scratch/sz.c" -o "$scratch/sz.o"
nm -S --size-sort "$scratch/sz.o" | awk '{printf "%8d  %s\n", strtonum("0x" $2), substr($4, 4)}' | sort -rn | head -n 25
echo "generated source: $(cat "$comp"/src/*.c "$comp"/include/*.h | wc -c) bytes of C in $(ls "$comp"/src/*.c "$comp"/include/*.h | wc -l) files"
