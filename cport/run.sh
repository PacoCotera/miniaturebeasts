#!/bin/sh
# The spike end to end: generate the C from the JS, make the vectors (with --vectors; the committed vectors.txt is used otherwise), build with a plain C compiler at -Wall -Wextra -Werror, run every vector.
# usage: sh cport/run.sh [--vectors]      exit code 0 when the build is clean and every vector matches
set -eu
here=$(cd "$(dirname "$0")" && pwd)
build="$here/build"
mkdir -p "$build"
node "$here/gen.mjs" | tail -1
if [ "${1:-}" = "--vectors" ]; then node "$here/vectors.mjs"; fi
cc -std=c11 -Wall -Wextra -Wpedantic -Werror -O2 -I "$here/gen" "$here"/gen/*.c "$here/harness.c" -o "$build/cport_test"
echo "built with: $(cc --version | head -1)"
"$build/cport_test" "$here/vectors.txt"
