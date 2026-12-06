import test from 'node:test';
import assert from 'node:assert/strict';
import { land_height_new, land_height, land_height_at, land_fields_new, land_fields, land_fields_at } from './realm-fields.mjs';

// The expected values were printed once from the reference's heightAt(1) and fieldsAt(1) (f901589).
// each row: x, y, then height, temperature, humidity, wildness, rockiness
const FIELDS_AT = [
  [0, 0, 0.7, 0.475, 0.8375, 0.685625, 1],
  [40, 50, 0.5691772655952612, 0.4829516735705577, 0.33369288393899305, 0.4949031962200485, 0.7541426929572128],
  [15.5, 19.5, 0.6394995747906401, 0.6300286705353397, 0.24850967157183573, 0.34329468924536627, 0.6460183598454554],
  [16.25, 20.5, 0.8204262621881705, 0.5895446172692433, 0.33587544543973846, 0.32816847580240527, 0.7770302781237025],
  [79, 99, 0.4725968956397701, 0.273778468259156, 0.2695894277938695, 0.21446714259027277, 0.29661219183257165],
  [-3, 120, 0.4609472041263342, 0.7250550411784633, 0.825814601639983, 0.6821368895657638, 0.15768402660181208],
];
const HEIGHT_AT = [0.7, 0.5691772655952612, 0.6394995747906401, 0.8204262621881705];

test('the height of seed 1 at four positions equals heightAt', () => {
  const h = land_height_new();
  land_height(h, 1);
  const pos = [[0, 0], [40, 50], [15.5, 19.5], [16.25, 20.5]];
  for (let i = 0; i < 4; i++) assert.equal(land_height_at(h, pos[i][0], pos[i][1]), HEIGHT_AT[i]);
});

test('the five fields of seed 1 equal fieldsAt, off the realm too', () => {
  const f = land_fields_new();
  land_fields(f, 1);
  const out = { height: 0, temperature: 0, humidity: 0, wildness: 0, rockiness: 0 };
  for (const [x, y, height, temperature, humidity, wildness, rockiness] of FIELDS_AT) {
    land_fields_at(f, x, y, out);
    assert.deepEqual(out, { height, temperature, humidity, wildness, rockiness });
  }
});

test('a record read for another seed makes its wind again', () => {
  const f = land_fields_new();
  const a = { height: 0, temperature: 0, humidity: 0, wildness: 0, rockiness: 0 };
  land_fields(f, 1);
  land_fields_at(f, 40, 50, a);
  land_fields(f, 2);
  assert.equal(f.wind_ready, 0);
  land_fields_at(f, 40, 50, a);
  assert.notEqual(a.humidity, 0.33369288393899305);
});
