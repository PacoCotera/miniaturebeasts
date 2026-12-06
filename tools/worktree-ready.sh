#!/usr/bin/env bash
# Makes a worktree ready for the parity replays: links .scratch and baked/land from the main tree, and checks the land holds the 48 seeds.
# usage: bash tools/worktree-ready.sh <worktree>          --undo as the first argument removes the two links (never anything else)
# Without baked/land the save replays read an older land and "differ" with no rule wrong (rewrite-replay-land-1).
set -u
main=/home/mb/mb/miniaturebeasts-rewrite
undo=0
if [ "${1:-}" = "--undo" ]; then undo=1; shift; fi
wt="${1:-}"
if [ -z "$wt" ] || [ ! -d "$wt" ]; then echo "usage: bash tools/worktree-ready.sh [--undo] <worktree>" >&2; exit 2; fi
wt="$(cd "$wt" && pwd)"
if [ "$wt" = "$main" ]; then echo "worktree-ready: $wt is the main tree itself; nothing to do" >&2; exit 2; fi

links="$wt/.scratch $wt/baked/land"
if [ "$undo" = 1 ]; then
  for l in $links; do
    if [ -e "$l" ] && [ ! -L "$l" ]; then echo "worktree-ready: $l is a real folder; refusing" >&2; exit 1; fi
  done
  for l in $links; do
    if [ -L "$l" ]; then rm "$l"; echo "removed link $l"; else echo "no link $l"; fi
  done
  exit 0
fi

for pair in ".scratch" "baked/land"; do
  l="$wt/$pair"
  if [ -L "$l" ]; then echo "already linked: $l"
  elif [ -e "$l" ]; then echo "worktree-ready: $l is a real folder; not touching it" >&2; exit 1
  else ln -s "$main/$pair" "$l"; echo "linked $l -> $main/$pair"; fi
done

# The pre-push hook (tools/hooks/pre-push) is versioned in the repo; this setting lives in the repo's shared config, so one run covers every worktree of it.
git -C "$wt" config core.hooksPath tools/hooks
echo "pre-push hook on (core.hooksPath tools/hooks)"

ver="$(grep -oE "SET_LAND_VERSION *= *'[^']*'" "$wt/src/data/sets.mjs" | grep -oE "'[^']*'" | tr -d "'")"
if [ -z "$ver" ]; then echo "worktree-ready: SET_LAND_VERSION not found in src/data/sets.mjs" >&2; exit 1; fi
n="$(find "$wt/baked/land/$ver/seeds/" -mindepth 1 -maxdepth 1 -type d 2>/dev/null | wc -l)"
if [ "$n" -ne 48 ]; then echo "worktree-ready: baked/land/$ver/seeds holds $n seeds, not 48" >&2; exit 1; fi
echo "ready: land $ver, 48 seeds"
