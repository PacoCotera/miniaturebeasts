// The dual grid (place design A2), by terrain. Terrain lives on the world grid W x H; tiles live on the grid offset by half a tile, (W+1) x (H+1),
// each picked by its four corners. Used by the bake only: the device never autotiles.
//
// Dual tile (i, j), 0 <= i <= W, 0 <= j <= H, is drawn at pixel (i*S - S/2, j*S - S/2); its corners are the cells
// NW (i-1, j-1), NE (i, j-1), SW (i-1, j), SE (i, j). Cells outside the place read as the nearest edge cell (clamp).
//
// Corner index = NW*8 + NE*4 + SW*2 + SE*1; a set bit means the corner holds the layer's terrain or a higher one.
// 0 is all lower, 15 all upper; 6 (NE+SW) and 9 (NW+SE) are the two diagonal tiles.
//
// A tile code is local to its terrain layer (see terrainLayers below); EMPTY (0xFFFF) draws nothing. The bake maps codes to atlas tile ids.

export const EMPTY = 0xFFFF;
export const FULL_BASE = 16;
export const NW = 8, NE = 4, SW = 2, SE = 1;

export class DualGridError extends Error {
  constructor(rule, message, info = {}) {
    super(message);
    this.name = 'DualGridError';
    this.rule = rule;
    Object.assign(this, info);
  }
}

// FNV-1a over the place id, then x and y: stable across runs and machines, the variant choice never changes unless the set's list does.
export function hash32(placeId, x, y) {
  let h = 0x811c9dc5;
  const mix = (b) => { h ^= b & 0xff; h = Math.imul(h, 0x01000193) >>> 0; };
  for (let k = 0; k < placeId.length; k++) mix(placeId.charCodeAt(k));
  for (const v of [x, y]) { mix(v); mix(v >> 8); mix(v >> 16); mix(v >> 24); }
  return h >>> 0;
}

export function cell(terrain, w, h, x, y) {
  const cx = x < 0 ? 0 : x >= w ? w - 1 : x;
  const cy = y < 0 ? 0 : y >= h ? h - 1 : y;
  return terrain[cy * w + cx];
}

// The four corner terrain values of dual tile (i, j): [NW, NE, SW, SE].
export function corners(terrain, w, h, i, j) {
  return [cell(terrain, w, h, i - 1, j - 1), cell(terrain, w, h, i, j - 1), cell(terrain, w, h, i - 1, j), cell(terrain, w, h, i, j)];
}

// ---- The dual grid by terrain (one layer per terrain) ----
// One fill per terrain plus one transparent 16-slot layer per upper terrain, drawn in terrain.json z order. A tile code of a terrain layer is
//   FILL_CODE + k      the k-th fill variant of the terrain (the lowest terrain of the tile),
//   KIND_STRIDE * kind + m   the over sheet of the terrain's `kind`-th kind, slot m = 1..14, or FULL_BASE + v for the v-th all-upper variant (a terrain with a ground).
// EMPTY (0xFFFF) draws nothing. The bake maps codes to atlas tile ids; openedges rewrites cliff, scrub and reed codes afterwards.
export const FILL_CODE = 0x2000;
export const KIND_STRIDE = 64;

export function splitCode(c) {
  if (c >= FILL_CODE && c !== EMPTY) return { fill: c - FILL_CODE };
  const kind = (c / KIND_STRIDE) | 0, m = c % KIND_STRIDE;
  return m >= FULL_BASE ? { kind, full: m - FULL_BASE } : { kind, slot: m };
}

// level:    { id, w, h, terrain: Uint8Array(w*h), tone?: Uint8Array(w*h) of 0/1, origin?, top?: Uint8Array(w*h) }
//           `top` is the ground under each raised (cliff) cell, a terrain value (0 = grass, and what a level with no `top` has): a cliff corner brings that ground into the tile's stack, and the cliff
//           layer is drawn last (its sheets have an open top), so a tile of four cliff corners that is no face keeps the top ground alone.
// terrains: [{ id, value, z }]
// layers:   Map or object keyed by terrain VALUE -> { fillCount, kinds: [{ kind, lowers: Set(values), fullCount }], ground?: value, drawAs?: value } (setload.layerDescriptors)
// tone:     null, or { of: value } the terrain whose cells may carry tone; level.tone marks them. The tone layer is drawn last, at mask = the tone corners.
// Returns { w1, h1, layers: [{ terrain: value | null, tone?: true, tiles: Uint16Array((w+1)*(h+1)) }] } sorted by z, the tone layer last.
// Throws DualGridError: 'terrain-value' (a value terrain.json lacks), 'no-edge' (a lower terrain that no kind of the upper lists), 'no-layer' (a terrain the set has no layer for),
// 'tone-ground' (a tone corner on a tile that is not wholly the tone terrain).
export function terrainLayers(level, terrains, layers, tone = null) {
  const { id, w, h, terrain } = level;
  const vh = (i, j) => (level.origin ? hash32('', level.origin.x + i, level.origin.y + j) : hash32(id, i, j));
  const byValue = new Map(terrains.map((t) => [t.value, t]));
  const lay = layers instanceof Map ? layers : new Map(Object.entries(layers).map(([k, v]) => [+k, v]));
  for (let k = 0; k < terrain.length; k++) {
    if (!byValue.has(terrain[k])) throw new DualGridError('terrain-value', `${id}: cell (${k % w}, ${(k / w) | 0}) holds value ${terrain[k]}, which terrain.json does not define`, { level: id, cell: { x: k % w, y: (k / w) | 0 } });
  }
  const z = (v) => byValue.get(v).z;
  const resolve = (v) => { for (let n = 0; lay.get(v)?.drawAs !== undefined; n++) { if (n > 8) throw new DualGridError('no-layer', `${id}: drawAs loops at ${byValue.get(v).id}`, { level: id }); v = lay.get(v).drawAs; } return v; };
  const w1 = w + 1, h1 = h + 1;
  const out = new Map();   // terrain value -> Uint16Array
  const layerOf = (v) => { if (!out.has(v)) out.set(v, new Uint16Array(w1 * h1).fill(EMPTY)); return out.get(v); };
  const cellName = (i, j) => `dual tile (${i}, ${j}), cells (${Math.max(i - 1, 0)}..${Math.min(i, w - 1)}, ${Math.max(j - 1, 0)}..${Math.min(j, h - 1)})`;
  const toneLayer = tone ? new Uint16Array(w1 * h1).fill(EMPTY) : null;
  const toneAt = (x, y) => (level.tone ? level.tone[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))] : 0);

  const grass = (terrains.find((t) => t.id === 'grass') || {}).value, cliff0 = terrains.find((t) => t.id === 'cliff');
  const cliff = cliff0 && grass !== undefined && lay.has(cliff0.value) && lay.has(grass) ? cliff0 : null;   // a set with a raised land: its top is a ground of its own (grass where the level names none)
  const topOf = (x, y) => (level.top ? level.top[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))] : 0) || grass;   // 0 = grass
  const pathTop0 = terrains.find((t) => t.id === 'path-top'), pathTopAs = pathTop0 && lay.has(pathTop0.value) ? resolve(pathTop0.value) : undefined;
  const noLayer = (r, i, j) => new DualGridError('no-layer', `${id}: ${cellName(i, j)}: the set has no layer for ${byValue.get(r).id}`, { level: id, cell: { i, j } });

  for (let j = 0; j < h1; j++) for (let i = 0; i < w1; i++) {
    const cs = corners(terrain, w, h, i, j).map((v) => { const r = resolve(v); if (!lay.has(r)) throw noLayer(r, i, j); return r; });
    // the ground each corner stands on: its own terrain, or under a raised corner the cell's top ground
    const gs = cliff ? cs.map((v, k) => { if (v !== cliff.value) return v; const r = resolve(topOf(i - 1 + (k & 1), j - 1 + (k >> 1))); if (!lay.has(r)) throw noLayer(r, i, j); return r; }) : cs;
    const present = new Set(gs);
    if (cliff) for (const v of cs) present.add(v);
    for (const v of [...present]) for (let g = lay.get(v).ground, n = 0; g !== undefined && n < 8; g = lay.get(g)?.ground, n++) present.add(g);
    const order = [...present].sort((a, b) => z(a) - z(b));
    const idx = j * w1 + i;
    const B = order[0], fill = lay.get(B);
    layerOf(B)[idx] = FILL_CODE + (vh(i, j) % Math.max(1, fill.fillCount || 1));
    for (const T of order.slice(1)) {
      const d = lay.get(T), zT = z(T), ec = cliff && T === cliff.value ? cs : gs;   // every layer but the cliff's reads the corners as the ground they stand on
      // a trail's path on a raised top (the ground `path-top`, drawn as the path): on a tile of four cliff corners the cliff's own fill would cover it, so the fill is left off where the path shows
      const pathOnTop = cliff && pathTopAs !== undefined && gs.includes(pathTopAs) && cs.every((c) => c === cliff.value);
      if (pathOnTop && T === cliff.value) continue;
      let mask = 0;
      [NW, NE, SW, SE].forEach((bit, k) => { if (z(ec[k]) >= zT || (d.same && d.same.includes(ec[k]))) mask |= bit; });
      if (mask === 0) continue;
      if (mask === 15) {
        const full = d.kinds.findIndex((k) => k.fullCount > 0);
        if (full < 0 && d.fillCount > 0) { layerOf(T)[idx] = FILL_CODE + (vh(i, j) % d.fillCount); continue; }   // a layer with a fill and no all-upper sheet, over a ground another layer brings in (scrub's grass): its fill covers the tile
        const kind = Math.max(0, full);
        layerOf(T)[idx] = KIND_STRIDE * kind + FULL_BASE + (vh(i, j) % Math.max(1, d.kinds[kind].fullCount || 1));
        continue;
      }
      const lowers = ec.filter((c) => z(c) < zT && !(d.same && d.same.includes(c)));
      for (const c of lowers) if (!d.kinds.some((k) => k.lowers.has(c))) throw new DualGridError('no-edge', `${id}: ${cellName(i, j)}: ${byValue.get(T).id} has no edge over ${byValue.get(c).id}`, { level: id, cell: { i, j }, terrains: [byValue.get(c).id, byValue.get(T).id] });
      // grass above and the lower corners part water, part dry ground (sand, path, crossing): the kind whose `mix` names the water corners (mask NN, the bits of the water corners), a bank that turns into the ground's edge; else the first kind holding any lower
      const lowerBits = 15 & ~mask;
      const waterBits = (k) => [NW, NE, SW, SE].reduce((bits, bit, corner) => (z(ec[corner]) < zT && k.mix.water.has(ec[corner]) ? bits | bit : bits), 0);
      const mixed = d.kinds.findIndex((k) => k.mix && waterBits(k) === k.mix.mask && k.mix.mask !== lowerBits);
      // bug #148: the grass over the path on a raised top takes the edge in the raised top's tones (kind `flat-top`), so the ring beside the path matches the fill-cliff around it
      const onTop = pathOnTop && T === grass ? d.kinds.findIndex((k) => k.kind === 'flat-top') : -1;
      // bug #148: the cliff rim where every raised corner is a trail's top (the lip of a gap): its raised quadrants are the path, so the trail runs on into the gap
      const rimTop = cliff && T === cliff.value && pathTopAs !== undefined && cs.some((c, k) => c === cliff.value && gs[k] === pathTopAs) && cs.every((c, k) => c !== cliff.value || gs[k] === pathTopAs) ? d.kinds.findIndex((k) => k.kind === 'path-top') : -1;
      // bug #148 (lip): the same rim where the two raised corners are the top row of the tile and one is the trail's top, the other the grass top: the half-trail piece (-w: grass on the west)
      const lipKind = cliff && T === cliff.value && pathTopAs !== undefined && mask === (NW | NE) && cs[0] === cliff.value && cs[1] === cliff.value && (gs[0] === pathTopAs) !== (gs[1] === pathTopAs)
        ? d.kinds.findIndex((k) => k.kind === (gs[1] === pathTopAs ? 'lip-w' : 'lip-e')) : -1;
      const kind = lipKind >= 0 ? lipKind : rimTop >= 0 ? rimTop : onTop >= 0 ? onTop : mixed >= 0 ? mixed : d.kinds.findIndex((k) => lowers.some((c) => k.lowers.has(c)));
      layerOf(T)[idx] = KIND_STRIDE * kind + mask;
    }
    if (toneLayer) {
      const tm = (toneAt(i - 1, j - 1) ? NW : 0) | (toneAt(i, j - 1) ? NE : 0) | (toneAt(i - 1, j) ? SW : 0) | (toneAt(i, j) ? SE : 0);
      if (tm) {
        const onTone = cliff ? [tone.of] : [tone.of, ...(tone.also || [])];   // a tone tile is wholly one terrain that carries tone (grass, or the raised top); with a `top`, wholly grass ground
        if (!onTone.includes(gs[0]) || !gs.every((c) => c === gs[0]) || !cs.every((c) => c === cs[0])) throw new DualGridError('tone-ground', `${id}: ${cellName(i, j)}: tone on a tile that is not all ${onTone.map((v) => byValue.get(v).id).join(' or ')}`, { level: id, cell: { i, j } });
        toneLayer[idx] = tm;
      }
    }
  }
  const res = [...out].sort((a, b) => z(a[0]) - z(b[0])).map(([terrainValue, tiles]) => ({ terrain: terrainValue, tiles }));
  if (toneLayer) res.push({ terrain: null, tone: true, tiles: toneLayer });
  return { w1, h1, layers: res };
}

// Pack by depth: dual tiles never overlap, so draw order matters only inside one tile. The k-th drawn entry of every tile goes to layer k
// (0xFFFF where its list is shorter). `layers` are in draw order with final tile ids (EMPTY draws nothing); returns [Uint16Array] of length max depth.
export function packDepth(layers, w1, h1) {
  const n = w1 * h1, packed = [];
  const depth = new Uint8Array(n);
  for (const l of layers) {
    for (let t = 0; t < n; t++) {
      const c = l.tiles[t];
      if (c === EMPTY) continue;
      if (depth[t] === packed.length) packed.push(new Uint16Array(n).fill(EMPTY));
      packed[depth[t]++][t] = c;
    }
  }
  return packed;
}
