// The realm's fields in the reference's doubles (gen7/world.mjs:59-100: windOf, heightAt, fieldsAt): height, temperature, humidity,
// wildness and rockiness at a world position (a cell's centre is its integer coordinate).
// The reference keeps what it makes in Maps by seed and closures; here a record holds it, and a caller that wants a cache keeps one
// record per seed.
//   land_height_new / land_height(h, seed)   the record of the four fields of the height, then land_height_at(h, X, Y) =
// heightAt(seed)(X, Y)
//   land_fields_new / land_fields(f, seed)   the record of all seven fields, then land_fields_at(f, X, Y, out) = fieldsAt(seed)(X, Y)
// into out { height, temperature, humidity, wildness, rockiness }
// The wind (the rain's sweep over the spined height) is made on the first land_fields_at of a record, as the reference does, and kept in
// it.

import { simplex_field, simplex_at } from './simplex.mjs';
import { shape_ws_new, shape_wind_grid, shape_grid_at, WIND_GAIN, WIND_MIX } from './realm-shape.mjs';
import { blend_new, blend_fill, fields_spined } from './realm-fields-spine.mjs';
import { NR, RW, RH, SLOT_CELLS, SLOT_COUNT, clamp } from './realm-k.mjs';

export function land_height_new() {
  return { elev: null, ridge: null, wx: null, wy: null };
}

// The four noise fields of the height: elev 1/13 FBm 4, ridge 1/10 Ridged 3, warpx and warpy 1/18 FBm 2.
export function land_height(h, seed) {
  h.elev = simplex_field(seed, 'elev', 1 / 13, 0, 4);
  h.ridge = simplex_field(seed, 'ridge', 1 / 10, 1, 3);
  h.wx = simplex_field(seed, 'warpx', 1 / 18, 0, 2);
  h.wy = simplex_field(seed, 'warpy', 1 / 18, 0, 2);
}

// The domain warp bends the ridges: u = X + 4 wx, v = Y + 4 wy; the ridge at (u, v) goes in r[0].
function warped_height(h, X, Y, r) {
  const u = X + 4 * simplex_at(h.wx, X, Y);
  const v = Y + 4 * simplex_at(h.wy, X, Y);
  r[0] = simplex_at(h.ridge, u, v);
  return clamp(0.5 + 0.36 * simplex_at(h.elev, u, v) + 0.2 * r[0], 0, 1);
}

const RIDGE = new Float64Array(1);   // the ridge term of the last height (scratch, read at once)

export function land_height_at(h, X, Y) {
  return warped_height(h, X, Y, RIDGE);
}

export function land_fields_new() {
  const f = land_height_new();
  f.moist = null;
  f.wild = null;
  f.temp = null;
  f.wind = new Float64Array(NR);
  f.wind_ready = 0;
  f.E = new Float64Array(NR);
  f.M0 = new Float64Array(NR);
  f.spined = new Float64Array(NR);
  f.e0 = new Float64Array(NR);
  f.avoid = new Uint8Array(NR);
  f.slot_q = new Float64Array(SLOT_COUNT);
  f.cells = new Int32Array(SLOT_CELLS);
  f.tmp = new Int32Array(SLOT_CELLS);
  f.ws = shape_ws_new(NR);
  f.bl = blend_new();
  blend_fill(f.bl);
  f.r = new Float64Array(1);
  return f;
}

// The seven noise fields: the height's four, moist 1/9 FBm 3, wild 1/6 FBm 3, temp 1/24 FBm 2. The wind is
// made again on the next land_fields_at.
export function land_fields(f, seed) {
  land_height(f, seed);
  f.moist = simplex_field(seed, 'moist', 1 / 9, 0, 3);
  f.wild = simplex_field(seed, 'wild', 1 / 6, 0, 3);
  f.temp = simplex_field(seed, 'temp', 1 / 24, 0, 2);
  f.wind_ready = 0;
}

// The five fields at (X, Y) into out; with_wind 0 is the reference's `wn === undefined` (humidity from the noise alone), else
// wn is the wind's humidity there.
function fields_core(f, X, Y, wn, with_wind, out) {
  const height = warped_height(f, X, Y, f.r);
  const r = f.r[0];
  let humidity;
  if (with_wind) humidity = clamp(0.5 + WIND_GAIN * ((1 - WIND_MIX) * (0.5 + 0.5 * simplex_at(f.moist, X, Y)) + WIND_MIX * wn - 0.5), 0, 1);
  else humidity = clamp(0.5 + 0.5 * simplex_at(f.moist, X, Y), 0, 1);
  const temperature = clamp(0.5 + 0.5 * simplex_at(f.temp, X, Y) - 0.25 * Math.max(0, height - 0.6), 0, 1);
  const wild = 0.55 * humidity + 0.45 * (0.5 + 0.5 * simplex_at(f.wild, X, Y)) - 0.4 * Math.max(0, height - 0.72);
  const wildness = clamp(wild - 0.25 * Math.max(0, 0.4 - temperature), 0, 1);
  out.height = height;
  out.temperature = temperature;
  out.humidity = humidity;
  out.wildness = wildness;
  out.rockiness = clamp((0.5 + 0.5 * r) * (height > 0.5 ? 1 : 0.55), 0, 1);
}

// The rain with the wind (windOf): the noise height and humidity of every cell, the height drawn as spines, then
// the wind's humidity grid into f.wind.
function wind_make(f) {
  const out = { height: 0, temperature: 0, humidity: 0, wildness: 0, rockiness: 0 };
  for (let Y = 0; Y < RH; Y++) {
    for (let X = 0; X < RW; X++) {
      fields_core(f, X, Y, 0, 0, out);
      f.E[Y * RW + X] = out.height;
      f.M0[Y * RW + X] = out.humidity;
    }
  }
  fields_spined(f, f.E, f.spined);
  shape_wind_grid(f.ws, f.spined, f.M0, RW, RH, f.wind);
  f.wind_ready = 1;
}

export function land_fields_at(f, X, Y, out) {
  if (!f.wind_ready) wind_make(f);
  fields_core(f, X, Y, shape_grid_at(f.wind, RW, RH, X, Y), 1, out);
}
