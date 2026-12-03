#!/usr/bin/env bash
# Lays the page out as the web path /rewrite/ serves it: index.html at the top, src/ and baked/ beside it (the page reads ../baked/ from src/main.mjs). Prints the folder, which is what tools/deploy.sh takes:
#   tools/deploy.sh "$(tools/stage-web.sh)"
# The build is named by a commit, so it refuses a src/ or baked/ with changes that are not committed. No test file is copied.
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
if [ -n "$(git -C "$here" status --porcelain -- src baked)" ]; then echo "stage-web: src/ or baked/ has changes that are not committed" >&2; exit 1; fi

name="${1:-${STAGE:-}}"   # a name for the folder: two played tests at once each stage their own (.scratch/web-stage-<name>); none keeps .scratch/web-stage
suffix="${name:+-$name}"
out="$here/.scratch/web-stage$suffix"
rm -rf "$out"
mkdir -p "$out/src" "$out/baked"
rsync -a --exclude '*.test.mjs' --exclude 'index.html' --exclude '/land' "$here/src/" "$out/src/"
# baked/land/ (every cell of every seed, tools/bake-all.sh) is left out: tools/deploy.sh puts it on the host once, beside the releases, and each release links to it
# The art is staged as baked/pack/ (docs/art-format.md); the bakers' JSON, the atlases, the cards' files and the veil's cover stay in git as the source (tools/art-pack.mjs makes the packs from them) and are not staged.
rsync -a --exclude '/land' --exclude '/tiles' --exclude '/cards' --exclude '/cards.json' --exclude '/walk.json' --exclude '/veil-cover.bin' \
  --exclude '/*-art.json' --exclude '/day-strip.json' --exclude '/light.json' --exclude '/probe-icons.json' "$here/baked/" "$out/baked/"
# The Station (step 9f, section 4.4 of the step-9 brief): the pin's Station as tools/stage-station.sh stages it (every stored key renamed mb- to mbrw-, the Caddy path pointed at nothing), laid at station/prototypes/
# beside the page, so it is served at /rewrite/station/prototypes/station/ on the same origin; station/index.html only passes on to it. The tree is read from the stage tool's own folder, rebuilt each time.
if [ "${STAGE_NO_STATION:-0}" != "1" ]; then
  stage="$here/.scratch/station-stage$suffix"
  "$here/tools/stage-station.sh" "$stage" >/dev/null
  mkdir -p "$out/station"
  rsync -a "$stage/station-ref/prototypes/" "$out/station/prototypes/"
  printf '%s\n' '<!doctype html><meta charset="utf-8"><title>The Station</title><meta http-equiv="refresh" content="0; url=prototypes/station/"><a href="prototypes/station/">The Station</a>' > "$out/station/index.html"
fi
# index.html moves up a folder: its script is ./src/main.mjs. The Station's tree is station/prototypes/ beside it; a build that does not carry it names none, so the page asks for none
root=""
if [ -d "$out/station/prototypes" ]; then root="station/prototypes/"; fi
sed -e 's#\./main.mjs#./src/main.mjs#' -e "s#content=\"\\.\\./station-ref/prototypes/\"#content=\"$root\"#" "$here/src/index.html" > "$out/index.html"
echo "$out"
