#!/usr/bin/env bash
# Prints the release's name, the one the reference's build.json carries: "releaseName" in the game's prototypes/package.json on its
# main (the reference's .github/scripts/build-json.py reads it there and writes it as `name`). Prints nothing where the release has none
# (the name is only on a milestone release). The game's checkout: $MB_GAME_REPO, default /home/mb/mb/miniaturebeasts.
set -euo pipefail
repo="${MB_GAME_REPO:-/home/mb/mb/miniaturebeasts}"
git -C "$repo" fetch -q origin main
git -C "$repo" show origin/main:prototypes/package.json | sed -n 's/^ *"releaseName": *"\([^"]*\)".*/\1/p'
