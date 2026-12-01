// Synthetic old saves for the converter's tests: small, made by hand, with no player's data in them. Each builder returns a fresh object. They follow the shapes the reference's code writes
// (index.html worldFields, src/logic/regions.mjs) at commit f901589fb; the three real saves of the owner are read from the pack by test.mjs and never copied here.

const MAP_CELLS = 320;

function seen_record() {
  return { f: 1, rev: new Array(MAP_CELLS).fill(0), been: new Array(MAP_CELLS).fill(0), into: new Array(MAP_CELLS).fill(0), walked: {}, tile: {} };
}

function cr_list(n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push({ id: i + 1, sp: i % 3, c: (i * 7) % MAP_CELLS, cv: i % 2, b: ((i * 13) % 100) / 100, s: 0 });
  return out;
}

// The fields every v10 save holds outside the region's map.
function realm_fields(seed) {
  return { v: 10, seed: seed, began: 1790000000000, here: 'g1', turn: 3, expN: 2, tier: 1, deepRead: 0, totalActions: 40, nextId: 9, realmRev: 9, biomeV: 3, shield: 3, trips: [], habits: {}, looks: {}, pages: {},
    day: { spent: 60, camps: 0, pend: { trail: [], storm: [] }, camp: null, hab: {} }, known: [], found: ['freeid'], met: [0], firsts: {}, mibis: [], carried: [], lead: null, carrySeen: 0, carryRefused: [],
    bay: [], hold: null, walkTurn: -1, probeSeen: 0, retSeen: [], phase: 'map', ui: { sel: 0 }, exp: null, report: null, log: ['a line'], hist: [], wid: 'wtest' };
}

export function fix_region(seed, map) {
  return { id: 'g1', n: 1, kind: 'home', biome: 'mixed', slot: [2, 2], ev: null, name: null, seed: seed, gen: 7, opened: 1790000000000, openedTurn: 0, turnSeen: 3, closes: null, closed: false, exploredN: 0, seenN: 0, map: map };
}

// A v10 realm of one region with the seen record in its present shape, the state between expeditions.
export function fix_v10_idle() {
  const seed = 12345;
  const s = realm_fields(seed);
  const sn = seen_record();
  sn.rev[100] = 1; sn.rev[101] = 1; sn.been[100] = 1; sn.walked['100'] = 1; sn.into[100] = 1;
  const rows = new Array(28).fill(0);
  rows[3] = 0b1011; rows[27] = 4294967295;
  sn.tile['100'] = rows;
  s.regions = [fix_region(seed, { seen: sn, signs: {}, pins: [], cells: {}, pods: [], cr: cr_list(40), opened: {}, lastStorm: null })];
  return s;
}

// A v10 save on foot in a place with a creature token, fruit on the ground, a bush emptied and a fruit in the hand.
export function fix_v10_afoot() {
  const s = fix_v10_idle();
  s.phase = 'patch';
  s.regions[0].map.cells = { '100': { b3: { bare: 1, took: 1 }, k5: { ch: 2 } } };
  s.exp = { n: 2, pos: 100, start: 99, actions: 12, range: 2, hold: 2, shield: 3, smax: 4, carry: 'fruit', patch: { key: '100', x: 7, y: 9, dir: 'left', noise: 'creep' }, cargo: { d: 1, e: 2, s: 3, pods: [], samples: [] },
    reach: [99, 100, 101], entered: [100], trail: [100], live: { '100': { key: '100', cr: [{ id: 5, sp: 1, x: 3, y: 4, st: 'idle', t: 2 }], fr: [{ id: 1, x: 6, y: 9, put: 1 }, { id: 2, x: 2, y: 2 }], fid: 3 } } };
  return s;
}

// The fields an older v10 save holds in place of the seen record: revealed, visited, called, veil, and veilPre at the top. A creature list too, and the `with` slot of the carry before `carried`.
export function fix_v10_old_seen() {
  const s = fix_v10_idle();
  const map = s.regions[0].map;
  delete map.seen;
  map.revealed = new Array(MAP_CELLS).fill(0); map.revealed[7] = 1; map.revealed[8] = 1;
  map.visited = new Array(MAP_CELLS).fill(0); map.visited[7] = 1;
  map.called = { '7': 1 };
  map.veil = { '7': [1, 2, 4], '8': [8] };
  s.veilPre = { '7': [16, 0, 4, 32] };
  s.mibis = [{ id: 3, name: 'Mibi', sp: 1, born: 1, from: 0, mem: null, outings: 0, notches: 0, bonded: true }];
  delete s.carried; delete s.lead; delete s.carrySeen; s.with = 3;
  return s;
}

// A v10 save that lacks fields a loader fills: nextId, bay, trips, day, found, known, met.
export function fix_v10_sparse() {
  const s = fix_v10_idle();
  delete s.nextId; delete s.bay; delete s.trips; delete s.day; delete s.found; delete s.known; delete s.met; delete s.retSeen;
  s.regions[0].map.pods = [{ id: 'p12', sp: 0 }];
  return s;
}

// A flat v8 save: one map's fields beside the realm's, no regions, the old seen fields.
export function fix_v8_flat() {
  const s = realm_fields(777);
  s.v = 8; delete s.here; delete s.began;
  s.gen = 7;
  s.revealed = new Array(MAP_CELLS).fill(0); s.revealed[50] = 1;
  s.visited = new Array(MAP_CELLS).fill(0); s.visited[50] = 1;
  s.called = {}; s.veil = { '50': [1, 3] };
  s.signs = {}; s.pins = []; s.cells = {}; s.pods = []; s.cr = cr_list(5); s.opened = {}; s.lastStorm = null;
  s.mibis = [{ id: 1, name: 'Old', sp: 0, born: 0, since: 1790000500000 }];
  return s;
}
