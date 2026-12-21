// What a seed's files still read from the reference's page (commit f901589), behind `--ref <reference tree>`: the rewrite has no rule for
// them (the page's every key is asked for; these are the ones the port and the rewrite's own rules cannot answer):
//   range     tierOf(S.tier).range                          index.html:1569 (the Probe's first tier's reach in cells)
//   reach     setOutReach('weather', start).reach           index.html:1705 and reachCells (the cells a set-out
//   from the start reaches), for each start place
//   named     reach + reachWaterIn(G, reach, start, range)  index.html reachWaterIn (the cells the reach names: the reach
//   and the water beside it), for each start place
//   sides     crossReason(cell, dir, true), N S W E         index.html:2618 (why the Probe cannot step out of a cell by a side,
//   with every neighbour in range and no mibi along)
// One page serves a seed: newWorld starts it, a set-out from the first start gives the page an expedition to ask crossReason in, and its
// range is raised so no side is "past the range".
// The rules behind reach, named and range live in the reference's logic/map-rules.mjs
// (reachCellsIn, reachWaterIn, tierOf); the page calls them.
//   open_page(tree)        the reference's page harness from the tree (prototypes/exploration/tests/page-harness.mjs): a function that
//   makes a page
//   page_answers(page, seed)  { range, starts, reach, named, sides } of the seed: starts the cells of G.spawns; reach[i], named[i] the
//   cells of start i; sides[cell * 4 + side] the codes of SIDE_ANSWERS below.
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { HOME_SLOT, is_home, slot_biome_word } from './land-slot.mjs';

const CELLS = 320;
const SIDE_DIRS = ['up', 'down', 'left', 'right'];

// What crossReason(cell, dir, true) answers for a side with every neighbour in range and no mibi along, and the code the
// manifest's `sides` holds for it (docs/place-format.md).
// Codes 0 open; 1 the map's edge with more land beyond (the page's 'range' kind; also the side toward a land already open, below); 2-6
//   closed; 7-9 gates. An answer not listed stops
// the bake. A cliff answer's tail (stairs seen) is
// play state, so it is read by its start.
export const SIDE_ANSWERS = [
  [0, null],
  [1, 'More land · opens as you explore'],
  [2, 'Wide water · no way across'],
  [3, 'High cliffs · no way past'],
  [4, 'Cliff · too steep'],
  [5, 'Fast water · needs a swimmer'],
  [6, 'Wide water · too deep to cross'],
  [7, 'Loose scree · needs a rambler'],
  [8, 'Earth bank · needs a digger'],
  [9, 'Muddy water · needs a rambler'],
];
// The codes the page's openingKind calls 'closed' (a wide water, a cliff, the map's edge); the
// open, the range and the gate codes are ways in.
export const CLOSED_CODES = [2, 3, 4, 5, 6];

// The side toward a land already open: the page names it ("the Meadows · start an expedition there"), and the game reads which land
//   lies beyond from
// the slot, so it is the same code as more land: 1.
const OPEN_BEYOND = 'start an expedition there';

export function side_code(answer) {
  if (answer !== null && answer.endsWith(OPEN_BEYOND)) return 1;
  for (const [code, text] of SIDE_ANSWERS) {
    if (text === null ? answer === null : (code === 4 ? answer !== null && answer.startsWith(text) : answer === text)) return code;
  }
  throw new Error('a side answer with no code: ' + answer);
}

export async function open_page(tree) {
  const harness = await import(pathToFileURL(join(tree, 'prototypes/exploration/tests/page-harness.mjs')).href);
  return () => harness.makePage({ console: 'silent' });
}

// The land at `slot` of the realm of the seed: for a slot other than the centre the page has no door, so the land is put on its region
//   list (the record
// of a region of the biome fells, as a new game makes one) and mounted before the questions (lands-way-in-arch-1 trial-sides.mjs).
export function page_answers(make_page, seed, slot = HOME_SLOT) {
  const page = make_page();
  page.run(`newWorld(${seed});`);
  if (!is_home(slot)) {
    const biome = slot_biome_word(seed, slot);
    page.run(`S.regions.push({ id: 'g2', n: 2, kind: 'home', biome: '${biome}', slot: [${slot[0]}, ${slot[1]}], ev: null, name: null,
      seed: S.regions[0].seed, gen: 7, opened: 0, openedTurn: 0, turnSeen: S.turn, closes: null, closed: false, exploredN: 0, seenN: 0,
      map: { seen: { rev: new Array(320).fill(0), been: new Array(320).fill(0), into: new Array(320).fill(0), walked: {}, tile: {} },
        signs: {}, pins: [], cells: {}, pods: [], cr: [], opened: {}, lastStorm: null } });
    mountRegion('g2');`);
  }
  page.run(`startExpedition('weather', G.spawns[0]); S.exp.range = 99;`);
  const reach = JSON.parse(page.run(`JSON.stringify((() => {
    const out = { starts: G.spawns.slice(), range: tierOf(S.tier).range, reach: [], named: [] };
    for (const c of out.starts) {
      const o = setOutReach('weather', c);
      out.reach.push(o.reach);
      out.named.push(Array.from(new Set([...o.reach, ...reachWaterIn(G, o.reach, c, o.range)])));
    }
    return out; })())`));
  const words = JSON.parse(page.run(`JSON.stringify(Array.from({ length: ${CELLS} },
    (_, c) => ${JSON.stringify(SIDE_DIRS)}.map((d) => crossReason(c, d, true))))`));
  if (JSON.parse(page.run('JSON.stringify(!!(canSure() || canBank()))'))) throw new Error('a mibi is along');
  const sides = new Uint8Array(CELLS * 4);
  for (let cell = 0; cell < CELLS; cell++) for (let side = 0; side < 4; side++) sides[cell * 4 + side] = side_code(words[cell][side]);
  return { range: reach.range, starts: reach.starts, reach: reach.reach, named: reach.named, sides };
}
