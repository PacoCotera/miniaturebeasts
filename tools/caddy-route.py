#!/usr/bin/env python3
# Run on the web host as root (tools/deploy.sh sends it there): makes sure /etc/caddy/Caddyfile serves /rewrite/ from /srv/companion-lvgl/current.
# It adds one block before the site's last, unmatched `handle {` (the one that serves the game), checks the file with `caddy validate`,
# installs it and reloads Caddy; if the check or the reload fails the old file stays or comes back. Nothing else in the file is touched.
# The game's own deploy re-installs /etc/caddy/Caddyfile from each release, which removes this block: run tools/deploy.sh again and it is put back.
import os, re, shutil, subprocess, sys

FILE = '/etc/caddy/Caddyfile'
MARK = '# companion-lvgl: the Companion rewrite'
BLOCK = '''\t# companion-lvgl: the Companion rewrite, static files from /srv/companion-lvgl/current, public like /play (tools/caddy-route.py adds this block)
\thandle /rewrite {
\t\tredir * /rewrite/ 301
\t}
\thandle_path /rewrite/* {
\t\troot * /srv/companion-lvgl/current
\t\theader Cache-Control "no-cache"
\t\tencode zstd gzip
\t\tfile_server
\t}
'''


def env_of(path):
    out = dict(os.environ)
    for line in open(path):
        line = line.strip()
        if line and not line.startswith('#') and '=' in line:
            k, v = line.split('=', 1)
            out[k] = v
    return out


def validate(path, env):
    r = subprocess.run(['caddy', 'validate', '--config', path, '--adapter', 'caddyfile'], env=env, capture_output=True, text=True)
    return r.returncode == 0, r.stderr[-600:]


def main():
    text = open(FILE).read()
    if MARK in text:
        print('route: already in the Caddyfile')
        return 0
    at = [m.start() for m in re.finditer(r'^\thandle \{$', text, re.M)]
    if not at:
        print('route: no unmatched handle block found; nothing changed')
        return 1
    new = text[:at[-1]] + BLOCK + text[at[-1]:]
    env = env_of('/etc/caddy/mb.env')
    tmp = FILE + '.rewrite-new'
    open(tmp, 'w').write(new)
    ok, why = validate(tmp, env)
    if not ok:
        os.remove(tmp)
        print('route: caddy refused the new file; nothing changed\n' + why)
        return 1
    shutil.copy2(FILE, FILE + '.pre-rewrite')
    os.replace(tmp, FILE)
    r = subprocess.run(['systemctl', 'reload', 'caddy'])
    if r.returncode != 0:
        shutil.copy2(FILE + '.pre-rewrite', FILE)
        subprocess.run(['systemctl', 'reload', 'caddy'])
        print('route: reload failed; the old file is back')
        return 1
    print('route: added and caddy reloaded')
    return 0


sys.exit(main())
