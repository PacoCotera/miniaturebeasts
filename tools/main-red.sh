#!/bin/sh
# Says when origin/main is red under tools/check-all.sh: the case the pre-push hook cannot see (a push with --no-verify, from a clone without core.hooksPath, from another machine).
# Who runs it: the lead's watchdog row, which posts to coord when this exits 1. It only detects: it commits nothing, pushes nothing and fixes nothing.
# It checks each new origin/main commit once. The last verdict is in $MAIN_RED_STATE/main-red.last (default $HOME/.cache/miniaturebeasts, outside the repo); a commit already named there prints "unchanged" and exits 0.
# For a new commit it builds a detached worktree beside the repo (miniaturebeasts-main-red), installs, runs check-all there (output: $MAIN_RED_STATE/main-red.out) and removes the worktree.
# One run at a time: a second start prints "running" and exits 0.
# Prints one line: "main-red: <short commit> <time> green" or "... red <failed rows>". Exit 1 when red, 0 otherwise.
# usage: sh tools/main-red.sh
state="${MAIN_RED_STATE:-$HOME/.cache/miniaturebeasts}"
repo=$(git -C "$(dirname "$0")" rev-parse --path-format=absolute --git-common-dir) || exit 2
repo="${repo%/.git}"
wt="$repo-main-red"
last="$state/main-red.last"
out="$state/main-red.out"
lock="$state/main-red.lock"
mkdir -p "$state"

if [ -f "$lock" ] && kill -0 "$(cat "$lock")" 2>/dev/null; then
  echo "main-red: running"
  exit 0
fi
echo $$ > "$lock"
trap 'rm -f "$lock"' EXIT

git -C "$repo" fetch --quiet origin || { echo "main-red: cannot fetch origin"; exit 2; }
commit=$(git -C "$repo" rev-parse origin/main)
if [ -f "$last" ] && [ "$(cut -d' ' -f1 "$last")" = "$commit" ]; then
  echo "main-red: unchanged"
  exit 0
fi

if [ -e "$wt" ]; then git -C "$repo" worktree remove --force "$wt" || exit 2; fi
git -C "$repo" worktree add --quiet --detach "$wt" "$commit" || exit 2
trap 'git -C "$repo" worktree remove --force "$wt"; rm -f "$lock"' EXIT

sh "$wt/tools/worktree-ready.sh" "$wt" > /dev/null || exit 2
sh "$wt/tools/check-all.sh" > "$out" 2>&1
code=$?

if [ "$code" = 0 ]; then
  verdict="green"
else
  verdict="red $(tail -1 "$out" | sed -n 's/^check-all: failed://p' | sed 's/^ *//')"
fi
line="$(echo "$commit" | cut -c1-9) $(date '+%Y-%m-%d %H:%M') $verdict"
echo "$commit $line" > "$last"
echo "main-red: $line"
[ "$code" = 0 ] || exit 1
exit 0
