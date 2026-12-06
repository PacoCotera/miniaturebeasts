#!/usr/bin/env bash
# Takes every still of every scenario file in this folder as pairs, one browser at a time.
# usage: bash parity/stills/run-all.sh <out folder>        (docs/stills.md)
set -u
here="$(cd "$(dirname "$0")" && pwd)"
out="${1:-}"
if [ -z "$out" ]; then echo "usage: bash parity/stills/run-all.sh <out folder>" >&2; exit 2; fi
for f in "$here"/screens-1.mjs "$here"/screens-2.mjs "$here"/screens-3.mjs "$here"/words-1.mjs; do
  node "$here/../pair.mjs" "$f" "$out"
done
