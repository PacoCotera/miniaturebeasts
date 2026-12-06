#!/usr/bin/env bash
# Records the step 4 replays on the reference (needs REF_TREE, the unpacked pinned reference: bash parity/ref-unpack.sh) and checks them on the rewrite's core. Three places of seed 1 that lay a slab:
# cell 200 (a slab with 2 Essence under it), cell 211 (a pod under it), cell 163 (1 Data under it). x=, y= start him on a tile that reaches the slab, where the first entry's tile does not.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
cd "$here"
R=parity/replays
rec() { node parity/record-ref-4.mjs 1 "$@" > /dev/null; }
rec 200 slab:s0:3 $R/slab-s1-c200-mat.json
rec 200 slab:s0:3 $R/slab-s1-c200-mat-s19.json s=19
rec 200 slab:s0:3 $R/slab-s1-c200-mat-s20.json s=20
rec 200 goto:9:16+slab:s0:2+goto:9:16 $R/slab-s1-c200-calls.json s=19
rec 200 slab:s0:2+random:300:11 $R/slab-s1-c200-random.json
rec 211 slab:s0:2+random:60:7 $R/slab-s1-c211-pod.json
rec 211 goto:20:9+slab:s0:1+goto:20:9+random:40:2 $R/slab-s1-c211-calls.json
rec 211 slab:s0:1+random:300:5 $R/slab-s1-c211-random.json
rec 163 slab:s0:3 $R/slab-s1-c163-find.json x=11,y=24
rec 163 slab:s0:3 $R/slab-s1-c163-find-d20.json x=11,y=24,d=20
rec 163 goto:14:17+slab:s0:1+goto:14:17 $R/slab-s1-c163-calls.json x=11,y=24
rec 163 slab:s0:1+random:300:3 $R/slab-s1-c163-random.json x=11,y=24
