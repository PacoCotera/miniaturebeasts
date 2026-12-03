// Every place there and back (docs/place-format-2.md, 'The check that nothing was lost'): each JSON place of each seed of the land version in
// force is written to bytes (tools/place-pack.mjs's bridge, land/place-pack.mjs), read with place_view (store/place.mjs), and the view is
// compared with the JSON field by field by the layout page's table: each typed array with the JSON list, each code with the code of the
// JSON word, and each fit's lists with what store/level.mjs makes from the same JSON today. One line a seed, then the total; a difference
// names the place and the field, and the tool ends with exit code 1. It also prints the bytes of a place and of a region, plain and deflated.
//   node tools/place-check.mjs [seed ...]     no seeds: all the set's seeds. Run one at a time: it reads 15,360 files.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { deflateRawSync } from 'node:zlib';
import { SET_SEEDS, SET_LAND_VERSION } from '../src/data/sets.mjs';
import { APRON } from '../src/data/walk.mjs';
import { PLACE_W, PLACE_H, PLACE_SIDE_N, PLACE_SIDE_S, PLACE_SIDE_W, PLACE_SIDE_E } from '../src/data/place-file.mjs';
import { baked_place_load, BAKED_OK } from '../src/store/baked.mjs';
import { tiles_load } from '../src/store/tiles.mjs';
import { level_make } from '../src/store/level.mjs';
import { placepack_new, PLACE_PACK_OK } from '../src/land/place-pack.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../src/store/place.mjs';
import { place_json_pack } from './place-pack.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const BAKED = process.env.MB_LAND_ROOT || join(ROOT, 'baked');
const SIDE_CODE = { N: PLACE_SIDE_N, S: PLACE_SIDE_S, W: PLACE_SIDE_W, E: PLACE_SIDE_E };
// The grid's layers: the record's name and the JSON's.
const GRID_LAYERS = [['tiles', 'tiles'], ['reach', 'reach'], ['clear', 'clear'], ['shelter', 'shelter'], ['press', 'press'], ['steep', 'steep'],
  ['rim', 'rimSteps'], ['comp', 'compId']];
const FEAT_ARRAYS = ['kind', 'id', 'x', 'y', 'under', 'ch', 'full', 'hollow', 'glass', 'age'];

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

// The name of the first place where the typed array differs from the list, or '' when they are equal.
function list_diff(name, view, want) {
  if (view.length !== want.length) return name + '.length (' + view.length + ' for ' + want.length + ')';
  for (let i = 0; i < want.length; i++) if (view[i] !== want[i]) return name + '[' + i + '] (' + view[i] + ' for ' + want[i] + ')';
  return '';
}

// The first of a table of [name, got, want] that differs.
function number_diff(rows) {
  for (const [name, got, want] of rows) if (got !== want) return name + ' (' + got + ' for ' + want + ')';
  return '';
}

function header_diff(rec, loaded, lv, v) {
  const g = rec.grid;
  const rows = [
    ['cell', v.cell, rec.cell], ['seed', v.seed, rec.seed], ['w', v.w, PLACE_W], ['h', v.h, PLACE_H], ['apron', v.apron, APRON],
    ['layer_n', v.layer_n, rec.place.ground.length], ['ground', v.ground, lv.ground], ['spawn_x', v.spawn_x, g.spawnPt.x], ['spawn_y', v.spawn_y, g.spawnPt.y],
    ['fit_n', v.fit_n, lv.fit_n], ['decal_n', v.decal_n, rec.place.decals.length], ['prop_n', v.prop_n, rec.place.props.length],
    ['crown_n', v.crown_n, rec.place.canopy.length], ['open_n', v.open_n, g.openings.length],
  ];
  return number_diff(rows) || list_diff('comp_side', v.comp_side, loaded.grid.comp_side) || list_diff('fit_by', v.fit_by, lv.fit_by);
}

function grid_diff(rec, loaded, v) {
  for (const [field, key] of GRID_LAYERS) {
    const d = list_diff(field, v[field], rec.grid[key]);
    if (d !== '') return d;
  }
  let d = list_diff('raised', v.raised, loaded.grid.raised);
  for (let l = 0; l < rec.place.ground.length && d === ''; l++) d = list_diff('ground layer ' + l, v.layer.subarray(l * (rec.place.w + 1) * (rec.place.h + 1), (l + 1) * (rec.place.w + 1) * (rec.place.h + 1)), rec.place.ground[l].tiles);
  return d;
}

// A list of the drawn place: for each field of the view, the JSON key it comes from.
function field_diff(name, list, v, fields) {
  for (const [field, key] of fields) {
    const d = list_diff(name + '.' + field, v[name + '_' + field], list.map((e) => e[key]));
    if (d !== '') return d;
  }
  return '';
}

function lists_diff(rec, v) {
  const xy = [['x', 'x'], ['y', 'y'], ['kind', 'kind']];
  return field_diff('decal', rec.place.decals, v, xy) || field_diff('prop', rec.place.props, v, [...xy, ['sort', 'sortY']])
    || field_diff('crown', rec.place.canopy, v, xy)
    || list_diff('open.side', v.open_side, rec.grid.openings.map((o) => SIDE_CODE[o.side]))
    || list_diff('open.from', v.open_from, rec.grid.openings.map((o) => o.from))
    || list_diff('open.to', v.open_to, rec.grid.openings.map((o) => o.to));
}

// A fit's lists against the level's: the set pieces in the level's order, the find slots (x, y, pearl) and the pod slots (x, y).
function fit_diff(n, f, e) {
  const where = 'fit ' + n + ' ';
  let d = number_diff([['feat_n', f.feat_n, e.feat_n], ['find_n', f.find_n, e.find_slots.length], ['pod_n', f.pod_n, e.pod_slots.length]]);
  for (let k = 0; k < FEAT_ARRAYS.length && d === ''; k++) d = list_diff('feat_' + FEAT_ARRAYS[k], f['feat_' + FEAT_ARRAYS[k]], e['feat_' + FEAT_ARRAYS[k]].subarray(0, e.feat_n));
  return where + (d || list_diff('find_x', f.find_x, e.find_slots.map((s) => s.x)) || list_diff('find_y', f.find_y, e.find_slots.map((s) => s.y))
    || list_diff('find_pearl', f.find_pearl, e.find_slots.map((s) => s.pearl)) || list_diff('pod_x', f.pod_x, e.pod_slots.map((s) => s.x))
    || list_diff('pod_y', f.pod_y, e.pod_slots.map((s) => s.y)));
}

function fits_diff(lv, v) {
  for (let n = 0; n < lv.fit_n; n++) {
    const d = fit_diff(n, v.fit[n], lv.fit[n]);
    if (d !== 'fit ' + n + ' ') return d;
  }
  return '';
}

// The first field in which the place's bytes, viewed, are not the JSON place; '' when they are equal.
function place_diff(rec, loaded, lv, v) {
  return header_diff(rec, loaded, lv, v) || grid_diff(rec, loaded, v) || lists_diff(rec, v) || fits_diff(lv, v);
}

// One seed: every place file packed, viewed and compared. Returns { equal, total, plain, deflated, largest } and prints each difference.
function seed_check(ctx, seed) {
  const dir = join(BAKED, 'land', SET_LAND_VERSION, 'seeds', String(seed), 'places');
  const r = { equal: 0, total: 0, plain: 0, deflated: 0, largest: 0 };
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const rec = json(join(dir, name));
    r.total += 1;
    const code = place_json_pack(ctx.pack, rec);
    if (code !== PLACE_PACK_OK) { console.log('DIFF seed ' + seed + ' ' + rec.id + ': the writer refused, code ' + code + ', field ' + ctx.pack.field); continue; }
    const bytes = Uint8Array.from(ctx.pack.out.subarray(0, ctx.pack.size));
    if (place_view(bytes, ctx.view) !== PLACE_VIEW_OK) { console.log('DIFF seed ' + seed + ' ' + rec.id + ': the reader refused the bytes'); continue; }
    const loaded = baked_place_load(rec);
    if (loaded.err !== BAKED_OK) { console.log('DIFF seed ' + seed + ' ' + rec.id + ': store/baked.mjs refused the JSON, code ' + loaded.err); continue; }
    const diff = place_diff(rec, loaded.place, level_make(loaded.place.grid, ctx.blocked), ctx.view);
    if (diff !== '') { console.log('DIFF seed ' + seed + ' ' + rec.id + ': ' + diff); continue; }
    r.equal += 1;
    r.plain += bytes.length;
    r.deflated += deflateRawSync(bytes, { level: 9 }).length;
    r.largest = Math.max(r.largest, bytes.length);
  }
  return r;
}

// Hands the JSON place to level_make as store/baked.mjs makes it, so the level is what the game makes today.
function main(args) {
  const seeds = args.length > 0 ? args.map(Number) : SET_SEEDS;
  const ctx = { pack: placepack_new(), view: place_new(), blocked: tiles_load(new Uint8Array(readFileSync(join(ROOT, 'baked/pack/tiles.pack')))).set.blocked };
  const t0 = performance.now();
  const all = { equal: 0, total: 0, plain: 0, largest: 0 };
  const regions = [];
  for (const seed of seeds) {
    const r = seed_check(ctx, seed);
    console.log('seed ' + seed + ': ' + r.equal + ' of ' + r.total + ' places equal');
    all.equal += r.equal;
    all.total += r.total;
    all.plain += r.plain;
    all.largest = Math.max(all.largest, r.largest);
    regions.push({ seed, plain: r.plain, deflated: r.deflated });
  }
  console.log('places equal: ' + all.equal + ' of ' + all.total);
  console.log('a place in format 2: mean ' + Math.round(all.plain / Math.max(1, all.equal)) + ' bytes, largest ' + all.largest);
  regions.sort((a, b) => a.deflated - b.deflated);
  const small = regions[0];
  const large = regions[regions.length - 1];
  console.log('a region\'s places, plain and each deflated (raw, level 9): smallest seed ' + small.seed + ' ' + small.plain + ' / ' + small.deflated
    + ', largest seed ' + large.seed + ' ' + large.plain + ' / ' + large.deflated);
  console.log('run time ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s');
  return all.equal === all.total && all.total > 0 ? 0 : 1;
}

if (process.argv[1] === new URL(import.meta.url).pathname) process.exitCode = main(process.argv.slice(2));
