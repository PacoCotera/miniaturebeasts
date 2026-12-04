// The raster part of the levels checker: the reference's levelCell is run for 12 cells a seed with a tap on each raster tool
// (tools/land/check-levels-1-ref.mjs makes the private copy);
// for every call the tap hands over, the reference's function and the port's run on copies of the arguments and are compared, byte
// for byte (tools/land/check-levels-1-adapt.mjs).
// The cells: the first stairs' cells (held tiles, pockets), the border ring, the coast, inland.
import { readFileSync } from 'node:fs';
import { missing_taps } from './ref.mjs';
import { dice_stream_new, dice_stream_below } from '../../src/rules/dice.mjs';
import { RW, RH } from '../../src/land/realm-k.mjs';
import { CW, CH } from '../../src/land/levels-k.mjs';
import { raster_new } from '../../src/land/levels-raster.mjs';
import { ADAPTERS, ACTED, EXTRA, perturbed } from './check-levels-1-adapt.mjs';
import { levels_open } from './check-levels-1-field.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));
const CELLS = 12;
const STAIR_CELLS = 4;
const WIN_W = (2 * RULE.window + 1) * CW;
const WIN_H = (2 * RULE.window + 1) * CH;

const STRESS = ['fixPatterns', 'dropSmall', 'cleanup', 'fixGaps', 'flattenBumps', 'fixLeft', 'openClose', 'walkParts'];
const FLIPS = [40, 120];
const stats = {};
let busy = false;

function note(name, msg) {
  const stat = stats[name] || (stats[name] = { calls: 0, compared: 0, stress: 0, bad: null });
  stat.calls++;
  return stat;
}

// The tap: runs when the reference's function starts, before it changes anything; the answers are made on copies.
function make_tap(ref, scratch) {
  return (name, ...args) => {
    if (busy) return;
    const stat = note(name);
    if (stat.bad || !ADAPTERS[name]) return;
    busy = true;
    try {
      stat.compared++;
      stat.bad = ADAPTERS[name](ref.levels, scratch, args);
      if (!stat.bad && STRESS.includes(name)) stat.bad = stress(ref, scratch, name, args, stat);
    } finally {
      busy = false;
    }
  };
}

// The tools that edit a raster are also run on copies of the call's raster with a few tiles flipped (1 in 40 and 1 in 120),
// so the edit paths that the land's own rasters
// rarely reach are met: each copy is one more comparison of the same kind.
function stress(ref, scratch, name, args, stat) {
  for (const every of FLIPS) {
    const more = args.slice();
    more[0] = perturbed(args[0], every, stat.stress++);
    const bad = ADAPTERS[name](ref.levels, scratch, more);
    if (bad) return 'stress 1 in ' + every + ': ' + bad;
  }
  return null;
}

// The cells of a seed: the first stairs' cells, then a border ring cell, a coast cell and inland ones.
function cells_of(realm, seed) {
  const st = dice_stream_new(seed * 31 + 7);
  const out = [];
  for (const stair of (realm.stairs || []).slice(0, STAIR_CELLS)) out.push([stair.X, stair.Y]);
  out.push([0, 1 + dice_stream_below(st, RH - 2)]);
  out.push([2, 1 + dice_stream_below(st, RH - 2)]);
  while (out.length < CELLS) out.push([4 + dice_stream_below(st, RW - 8), 4 + dice_stream_below(st, RH - 8)]);
  return out;
}

// What an adapter's calls showed, as the end of its report line.
function adapter_state(name, stat) {
  if (stat.bad) return 'DIFFERENT ' + stat.bad;
  if (stat.calls === 0) return 'no calls';
  return 'equal' + (name === 'blockedEdge' ? ' (run on the blockedAt calls arguments)' : '');
}

// One line for each adapter: its calls and what they showed; 1 when any differed.
function report_adapters() {
  let code = 0;
  for (const name of Object.keys(ADAPTERS)) {
    const stat = stats[name] || { calls: 0, compared: 0, stress: 0, bad: null };
    if (name === 'blockedEdge') stat.calls = stat.compared = EXTRA.blockedEdge;
    console.log('  ' + name + ': ' + stat.calls + ' calls, ' + stat.compared + ' compared, '
      + (stat.stress ? stat.stress + ' stress copies, ' : '') + adapter_state(name, stat)
      + (name in ACTED ? ', edits made ' + ACTED[name] : ''));
    if (stat.bad) code = 1;
  }
  return code;
}

export async function raster_part(ref) {
  const scratch = raster_new(WIN_W, WIN_H);
  if (typeof ref.levels.packBits !== 'function') {
    return { check: () => ({ key: 'no exports or taps in the reference copy', index: -1 }),
      report: () => missing_taps('levels-1', 'raster') };
  }
  const tap = make_tap(ref, scratch);
  const check = (seed) => {
    const opened = levels_open(ref, seed, 400);
    globalThis.LAND_TAP = tap;
    try {
      for (const [slot_x, slot_y] of cells_of(opened.realm, seed)) ref.levels.levelCell(opened.want, slot_x, slot_y);
    } finally {
      globalThis.LAND_TAP = undefined;
    }
    for (const name of Object.keys(stats)) if (stats[name].bad) return { key: name + ': ' + stats[name].bad, index: -1 };
    return null;
  };
  return { check, report: report_adapters };
}
