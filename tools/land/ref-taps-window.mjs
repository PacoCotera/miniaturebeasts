// Adds the exports and taps of the terrain-1, passes and passes-2 checkers to a private reference copy (docs/land-maker-port.md
// rule 7), which have no taps file of their own.
// gen7/place.mjs: one tap line at the head of the six window passes and of openGates, pondCauseways and cutThicketGaps, a tap before the
// returns of those three, and one export line at the end naming
// what the checkers call and the reference does not export. gen7/streams.mjs: one tap line at the head of drawStream, fallsSite,
// layBridge and bridgeList. Nothing else is changed.
// Called by tools/land/ref-make.sh. usage: node tools/land/ref-taps-window.mjs <dir>
// (idempotent; exit 1 when an edit finds no place to go)
import { readFileSync, writeFileSync } from 'node:fs';

const tap = (name, args) => `if (globalThis.LAND_TAP) globalThis.LAND_TAP('${name}', ${args});`;
// [the text of the reference, the text with the tap]; a tap at a head goes on the signature's line.
const head = (sig, name, args) => [sig, sig + ' ' + tap(name, args)];

const PLACE = [
  head('function majority(a, W, H, passes) {', 'majority', 'a, W, H, passes'),
  head('function minFeature(a, W, H, skip = () => false, never = () => false, passes = 8, toGrass = false, lane = null, hold = null) {',
    'minFeature', 'a, W, H, skip, never, passes, toGrass, lane, hold'),
  head('function breakBanks(t, W, H, sea) {', 'breakBanks', 't, W, H, sea'),
  head('function dropPools(t, W, H) {', 'dropPools', 't, W, H'),
  head('function smoothBays(t, W, H, v) {', 'smoothBays', 't, W, H, v'),
  head('function fillPockets(t, W, H, gx0, gy0, island, gate) {', 'fillPockets', 't, W, H, gx0, gy0, island, gate'),
  head('function openGates(S, t, W, H, gx0, gy0, X, Y, fordMask = null) {', 'openGates', 'S, t, W, H, gx0, gy0, X, Y, fordMask'),
  head('function pondCauseways(S, t, W, H, gx0, gy0, X, Y, walkAt, put, cellRegion) {', 'pondCauseways', 'S, t, W, H, gx0, gy0, X, Y'),
  head('function cutThicketGaps(t, W, H, gx0, gy0, wayups, gate, S, mark) {', 'cutThicketGaps', 't, W, H, gx0, gy0, wayups, gate, S, mark'),
  ['  return gate;\n}', '  ' + tap('openGates:ret', 't, gate') + '\n  return gate;\n}'],
  ['\n}\n\n// Thicket never closes a way', '\n  ' + tap('pondCauseways:ret', 't') + '\n}\n\n// Thicket never closes a way'],
  ['  return cuts;\n}', '  ' + tap('cutThicketGaps:ret', 't, gate, mark, cuts') + '\n  return cuts;\n}'],
];
const STREAMS = [
  head('export function drawStream(t, raised, mask, W, H, ox, oy, gx0, gy0, piece, nP, falls, up = 0) {', 'drawStream',
    't, raised, mask, W, H, ox, oy, gx0, gy0, piece, nP, falls, up'),
  head('export function fallsSite(raised, W, H, ox, oy, portCol, wayups, gx0, gy0) {', 'fallsSite',
    'raised, W, H, ox, oy, portCol, wayups, gx0, gy0'),
  head('export function layBridge(t, W, H, gx0, gy0, br) {', 'layBridge', 't, W, H, gx0, gy0, br'),
  head('export function bridgeList(S, portOffFn) {', 'bridgeList', 'S, portOffFn'),
];
const EXPORT_LINE = 'export { chunk, tileField, stairsOf, trailsOf, portTiles, portOff, edgeKey, coastEdges, TF, majority, '
  + 'minFeature, breakBanks, dropPools, smoothBays, fillPockets, wanderOf, openGates, pondCauseways, cutThicketGaps };';

const root = process.argv[2];
if (!root) {
  console.log('usage: node tools/land/ref-taps-window.mjs <dir>');
  process.exit(1);
}
const gen7 = root.replace(/\/$/, '') + '/prototypes/exploration/src/gen7/';
let missing = 0;

function lay(file, pairs, tail) {
  let text = readFileSync(gen7 + file, 'utf8');
  for (const [from, to] of pairs) {
    if (text.includes(to)) continue;
    if (text.split(from).length !== 2) {
      console.log(`ref-taps-window: ${file} has not exactly one "${from.slice(0, 70)}"`);
      missing += 1;
      continue;
    }
    text = text.replace(from, () => to);
  }
  if (tail && !text.includes(tail)) text = text.replace(/\n*$/, '\n') + tail + '\n';
  writeFileSync(gen7 + file, text);
}

lay('place.mjs', PLACE, EXPORT_LINE);
lay('streams.mjs', STREAMS, null);
process.exit(missing === 0 ? 0 : 1);
