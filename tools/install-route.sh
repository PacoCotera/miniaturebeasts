#!/usr/bin/env bash
# Run on the web host as root (tools/deploy.sh sends it there):  bash -s -- <new rewrite.caddy>
# Installs the file as /etc/caddy/rewrite.caddy, checks the whole Caddy config with `caddy validate`, reloads Caddy.
# Idempotent: the same file again changes nothing. If the check or the reload fails the old file (or none) comes back.
# The game's own Caddyfile is never edited here; it imports /etc/caddy/rewrite*.caddy (a missing file is fine).
set -euo pipefail

new="$1"
dest=/etc/caddy/rewrite.caddy
conf=/etc/caddy/Caddyfile

if [ -f "$dest" ] && cmp -s "$new" "$dest"; then echo "route: rewrite.caddy already installed"; exit 0; fi

had=0
if [ -f "$dest" ]; then had=1; cp -p "$dest" "$dest.prev.bak"; fi
install -m 644 "$new" "$dest"

set -a
. /etc/caddy/mb.env
set +a

back() {
  if [ "$had" = 1 ]; then mv -f "$dest.prev.bak" "$dest"; else rm -f "$dest"; fi
}

if ! caddy validate --config "$conf" --adapter caddyfile >/dev/null 2>&1; then
  back
  echo "route: caddy refused the config with the new rewrite.caddy; the old state is back" >&2
  exit 1
fi
if ! systemctl reload caddy; then
  back
  systemctl reload caddy || true
  echo "route: reload failed; the old state is back" >&2
  exit 1
fi
rm -f "$dest.prev.bak"
if grep -q '^[[:space:]]*import /etc/caddy/rewrite' "$conf"; then
  echo "route: installed and caddy reloaded"
else
  echo "route: installed; the live Caddyfile has no import of it yet (it will after the game's next release)"
fi
