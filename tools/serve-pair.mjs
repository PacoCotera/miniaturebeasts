// Serves the rewrite and the staged Station together on localhost, on two origins (two ports of 127.0.0.1): a browser
// keeps its store per origin, so what the rewrite
// stores and what the Station stores can never meet, and neither can meet the live game's (that is on another host
// altogether). Step 9 section 4 of the step-9 brief.
//   origin A  the rewrite: its folder at /, and the staged Station's tree at /station-ref/ (where the page
//   that frames both finds it, on its own origin)
//   origin B  the staged Station alone: its tree at /, so the Station opens as a page of its own at /prototypes/station/
// Nothing answers /caddy-api or /no-caddy: the Station has no painting service here.
//   usage: node tools/serve-pair.mjs [--rewrite <folder>] [--station <folder>] [--port-a N] [--port-b N]
//   defaults: the repo root as the rewrite (its page is /src/index.html) and .scratch/station-stage/station-ref (made by
//   tools/stage-station.sh); ports 8771 and 8772.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8',
};
const SAFE_MOUNT = '/station-ref/';

// The page this server hands out is marked as a test harness's (data-harness on <html>): its Companion screen stays 450 x 600 on the page,
// one pixel to a pixel, as every still of `#screen` is compared
// with the reference's. Players on the web build have no mark and see the frame as the live page draws it (platform/frame-fit.mjs). A look
// at the frame itself asks for `harness: false`.
const MARK = (body) => Buffer.from(body.toString('utf8').replace('<html lang="en">', '<html lang="en" data-harness="1">'));

async function send(res, base, rel, mark = false) {
  let file = join(base, normalize(rel));
  if (file !== base && !file.startsWith(base + '/')) { res.writeHead(403).end(); return; }
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    let body = await readFile(file);
    if (mark && rel.endsWith('/src/index.html')) body = MARK(body);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    // the Station's footer and notice line read ../../build.json; a local run has none, so it is told "local"
    if (rel.endsWith('/build.json')) { res.writeHead(200,
      { 'content-type': 'application/json', 'cache-control': 'no-store' }).end('{"commit":"local","short":"local"}'); return; }
    res.writeHead(404).end('not found');
  }
}

function listen(server, port) {
  return new Promise((done, fail) => { server.once('error', fail); server.listen(port, '127.0.0.1', () => done(server)); });
}

export async function servePair({ rewrite, station, portA = 0, portB = 0, harness = true }) {
  const rw = resolve(rewrite), st = resolve(station);
  const pathOf = (req) => decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const rewrite_server = createServer((req, res) => {
    const path = pathOf(req);
    if (path.startsWith(SAFE_MOUNT)) send(res, st, path.slice(SAFE_MOUNT.length - 1));
    else send(res, rw, path, harness);
  });
  const station_server = createServer((req, res) => { send(res, st, pathOf(req)); });
  await listen(rewrite_server, portA);
  await listen(station_server, portB);
  const origin = (server) => 'http://127.0.0.1:' + server.address().port;
  return { rewriteOrigin: origin(rewrite_server), stationOrigin: origin(station_server), close: () => { rewrite_server.close();
    station_server.close(); } };
}

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? process.argv[i + 1] : fallback;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const pair = await servePair({
    rewrite: arg('rewrite', root),
    station: arg('station', join(root, '.scratch/station-stage/station-ref')),
    portA: Number(arg('port-a', 8771)),
    portB: Number(arg('port-b', 8772)),
  });
  console.log('the rewrite  ' + pair.rewriteOrigin + '/src/index.html   (the Station also at ' + pair.rewriteOrigin + SAFE_MOUNT
    + 'prototypes/station/?embed)');
  console.log('the Station  ' + pair.stationOrigin + '/prototypes/station/');
}
