#!/usr/bin/env bash
# Runs on the web host (tools/deploy.sh sends it with `ssh host bash -s -- <root> [--list]`): removes the land versions in <root>/land
# that none of the kept releases (the newest five in <root>/releases) asks for. Each release asks for one version: SET_LAND_VERSION
# in its src/data/sets.mjs. The highest version always stays. With --list it only prints what it would remove.
set -euo pipefail
root=$1; list="${2:-}"
cd "$root"
keep="$(ls -1v land | tail -n 1)"
for r in $(ls -1dt releases/* | head -n 5); do
  v="$(sed -n "s/.*SET_LAND_VERSION *= *'\([^']*\)'.*/\1/p" "$r/src/data/sets.mjs" 2>/dev/null | head -n 1)"
  keep="$keep $v"
done
for d in land/*/; do
  name="$(basename "$d")"
  case " $keep " in *" $name "*) continue ;; esac
  if [ "$list" = "--list" ]; then echo "would remove land/$name"; else rm -rf "$d"; echo "removed land/$name"; fi
done
