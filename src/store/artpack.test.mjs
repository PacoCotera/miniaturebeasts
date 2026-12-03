// What every art loader does with a pack that is not whole, and that the packs in git load: one table, a row for each family's loader.
// node --test src/store/artpack.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pack_write, pack_size } from '../land/pack-write.mjs';
import { PACK_OK, PACK_ERR_FAMILY, PACK_ERR_SIZE, PACK_ERR_PICTURE } from './pack.mjs';
import {
  PACK_KIND_TABLE, PACK_NAME, PACK_EXT, PACK_WALK, PACK_CREATURE, PACK_HUD, PACK_LOOK, PACK_FX, PACK_WEATHER, PACK_MAPMARKS, PACK_HOLD,
  PACK_PIECES, PACK_LIGHT, PACK_DAYSTRIP, PACK_FACES, PACK_CARDS, PACK_PROBE,
} from '../data/pack-file.mjs';
import { WALK_ENTRIES } from '../data/walk.mjs';
import { CREATURE_ENTRIES } from '../data/creatures.mjs';
import { HUD_ENTRIES } from '../data/hud.mjs';
import { LOOK_ENTRIES } from '../data/look.mjs';
import { FX_ENTRIES } from '../data/effects.mjs';
import { WEATHER_ENTRIES } from '../data/weather.mjs';
import { MAPPIECES } from '../data/map.mjs';
import { HOLD_ENTRIES } from '../data/hold.mjs';
import { PIECES_ENTRIES } from '../data/pieces.mjs';
import { LIGHT_ENTRIES, FACE_ENTRIES, DAYSTRIP_ENTRY_STRIP } from '../data/day.mjs';
import { CARD_ENTRIES } from '../data/cards.mjs';
import { PROBE_ENTRIES } from '../data/probe.mjs';
import { walkart_load } from './walkart.mjs';
import { creatureart_load } from './creatureart.mjs';
import { hudart_load } from './hudart.mjs';
import { lookart_load } from './lookart.mjs';
import { fxart_load } from './fxart.mjs';
import { weatherart_load } from './weatherart.mjs';
import { mapart_load } from './mapart.mjs';
import { holdart_load } from './holdart.mjs';
import { piecesart_load } from './piecesart.mjs';
import { light_load } from './light.mjs';
import { daystrip_load } from './daystrip.mjs';
import { faceart_load } from './faceart.mjs';
import { cardart_load } from './cardart.mjs';
import { probeart_load } from './probeart.mjs';

const real = (family) => Uint8Array.from(readFileSync(new URL('../../baked/pack/' + PACK_NAME[family] + PACK_EXT, import.meta.url)));

// A pack of `family` with `n` entries that are all empty tables: the right number of entries and nothing in them.
function empty(family, n) {
  const entries = Array.from({ length: n }, () => ({ kind: PACK_KIND_TABLE, wide: 1, w: 0, h: 0, dx: 0, dy: 0, numbers: [] }));
  const out = new Uint8Array(pack_size(entries));
  assert.equal(pack_write(family, entries, out), PACK_OK);
  return out;
}

const DAYSTRIP_ENTRIES = DAYSTRIP_ENTRY_STRIP + 2 * 18;
const FAMILIES = [
  ['walk', PACK_WALK, WALK_ENTRIES, walkart_load], ['creature', PACK_CREATURE, CREATURE_ENTRIES, (b) => creatureart_load(b, new Uint8Array(768))],
  ['hud', PACK_HUD, HUD_ENTRIES, hudart_load], ['look', PACK_LOOK, LOOK_ENTRIES, lookart_load], ['fx', PACK_FX, FX_ENTRIES, fxart_load],
  ['weather', PACK_WEATHER, WEATHER_ENTRIES, weatherart_load], ['mapmarks', PACK_MAPMARKS, MAPPIECES, mapart_load],
  ['hold', PACK_HOLD, HOLD_ENTRIES, holdart_load], ['pieces', PACK_PIECES, PIECES_ENTRIES, piecesart_load], ['light', PACK_LIGHT, LIGHT_ENTRIES, light_load],
  ['daystrip', PACK_DAYSTRIP, DAYSTRIP_ENTRIES, daystrip_load], ['faces', PACK_FACES, FACE_ENTRIES, faceart_load],
  ['cards', PACK_CARDS, CARD_ENTRIES, cardart_load], ['probe', PACK_PROBE, PROBE_ENTRIES, probeart_load],
];

for (const [name, family, entries, load] of FAMILIES) {
  test('the ' + name + ' loader takes the pack in git and refuses one that is not whole', () => {
    assert.equal(load(real(family)).err, PACK_OK);
    assert.equal(load(real(family === PACK_HUD ? PACK_FX : PACK_HUD)).err, PACK_ERR_FAMILY);
    assert.equal(load(empty(family, entries - 1)).err, PACK_ERR_SIZE);
    assert.equal(load(empty(family, entries)).err, PACK_ERR_PICTURE);
    assert.equal(load(new Uint8Array(4)).err, PACK_ERR_SIZE);
  });
}
