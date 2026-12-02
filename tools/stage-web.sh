#!/usr/bin/env bash
# Lays the page out as the web path /rewrite/ serves it: index.html at the top, src/ and baked/ beside it (the page reads ../baked/ from src/main.mjs). Prints the folder, which is what tools/deploy.sh takes:
#   tools/deploy.sh "$(tools/stage-web.sh)"
# The build is named by a commit, so it refuses a src/ or baked/ with changes that are not committed. No test file is copied.
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
if [ -n "$(git -C "$here" status --porcelain -- src baked)" ]; then echo "stage-web: src/ or baked/ has changes that are not committed" >&2; exit 1; fi

out="$here/.scratch/web-stage"
rm -rf "$out"
mkdir -p "$out/src" "$out/baked"
rsync -a --exclude '*.test.mjs' --exclude 'index.html' "$here/src/" "$out/src/"
rsync -a "$here/baked/" "$out/baked/"
# index.html moves up a folder: its script is ./src/main.mjs. The Station's tree (the staged copy with its keys renamed, 9f) is station/prototypes/ beside it; a build that does not carry it names none, so the page asks for none
root=""
if [ -d "$out/station/prototypes" ]; then root="station/prototypes/"; fi
sed -e 's#\./main.mjs#./src/main.mjs#' -e "s#content=\"\\.\\./station-ref/prototypes/\"#content=\"$root\"#" "$here/src/index.html" > "$out/index.html"
echo "$out"
