#!/usr/bin/env bash
# Stages the Station of the pin (the JS game at f901589fb) as a tree the rewrite can serve beside itself: step 9 section 4.4 and 4.5 of the step-9 brief.
# The game repo is only read (git archive). The copy gets its browser-store keys renamed from mb-* to mbrw-* and its Caddy path pointed at nothing, so even on a shared
# hostname it can never meet the live game's or the live Station's stored game. Each replacement is counted and the script stops on any count it does not expect;
# then it scans the copy for an mb- key it has not named and stops if one is found.
#   usage: tools/stage-station.sh [out-folder]     (default .scratch/station-stage; prints the folder that holds prototypes/)
# The face (face.mjs, face.wasm, metrics.json) is the one tools/build-station-face.sh kept in tools/station-face/.
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
GAME=/home/mb/mb/miniaturebeasts
PIN=f901589fb
out="${1:-$here/.scratch/station-stage}"
keep="$here/tools/station-face"
tree="$out/station-ref"
p="$tree/prototypes"
work="${TMPDIR:-/tmp}/station-stage-work-$(basename "$out")"   # one a stage folder, so two stagers at once do not share it

for f in face.mjs face.wasm metrics.json; do
  [ -f "$keep/$f" ] || { echo "stage-station: $keep/$f is missing: run tools/build-station-face.sh once" >&2; exit 2; }
done

rm -rf "$out" "$work"
mkdir -p "$p/face/dist" "$p/node_modules" "$work/pq"

# 1. the pin's folders the Station reads (the tests, goldens and perf runs are not part of serving it)
git -C "$GAME" archive "$PIN" --format=tar prototypes/station prototypes/ui prototypes/play/src prototypes/exploration/src prototypes/places prototypes/core prototypes/species prototypes/genome-stamp prototypes/genome-ring \
  | tar -x -C "$tree" --exclude='tests' --exclude='perf' --exclude='golden' --exclude='goldens'

# 1b. the one patch on the pin: the Station's crate label "Expedition n · k pods inside" (game PR 837, 78c7dc2d4), cut from the pin to that commit for those two files only,
# so the pin stays where it is and nothing else of the game's later commits comes in. A patch that does not apply stops the stage (set -e).
patch -p1 --forward --batch -d "$tree" -i "$here/tools/station-patches/crate-pod-label.patch" >/dev/null || { echo "stage-station: tools/station-patches/crate-pod-label.patch does not apply to the pin" >&2; exit 1; }
# 2. p-queue, from the pin's own lock file, offline (the Station's import map points at prototypes/node_modules)
git -C "$GAME" archive "$PIN" --format=tar prototypes/package.json prototypes/package-lock.json | tar -x -C "$work/pq"
npm ci --offline --ignore-scripts --omit=dev --no-audit --no-fund --prefix "$work/pq/prototypes" >/dev/null
cp -r "$work/pq/prototypes/node_modules/p-queue" "$p/node_modules/p-queue"

# 3. the face, built once (tools/build-station-face.sh)
cp "$keep/face.mjs" "$keep/face.wasm" "$keep/metrics.json" "$p/face/dist/"

# 4. the renames: only the key spellings, on the lines named; the messages between the page and the Station (mb-dock, mb-caddy, mb-focus ...) stay as they are
renamed=0
rename() {   # file, line range, count wanted: "mb-  ->  "mbrw-  on those lines
  local file="$p/$1" range="$2" want="$3" got
  got="$(sed -n "${range}p" "$file" | grep -o '"mb-' | wc -l)"
  if [ "$got" != "$want" ]; then echo "stage-station: $1 lines $range: found $got keys, expected $want" >&2; exit 1; fi
  sed -i "${range}s/\"mb-/\"mbrw-/g" "$file"
  renamed=$((renamed + got))
}
rename station/src/companions.mjs 16 4          # mb-save-v8, mb-save-v8@, mb-companion-, mb-station-companions
rename station/src/state.mjs 22,24 9            # mb-save-v8, the seven mb-exploration-v*, mb-station-dev
rename station/src/sleep.mjs 32 4               # mb-sleep-journal, -index, -ledger, mb-sleep@
rename station/src/views/settings-props.mjs 9 1 # mb-sleep-index
rename station/src/motion-scene.mjs 10 1        # mb-motion-proof-backup (sessionStorage)
rename play/src/options.mjs 7 1                 # mb-options

# the Caddy service: no path of the staged origin answers it (the Station then shows its own "waiting for a signal" lamp and keeps placeholder pictures)
caddy="$p/station/src/caddy.mjs"
[ "$(grep -c 'export const BASE = "/caddy-api/v1";' "$caddy")" = 1 ] || { echo "stage-station: caddy.mjs BASE not as expected" >&2; exit 1; }
sed -i 's#export const BASE = "/caddy-api/v1";#export const BASE = "/no-caddy/v1";#' "$caddy"
# the build footer's lamp asks the same service whether it answers (a status read): the same path, the same answer
footer="$p/play/src/footer.mjs"
[ "$(grep -c 'caddyAnswers(base = "/caddy-api/v1")' "$footer")" = 1 ] || { echo "stage-station: footer.mjs default path not as expected" >&2; exit 1; }
sed -i 's#caddyAnswers(base = "/caddy-api/v1")#caddyAnswers(base = "/no-caddy/v1")#' "$footer"
if grep -rn '/caddy-api' "$p/station/src" "$p/play/src/footer.mjs" | grep -vE ':[0-9]+:\s*//' | grep -q .; then echo "stage-station: a /caddy-api path is left in the copy" >&2; exit 1; fi


# 5. the scan: every quoted mb- name left in the Station's own files is a message or a download name, never a stored key
left="$(grep -rhE "[\"'\`]mb-[A-Za-z0-9@.-]*" "$p/station/src" "$p/play/src/options.mjs" | grep -vE '^\s*(//|\*|/\*)' | grep -oE "[\"'\`]mb-[A-Za-z0-9@.-]*" | sed -E "s/^.//" | sort -u | grep -vxE 'mb-(focus|caddy|dock|dev|view|note-ask|note-state|sleep|sleep-ack|save-v8\.json)' || true)"
if [ -n "$left" ]; then echo "stage-station: an mb- name is left in the copy:" >&2; echo "$left" >&2; exit 1; fi

# 6. what it is
echo "stage-station: $renamed key spellings renamed to mbrw-, Caddy path pointed at /no-caddy/v1, no mb- store key left" >&2
echo "stage-station: tree $(du -sh "$tree" | cut -f1), $(find "$tree" -type f | wc -l) files, pin $PIN" >&2
echo "$tree"
