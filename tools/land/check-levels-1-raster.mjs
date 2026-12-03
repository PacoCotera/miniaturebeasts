// The raster part of the levels checker: the reference's levelCell is run for 12 cells a seed with a tap on each raster tool (tools/land/check-levels-1-ref.mjs makes the private copy);
// for every call the tap hands over, the reference's function and the port's run on copies of the arguments and are compared, byte for byte (tools/land/check-levels-1-adapt.mjs).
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
  const s = stats[name] || (stats[name] = { calls: 0, compared: 0, stress: 0, bad: null });
  s.calls++;
  return s;
}

// The tap: runs when the reference's function starts, before it changes anything; the answers are made on copies.
function make_tap(ref, S) {
  return (name, ...args) => {
    if (busy) return;
    const s = note(name);
    if (s.bad || !ADAPTERS[name]) return;
    busy = true;
    try {
      s.compared++;
      s.bad = ADAPTERS[name](ref.levels, S, args);
      if (!s.bad && STRESS.includes(name)) s.bad = stress(ref, S, name, args, s);
    } finally {
      busy = false;
    }
  };
}

// The tools that edit a raster are also run on copies of the call's raster with a few tiles flipped (1 in 40 and 1 in 120), so the edit paths that the land's own rasters
// rarely reach are met: each copy is one more comparison of the same kind.
function stress(ref, S, name, args, s) {
  for (const every of FLIPS) {
    const more = args.slice();
    more[0] = perturbed(args[0], every, s.stress++);
    const bad = ADAPTERS[name](ref.levels, S, more);
    if (bad) return 'stress 1 in ' + every + ': ' + bad;
  }
  return null;
}

// The cells of a seed: the first stairs' cells, then a border ring cell, a coast cell and inland ones.
function cells_of(realm, seed) {
  const st = dice_stream_new(seed * 31 + 7);
  const out = [];
  for (const s of (realm.stairs || []).slice(0, STAIR_CELLS)) out.push([s.X, s.Y]);
  out.push([0, 1 + dice_stream_below(st, RH - 2)]);
  out.push([2, 1 + dice_stream_below(st, RH - 2)]);
  while (out.length < CELLS) out.push([4 + dice_stream_below(st, RW - 8), 4 + dice_stream_below(st, RH - 8)]);
  return out;
}

export async function raster_part(ref) {
  const S = raster_new(WIN_W, WIN_H);
  if (typeof ref.levels.packBits !== 'function') {
    return { check: () => ({ key: 'no exports or taps in the reference copy', index: -1 }), report: () => missing_taps('levels-1', 'raster') };
  }
  const tap = make_tap(ref, S);
  const check = (seed) => {
    const o = levels_open(ref, seed, 400);
    globalThis.LAND_TAP = tap;
    try {
      for (const [X, Y] of cells_of(o.realm, seed)) ref.levels.levelCell(o.want, X, Y);
    } finally {
      globalThis.LAND_TAP = undefined;
    }
    for (const name of Object.keys(stats)) if (stats[name].bad) return { key: name + ': ' + stats[name].bad, index: -1 };
    return null;
  };
  const report = () => {
    let code = 0;
    for (const name of Object.keys(ADAPTERS)) {
      const s = stats[name] || { calls: 0, compared: 0, stress: 0, bad: null };
      if (name === 'blockedEdge') s.calls = s.compared = EXTRA.blockedEdge;
      const state = s.bad ? 'DIFFERENT ' + s.bad : s.calls === 0 ? 'no calls' : 'equal' + (name === 'blockedEdge' ? ' (run on the blockedAt calls arguments)' : '');
      console.log('  ' + name + ': ' + s.calls + ' calls, ' + s.compared + ' compared, ' + (s.stress ? s.stress + ' stress copies, ' : '') + state + (name in ACTED ? ', edits made ' + ACTED[name] : ''));
      if (s.bad) code = 1;
    }
    return code;
  };
  return { check, report };
}
