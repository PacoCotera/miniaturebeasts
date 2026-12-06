// Sums the weather-on pass (parity/run-weather-12.sh, lines under .scratch/parity12w/): how many replays hold a live band and a live bank at the start, how many are equal in each weather field up to the first press
// where the tile or the light differs, and the first differing field of each replay that is not. Counts and field names only.
// usage: node parity/table-weather-12.mjs [<folder>]
import { readdirSync, readFileSync } from 'node:fs';

const dir = process.argv[2] || new URL('../.scratch/parity12w/', import.meta.url).pathname;
const t = { replays: 0, no_weather: 0, band_at_start: 0, bank_at_start: 0, both_at_start: 0, equal_whole: 0, equal_up_to_tile_or_light: 0, presses: 0 };
const by_field = {};
const unequal = [];
for (const f of readdirSync(dir).filter((n) => n.endsWith('.line')).sort()) {
  let d = null;
  try { d = JSON.parse(readFileSync(dir + '/' + f, 'utf8')); } catch { d = null; }
  if (!d || d.error) { t.no_weather += 1; continue; }
  const wx = d.weather;
  if (!wx) { t.no_weather += 1; continue; }
  t.replays += 1;
  t.presses += wx.compared.band;
  t.band_at_start += wx.live_band_at_start;
  t.bank_at_start += wx.live_bank_at_start;
  if (wx.live_band_at_start && wx.live_bank_at_start) t.both_at_start += 1;
  const first = Object.keys(wx.first_differing);
  if (first.length === 0) t.equal_whole += 1;
  if (wx.equal_up_to_it) t.equal_up_to_tile_or_light += 1;
  for (const k of Object.keys(wx.compared)) {
    const bad = wx.first_differing[k];
    by_field[k] = by_field[k] || { replays: 0, equal_whole: 0, equal_up_to_cut: 0 };
    by_field[k].replays += 1;
    if (!bad) by_field[k].equal_whole += 1;
    if (!bad || bad.press >= wx.first_tile_or_light_press && wx.first_tile_or_light_press >= 0) by_field[k].equal_up_to_cut += 1;
  }
  if (!wx.equal_up_to_it) unequal.push(f.replace('.line', '') + ': ' + first.map((k) => k + '@' + wx.first_differing[k].press).join(', ') + ' (cut ' + wx.first_tile_or_light_press + ')');
}
console.log(JSON.stringify(t));
console.log(JSON.stringify(by_field));
console.log(unequal.join('\n') || 'none differ before the first tile or light difference');
