// Synthetic old saves for the converter's tests: small, made by hand, with no player's data in them. Each builder returns a fresh object.
// They follow the shapes the reference's code writes
// (index.html worldFields, src/logic/regions.mjs) at commit f901589fb; the three real saves of the owner are read
// from the pack by test.mjs and never copied here.

import { DAY_OLD_TO_NEW } from '../../src/store/save/migrate-54.mjs';

const MAP_CELLS = 320;

function seen_record() {
  return { f: 1, rev: new Array(MAP_CELLS).fill(0), been: new Array(MAP_CELLS).fill(0), into: new Array(MAP_CELLS).fill(0), walked: {},
    tile: {} };
}

function cr_list(count) {
  const out = [];
  for (let i = 0; i < count; i++) out.push({ id: i + 1, sp: i % 3, c: (i * 7) % MAP_CELLS, cv: i % 2, b: ((i * 13) % 100) / 100, s: 0 });
  return out;
}

// The fields every v10 save holds outside the region's map.
function realm_fields(seed) {
  return { v: 10, seed: seed, began: 1790000000000, here: 'g1', turn: 3, expN: 2, tier: 1, deepRead: 0, totalActions: 40, nextId: 9,
    realmRev: 9, biomeV: 3, shield: 3, trips: [], habits: {}, looks: {}, pages: {},
    day: { spent: 60, camps: 0, pend: { trail: [], storm: [] }, camp: null, hab: {} }, known: [], found: ['freeid'], met: [0], firsts: {},
      mibis: [], carried: [], lead: null, carrySeen: 0, carryRefused: [],
    bay: [], hold: null, walkTurn: -1, probeSeen: 0, retSeen: [], phase: 'map', ui: { sel: 0 }, exp: null, report: null, log: ['a line'],
      hist: [], wid: 'wtest' };
}

function fix_region(seed, map) {
  return { id: 'g1', n: 1, kind: 'home', biome: 'mixed', slot: [2, 2], ev: null, name: null, seed: seed, gen: 7, opened: 1790000000000,
    openedTurn: 0, turnSeen: 3, closes: null, closed: false, exploredN: 0, seenN: 0, map: map };
}

// A v10 realm of one region with the seen record in its present shape, the state between expeditions.
export function fix_v10_idle() {
  const seed = 12345;
  const save = realm_fields(seed);
  const sn = seen_record();
  sn.rev[100] = 1; sn.rev[101] = 1; sn.been[100] = 1; sn.walked['100'] = 1; sn.into[100] = 1;
  const rows = new Array(28).fill(0);
  rows[3] = 0b1011; rows[27] = 4294967295;
  sn.tile['100'] = rows;
  save.regions = [fix_region(seed, { seen: sn, signs: {}, pins: [], cells: {}, pods: [], cr: cr_list(40), opened: {}, lastStorm: null })];
  return save;
}

// A v10 save on foot in a place with a creature token, fruit on the ground, a bush emptied and a fruit in the hand.
export function fix_v10_afoot() {
  const save = fix_v10_idle();
  save.phase = 'patch';
  save.regions[0].map.cells = { '100': { b3: { bare: 1, took: 1 }, k5: { ch: 2 } } };
  save.exp = { n: 2, pos: 100, start: 99, actions: 12, range: 2, hold: 2, shield: 3, smax: 4, carry: 'fruit',
    patch: { key: '100', x: 7, y: 9, dir: 'left', noise: 'creep' }, cargo: { d: 1, e: 2, s: 3, pods: [], samples: [] },
    reach: [99, 100, 101], entered: [100], trail: [100],
      live: { '100': { key: '100', cr: [{ id: 5, sp: 1, x: 3, y: 4, st: 'idle', t: 2 }],
      fr: [{ id: 1, x: 6, y: 9, put: 1 }, { id: 2, x: 2, y: 2 }], fid: 3 } } };
  return save;
}

// A v10 save on foot that holds pods lying (hers at night, one under a find, one in a cave, one dug up), pods and samples
// in the case, a sealed crate and eleven trips.
export function fix_v10_stock() {
  const save = fix_v10_afoot();
  save.regions[0].map.pods = [
    { id: 'n57', k: '100', x: 7, y: 5, sp: 0, h: 0, g: 'meadow', how: 'night', loika: '57', nm: 'Ash', bx: 7, by: 5 },
    { id: 'w0p0', k: '282', x: -1, y: -1, sp: 0, h: 1, bur: 1, g: 'meadow', how: 'ground' },
    { id: 'fa', k: '105', x: 3, y: 3, sp: 0, h: 1, bur: 1, g: 'meadow', how: 'ground' },
    { id: 'cv', k: 'c173', x: 2, y: 2, sp: 0, h: 0, bur: 1, g: 'cave', how: 'ground' },
    { id: 'fb', k: '247', x: 4, y: 6, sp: 1, h: 0, bur: 1, out: 1, g: 'rock', how: 'ground' },
  ];
  save.exp.cargo.pods = [
    { id: 'n16', sp: 0, g: 'meadow', how: 'night', bur: 0, gs: 2762527369, dv: 2, k: '12', got: { d: 1, part: 'night', place: 'meadow' },
      loika: '16', nm: 'Clover', bx: 21, by: 9 },
    { id: 'p5', sp: 2, g: 'wood', how: 'ground', bur: 1, gs: 1346694402, dv: 2, k: '164' },
  ];
  save.exp.cargo.samples = [
    { id: 'saf8s9i', lo: 16, name: 'Clover', sp: 0, habit: 'calm', item: 'whisker', chapter: 'face', turn: 0,
      got: { d: 1, part: 'morning', place: 'meadow' } },
    { id: 's8wgc84', lo: 50, name: 'Elm', sp: 0, habit: 'shake', item: 'tuft', chapter: 'coat', turn: 18, drop: 1 },
  ];
  save.bay = [{ id: 'xw1nmx31ol4d-2c1', n: 2, turn: 3, at: 1796030873018, e: 4, d: 5, s: 6,
    pods: [{ id: 'n96', sp: 0, g: 'rock', how: 'night', gs: 1301276057, dv: 2, k: '190', got: { d: 1, part: 'dusk', place: 'rock field' },
    loika: '96', nm: 'Dunnock', bx: 4, by: 17 }],
    samples: [{ id: 'swarbam', lo: 85, name: 'Linnet', sp: 0, habit: 'sleep', item: 'claw', chapter: 'legs-tail', turn: 3, drop: 1 }],
      met: [1, 2, 0], explored: 10, of: 19, lines: ['The Untuvas spread out.'],
    world: { v: 1, turn: 3, ev: [['herd', null, 2, 0], ['storm', 'cliff', null, 0], ['stirring', 'meadow', null, 2]] } }];
  save.trips = [];
  for (let i = 1; i <= 11; i++) save.trips.push({ v: 1, n: i, partner: null, places: i % 2 ? ['rock', 'meadow'] : ['wood'],
    storm: i % 3 === 0, carried: [] });
  return save;
}

// The fields an older v10 save holds in place of the seen record: revealed, visited, called, veil, and veilPre at the top. A creature list
// too, and the `with` slot of the carry before `carried`.
export function fix_v10_old_seen() {
  const save = fix_v10_idle();
  const map = save.regions[0].map;
  delete map.seen;
  map.revealed = new Array(MAP_CELLS).fill(0); map.revealed[7] = 1; map.revealed[8] = 1;
  map.visited = new Array(MAP_CELLS).fill(0); map.visited[7] = 1;
  map.called = { '7': 1 };
  map.veil = { '7': [1, 2, 4], '8': [8] };
  save.veilPre = { '7': [16, 0, 4, 32] };
  save.mibis = [{ id: 3, name: 'Mibi', sp: 1, born: 1, from: 0, mem: null, outings: 0, notches: 0, bonded: true }];
  delete save.carried; delete save.lead; delete save.carrySeen; save.with = 3;
  return save;
}

// A v10 save that lacks fields a loader fills: nextId, bay, trips, day, found, known, met.
export function fix_v10_sparse() {
  const save = fix_v10_idle();
  delete save.nextId; delete save.bay; delete save.trips; delete save.day; delete save.found; delete save.known; delete save.met;
    delete save.retSeen;
  save.regions[0].map.pods = [{ id: 'p12', sp: 0 }];
  return save;
}

// A flat v8 save: one map's fields beside the realm's, no regions, the old seen fields.
export function fix_v8_flat() {
  const save = realm_fields(777);
  save.v = 8; delete save.here; delete save.began;
  save.gen = 7;
  save.revealed = new Array(MAP_CELLS).fill(0); save.revealed[50] = 1;
  save.visited = new Array(MAP_CELLS).fill(0); save.visited[50] = 1;
  save.called = {}; save.veil = { '50': [1, 3] };
  save.signs = {}; save.pins = []; save.cells = {}; save.pods = []; save.cr = cr_list(5); save.opened = {}; save.lastStorm = null;
  save.mibis = [{ id: 1, name: 'Old', sp: 0, born: 0, since: 1790000500000 }];
  return save;
}

// A save of format 16 holds the day's light on the old day of 600; reading it makes it new (src/store/save/migrate-54.mjs, times three).
// What the reader must give back for a record written as format 16: the day, and the creatures' calm-window stamps, times three.
export function day_x3(rec) {
  const times = (list) => list.map((value) => value * DAY_OLD_TO_NEW);
  return {
    day_spent: rec.day_spent * DAY_OLD_TO_NEW, pl_cr_visit_until: times(rec.pl_cr_visit_until), lc_visit_until: times(rec.lc_visit_until),
  };
}
// The visit a token holds, as the record keeps it: its id and its stamp (the old light, made new).
export const visit_of = (token) => (token.visit ? [token.visit.id, DAY_OLD_TO_NEW * token.visit.until] : [-1, 0]);
