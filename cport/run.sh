#!/bin/sh
# The spike end to end on the host, with a plain C compiler and no ESP-IDF: generate the C component from the JS, make the vectors (with --vectors, and --sweep for the sweeps),
# build the component's sources twice at -Wall -Wextra -Wpedantic -Werror (as they ship, and with the test tables), run every vector.
# usage: sh cport/run.sh [--vectors] [--sweep]      exit code 0 when the build is clean and every vector matches
set -eu
here=$(cd "$(dirname "$0")" && pwd)
comp="$here/components/mb_game"
build="${TMPDIR:-/tmp}/cport-build"
mkdir -p "$build"
node "$here/gen.mjs" | tail -1
case " $* " in *" --vectors "*) node "$here/vectors.mjs" $(echo "$*" | sed 's/--vectors//') ;; esac
sh "$here/compile-check.sh" "$comp" | tail -1
cc -std=c11 -Wall -Wextra -Wpedantic -Werror -O2 -DCP_TEST_REFLECT -I "$comp/include" "$comp"/src/*.c "$comp/test/registry.c" "$here/harness.c" -o "$build/cport_test"
echo "built with: $(cc --version | head -1)"
"$build/cport_test" "$here/vectors.txt"
