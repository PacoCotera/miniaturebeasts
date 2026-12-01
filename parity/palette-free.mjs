// The palette numbers no baked place can put on the view, which a picture whose own colours the 256 do not hold can take: not in any frame of a tile or sprite the ground, decals, props and crowns of
// any baked place use, not the amber of the marks round the faced tile, and not where a light table sends such a number. (Moved out of bake-art.mjs so the creatures' baker finds them the same way.)
// Baking another place can use one: run the bakers again after it.
import { readFileSync, readdirSync } from 'node:fs';
import { COLOUR_AMBER } from '../src/data/walk.mjs';

// Marks the palette numbers a tile set's sprite holds, in every frame: its rows are records [skip, n, n numbers] ended by [0, 0].
function sprite_mark(used, rle, s) {
  for (const offset of s.frames48) {
    let p = offset;
    for (let row = 0; row < s.h48; row++) {
      for (;;) {
        const skip = rle[p++], n = rle[p++];
        if (skip === 0 && n === 0) break;
        for (let k = 0; k < n; k++) used[rle[p + k]] = 1;
        p += n;
      }
    }
  }
}

export function free_slots() {
  const tiles = new URL('../baked/tiles/', import.meta.url);
  const set = JSON.parse(readFileSync(new URL('ninja-test.json', tiles), 'utf8'));
  const atlas = readFileSync(new URL('ninja-test.atlas48.bin', tiles));
  const sprite_atlas = readFileSync(new URL('ninja-test.sprites48.bin', tiles));
  const used = new Uint8Array(256);
  used[COLOUR_AMBER] = 1;
  const kinds = new Set();
  const places = new URL('../baked/places/', import.meta.url);
  for (const f of readdirSync(places)) {
    const place = JSON.parse(readFileSync(new URL(f, places), 'utf8')).place;
    for (const layer of place.ground) for (const id of layer.tiles) if (id !== 0xffff) for (const fr of set.tiles[id].frames) for (let i = 0; i < 2304; i++) used[atlas[fr * 2304 + i]] = 1;
    for (const d of place.decals) kinds.add(d.kind);
    for (const p of place.props) { kinds.add(p.kind); if (set.sprites[p.kind].canopy >= 0) kinds.add(set.sprites[p.kind].canopy); }
    for (const c of place.canopy) kinds.add(c.kind);
  }
  for (const k of kinds) sprite_mark(used, sprite_atlas, set.sprites[k]);
  const drawn = used.slice();
  for (const t of set.lightTables) { const map = t.map || t; for (let i = 0; i < 256; i++) if (drawn[i] && map[i] !== undefined) used[map[i]] = 1; }
  const free = [];
  for (let i = 1; i < 256; i++) if (!used[i]) free.push(i);
  return free;
}
