#!/usr/bin/env bash
# Bakes one land of a seed's realm (tools/bake-all.sh --ring1 runs it side by side): its log is lands/<across>-<down>.log beside the land.
# usage: tools/bake-land.sh <repo> <reference tree> <seeds folder> <seed> <across,down>
set -u
here="$1"; ref="$2"; out="$3"; seed="$4"; slot="$5"
mkdir -p "$out/$seed/lands"
name="${slot/,/-}"
land="$out/$seed/lands/$name"
node "$here/tools/bake-all.mjs" --seed "$seed" --slot "$slot" --ref "$ref" --out "$land" > "$land.log" 2>&1 \
  || echo "seed $seed land $slot failed" >&2
