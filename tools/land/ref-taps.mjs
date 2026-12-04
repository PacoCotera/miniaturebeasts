// Adds the taps and exports of the realm, roads, region and place checkers to a private reference copy (docs/land-maker-port.md rule
// 7): one tap line at the head of eight functions,
// `export` on `drainage` and `windRain`, and `export { landOf };` at the end of gen7/place.mjs. Nothing else is changed. Called by
// tools/land/ref-make.sh, which does the levels edits.
//   node tools/land/ref-taps.mjs <dir>      (<dir> holds prototypes/exploration/src/gen7; exit 1 when an edit finds no place to go)
import { readFileSync, writeFileSync } from 'node:fs';

const tap = (name, args) => ` if (globalThis.LAND_TAP) globalThis.LAND_TAP('${name}', ${args});`;
const head = (sig, name, args) => [sig, sig + tap(name, args)];

const EDITS = {
  'features.mjs': [head('export function planCuts(J) {', 'planCuts', 'J'),
    head('export function realmFeatures(J) {', 'realmFeatures', 'J')],
  'roads.mjs': [head('export function realmRoads(I) {', 'realmRoads', 'I')],
  'region.mjs': [head('export function regionAt(realm, ax, ay, pt = 0) {', 'regionAt', 'realm, ax, ay, pt'),
    head('export function attachStairs(R) {', 'attachStairs', 'R')],
  'shape.mjs': [
    ['function drainage(h, W, H) {', 'export function drainage(h, W, H) {'],
    ['function windRain(E, water, W, H) {', 'export function windRain(E, water, W, H) {'],
    head('export function erodeHeight(E, wet, W, H, iters = ERODE.ITERS, K = ERODE.K, every = ERODE.EVERY) {', 'erodeHeight',
      'E, wet, W, H'),
    head('export function windGrid(E, M0, W, H) {', 'windGrid', 'E, M0, W, H'),
    head('export function spineRanges(E, e0, avoid, W, H) {', 'spineRanges', 'E, e0, avoid, W, H'),
  ],
};

const root = process.argv[2];
if (!root) {
  console.log('usage: node tools/land/ref-taps.mjs <dir>');
  process.exit(1);
}
const gen7 = root.replace(/\/$/, '') + '/prototypes/exploration/src/gen7/';
let missing = 0;
for (const [file, pairs] of Object.entries(EDITS)) {
  let text = readFileSync(gen7 + file, 'utf8');
  for (const [from, to] of pairs) {
    if (text.includes(to)) continue;
    if (!text.includes(from)) {
      console.log(`ref-taps: ${file} has no "${from}"`);
      missing += 1;
      continue;
    }
    text = text.replace(from, to);
  }
  writeFileSync(gen7 + file, text);
}

const place = gen7 + 'place.mjs';
const placeText = readFileSync(place, 'utf8');
if (!placeText.includes('export { landOf };')) writeFileSync(place, placeText.replace(/\n*$/, '\n') + 'export { landOf };\n');
process.exit(missing === 0 ? 0 : 1);
