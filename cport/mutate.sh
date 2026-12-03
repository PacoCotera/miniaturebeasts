#!/bin/sh
# Proves the vectors can fail: plants one fault at a time in a scratch copy of one generated source, rebuilds only that file, links and runs the vectors; every fault should be caught
# (a nonzero mismatch count). A fault the vectors miss is named, and counted as a case neither the JS unit tests nor the sweeps make.
# usage: sh cport/mutate.sh      (scratch in $TMPDIR; the component itself is never touched)
here=$(cd "$(dirname "$0")" && pwd)
comp="$here/components/mb_game"
scratch="${TMPDIR:-/tmp}/cport-mutate"
rm -rf "$scratch"
mkdir -p "$scratch/obj" "$scratch/src"
flags="-std=c11 -O1 -w -DCP_TEST_REFLECT -I $comp/include"
for c in "$comp"/src/*.c "$comp/test/registry.c" "$here/harness.c"; do
  cc $flags -c "$c" -o "$scratch/obj/$(basename "$c" .c).o" || exit 1
done
caught=0
total=0
missed=0
game_missed=0
try() {
  # $1 source file of the component, $2 sed expression, $3 what it plants
  name=$(basename "$1" .c)
  cp "$comp/src/$1" "$scratch/src/$1"
  sed -i "$2" "$scratch/src/$1"
  if cmp -s "$comp/src/$1" "$scratch/src/$1"; then echo "NOT PLANTED: $3"; return; fi
  total=$((total + 1))
  cc $flags -c "$scratch/src/$1" -o "$scratch/mut.o" || { echo "build failed: $3"; return; }
  objs=$(ls "$scratch"/obj/*.o | grep -v "/$name.o$")
  out=$(cc "$scratch/mut.o" $objs -o "$scratch/t" && "$scratch/t" "$here/vectors.txt" | tail -n 1)
  case "$out" in
    *" 0 mismatches") missed=$((missed + 1)); [ "$1" = "state_game.c" ] && game_missed=$((game_missed + 1)); echo "MISSED: $3" ;;
    *) caught=$((caught + 1)); echo "caught: $3 ($out)" ;;
  esac
}
try rules_ease.c 's/(4 \* dot) \* dot/(3 * dot) * dot/' "wind test 4*dot*dot becomes 3*dot*dot"
try rules_ease.c 's/cp_max(0, (STAY/cp_max(1, (STAY/' "stay floor 0 becomes 1"
try rules_ease.c 's/NEXT.q >= QUIET_UP/NEXT.q >= QUIET_UP + 1/' "quiet count one more"
try rules_ease.c 's/cp_floordiv(((2 \* ((ax/cp_floordiv(((3 * ((ax/' "line walk rounding"
try data_ease.c 's/{2, 4}/{2, 5}/' "walk carry 4 becomes 5"
try data_day.c 's/{0, 50, 200, 350, 500, 550}/{0, 50, 200, 350, 500, 551}/' "night starts a light late"
try state_night.c 's/n->met_n += 1;/n->met_n += 2;/' "met count moves by two"
try state_night.c 's/r->confirm = -1;/r->confirm = 0;/' "night record starts with confirm 0"
try rules_day.c 's/DAWN_DUSK_UNTIL/DAWN_DUSK_UNTIL + 1/' "dawn's dusk light lasts a light longer"
try state_game.c 's/if (g->ev_count >= EVENT_MAX) {/if (g->ev_count > EVENT_MAX) {/' "the event queue takes one more than it holds"
try state_game.c 's/if (g->named_n >= NAMED_MAX) {/if (g->named_n > NAMED_MAX) {/' "the reach names one cell too many"
try state_game.c 's/if (g->rev\[cell\]) {/if (!g->rev[cell]) {/' "a map reveal reports the wrong way round"
try state_game.c 's/if (((int32_t)(rows\[y\] & (uint32_t)(bit))) != 0) {/if (((int32_t)(rows[y] \& (uint32_t)(bit))) == 0) {/' "a tile under the veil counts as lifted"
try state_game.c 's/>> (x & 31)) & (uint32_t)(1))/>> (x \& 31)) \& (uint32_t)(3))/' "the seen bit reads two bits"
try state_game.c 's/g->moves += 1;/g->moves += 2;/' "a step counts twice"
try state_level.c 's/(lv->line\[i\] == 0)/(lv->line[i] != 0)/' "a tile under a line walks"
try state_level.c 's/(marks == 1)/(marks == 0)/' "a strike mark is found without asking for marks"
try state_level.c 's/(((x < 0) ||/(((x < 1) ||/' "the grid's first column is off the grid"
echo "planted faults: $total; caught by the vectors: $caught; missed: $missed; catch rate: $((100 * caught / total)) per cent"
echo "of the missed, in state_game.c (the game record holds the world's pointers to levels: the harness cannot call those functions yet): $game_missed"
