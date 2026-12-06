#!/usr/bin/env bash
# Prints the release's name, the one the old game's build.json carried: "releaseName" in the old game's prototypes/package.json at this
# repository's tag js-final (the last commit of the JS game, kept in this history since the cutover). Prints nothing where there is none
# (the name is only on a milestone release).
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
git -C "$here" show js-final:prototypes/package.json | sed -n 's/^ *"releaseName": *"\([^"]*\)".*/\1/p'
