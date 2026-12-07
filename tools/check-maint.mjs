// The maintainability row of the gate (docs/maintainability.md, section 2 rows 1, 4 and 5; section 3 for the scores). It reads src/ and
// tools/ through tools/src-parse.mjs, the repo's one parser (tools/ is code a maintainer reads too; lead, 12-03).
// TWO FOLDERS: each folder has its own floor in tools/maint-floor.json ({ src: {...}, tools: {...} }) and its own scores (the layers of
// src/; tools/ is one layer, `tools`); the output gives each folder's count and the SUM.
// A file moved between the folders lowers one count and raises the other by the same, so the offender counts are gated on the sum (the two
// floors added) and an offender that only changed folder is not a new one (tools/folder-floor.mjs).
// A unit is an outermost function; its code lines are the lines with something on them that is not a comment. Three things are counted:
//   length: units over 30 code lines (a unit with no branch at all, McCabe 1, is never listed: a record's maker reads as a table);
//   McCabe: 1, and 1 for each if, loop, case, catch, `?:`, `&&`, `||`, `??`;
//   cognitive complexity by SonarSource's rules: 1 for each if, else if, else, `?:`, switch, loop, catch, each run of
//   one logical operator and each jump to a label,
//   and 1 more for each level of nesting the structure sits in; a function inside the unit nests
//   its body one level and is counted in the unit.
// The gate has three kinds. NAMED OFFENDERS: the units over 30 code lines and the units over cognitive 15, each list in
// tools/maint-floor.json by "file function"; a new name fails, and so does a count above the floor.
// A cognitive offender carries a reason: empty means "to fix"; a sentence means a ladder that copies one rule of the reference and is kept.
// SCORE FLOORS: each layer of 20 units or more is scored 1 to 5 on length and on McCabe by the SIG bands (share of the code inside
// units past each cut-off, against the 4-star line);
// the floor keeps each score and, where it is 1, the worst ratio to the line, and the gate
// fails when a score falls or the ratio at 1 rises.
// Output: the new offenders first, then one line a layer, then one line of totals. --all lists every offender.
// --write-floor tightens the floor (fewer offenders, higher scores, a lower ratio at 1) and never loosens it; a refusal says what rose.
// The one place it creates a floor is a folder the file has no entry for yet: that entry is written from today's counts
// (tools/ on 12-03); every later write only tightens.
// The limits of check-sizes (60 lines, McCabe 10 by its text count) are not moved here.
// Row 8, the glossary: every short part of a name (tools/short-words.mjs) is a line of docs/names.md; one not listed fails (below).
// usage: node tools/check-maint.mjs [--all] [--write-floor]     exit code 1 when the ratchet fails
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { require_rebased } from './rebased-tree.mjs';
import { FOLDER_ROOTS, source_files, parse_file, units_of, is_function, child_nodes } from './src-parse.mjs';
import { FOLDERS, total, counts_text, moved_key, fresh_offenders, is_one_layer, shown_prefix } from './folder-floor.mjs';
import { names_page, short_parts_of_src, unlisted, unknown_meaning } from './short-words.mjs';

const LENGTH_MAX = 30;
const COGNITIVE_MAX = 15;
const MIN_UNITS = 20;                  // a layer of fewer units is not scored: the function measures say nothing of it
// SIG's 4-star lines, from "SIG/TÜV NORD CERT, Evaluation Criteria Trusted Product Maintainability: Guidance for Producers", v18.2,
// 2026-09-09, section 3 (SIG recalibrates yearly).
// They move only the score, not the gate (the gate is the floors; our hard limits are 60 lines, McCabe 10 and 5 parameters).
// The overall score of a layer is the GEOMETRIC mean of its measures' scores (geometric_mean below), as SIG's
// criteria v18.0 (2026-03-31) aggregate its properties:
// one high score no longer pulls up the rest. SIG v18 removed volume from the model, so the code's
// size is read at the review and is not a score.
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
  const measure = { mccabe: 1, cog: 0 };
  const hit = (nest) => { measure.cog += 1 + nest; };
  function visit(node, nest, op, else_if) {
    switch (node.type) {
      case 'IfStatement':
        measure.mccabe += 1;
        if (else_if) measure.cog += 1; else hit(nest);
        visit(node.test, nest, null, false);
        visit(node.consequent, nest + 1, null, false);
        if (node.alternate) {
          if (node.alternate.type === 'IfStatement') visit(node.alternate, nest, null, true);
          else { measure.cog += 1; visit(node.alternate, nest + 1, null, false); }
        }
        return;
      case 'ConditionalExpression':
        measure.mccabe += 1; hit(nest);
        visit(node.test, nest, null, false); visit(node.consequent, nest + 1, null, false); visit(node.alternate, nest + 1, null, false);
        return;
      case 'SwitchStatement':
        hit(nest);
        visit(node.discriminant, nest, null, false);
        for (const child of node.cases) {
          if (child.test) measure.mccabe += 1;
          for (const statement of child.consequent) visit(statement, nest + 1, null, false);
        }
        return;
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': case 'WhileStatement': case 'DoWhileStatement':
        measure.mccabe += 1; hit(nest);
        for (const child of child_nodes(node)) visit(child, child === node.body ? nest + 1 : nest, null, false);
        return;
      case 'CatchClause':
        measure.mccabe += 1; hit(nest);
        visit(node.body, nest + 1, null, false);
        return;
      case 'LogicalExpression':
        measure.mccabe += 1;
        if (op !== node.operator) measure.cog += 1;
        visit(node.left, nest, node.operator, false); visit(node.right, nest, node.operator, false);
        return;
      case 'BreakStatement': case 'ContinueStatement':
        if (node.label) measure.cog += 1;
        return;
      default:
        for (const child of child_nodes(node)) visit(child, is_function(node) && node !== fn ? nest + 1 : nest, null, false);
    }
  }
  visit(fn, 0, null, false);
  return measure;
}

export const one = (value) => Math.round(value * 10) / 10;
const layer_of = (folder, rel) => (is_one_layer(folder) ? folder : rel.includes('/') ? rel.split('/')[0] : 'main');

// The 1 to 5 of a profile: the worst of the three bands over its line; 5 at half the line or less, 4 inside it, 3 up
// to one and a half times, 2 up to twice, else 1.
export function score_of(shares, line) {
  const worst = Math.max(...shares.map((share, index) => share / line[index]));
  const score = worst <= 0.5 ? 5 : worst <= 1 ? 4 : worst <= 1.5 ? 3 : worst <= 2 ? 2 : 1;
  return { score, worst: one(worst) };
}

// The overall score of a list of 1-to-5 scores: their geometric mean.
export function geometric_mean(scores) {
  return one(Math.exp(scores.reduce((sum, score) => sum + Math.log(score), 0) / scores.length));
}

// Every unit of one folder as { file, layer, name, line, lines, params, mccabe, cog }, the file relative to the folder.
function read_units(folder) {
  const out = [];
  const root = FOLDER_ROOTS[folder];
  for (const path of source_files(root)) {
    const rel = path.slice(root.length);
    for (const unit of units_of(parse_file(path))) {
      const measure = unit_measure(unit.node);
      out.push({ file: rel, layer: layer_of(folder, rel), name: unit.name, line: unit.line, lines: unit.code_lines, params: unit.params,
        mccabe: measure.mccabe, cog: measure.cog });
    }
  }
  return out;
}

// The scores of each layer of MIN_UNITS units or more: { size, mccabe, worst_size, worst_mccabe, units }.
function layer_scores(units) {
  const layers = {};
  for (const layer of [...new Set(units.map((unit) => unit.layer))].sort()) {
    const mine = units.filter((unit) => unit.layer === layer);
    if (mine.length < MIN_UNITS) continue;
    const total = mine.reduce((sum, unit) => sum + unit.lines, 0) || 1;
    const share = (test) => one(100 * mine.filter(test).reduce((sum, unit) => sum + unit.lines, 0) / total);
    const size = score_of(SIZE_CUTS.map((cut) => share((unit) => unit.lines > cut)), LINE.size);
    const mccabe = score_of(MCCABE_CUTS.map((cut) => share((unit) => unit.mccabe > cut)), LINE.mccabe);
    layers[layer] = { units: mine.length, size: size.score, worst_size: size.worst, mccabe: mccabe.score, worst_mccabe: mccabe.worst };
  }
  return layers;
}

// What is held now: the two offender lists (key "file function", worst value kept) and the scores.
export function held_now(units) {
  const long_units = new Map();
  const cognitive = new Map();
  let branchless = 0;
  for (const unit of units) {
    const key = unit.file + ' ' + unit.name;
    if (unit.lines > LENGTH_MAX && unit.mccabe === 1) branchless += 1;
    else if (unit.lines > LENGTH_MAX && !(long_units.get(key) >= unit.lines)) long_units.set(key, unit.lines);
    if (unit.cog > COGNITIVE_MAX && !(cognitive.get(key) >= unit.cog)) cognitive.set(key, unit.cog);
  }
  return { long_units, cognitive, branchless, layers: layer_scores(units) };
}

// The reason kept on the old floor for a cognitive offender: its own entry, or the entry of the same name in the
// other folder (a moved file keeps its reason).
function reason_of(old, folder, key) {
  if (old?.[folder]?.cognitive.offenders[key] !== undefined) return old[folder].cognitive.offenders[key];
  for (const other of FOLDERS) {
    const entry = Object.entries(old?.[other]?.cognitive.offenders ?? {}).find(([name]) => moved_key(name) === moved_key(key));
    if (entry) return entry[1];
  }
  return '';
}

// The floor of one folder to write from what it holds, keeping the reasons of the cognitive entries already on the old floor.
function floor_of(held, old, folder) {
  const cognitive = {};
  for (const key of [...held.cognitive.keys()].sort()) cognitive[key] = reason_of(old, folder, key);
  const scores = {};
  for (const [layer, layer_score] of Object.entries(held.layers)) {
    scores[layer] = { size: layer_score.size, mccabe: layer_score.mccabe };
    if (layer_score.size === 1) scores[layer].worst_size = layer_score.worst_size;
    if (layer_score.mccabe === 1) scores[layer].worst_mccabe = layer_score.worst_mccabe;
  }
  return {
    long_units: { count: held.long_units.size, offenders: [...held.long_units.keys()].sort() },
    cognitive: { count: held.cognitive.size, offenders: cognitive },
    scores,
  };
}

// Each folder's value of one measure, as { src: n, tools: n }.
const by_folder = (read) => Object.fromEntries(FOLDERS.map((folder) => [folder, read(folder)]));
// the length list is an array, the cognitive list a map to reasons
const listed = (offenders) => (Array.isArray(offenders) ? offenders : Object.keys(offenders));
const shown = (folder, key) => shown_prefix(folder) + key;

// What a floor would have to loosen to take what is held (held: { folder: held_now }): [] when it only tightens.
// The counts are gated on the sum of the folders; a name is new when it is on no floor list and did
// not only move; the scores are each folder's own.
function loosened(held, floor) {
  const out = [];
  for (const [list, label, unit] of [['long_units', 'units over ' + LENGTH_MAX + ' code lines', 'new unit over ' + LENGTH_MAX
    + ' code lines'], ['cognitive', 'units over cognitive ' + COGNITIVE_MAX, 'new unit over cognitive ' + COGNITIVE_MAX]]) {
    const now = by_folder((folder) => held[folder][list].size);
    const kept = by_folder((folder) => floor[folder][list].count);
    if (total(now) > total(kept)) out.push(label + ': ' + total(kept) + ' -> ' + total(now) + ' (' + counts_text(now) + '; floors '
      + counts_text(kept) + ')');
    const fresh = fresh_offenders(by_folder((folder) => held[folder][list]), by_folder((folder) => listed(floor[folder][list].offenders)));
    for (const folder of FOLDERS) for (const key of fresh[folder]) out.push(unit + ': ' + shown(folder, key));
  }
  for (const folder of FOLDERS) for (const [layer, layer_score] of Object.entries(held[folder].layers))
    out.push(...score_falls(is_one_layer(folder) ? folder : layer, layer_score, floor[folder].scores[layer]));
  return out;
}

// The ways a layer's scores fall short of its floor, as sentences.
function score_falls(layer, layer_score, kept) {
  if (!kept) return [];
  const out = [];
  for (const [what, ratio] of [['size', 'worst_size'], ['mccabe', 'worst_mccabe']]) {
    const label = what === 'size' ? 'size' : 'McCabe';
    if (layer_score[what] < kept[what]) out.push(layer + ' ' + label + ' score fell from ' + kept[what] + ' to ' + layer_score[what]);
    else if (layer_score[what] === 1 && kept[what] === 1 && kept[ratio] !== undefined && layer_score[ratio] > kept[ratio])
      out.push(layer + ' ' + label + ' is 1 and its worst ratio rose from ' + kept[ratio] + ' to ' + layer_score[ratio]
      + ' times the line');
  }
  return out;
}


// What each folder holds now: { folder: held_now(units) } and the units over McCabe 10 of both.
function read_held() {
  const held = {};
  let over_mccabe = 0;
  for (const folder of FOLDERS) {
    const units = read_units(folder);
    held[folder] = held_now(units);
    over_mccabe += units.filter((unit) => unit.mccabe > 10).length;
  }
  return { held, over_mccabe };
}

function write_floor(held, floor) {
  require_rebased(floor_file);
  const next = by_folder((folder) => floor_of(held[folder], floor, folder));
  // A folder with no entry yet gets today's counts: the one place a floor is created, so the write cannot loosen it.
  const kept = by_folder((folder) => floor?.[folder] ?? next[folder]);
  const rose = loosened(held, kept);
  if (rose.length > 0) {
    console.log('REFUSED: the floor never loosens; say why in the report and the lead decides:');
    for (const sentence of rose) console.log('  ' + sentence);
    process.exit(1);
  }
  writeFileSync(floor_file, JSON.stringify(next, null, 1) + '\n');
  console.log('floor written: ' + floor_file);
  process.exit(0);
}

// The lines of the gate's answer: the new offenders and ratchets first, with --all every offender, then a line a layer and
// the totals with each folder's count and the sum.
// One line for each unit of the folder over the length or the cognitive limit.
function print_offenders(held, folder, floor) {
  for (const [key, lines] of held[folder].long_units)
    console.log('  unit over ' + LENGTH_MAX + ' code lines: ' + shown(folder, key) + ' (' + lines + ' code lines)');
  for (const [key, cog] of held[folder].cognitive)
    console.log('  unit over cognitive ' + COGNITIVE_MAX + ': ' + shown(folder, key) + ' (cognitive ' + cog
    + (floor[folder].cognitive.offenders[key] ? '; kept: ' + floor[folder].cognitive.offenders[key] : '') + ')');
}

// One line of scores for each layer of the folder.
function print_layers(held, folder, floor) {
  const cog_by_layer = {};
  for (const key of held[folder].cognitive.keys()) {
    const layer = layer_of(folder, key.split(' ')[0]);
    cog_by_layer[layer] = (cog_by_layer[layer] || 0) + 1;
  }
  for (const [layer, layer_score] of Object.entries(held[folder].layers)) {
    const kept = floor[folder].scores[layer];
    console.log((is_one_layer(folder) ? folder : layer) + ': size ' + layer_score.size + ' (floor ' + (kept ? kept.size : '-') + ', worst '
      + layer_score.worst_size + ' times the line), McCabe ' + layer_score.mccabe + ' (floor ' + (kept ? kept.mccabe : '-') + ', worst '
      + layer_score.worst_mccabe + '), cognitive over ' + COGNITIVE_MAX + ': ' + (cog_by_layer[layer] || 0) + ', ' + layer_score.units
      + ' units');
  }
}

function report(held, over_mccabe, floor, all) {
  const bad = loosened(held, floor);
  for (const text of bad) console.log(text.startsWith('new unit') ? 'NEW ' + text.slice(4) : 'RATCHET: ' + text);
  for (const folder of FOLDERS) {
    if (all) print_offenders(held, folder, floor);
    print_layers(held, folder, floor);
  }
  const long_now = by_folder((folder) => held[folder].long_units.size);
  const long_kept = by_folder((folder) => floor[folder].long_units.count);
  const cog_now = by_folder((folder) => held[folder].cognitive.size);
  const cog_kept = by_folder((folder) => floor[folder].cognitive.count);
  const branchless = total(by_folder((folder) => held[folder].branchless));
  console.log('maint: units over ' + LENGTH_MAX + ' code lines: ' + counts_text(long_now) + ' listed (floors ' + counts_text(long_kept)
    + ') and ' + branchless + ' without a branch; units over McCabe 10: ' + over_mccabe
    + ' (not gated here; check-sizes holds the limit); units over cognitive ' + COGNITIVE_MAX + ': ' + counts_text(cog_now) + ' (floors '
    + counts_text(cog_kept) + ') -> ' + (bad.length === 0 ? 'ok' : 'FAILED'));
  const lower = FOLDERS.some((folder) => held[folder].long_units.size < floor[folder].long_units.count
    || held[folder].cognitive.size < floor[folder].cognitive.count
    || Object.entries(held[folder].layers).some(([layer, layer_score]) => floor[folder].scores[layer]
      && (layer_score.size > floor[folder].scores[layer].size || layer_score.mccabe > floor[folder].scores[layer].mccabe)));
  if (bad.length === 0 && lower) console.log('tighten the floor with --write-floor in the same commit');
  return bad.length === 0 ? 0 : 1;
}

// Row 8: a short part of a name in src/ outside land/ that docs/names.md does not list fails the gate (floor 0, hard). The parts
// listed as `meaning unknown` are printed, not gated: they are the names the rename jobs still owe.
export function glossary_row(found, page_text) {
  const missing = unlisted(found, page_text);
  const text = 'glossary: ' + found.size + ' short parts, ' + missing.length + ' not in docs/names.md, ' + unknown_meaning(page_text).length
    + ' listed with meaning unknown -> ' + (missing.length === 0 ? 'ok' : 'FAILED: ' + missing.join(' '));
  return { failed: missing.length > 0, text };
}

function main() {
  const args = process.argv.slice(2);
  const { held, over_mccabe } = read_held();
  const floor = existsSync(floor_file) ? JSON.parse(readFileSync(floor_file, 'utf8')) : null;
  if (args.includes('--write-floor')) write_floor(held, floor);
  if (floor === null || FOLDERS.some((folder) => !floor[folder])) { console.log('tools/maint-floor.json has no entry for every folder ('
    + FOLDERS.join(', ') + ') yet (node tools/check-maint.mjs --write-floor)'); process.exit(1); }
  const maint_failed = report(held, over_mccabe, floor, args.includes('--all'));
  const glossary = glossary_row(short_parts_of_src(), readFileSync(names_page, 'utf8'));
  console.log(glossary.text);
  process.exit(maint_failed === 0 && !glossary.failed ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
