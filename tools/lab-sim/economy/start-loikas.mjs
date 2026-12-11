// economy-verify-2 step A: per seed, the wild Loikas the baked world holds within two and four cells of the start (Chebyshev, on the 16-wide cell grid), and, for the seeds that brought no Loika pod home, why.
// usage: node start-loikas.mjs <run folder with sheet-<player>.json>   (prints markdown)
import { readFileSync } from 'node:fs';
import { world_open, game_start } from './world.mjs';
import { SET_SEEDS } from '../../../src/data/sets.mjs';
const dir = process.argv[2], MW = 16;
const PLAYERS = ['stroller', 'chaser', 'builder'];
const near = (seed) => {
  const set = world_open(seed), g = game_start(set), start = g.cursor;
  const c = JSON.parse(readFileSync(set.dir + 'creatures.json', 'utf8'));
  let n2 = 0, n4 = 0;
  for (const p of Object.values(c.places)) {
    const d = Math.max(Math.abs((p.cell % MW) - (start % MW)), Math.abs(((p.cell / MW) | 0) - ((start / MW) | 0)));
    if (d <= 2) n2 += p.loika.length;
    if (d <= 4) n4 += p.loika.length;
  }
  return { start, n2, n4 };
};
const runs = {};
for (const w of PLAYERS) runs[w] = Object.fromEntries(JSON.parse(readFileSync(`${dir}/sheet-${w}.json`, 'utf8')).filter((r) => !r.error).map((r) => [r.seed, r]));
const N = {};
for (const s of SET_SEEDS) N[s] = near(s);
const out = [];
out.push('| seed | start cell | Loikas within 2 | within 4 | ' + PLAYERS.map((w) => `${w} pods (fed/taken)`).join(' | ') + ' |', '|' + '---|'.repeat(4 + PLAYERS.length));
for (const s of SET_SEEDS) {
  const cols = PLAYERS.map((w) => { const r = runs[w][s]; if (!r) return '-'; const lk = (r.podsIn || []).filter((p) => p.how === 'night').length; return `${lk} (${(r.podlog || []).length}/${(r.podlog || []).filter((p) => p.taken).length})`; });
  out.push(`| ${s} | ${N[s].start} | ${N[s].n2} | ${N[s].n4} | ${cols.join(' | ')} |`);
}
out.push('', '### worlds by Loikas within two cells of the start', '');
const hist = {}; for (const s of SET_SEEDS) hist[Math.min(N[s].n2, 9)] = (hist[Math.min(N[s].n2, 9)] || 0) + 1;
out.push('| Loikas within 2 | worlds |', '|---|---|', ...Object.keys(hist).sort((a, b) => a - b).map((k) => `| ${k === '9' ? '9+' : k} | ${hist[k]} |`));
out.push('', '### the worlds that brought no Loika pod home (14 days), why', '');
out.push('| player | paired | no pod, none within 4 | no pod, none within 2 (some within 4) | no pod, Loikas within 2, none fed | no pod, fed but not taken | had a pod, did not pair |', '|---|---|---|---|---|---|---|');
const nopair = {};
for (const w of PLAYERS) {
  const c = { paired: 0, a: 0, b: 0, c: 0, d: 0, e: 0 }; nopair[w] = [];
  for (const s of SET_SEEDS) {
    const r = runs[w][s]; if (!r) continue;
    const paired = r.books.firstPair !== undefined, pods = (r.podsIn || []).filter((p) => p.how === 'night').length;
    if (paired) { c.paired++; continue; }
    const why = pods > 0 ? 'e' : N[s].n4 === 0 ? 'a' : N[s].n2 === 0 ? 'b' : !(r.podlog || []).length ? 'c' : 'd';
    c[why]++; nopair[w].push(s + ':' + why);
  }
  out.push(`| ${w} | ${c.paired} | ${c.a} | ${c.b} | ${c.c} | ${c.d} | ${c.e} |`);
}
out.push('', 'seed:reason per player (a none within 4, b none within 2, c none fed, d fed not taken, e had a pod)', '', ...PLAYERS.map((w) => `- ${w}: ${nopair[w].join(' ')}`));
console.log(out.join('\n'));
