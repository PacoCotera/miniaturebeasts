// The maintainability row of the gate (docs/maintainability.md, section 2 rows 1, 4 and 5; section 3 for the scores). It reads src/ through tools/src-parse.mjs, the repo's one parser.
// A unit is an outermost function; its code lines are the lines with something on them that is not a comment. Three things are counted:
//   length: units over 30 code lines (a unit with no branch at all, McCabe 1, is never listed: a record's maker reads as a table);
//   McCabe: 1, and 1 for each if, loop, case, catch, `?:`, `&&`, `||`, `??`;
//   cognitive complexity by SonarSource's rules: 1 for each if, else if, else, `?:`, switch, loop, catch, each run of one logical operator and each jump to a label,
//   and 1 more for each level of nesting the structure sits in; a function inside the unit nests its body one level and is counted in the unit.
// The gate has three kinds. NAMED OFFENDERS: the units over 30 code lines and the units over cognitive 15, each list in tools/maint-floor.json by "file function"; a new name fails, and so does a count above the floor.
// A cognitive offender carries a reason: empty means "to fix"; a sentence means a ladder that copies one rule of the reference and is kept.
// SCORE FLOORS: each layer of 20 units or more is scored 1 to 5 on length and on McCabe by the SIG bands (share of the code inside units past each cut-off, against the 4-star line);
// the floor keeps each score and, where it is 1, the worst ratio to the line, and the gate fails when a score falls or the ratio at 1 rises.
// Output: the new offenders first, then one line a layer, then one line of totals. --all lists every offender.
// --write-floor tightens the floor (fewer offenders, higher scores, a lower ratio at 1) and never loosens it; a refusal says what rose.
// The limits of check-sizes (60 lines, McCabe 10 by its text count) are not moved here.
// usage: node tools/check-maint.mjs [--all] [--write-floor]     exit code 1 when the ratchet fails
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { require_rebased } from './rebased-tree.mjs';
import { SRC_ROOT, source_files, parse_file, units_of, is_function, child_nodes } from './src-parse.mjs';

const LENGTH_MAX = 30;
const COGNITIVE_MAX = 15;
const MIN_UNITS = 20;                  // a layer of fewer units is not scored: the function measures say nothing of it
// SIG's 4-star lines, from "SIG/TÜV NORD CERT, Evaluation Criteria Trusted Product Maintainability: Guidance for Producers", v18.2, 2026-09-09, section 3 (SIG recalibrates yearly).
// They move only the score, not the gate (the gate is the floors; our hard limits are 60 lines, McCabe 10 and 5 parameters).
// The overall score of a layer is the GEOMETRIC mean of its measures' scores (geometric_mean below), as SIG's criteria v18.0 (2026-03-31) aggregate its properties:
// one high score no longer pulls up the rest. SIG v18 removed volume from the model, so the code's size is read at the review and is not a score.
export const LINE = {                  // % of the code (of a layer's lines, for coupling) allowed past each cut-off
  size: [48.0, 24.2, 9.1],             // v18.2 section 3.2: units over 15, 30, 60 code lines
  mccabe: [20.7, 7.5, 1.1],            // v18.2 section 3.3: units over McCabe 5, 10, 25
  params: [15.4, 3.4, 0.9],            // v18.2 section 3.4: units of 3 or more, 5 or more, 7 or more parameters
  coupling: [9.7, 5.3, 1.8],           // v18.2 section 3.5: modules with more than 10, 20, 50 incoming dependencies (fan-in)
  duplication: [5.8],                  // v18.2 section 3.1: redundant lines, % of the code (a clone is a block of more than 6 lines)
};
const SIZE_CUTS = [15, 30, 60];
const MCCABE_CUTS = [5, 10, 25];
const floor_file = new URL('./maint-floor.json', import.meta.url).pathname;

// One unit's McCabe number and cognitive complexity.
export function unit_measure(fn) {
  const m = { mccabe: 1, cog: 0 };
  const hit = (nest) => { m.cog += 1 + nest; };
  function visit(n, nest, op, else_if) {
    switch (n.type) {
      case 'IfStatement':
        m.mccabe += 1;
        if (else_if) m.cog += 1; else hit(nest);
        visit(n.test, nest, null, false);
        visit(n.consequent, nest + 1, null, false);
        if (n.alternate) {
          if (n.alternate.type === 'IfStatement') visit(n.alternate, nest, null, true);
          else { m.cog += 1; visit(n.alternate, nest + 1, null, false); }
        }
        return;
      case 'ConditionalExpression':
        m.mccabe += 1; hit(nest);
        visit(n.test, nest, null, false); visit(n.consequent, nest + 1, null, false); visit(n.alternate, nest + 1, null, false);
        return;
      case 'SwitchStatement':
        hit(nest);
        visit(n.discriminant, nest, null, false);
        for (const c of n.cases) { if (c.test) m.mccabe += 1; for (const s of c.consequent) visit(s, nest + 1, null, false); }
        return;
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': case 'WhileStatement': case 'DoWhileStatement':
        m.mccabe += 1; hit(nest);
        for (const c of child_nodes(n)) visit(c, c === n.body ? nest + 1 : nest, null, false);
        return;
      case 'CatchClause':
        m.mccabe += 1; hit(nest);
        visit(n.body, nest + 1, null, false);
        return;
      case 'LogicalExpression':
        m.mccabe += 1;
        if (op !== n.operator) m.cog += 1;
        visit(n.left, nest, n.operator, false); visit(n.right, nest, n.operator, false);
        return;
      case 'BreakStatement': case 'ContinueStatement':
        if (n.label) m.cog += 1;
        return;
      default:
        for (const c of child_nodes(n)) visit(c, is_function(n) && n !== fn ? nest + 1 : nest, null, false);
    }
  }
  visit(fn, 0, null, false);
  return m;
}

export const one = (n) => Math.round(n * 10) / 10;
const layer_of = (rel) => (rel.includes('/') ? rel.split('/')[0] : 'main');

// The 1 to 5 of a profile: the worst of the three bands over its line; 5 at half the line or less, 4 inside it, 3 up to one and a half times, 2 up to twice, else 1.
export function score_of(shares, line) {
  const worst = Math.max(...shares.map((s, n) => s / line[n]));
  const score = worst <= 0.5 ? 5 : worst <= 1 ? 4 : worst <= 1.5 ? 3 : worst <= 2 ? 2 : 1;
  return { score, worst: one(worst) };
}

// The overall score of a list of 1-to-5 scores: their geometric mean.
export function geometric_mean(scores) {
  return one(Math.exp(scores.reduce((a, s) => a + Math.log(s), 0) / scores.length));
}

// Every unit of src/ as { file, layer, name, line, lines, params, mccabe, cog }.
function read_units() {
  const out = [];
  for (const path of source_files()) {
    const rel = path.slice(SRC_ROOT.length);
    for (const u of units_of(parse_file(path))) {
      const m = unit_measure(u.node);
      out.push({ file: rel, layer: layer_of(rel), name: u.name, line: u.line, lines: u.code_lines, params: u.params, mccabe: m.mccabe, cog: m.cog });
    }
  }
  return out;
}

// The scores of each layer of MIN_UNITS units or more: { size, mccabe, worst_size, worst_mccabe, units }.
function layer_scores(units) {
  const layers = {};
  for (const layer of [...new Set(units.map((u) => u.layer))].sort()) {
    const mine = units.filter((u) => u.layer === layer);
    if (mine.length < MIN_UNITS) continue;
    const total = mine.reduce((a, u) => a + u.lines, 0) || 1;
    const share = (test) => one(100 * mine.filter(test).reduce((a, u) => a + u.lines, 0) / total);
    const size = score_of(SIZE_CUTS.map((cut) => share((u) => u.lines > cut)), LINE.size);
    const mccabe = score_of(MCCABE_CUTS.map((cut) => share((u) => u.mccabe > cut)), LINE.mccabe);
    layers[layer] = { units: mine.length, size: size.score, worst_size: size.worst, mccabe: mccabe.score, worst_mccabe: mccabe.worst };
  }
  return layers;
}

// What is held now: the two offender lists (key "file function", worst value kept) and the scores.
export function held_now(units) {
  const long_units = new Map();
  const cognitive = new Map();
  let branchless = 0;
  for (const u of units) {
    const key = u.file + ' ' + u.name;
    if (u.lines > LENGTH_MAX && u.mccabe === 1) branchless += 1;
    else if (u.lines > LENGTH_MAX && !(long_units.get(key) >= u.lines)) long_units.set(key, u.lines);
    if (u.cog > COGNITIVE_MAX && !(cognitive.get(key) >= u.cog)) cognitive.set(key, u.cog);
  }
  return { long_units, cognitive, branchless, layers: layer_scores(units) };
}

// The floor to write from what is held, keeping the reasons of the cognitive entries already on the old floor.
function floor_of(held, old) {
  const reasons = old ? old.cognitive.offenders : {};
  const cognitive = {};
  for (const key of [...held.cognitive.keys()].sort()) cognitive[key] = reasons[key] ?? '';
  const scores = {};
  for (const [layer, s] of Object.entries(held.layers)) {
    scores[layer] = { size: s.size, mccabe: s.mccabe };
    if (s.size === 1) scores[layer].worst_size = s.worst_size;
    if (s.mccabe === 1) scores[layer].worst_mccabe = s.worst_mccabe;
  }
  return {
    long_units: { count: held.long_units.size, offenders: [...held.long_units.keys()].sort() },
    cognitive: { count: held.cognitive.size, offenders: cognitive },
    scores,
  };
}

// What a floor would have to loosen to take what is held: [] when it only tightens.
function loosened(held, floor) {
  const out = [];
  if (held.long_units.size > floor.long_units.count) out.push('units over ' + LENGTH_MAX + ' code lines: ' + floor.long_units.count + ' -> ' + held.long_units.size);
  if (held.cognitive.size > floor.cognitive.count) out.push('units over cognitive ' + COGNITIVE_MAX + ': ' + floor.cognitive.count + ' -> ' + held.cognitive.size);
  for (const key of held.long_units.keys()) if (!floor.long_units.offenders.includes(key)) out.push('new unit over ' + LENGTH_MAX + ' code lines: ' + key);
  for (const key of held.cognitive.keys()) if (!(key in floor.cognitive.offenders)) out.push('new unit over cognitive ' + COGNITIVE_MAX + ': ' + key);
  for (const [layer, s] of Object.entries(held.layers)) out.push(...score_falls(layer, s, floor.scores[layer]));
  return out;
}

// The ways a layer's scores fall short of its floor, as sentences.
function score_falls(layer, s, kept) {
  if (!kept) return [];
  const out = [];
  for (const [what, ratio] of [['size', 'worst_size'], ['mccabe', 'worst_mccabe']]) {
    const label = what === 'size' ? 'size' : 'McCabe';
    if (s[what] < kept[what]) out.push(layer + ' ' + label + ' score fell from ' + kept[what] + ' to ' + s[what]);
    else if (s[what] === 1 && kept[what] === 1 && kept[ratio] !== undefined && s[ratio] > kept[ratio]) out.push(layer + ' ' + label + ' is 1 and its worst ratio rose from ' + kept[ratio] + ' to ' + s[ratio] + ' times the line');
  }
  return out;
}

function main() {
  const args = process.argv.slice(2);
  const units = read_units();
  const held = held_now(units);
  const over_mccabe = units.filter((u) => u.mccabe > 10).length;
  const floor = existsSync(floor_file) ? JSON.parse(readFileSync(floor_file, 'utf8')) : null;

  if (args.includes('--write-floor')) {
    require_rebased(floor_file);
    if (floor) {
      const rose = loosened(held, floor);
      if (rose.length > 0) {
        console.log('REFUSED: the floor never loosens; say why in the report and the lead decides:');
        for (const r of rose) console.log('  ' + r);
        process.exit(1);
      }
    }
    writeFileSync(floor_file, JSON.stringify(floor_of(held, floor), null, 1) + '\n');
    console.log('floor written: ' + floor_file);
    process.exit(0);
  }

  if (floor === null) { console.log('no tools/maint-floor.json yet (node tools/check-maint.mjs --write-floor)'); process.exit(1); }

  const bad = loosened(held, floor);
  const fresh_long = [...held.long_units].filter(([key]) => !floor.long_units.offenders.includes(key));
  const fresh_cog = [...held.cognitive].filter(([key]) => !(key in floor.cognitive.offenders));
  for (const [key, lines] of fresh_long) console.log('NEW unit over ' + LENGTH_MAX + ' code lines: ' + key + ' (' + lines + ' code lines)');
  for (const [key, cog] of fresh_cog) console.log('NEW unit over cognitive ' + COGNITIVE_MAX + ': ' + key + ' (cognitive ' + cog + ')');
  for (const text of bad) if (!text.startsWith('new unit')) console.log('RATCHET: ' + text);
  if (args.includes('--all')) {
    for (const [key, lines] of held.long_units) console.log('  unit over ' + LENGTH_MAX + ' code lines: ' + key + ' (' + lines + ' code lines)');
    for (const [key, cog] of held.cognitive) console.log('  unit over cognitive ' + COGNITIVE_MAX + ': ' + key + ' (cognitive ' + cog + (floor.cognitive.offenders[key] ? '; kept: ' + floor.cognitive.offenders[key] : '') + ')');
  }
  const cog_by_layer = {};
  for (const key of held.cognitive.keys()) { const layer = layer_of(key.split(' ')[0]); cog_by_layer[layer] = (cog_by_layer[layer] || 0) + 1; }
  for (const [layer, s] of Object.entries(held.layers)) {
    const kept = floor.scores[layer];
    console.log(layer + ': size ' + s.size + ' (floor ' + (kept ? kept.size : '-') + ', worst ' + s.worst_size + ' times the line), McCabe ' + s.mccabe + ' (floor ' + (kept ? kept.mccabe : '-') + ', worst ' + s.worst_mccabe + '), cognitive over ' + COGNITIVE_MAX + ': ' + (cog_by_layer[layer] || 0) + ', ' + s.units + ' units');
  }
  console.log('maint: units over ' + LENGTH_MAX + ' code lines: ' + held.long_units.size + ' listed (floor ' + floor.long_units.count + ') and ' + held.branchless + ' without a branch; units over McCabe 10: ' + over_mccabe + ' (not gated here; check-sizes holds the limit); units over cognitive ' + COGNITIVE_MAX + ': ' + held.cognitive.size + ' (floor ' + floor.cognitive.count + ') -> ' + (bad.length === 0 ? 'ok' : 'FAILED'));
  const lower = held.long_units.size < floor.long_units.count || held.cognitive.size < floor.cognitive.count
    || Object.entries(held.layers).some(([layer, s]) => floor.scores[layer] && (s.size > floor.scores[layer].size || s.mccabe > floor.scores[layer].mccabe));
  if (bad.length === 0 && lower) console.log('tighten the floor with --write-floor in the same commit');
  process.exit(bad.length === 0 ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
