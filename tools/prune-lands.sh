#!/usr/bin/env bash
# Runs on the web host BEFORE a deploy uploads anything (tools/deploy.sh sends it with `ssh host bash -s -- <root> <new version> [--list]`):
# removes the land versions in <root>/land that neither the new release nor the releases that stay asks for. The new release pushes the
# oldest of five out, so the newest four existing releases stay. Each release asks for one version: SET_LAND_VERSION in its src/data/sets.mjs.
# The highest version always stays. If any kept release gives no version, it prints which one and removes NOTHING (exit 0, the deploy goes on).
# With --list it only prints what it would remove.
set -euo pipefail
root=$1; new=$2; list="${3:-}"
cd "$root"
[ -d land ] || exit 0
if [ -z "$new" ]; then echo "prune-lands: the new release names no land version: nothing removed"; exit 0; fi
keep="$(ls -1v land | tail -n 1) $new"
for r in $(ls -1dt releases/* 2>/dev/null | grep -v '\.part$' | head -n 4); do
  v="$(sed -n "s/.*SET_LAND_VERSION *= *['\"\`]\([^'\"\`]*\)['\"\`].*/\1/p" "$r/src/data/sets.mjs" 2>/dev/null | head -n 1 || true)"
  if [ -z "$v" ]; then echo "prune-lands: $r gives no land version: nothing removed"; exit 0; fi
  keep="$keep $v"
done
for d in land/*/; do
  name="$(basename "$d")"
  case " $keep " in *" $name "*) continue ;; esac
  if [ "$list" = "--list" ]; then echo "would remove land/$name"; else rm -rf "$d"; echo "removed land/$name"; fi
done
