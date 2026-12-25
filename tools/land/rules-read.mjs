// Builds the land's rules record from the tables copied at the pin (baked/land-rules/) and the tile set's metadata (assets/tiles/): the
// fixed arrays src/land/ reads in place of the reference's Maps and Sets.
// No land module reads a file; the baker and the checkers call rules_read() and hand the record in (docs/land-maker-port.md, 'The layer').
// Only this file knows the tables' JSON and their words.
//   rules.thas / tz / tblock    by terrain value (256): defined, z, blocks the walk (play 'block' or 'deep')
//   rules.grass / cliff / cliffV / litterV / pathTopAs   a terrain value, or -1 (pathTopAs: the path-top ground as it is drawn)
//   rules.zorder                the defined values, lowest z first
//   rules.lay[v]                { has, z, fillCount, fillRow, ground, drawAs, same, hasVariants, kinds: [{ tag, lowers,
//   hasMix, mixWater, mixMask, fullCount, over, variants }] }
//   rules.tone / litter         { on, of, also, row, rowRaised } and { on, over, fill }
//   rules.P / pk / pieceSprite  the piece table (src/land/relief.mjs), the kinds the cliff places, and the decal sprite of each piece kind
//   rules.sprites / pairs       the tile set's sprite table (group code, kind word, footprint) and its rows (tiles, full variants)
import { readFileSync } from 'node:fs';
import { TAG_NONE, TAG_FLAT_TOP, TAG_PATH_TOP, TAG_LIP_W, TAG_LIP_E, TAG_FORD_BANK, VALUES } from '../../src/land/dualgrid.mjs';
import { GROUP_PROP, GROUP_DECAL, GROUP_CANOPY } from '../../src/land/bake-steps.mjs';

const BASE = new URL('../../baked/', import.meta.url).pathname;
const TILESET = new URL('../../assets/tiles/tileset.json', import.meta.url).pathname;
const TAGS = { 'flat-top': TAG_FLAT_TOP, 'path-top': TAG_PATH_TOP, 'lip-w': TAG_LIP_W, 'lip-e': TAG_LIP_E, 'bank-ford': TAG_FORD_BANK };
const GROUPS = { prop: GROUP_PROP, decal: GROUP_DECAL, canopy: GROUP_CANOPY };
const DRAW_AS_MAX = 8;

const json = (path) => JSON.parse(readFileSync(BASE + path, 'utf8'));

function kind_of(k) {
  const rows = k.rows || {};
  return { tag: TAGS[k.kind] || TAG_NONE, lowers: k.lowers.slice(), hasMix: !!k.mix,
    mixWater: k.mix ? k.mix.water.slice() : [], mixMask: k.mix ? k.mix.mask : 0,
    fullCount: k.fullCount, over: rows.over === undefined ? -1 : rows.over, variants: rows.variants ? rows.variants.slice() : null };
}

function layer_of(spec) {
  const kinds = spec.kinds.map(kind_of);
  return { has: 1, z: spec.z, fillCount: spec.fillCount === undefined ? 0 : spec.fillCount, fillRow: spec.fillRow === undefined
    ? -1 : spec.fillRow, ground: spec.ground === undefined ? -1 : spec.ground,
    drawAs: spec.drawAs === undefined ? -1 : spec.drawAs, same: spec.same ? spec.same.slice() : [],
    hasVariants: kinds.some((k) => k.variants !== null), kinds };
}

function layers_of(table) {
  const none = { has: 0, z: 0, fillCount: 0, fillRow: -1, ground: -1, drawAs: -1, same: [], hasVariants: false, kinds: [] };
  const lay = new Array(VALUES).fill(none);
  for (const [value, spec] of table) lay[value] = layer_of(spec);
  return lay;
}

// The terrain a value draws as (the drawAs chain); -1 when the chain loops.
function resolve(lay, value) {
  for (let depth = 0; lay[value].drawAs >= 0; depth++) {
    if (depth > DRAW_AS_MAX) return -1;
    value = lay[value].drawAs;
  }
  return value;
}

function terrain_tables(terrains) {
  const thas = new Uint8Array(VALUES), tz = new Int32Array(VALUES), tblock = new Uint8Array(VALUES), id = {};
  for (const terrain of terrains) {
    thas[terrain.value] = 1;
    tz[terrain.value] = terrain.z;
    tblock[terrain.value] = terrain.play === 'block' || terrain.play === 'deep' ? 1 : 0;
    id[terrain.id] = terrain.value;
  }
  const zorder = terrains.slice().sort((left, right) => left.z - right.z).map((terrain) => terrain.value);
  return { thas, tz, tblock, id, zorder };
}

function pieces_of(pj, sprites) {
  const kinds = [], words = [];
  for (const row of pj.pieces) {
    for (const k of row.kinds) {
      kinds.push({ word: k, family: row.family, extentH: row.extent[3], anchorY: row.anchor[1], footGround: row.footLine.from === 'ground'
        ? 1 : 0, footPlus: row.footLine.plus });
      words.push(k);
    }
  }
  const famWords = Object.keys(pj.propExtents).filter((k) => typeof pj.propExtents[k] === 'object');
  const fams = famWords.map((k) => pj.propExtents[k]);
  const pieces = { cell: pj.cell, faceRows: pj.faceRows, rowsAbove: pj.rowsAbove, columns: pj.columns, kinds, fams, famWords };
  const at = (word) => words.indexOf(word);
  const pk = { face: [at('cliff-face-1'), at('cliff-face-2'), at('cliff-face-3')], capW: at('cliff-cap-w'), capE: at('cliff-cap-e'),
    shadow: at('cliff-shadow'),
    shadowW: at('cliff-shadow-w'), shadowE: at('cliff-shadow-e'), wayU: at('cliff-way-up-u') };
  const pieceSprite = words.map((word) => sprites.findIndex((sprite) => sprite.group === GROUP_DECAL && sprite.kind === word));
  return { P: pieces, pk, pieceSprite };
}

function tone_of(tone) {
  if (!tone) return { on: 0, of: -1, also: [], row: -1, rowRaised: -1 };
  return { on: 1, of: tone.of, also: (tone.also || []).slice(), row: tone.row, rowRaised: tone.rowRaised };
}

// The rules record of a set (default: the one the 48 seeds use).
export function rules_read() {
  const tables = terrain_tables(json('land-rules/terrain-baked.json').terrains), layers = json('land-rules/layers.json'),
    ts = JSON.parse(readFileSync(TILESET, 'utf8'));
  const lay = layers_of(layers.layers);
  const sprites = ts.sprites.map((sprite) => ({ group: GROUPS[sprite.group], kind: sprite.kind, footprint: sprite.footprint.slice() }));
  const pairs = ts.pairs.map((pair) => ({ tiles: pair.tiles.slice(), full: pair.fullVariants.slice() }));
  const grass = tables.id.grass === undefined ? -1 : tables.id.grass, cliff = tables.id.cliff === undefined || !lay[tables.id.cliff].has
    || grass < 0 || !lay[grass].has ? -1 : tables.id.cliff;
  const pt = tables.id['path-top'], pathTopAs = pt !== undefined && lay[pt].has ? resolve(lay, pt) : -1;
  const lit = tables.id.litter === undefined ? -1 : tables.id.litter, lt = layers.litterTop;
  // the cliff terrain, whether the set has a layer for it or not (cliff.mjs); `cliff` is it only where the dual grid draws it
  const cliffV = tables.id.cliff === undefined ? -1 : tables.id.cliff;
  return { thas: tables.thas, tz: tables.tz, tblock: tables.tblock, grass, cliff, cliffV, litterV: lit, pathTopAs, zorder: tables.zorder,
    lay, tone: tone_of(layers.tone), litter: lt ? { on: 1, over: lt.over, fill: lt.fill } : { on: 0, over: -1, fill: -1 },
    sprites, pairs, ...pieces_of(json('land-rules/pieces.json'), sprites) };
}
