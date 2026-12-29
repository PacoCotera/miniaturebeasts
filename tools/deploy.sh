#!/usr/bin/env bash
# Puts the game on the web host at https://miniaturebeasts.com/play/, by hand, from the dev machine, in ONE command:  tools/deploy.sh [web dir]     (default: the page tools/stage-web.sh lays out)
# The host's folder is still /srv/companion-lvgl (its old name, kept: renaming it means moving the releases and the route's root together).
#   1. copies the build to /srv/companion-lvgl/releases/<commit> on the web host (the page, its scripts, the module; not the spike's measuring page or the 32-bit build, both named at the top of the folder only: the Station's own ui/specs/measure.mjs goes)
#   2. writes build.json beside it (the commit, the time, the first line of the commit, and the game's release name where it has one: tools/release-name.sh)
#   3. installs tools/rewrite.caddy as /etc/caddy/rewrite.caddy on the web host (tools/install-route.sh: idempotent, `caddy validate`, then reload); the game's Caddyfile imports /etc/caddy/rewrite*.caddy, so a game release keeps the route
#   4. points `current` at the release, keeps the last five releases
#   5. ships the site: the repo's website/ (when it has one) to /srv/companion-lvgl/site/releases/<commit> the same way (staged under .part, index.html checked, moved whole, `site/current` pointed at it, last five kept); served at the root of the site by tools/rewrite.caddy (paths the site has; the rest falls through to the old site).
#   6. fetches build.json once from the public URL, and the site's build.json at the root
# Without baked/land it stops; `tools/deploy.sh --no-land [web dir]` goes on and says the release has no land.
# Going back is pointing `current` at the release before:  ssh mbweb 'ln -sfn /srv/companion-lvgl/releases/<commit> /srv/companion-lvgl/current.new && mv -T /srv/companion-lvgl/current.new /srv/companion-lvgl/current'
# Going back for the site is the same, on its own link:  ssh mbweb 'ln -sfn /srv/companion-lvgl/site/releases/<commit> /srv/companion-lvgl/site/current.new && mv -T /srv/companion-lvgl/site/current.new /srv/companion-lvgl/site/current'
# The game's own folders, releases and config are never touched: /etc/caddy/Caddyfile is not edited, only /etc/caddy/rewrite.caddy is written.
set -euo pipefail

here="$(cd "$(dirname "$0")/.." && pwd)"
no_land=0
if [ "${1:-}" = "--no-land" ]; then no_land=1; shift; fi
web="${1:-$("$here/tools/stage-web.sh")}"
host="${MB_WEB_HOST:-mbweb}"
root=/srv/companion-lvgl
url="${REWRITE_URL:-https://miniaturebeasts.com/play/}"

if [ ! -f "$web/index.html" ]; then echo "deploy: no index.html in $web" >&2; exit 1; fi
if [ ! -d "$here/baked/land" ] && [ "$no_land" != 1 ]; then
  echo "deploy: STOP: baked/land is not there in $here: this release would have no land (no places to walk). Link it with: bash tools/worktree-ready.sh $here   or give --no-land as the first argument to go on without." >&2
  exit 1
fi
# The spike's own build (spike/web) has no src/ or baked/: shipped, it cannot load the game and fails late, at the land link below (rewrite-rigs-1 and rewrite-main-1 ran it with no argument)
if [ ! -d "$web/src" ] || [ ! -d "$web/baked" ]; then echo "deploy: $web is not a staged page (no src/ or baked/); pass the folder tools/stage-web.sh prints, or pass none" >&2; exit 1; fi
commit="$(git -C "$here" rev-parse --short HEAD)"
if [ -n "$(git -C "$here" status --porcelain -- "$web")" ]; then echo "deploy: $web has changes that are not committed; the build is named by a commit" >&2; exit 1; fi

stamp="$(mktemp -d)"
trap 'rm -rf "$stamp"' EXIT
subject="$(git -C "$here" log -1 --format=%s | sed 's/"/\\"/g')"
release="$(bash "$here/tools/release-name.sh")"
name_field=""
if [ -n "$release" ]; then name_field=",\"name\":\"$release\""; fi
printf '{"build":"miniaturebeasts","commit":"%s","builtAt":"%s"%s,"subject":"%s"}\n' "$commit" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$name_field" "$subject" > "$stamp/build.json"

# the land version this release reads (the only one uploaded) and the room on the host: versions no release that stays asks for go BEFORE anything is sent (tools/prune-lands.sh runs on the host)
land_version="$(sed -n "s/.*SET_LAND_VERSION *= *['\"\`]\([^'\"\`]*\)['\"\`].*/\1/p" "$web/src/data/sets.mjs" 2>/dev/null | head -n 1 || true)"
if [ "$no_land" != 1 ] && { [ -z "$land_version" ] || [ ! -d "$here/baked/land/$land_version" ]; }; then echo "deploy: STOP: SET_LAND_VERSION in $web/src/data/sets.mjs ('$land_version') is not a folder in $here/baked/land" >&2; exit 1; fi
ssh "$host" "sudo mkdir -p $root/releases && sudo chown -R \$(id -un) $root && rm -rf $root/releases/$commit.part"
ssh "$host" "bash -s -- $root '$land_version'" < "$here/tools/prune-lands.sh"
rsync -a --delete --exclude '/measure.*' --exclude '/dist32' "$web/" "$host:$root/releases/$commit.part/"
rsync -a "$stamp/build.json" "$host:$root/releases/$commit.part/build.json"
# The baked land (baked/land/<version>/seeds/<seed>/: every cell of every seed, about a gigabyte) is put on the host once, in $root/land/<version>/, outside the releases that are kept five at a time; each release's
# baked/land is a link to it. The page fetches a place from it as a walk comes to one. A version folder is replaced whole, so a rebake never leaves a mix; only the version this release reads is sent; the folders of other versions stay while a kept release reads them (tools/prune-lands.sh removes the rest before the upload).
if [ -d "$here/baked/land" ]; then
  ssh "$host" "mkdir -p $root/land"
  rsync -az --delete --exclude '*.log' "$here/baked/land/$land_version/" "$host:$root/land/$land_version/"
  ssh "$host" "chmod -R a+rX $root/land && ln -sfn $root/land $root/releases/$commit.part/baked/land"
else
  echo "deploy: --no-land given: this release has NO LAND (baked/land is not there)" >&2
fi
ssh "$host" "chmod -R a+rX $root/releases/$commit.part && rm -rf $root/releases/$commit && mv -T $root/releases/$commit.part $root/releases/$commit"

rsync -a "$here/tools/rewrite.caddy" "$host:$root/rewrite.caddy.new"
ssh "$host" "sudo bash -s -- $root/rewrite.caddy.new" < "$here/tools/install-route.sh"

ssh "$host" "ln -sfn $root/releases/$commit $root/current.new && mv -T $root/current.new $root/current && ls -1dt $root/releases/* | tail -n +6 | xargs -r rm -rf"

echo "deployed $commit to $host:$root/releases/$commit"
curl -fsS "${url}build.json"

# the site: website/ ships beside the game, one release per commit, served at the root (tools/rewrite.caddy)
if [ -f "$here/website/index.html" ]; then
  site="$root/site"
  ssh "$host" "mkdir -p $site/releases && rm -rf $site/releases/$commit.part"
  rsync -a --delete "$here/website/" "$host:$site/releases/$commit.part/"
  rsync -a "$stamp/build.json" "$host:$site/releases/$commit.part/build.json"
  ssh "$host" "test -s $site/releases/$commit.part/index.html && chmod -R a+rX $site/releases/$commit.part && rm -rf $site/releases/$commit && mv -T $site/releases/$commit.part $site/releases/$commit"
  ssh "$host" "ln -sfn $site/releases/$commit $site/current.new && mv -T $site/current.new $site/current && ls -1dt $site/releases/* | tail -n +6 | xargs -r rm -rf"
  echo "deployed the site $commit to $host:$site/releases/$commit"
  curl -fsS "${url%/play/}/build.json"
else
  echo "deploy: no website/index.html in this commit: no site shipped" >&2
fi
