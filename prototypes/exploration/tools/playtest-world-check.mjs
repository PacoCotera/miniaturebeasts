// The playtest world check (lock-playtest-world, owner 2026-11-10 20:18, review item 4): which seeds a new world may take.
// A seed passes when, on the frozen land (REALM_REV, REALM_BIOME_V):
//   (a) the first trip finds a pod and pays for the first Grow: tools/first-trip-bot.mjs (a pod, the Data to identify it and read one trait, the Energy of the first Grow's price);
//   (b) every find lies on a tile reached from the place's way in: in every place of the home region and of the four ring-1 regions (what a playtest hour reaches), each counted item has its tile, or a
//       tile beside it, on the walk from a way in (the pawn's own walk: the page's entryPoint and the tiles along each way in, then four-way steps over every tile that is not blocked ground or a standing feature);
//   (c) every place can reach "0 to take": the places' counted items (the page's leftItems, with the veil lifted so every item counts) are all of a kind the page takes, a pod has its tile, and every one
//       is reached by (b): taking every counted item brings leftCounts to 0, nothing counted out of reach or never takeable.
// A failing seed lists its first failing place and item.
//   node tools/playtest-world-check.mjs --from 1 --to 200 --dir rows --worker 0 --of 4 --max-min 90   (one seed-N.json per seed the moment it ends; a rerun skips them; each seed is minutes: the realm's 1500 places are built)
//   node tools/playtest-world-check.mjs --list rows                                    (the rows merged, the passing seeds written to src/data/playtest-seeds.mjs)
import { writeFileSync, readFileSync, readdirSync, statSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { firstTrip } from "./first-trip-bot.mjs";
import { makePage } from "../tests/page-harness.mjs";
import { REALM_REV } from "../src/gen7/region.mjs";
import { REALM_BIOME_V } from "../src/logic/regions.mjs";

export const RING1 = [[2, 1], [3, 2], [2, 3], [1, 2]];   // the four slots round region 1 (slot 2,2)
export const LIST_FILE = new URL("../src/data/playtest-seeds.mjs", import.meta.url);

// The ground walked from every way in the pawn can come by (and from where a walk with no side starts), in the page: reachOf(lay, key) gives at(x, y), the tile is reached.
// the ways in: the tile the pawn arrives on from each side (entryPoint) and every tile along each opening that is not closed (a gate takes the partner), as adapt7.mjs floods them
// what stops the pawn for good: a blocked tile or a standing feature that is not small (stone, bush, beacon...: SMALL_FEAT, the leaf cup and the strike mark, are stepped over, note 33); a creature,
// the partner, a pod, a fruit and a tuft move or are taken in the walk
const FLOOD = `const OPEN = { N: 'down', S: 'up', W: 'right', E: 'left' }, D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const reachOf = (lay, key) => {
    const solid = (x, y) => T_BLOCK[lay.tiles[y * lay.w + x]] || (() => { const f = featAt(lay, key, x, y); return !!f && !SMALL_FEAT.includes(f.kind); })();
    const reached = new Uint8Array(lay.w * lay.h), ways = (lay.openings || []).filter(o => openingKind(lay, o).kind !== 'closed');
    const starts = [entryPoint(lay, key, undefined), ...ways.map(o => entryPoint(lay, key, OPEN[o.side]))];
    for (const o of ways) for (let k = o.from - 1; k <= o.to - 1; k++) starts.push(o.side === 'N' ? { x: k, y: 0 } : o.side === 'S' ? { x: k, y: lay.h - 1 } : o.side === 'W' ? { x: 0, y: k } : { x: lay.w - 1, y: k });   // adapt7.mjs runPts
    const q = [];
    for (const e of starts) if (e && e.x >= 0 && e.y >= 0 && e.x < lay.w && e.y < lay.h && !reached[e.y * lay.w + e.x] && !(solid(e.x, e.y))) { reached[e.y * lay.w + e.x] = 1; q.push([e.x, e.y]); }
    for (let k = 0; k < q.length; k++) { const [cx, cy] = q[k];
      for (const [dx, dy] of D4) { const X = cx + dx, Y = cy + dy, i = Y * lay.w + X; if (X < 0 || Y < 0 || X >= lay.w || Y >= lay.h || reached[i] || solid(X, Y)) continue; reached[i] = 1; q.push([X, Y]); } }
    return { solid, at: (x, y) => x >= 0 && y >= 0 && x < lay.w && y < lay.h && !!reached[y * lay.w + x] };
  };`;

// The haunt rows (walk W2, E8): in every place of the scanned region, every haunt site (the page's hauntSitesOf) is reached from the place's ways in (its tile or one beside it) and has a front and a side spot
// 3 to 5 tiles off that are reached too; and, in the home region, how many Loikas whose three haunts and bed all lie in the first day's reach (the places within 3 cells of the start) there are.
const HSCAN = `(() => {
  S.exp.live = {};
  let places = 0, sites = 0, loikas = 0, firstDay = 0; const fails = [], sp = startPlaces()[0], sc = cxy(sp);   // the first offered start (start-reach-2), not G.spawns[0]
  for (let c = 0; c < MW * MH; c++) {
    if (!G.comp[c] || G.land[c] === L.WATER || G.island[c] || !passable(c)) continue;
    places++; const key = String(c), lay = layout(key); ensureLive(key); const S0 = hauntSitesOf(lay), { solid, at } = placeReach(lay, key), stand = (x, y) => x >= 0 && y >= 0 && x < lay.w && y < lay.h && at(x, y) && !solid(x, y);
    for (const s of S0) { sites++;
      const near = stand(s.x, s.y) || stand(s.x + 1, s.y) || stand(s.x - 1, s.y) || stand(s.x, s.y + 1) || stand(s.x, s.y - 1), spots = hauntSpots(s, stand);
      if (!near || !spots.front || !spots.side) { fails.push({ cell: c, k: s.k, x: s.x, y: s.y, why: !near ? 'no way from the place\\'s way in reaches the ' + s.k + ' at ' + s.x + ',' + s.y : 'the ' + s.k + ' at ' + s.x + ',' + s.y + ' has no ' + (!spots.front ? 'front' : 'side') + ' spot at 3 to 5 tiles' }); break; } }
    if (fails.length) break;
    const cc = cxy(c); if (Math.max(Math.abs(cc.x - sc.x), Math.abs(cc.y - sc.y)) > 3) continue;
    for (const w of S.cr) { if (w.c !== c || w.sp !== 0) continue; const ind = individualOf(w, lay); if (!ind) continue; loikas++;
      if (['water', 'grass', 'third', 'bed'].every(k => { const h = ind.hs[k]; return h && (stand(h.x, h.y) || stand(h.x + 1, h.y) || stand(h.x - 1, h.y) || stand(h.x, h.y + 1) || stand(h.x, h.y - 1)); })) firstDay++; }
  }
  return { places, sites, loikas, firstDay, fails };
})`;

// The scan of the mounted region, in the page: every walkable place with something counted to take.
const SCAN = `(() => {
  unveiled = () => true;   // every item counts, seen or not: the check is of the land, not of what a Call has shown
  S.exp.live = {};
  ${FLOOD}
  const KINDS = ['pod', 'charge', 'warm', 'dew', 'tuft', 'strike'];
  let places = 0, withItems = 0, items = 0; const fails = [];
  for (let c = 0; c < MW * MH; c++) {
    if (!G.comp[c] || G.land[c] === L.WATER || G.island[c] || !passable(c)) continue;
    places++; const key = String(c), lay = layout(key); ensureLive(key);
    const its = leftItems(c).filter(i => !i.cave); if (!its.length) continue;
    withItems++; items += its.length;
    const { at } = reachOf(lay, key);
    for (const it of its) {
      let why = null;
      if (!KINDS.includes(it.k)) why = 'a counted kind the page does not take: ' + it.k;
      else if (!(it.x >= 0 && it.y >= 0)) why = 'no tile';
      else if (!(at(it.x, it.y) || at(it.x + 1, it.y) || at(it.x - 1, it.y) || at(it.x, it.y + 1) || at(it.x, it.y - 1))) why = 'no way from the place\\'s way in reaches ' + it.k + ' at ' + it.x + ',' + it.y;
      if (why) { fails.push({ cell: c, k: it.k, x: it.x, y: it.y, why }); break; }
    }
    if (fails.length) break;   // the first failing place and item is what the seed reports
  }
  return { places, withItems, items, fails };
})`;

// One seed: the first trip, then the reach of the home region and the four ring-1 regions.
export function checkSeed(seed, { regions = 5, trip: playTrip = true } = {}) {   // regions < 5 and trip false are for looking at one failure, never for the list
  const row = { seed, ok: false, trip: null, reach: null };
  const trip = playTrip ? firstTrip(seed) : { ok: true };
  row.trip = { ok: trip.ok, why: trip.why, pods: trip.pods, data: trip.data, energy: trip.energy, actions: trip.actions };
  const p = makePage({ gen: 7, console: "silent" });
  p.run(`newWorld(${seed}); `);
  const ids = ["g1", ...RING1.map((s) => p.openRegion(s))].slice(0, regions);
  p.run(`startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false;`);
  const reach = { regions: [], fail: null };
  for (const id of ids) {
    const r = p.run(`inRegion(${JSON.stringify(id)}, ${SCAN})`);
    reach.regions.push({ id, places: r.places, withItems: r.withItems, items: r.items });
    if (r.fails.length) { reach.fail = { region: id, ...r.fails[0] }; break; }   // the first failing region ends the seed's scan
  }
  row.reach = reach;
  // the haunt rows (walk W2, E8): every haunt site reached with a front and a side spot, and a Loika with all three haunts in the first day's reach
  const haunts = { regions: [], fail: null, loikas: 0, firstDay: 0 };
  if (!reach.fail) for (const id of ids) {
    const r = p.run(`inRegion(${JSON.stringify(id)}, ${HSCAN})`);
    haunts.regions.push({ id, places: r.places, sites: r.sites });
    if (id === "g1") { haunts.loikas = r.loikas; haunts.firstDay = r.firstDay; }
    if (r.fails.length) { haunts.fail = { region: id, ...r.fails[0] }; break; }
  }
  if (!haunts.fail && !reach.fail && !haunts.firstDay) haunts.fail = { region: "g1", why: `no Loika has its three haunts and its bed in the first day's reach (${haunts.loikas} Loikas within 3 places of the start)` };
  row.haunts = haunts;
  row.ok = row.trip.ok && !reach.fail && !haunts.fail;
  return row;
}

export const listText = (seeds, from, to) => `// The playtest worlds (tools/playtest-world-check.mjs, lock-playtest-world; owner 2026-11-10 20:18: "new worlds only from seeds the bots have walked").
// The seeds of ${from}-${to} that passed on the land of REALM_REV ${REALM_REV} and REALM_BIOME_V ${REALM_BIOME_V}: a pod and the first Grow on the first trip, every find reached from its place's way in,
// every place able to reach "0 to take" (home region and ring 1). A new world picks its seed from PLAYTEST_SEEDS and nowhere else; when the land changes this file is made again.
export const PLAYTEST_REALM_REV = ${REALM_REV};
export const PLAYTEST_BIOME_V = ${REALM_BIOME_V};
export const PLAYTEST_SEEDS = [${seeds.join(", ")}];
`;

if (import.meta.url === new URL(process.argv[1], "file:").href) {
  const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i < 0 ? d : a[i + 1]; };
  if (a.includes("--list")) {
    // --list <dir | row files...>: a directory holds one seed-N.json per seed; files hold arrays of rows
    const srcs = a.slice(a.indexOf("--list") + 1).flatMap((f) => statSync(f).isDirectory() ? readdirSync(f).filter((n) => /^seed-\d+\.json$/.test(n)).map((n) => join(f, n)) : [f]);
    const rows = srcs.flatMap((f) => [].concat(JSON.parse(readFileSync(f, "utf8")))).sort((x, y) => x.seed - y.seed);
    const ok = rows.filter((r) => r.ok), bad = rows.filter((r) => !r.ok);
    for (const r of bad) console.log(`seed ${r.seed}: ` + [!r.trip.ok ? "first trip: " + r.trip.why : "", r.reach.fail ? `region ${r.reach.fail.region} place ${r.reach.fail.cell}: ${r.reach.fail.why}` : "", r.haunts && r.haunts.fail ? `haunts, region ${r.haunts.fail.region} place ${r.haunts.fail.cell}: ${r.haunts.fail.why}` : ""].filter(Boolean).join(" | "));
    writeFileSync(LIST_FILE, listText(ok.map((r) => r.seed), rows[0].seed, rows[rows.length - 1].seed));
    console.log(`${ok.length} of ${rows.length} seeds pass; list written to src/data/playtest-seeds.mjs`);
  } else {
    // Resumable and bounded: --dir <rows dir> gets one seed-N.json the moment a seed finishes; a rerun skips the seeds already there.
    // --worker k --of n takes the seeds s with s % n == k (run up to 4 workers); --max-min m stops starting seeds after m minutes of wall time (90 is the brief's).
    const from = +arg("from", 1), to = +arg("to", 200), dir = arg("dir", null), k = +arg("worker", 0), n = +arg("of", 1), stopAt = Date.now() + +arg("max-min", 90) * 60000;
    if (dir) mkdirSync(dir, { recursive: true });
    const only = arg("seeds", null) && arg("seeds", "").split(",").map(Number);   // --seeds 5,29: just these (to redo failures)
    for (let s = from; s <= to; s++) {
      if (only ? only.indexOf(s) < 0 || only.indexOf(s) % n !== k : s % n !== k) continue;
      const file = dir && join(dir, `seed-${s}.json`);
      if (file && existsSync(file)) continue;
      if (Date.now() >= stopAt) { console.log(`stopped at the time limit before seed ${s}`); break; }
      const t0 = Date.now(), r = checkSeed(s, { regions: +arg("regions", 5), trip: !a.includes("--no-trip") });
      console.log(`seed ${s}: ${r.ok ? "ok" : "FAIL"} (${Math.round((Date.now() - t0) / 1000)} s) ${r.trip.ok ? "" : "trip: " + r.trip.why + " "}${r.reach.fail ? `region ${r.reach.fail.region} place ${r.reach.fail.cell}: ${r.reach.fail.why}` : ""}${r.haunts.fail ? `haunts, region ${r.haunts.fail.region} place ${r.haunts.fail.cell}: ${r.haunts.fail.why}` : ` haunts: ${r.haunts.regions.reduce((n, g) => n + g.sites, 0)} sites, ${r.haunts.firstDay} of ${r.haunts.loikas} Loikas in the first day's reach`}`);
      if (file) writeFileSync(file, JSON.stringify(r));
    }
  }
}
