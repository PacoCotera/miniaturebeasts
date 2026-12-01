#!/usr/bin/env bash
# Puts the web build on the web host, by hand, from the dev machine:  tools/deploy.sh [web dir]     (default: spike/web)
#   1. copies the build to /srv/companion-lvgl/releases/<commit> on the web host (the page, its scripts, the module; not the spike's measuring page or the 32-bit build)
#   2. writes build.json beside it (the commit, the time, the first line of the commit)
#   3. makes sure the web host's Caddy serves /rewrite/ from /srv/companion-lvgl/current (tools/caddy-route.py; a game release removes the route, running this again puts it back)
#   4. points `current` at the release, keeps the last five releases
#   5. fetches build.json once from the public URL
# Going back is pointing `current` at the release before:  ssh mbweb 'ln -sfn /srv/companion-lvgl/releases/<commit> /srv/companion-lvgl/current.new && mv -T /srv/companion-lvgl/current.new /srv/companion-lvgl/current'
# The game's own folders, releases and config are never touched except the one block step 3 adds to /etc/caddy/Caddyfile.
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
web="${1:-$here/spike/web}"
host="${MB_WEB_HOST:-mbweb}"
root=/srv/companion-lvgl
url="${REWRITE_URL:-https://miniaturebeasts.com/rewrite/}"

if [ ! -f "$web/index.html" ]; then echo "deploy: no index.html in $web" >&2; exit 1; fi
commit="$(git -C "$here" rev-parse --short HEAD)"
if [ -n "$(git -C "$here" status --porcelain -- "$web")" ]; then echo "deploy: $web has changes that are not committed; the build is named by a commit" >&2; exit 1; fi

stamp="$(mktemp -d)"
trap 'rm -rf "$stamp"' EXIT
subject="$(git -C "$here" log -1 --format=%s | sed 's/"/\\"/g')"
printf '{"build":"companion-lvgl","commit":"%s","builtAt":"%s","subject":"%s"}\n' "$commit" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$subject" > "$stamp/build.json"

ssh "$host" "sudo mkdir -p $root/releases && sudo chown -R \$(id -un) $root && rm -rf $root/releases/$commit.part"
rsync -a --delete --exclude 'measure.*' --exclude 'dist32' "$web/" "$host:$root/releases/$commit.part/"
rsync -a "$stamp/build.json" "$host:$root/releases/$commit.part/build.json"
ssh "$host" "chmod -R a+rX $root/releases/$commit.part && rm -rf $root/releases/$commit && mv -T $root/releases/$commit.part $root/releases/$commit"

ssh "$host" 'sudo python3 -' < "$here/tools/caddy-route.py"

ssh "$host" "ln -sfn $root/releases/$commit $root/current.new && mv -T $root/current.new $root/current && ls -1dt $root/releases/* | tail -n +6 | xargs -r rm -rf"

echo "deployed $commit to $host:$root/releases/$commit"
curl -fsS "${url}build.json"
