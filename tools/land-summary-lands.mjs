// The summary of the lands other than the Meadows that the bake keeps (tools/land-summary.mjs --lands): one line a land and the totals.
// Each land's folder is read as the game reads it (places/<cell>.bin through place_view; realm.json and roam.json beside them):
//   baked, failed     places made and cells not made (stats.json)
//   starts, gate      the realm's start places and the land's gate cell
//   creatures         the land's list by kind (roam.json)
//   plain, deflated   bytes of the places' .bin files, and of each deflated alone
// For the design desk it also counts, over every land (lands-bake-ring1-1, the trial's definitions):
//   start places whose landing tile is not on the ground of the place's creature areas (the start's own ground is the place's
//   comp under its spawn point), and creature areas with a side on other ground, by kind (an area's grounds are the comps of its
//   reachable tiles; a side's ground is comp_side).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { join } from 'node:path';
import { place_new, place_view, PLACE_VIEW_OK } from '../src/store/place.mjs';
import { LIFE_KIND_NAMES } from '../src/land/life-k.mjs';
import { land_dir, land_targets } from './land-slot.mjs';

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

const count = (table, word) => { table[word] = (table[word] || 0) + 1; };

// The grounds of a creature area: the comps of its reachable tiles (0 is no ground).
function area_comps(view, area) {
  const comps = new Set();
  for (let y = view.area_y[area]; y < view.area_y[area] + view.area_h[area]; y++) {
    for (let x = view.area_x[area]; x < view.area_x[area] + view.area_w[area]; x++) {
      const at = y * view.width + x;
      if (x < view.width && y < view.height && view.reach[at] && view.comp[at] > 0) comps.add(view.comp[at]);
    }
  }
  return comps;
}

// What one place adds to the totals of the areas; returns whether its landing tile is off the ground of an area.
function place_areas(view, totals) {
  const spawn_comp = view.comp[view.spawn_y * view.width + view.spawn_x];
  const sides = Array.from(view.comp_side).filter((comp) => comp > 0);
  let start_off = false;
  for (let area = 0; area < view.area_n; area++) {
    const word = LIFE_KIND_NAMES[view.area_kind[area]];
    const comps = area_comps(view, area);
    count(totals.areas, word);
    if (comps.size === 0) continue;
    if (sides.filter((comp) => comps.has(comp)).length < sides.length) count(totals.side_off, word);
    if (!comps.has(spawn_comp)) start_off = true;
  }
  return start_off;
}

function land_line(dir, seed, slot, view, totals) {
  const stats = json(join(dir, 'stats.json'));
  const realm = json(join(dir, 'realm.json'));
  const roam = json(join(dir, 'roam.json'));
  const starts = new Set(realm.start_places);
  const line = { seed, slot: slot.join(','), baked: stats.baked, failed: stats.failed.length, starts: realm.start_places.length,
    gate: roam.gate, creatures: {}, plain: 0, deflated: 0, creatures_total: roam.cr.length };
  for (const row of roam.cr) count(line.creatures, LIFE_KIND_NAMES[row[1]]);
  for (const name of readdirSync(join(dir, 'places')).filter((file) => file.endsWith('.bin')).sort()) {
    const bytes = new Uint8Array(readFileSync(join(dir, 'places', name)));
    line.plain += bytes.length;
    line.deflated += deflateRawSync(bytes).length;
    if (place_view(bytes, view) !== PLACE_VIEW_OK) throw new Error(dir + '/places/' + name + ' is not whole');
    const start_off = place_areas(view, totals);
    if (!starts.has(view.cell) || view.area_n === 0) continue;
    totals.starts_with_area += 1;
    if (!start_off) continue;
    totals.start_off += 1;
    totals.start_off_list.push(seed + ' ' + slot.join(',') + ' place ' + view.cell);
  }
  return line;
}

export function lands_summary(base, argv) {
  const { targets } = land_targets(argv);
  const view = place_new();
  const totals = { areas: {}, side_off: {}, starts_with_area: 0, start_off: 0, start_off_list: [] };
  const lines = [];
  for (const { seed, slot } of targets) {
    const dir = land_dir(base, seed, slot);
    if (!existsSync(join(dir, 'stats.json'))) { console.error('no land at ' + dir); process.exitCode = 1; continue; }
    const line = land_line(dir, seed, slot, view, totals);
    lines.push(line);
    console.log(['seed ' + seed + ' land ' + line.slot + ': ' + line.baked + ' baked', line.failed + ' failed', line.starts + ' starts',
      'gate ' + line.gate, 'creatures ' + line.creatures_total + ' ' + JSON.stringify(line.creatures), line.plain + ' bytes plain',
      line.deflated + ' deflated'].join(', '));
  }
  const sum = (key) => lines.reduce((total, line) => total + line[key], 0);
  const most = Math.max(0, ...lines.map((line) => line.creatures_total));
  console.log(['TOTAL ' + lines.length + ' lands: ' + sum('baked') + ' places baked', sum('failed') + ' failed', sum('starts') + ' starts',
    sum('creatures_total') + ' creatures (most in a land ' + most + ')', sum('plain') + ' bytes plain',
    sum('deflated') + ' deflated'].join(', '));
  console.log('starts whose landing tile is not on the ground of the place\'s creature areas: ' + totals.start_off + ' of '
    + totals.starts_with_area + ' starts with areas' + totals.start_off_list.map((item) => '\n  ' + item).join(''));
  for (const word of Object.keys(totals.areas).sort()) {
    const off = totals.side_off[word] || 0;
    const percent = (100 * off / totals.areas[word]).toFixed(1);
    console.log('creature areas of ' + word + ' with a side on other ground: ' + off + ' of ' + totals.areas[word]
      + ' (' + percent + ' percent)');
  }
  return lines;
}
