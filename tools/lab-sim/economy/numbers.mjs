// economy-flows-1 and 2: the numbers of the runs, as markdown. usage: node numbers.mjs <folder> <scenario> [--row <label>]  (a scenario is the file prefix: base, founders, played, lever-x ...)
import { readFileSync } from 'node:fs';
const [dir, kind, ...more] = process.argv.slice(2);
const ROW = more[0] === '--row' ? more[1] : null;
const K = ['e', 'd', 's'], NAME = { e: 'Energy', d: 'Data', s: 'Essence' };
const q = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const f = (x) => (Math.round(x * 10) / 10).toString();
const out = [];
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const PLAYERS = ['stroller', 'chaser', 'builder'];
const result = {};
let HOME = {}, FIELD = {};
for (const who of PLAYERS) {
  const rs = JSON.parse(readFileSync(`${dir}/${kind}-${who}.json`, 'utf8')).filter((r) => !r.error);
  HOME = {}; FIELD = {};
  const R = { who, seeds: rs.length, cur: {} };
  for (const k of K) {
    const earned = [], spent = [], e1 = [], e2 = [], s1 = [], s2 = [], bysink = {}, stallDays = new Map(), pileSeeds1 = new Set(), pileSeeds3 = new Set(), stallSeeds = new Set(), stallActs = {};
    let storm = [], calm = [];
    for (const r of rs) {
      let piled = 0, stalled = 0;
      for (const d of r.days) {
        if (!d) continue;
        let ear = 0;
        for (const t of d.trips) for (const c of t.crate || []) ear += c[k] || 0;
        const homeEar = (r.books.home || []).filter((h) => h.day === d.day && h.k === k).reduce((a, h) => a + h.n, 0); ear += homeEar; (HOME[k] ??= []).push(homeEar); (FIELD[k] ??= []).push(ear - homeEar);
        const sp = sum(d.spent[k]);
        earned.push(ear); spent.push(sp);
        (d.day < 7 ? e1 : e2).push(ear); (d.day < 7 ? s1 : s2).push(sp);
        for (const [a, n] of Object.entries(d.spent[k])) bysink[a] = (bysink[a] || 0) + n;
        if (d.stock && d.stock[k] > 20) piled++;
        const st = d.stalls.filter((x) => (x.short || '').includes({ e: 'energy', d: 'data', s: 'essence' }[k]));
        if (st.length) { stalled++; for (const x of st) stallActs[x.act] = (stallActs[x.act] || 0) + 1; }
      }
      if (piled >= 1) pileSeeds1.add(r.seed);
      if (piled >= 3) pileSeeds3.add(r.seed);
      if (stalled >= 1) stallSeeds.add(r.seed);
      R.pileDays = (R.pileDays || 0) + piled;
    }
    const tot = sum(bysink);
    const top = Object.entries(bysink).sort((a, b) => b[1] - a[1])[0];
    const wk = (arr, a, b) => { const x = []; let i = 0; for (const r of rs) for (const d of r.days) if (d) { if (d.day >= a && d.day < b) x.push(arr[i]); i++; } return x.length ? x.reduce((p, c) => p + c, 0) / x.length : 0; };
    R.home ??= {}; R.home[k] = [0, 7, 14, 21].map((a) => [wk(HOME[k], a, a + 7), wk(FIELD[k], a, a + 7)]);
    R.cur[k] = { earned: [q(earned, 0.5), q(earned, 0.1), q(earned, 0.9)], spent: [q(spent, 0.5), q(spent, 0.1), q(spent, 0.9)],
      w1: [e1.reduce((a, b) => a + b, 0) / e1.length, s1.reduce((a, b) => a + b, 0) / s1.length], w2: [e2.reduce((a, b) => a + b, 0) / e2.length, s2.reduce((a, b) => a + b, 0) / s2.length],
      share: Object.fromEntries(Object.entries(bysink).map(([a, n]) => [a, tot ? n / tot : 0])), topShare: top ? top[1] / tot : 0, top: top ? top[0] : '-', tot,
      pile1: pileSeeds1.size, pile3: pileSeeds3.size, stallSeeds: stallSeeds.size, stallActs };
  }
  // C2: Energy a trip, storm against calm, net of the plates lost (one Energy each to mend)
  const storm = [], calm = [];
  for (const r of rs) for (const d of r.days) if (d) for (const t of d.trips) { if (t.light_used < 100) continue; let e = 0; for (const c of t.crate || []) e += c.e || 0; const net = e - (t.hits || 0); (t.storm ? storm : calm).push(net); }
  R.c2 = { storm: [storm.length, q(storm, 0.5), storm.reduce((a, b) => a + b, 0) / (storm.length || 1)], calm: [calm.length, q(calm, 0.5), calm.reduce((a, b) => a + b, 0) / (calm.length || 1)] };
  R.acts = {}; R.mibis = []; R.rooms = []; R.tier2 = 0; R.firstPair = [];
  for (const r of rs) { for (const [a, n] of Object.entries(r.books.acts)) R.acts[a] = (R.acts[a] || 0) + n; R.mibis.push(r.mibis); R.rooms.push(r.rooms); if (r.tier > 1) R.tier2++; }
  const podrows = rs.flatMap((r) => r.podlog || []);
  const med = (a) => (a.length ? q(a, 0.5) : '-');
  R.pods = { n: podrows.length, taken: podrows.filter((p) => p.taken).length, perDay: podrows.filter((p) => p.taken).length / (rs.length * (rs[0].days.length || 1)),
    huntLight: [med(podrows.map((p) => p.hunt_light)), podrows.length ? q(podrows.map((p) => p.hunt_light), 0.8) : '-'], takeLight: [med(podrows.filter((p) => p.taken).map((p) => p.take_light)), podrows.filter((p) => p.taken).length ? q(podrows.filter((p) => p.taken).map((p) => p.take_light), 0.8) : '-'],
    fruit: podrows.length ? podrows.reduce((a, p) => a + p.fruit, 0) / podrows.length : 0 };
  const fp = rs.map((r) => r.books.firstPair).filter((x) => x !== undefined), fy = rs.map((r) => r.books.firstYoung).filter((x) => x !== undefined);
  R.first = { pairSeeds: fp.length, pair: [med(fp), fp.length ? q(fp, 0.8) : '-'], youngSeeds: fy.length, young: [med(fy), fy.length ? q(fy, 0.8) : '-'] };
  result[who] = R;
}
const row = (...c) => '| ' + c.join(' | ') + ' |';
if (ROW) {
  // one line a player for the lever tables: piles, stalls, the biggest sink share, days to the first young, mibis at the end
  for (const who of PLAYERS) { const R = result[who], m = [...R.mibis].sort((a, b) => a - b);
    console.log(row(ROW, who, K.map((k) => `${NAME[k].slice(0, 2)} ${R.cur[k].pile1}/${R.cur[k].stallSeeds}`).join(', '), K.map((k) => R.cur[k].tot ? `${R.cur[k].top} ${Math.round(R.cur[k].topShare * 100)}%` : '-').join(', '),
      `${R.first.young[0]} (p80 ${R.first.young[1]}; ${R.first.youngSeeds} of ${R.seeds})`, `${R.first.pair[0]} (p80 ${R.first.pair[1]}; ${R.first.pairSeeds})`, m[m.length >> 1])); }
  process.exit(0);
}
out.push(`### ${kind}: per player and currency (median [p10, p90] a day over 48 seeds x 14 days; earned = what reached the Station in crates)`);
out.push(row('player', 'currency', 'earned a day', 'spent a day', 'top sink (share)', 'week 1 earn/spend', 'week 2 earn/spend', 'pile seeds (1+ day / 3+ days)', 'stall seeds'));
out.push(row(...Array(9).fill('---')));
for (const who of PLAYERS) for (const k of K) {
  const c = result[who].cur[k];
  out.push(row(who, NAME[k], `${f(c.earned[0])} [${f(c.earned[1])}, ${f(c.earned[2])}]`, `${f(c.spent[0])} [${f(c.spent[1])}, ${f(c.spent[2])}]`, c.tot ? `${c.top} ${Math.round(c.topShare * 100)}%` : 'nothing spent',
    `${f(c.w1[0])} / ${f(c.w1[1])}`, `${f(c.w2[0])} / ${f(c.w2[1])}`, `${c.pile1} / ${c.pile3}`, `${c.stallSeeds} ${JSON.stringify(c.stallActs)}`));
}
out.push('');
out.push('### share of each currency\'s spending by sink');
for (const who of PLAYERS) for (const k of K) out.push(`- ${who} ${NAME[k]}: ${Object.entries(result[who].cur[k].share).map(([a, s]) => `${a} ${Math.round(s * 100)}%`).join(', ') || 'nothing spent'} (total ${result[who].cur[k].tot})`);
out.push('');
out.push('### C2: Energy a trip of 100+ light, net of plates lost (n, median, mean)');
for (const who of PLAYERS) out.push(`- ${who}: storm ${result[who].c2.storm.map(f).join(', ')}; calm ${result[who].c2.calm.map(f).join(', ')}`);
out.push('');
out.push('### acts over all seeds and what the Station held at day 14');
for (const who of PLAYERS) { const R = result[who], m = [...R.mibis].sort((a, b) => a - b), ro = [...R.rooms].sort((a, b) => a - b); out.push(`- ${who}: ${JSON.stringify(R.acts)}; mibis median ${m[m.length >> 1]} max ${m[m.length - 1]}; rooms median ${ro[ro.length >> 1]}; seeds on Probe tier 2: ${R.tier2}`); }
out.push('');
out.push('### the fed-Loika route and the first pair (per player, over all seeds; light counted from the first press of the hunt)');
out.push(row('player', 'pods taken a day', 'fed and taken / fed', 'light to the offer (median, p80)', 'light to the pod taken (median, p80)', 'fruit a pod', 'seeds that paired: day of first pair (median, p80)', 'seeds with a young of an own pair: day (median, p80)'));
out.push(row(...Array(8).fill('---')));
for (const who of PLAYERS) { const R = result[who]; out.push(row(who, f(R.pods.perDay), `${R.pods.taken} / ${R.pods.n}`, R.pods.huntLight.join(', '), R.pods.takeLight.join(', '), f(R.pods.fruit), `${R.first.pairSeeds} of ${R.seeds}: ${R.first.pair.join(', ')}`, `${R.first.youngSeeds} of ${R.seeds}: ${R.first.young.join(', ')}`)); }
out.push('');
out.push('### Data a day from home and from the field, by week (mean over seed-days)');
out.push(row('player', 'currency', 'week 1 home / field', 'week 2 home / field', 'week 3 home / field', 'week 4 home / field'));
out.push(row(...Array(6).fill('---')));
for (const who of PLAYERS) for (const k of K) { const h = result[who].home[k]; out.push(row(who, NAME[k], ...h.map(([a, b]) => `${f(a)} / ${f(b)}`))); }
out.push('');
out.push('### field gains by source a day (mean over seed-days; walk, cross and call carry nothing)');
for (const who of PLAYERS) { const rs = JSON.parse(readFileSync(`${dir}/${kind}-${who}.json`, 'utf8')).filter((r) => !r.error); const tot = [{}, {}, {}]; let nd = 0;
  for (const r of rs) for (const d of r.days) if (d) { nd++; for (let k = 0; k < 3; k++) for (const [a, c] of Object.entries(d.gains[k])) tot[k][a] = (tot[k][a] || 0) + c; }
  out.push(`- ${who}: ` + K.map((k, i) => `${NAME[k]}: ` + (Object.entries(tot[i === 0 ? 0 : i]).filter(([a]) => !['walk', 'cross', 'call', 'wait'].includes(a)).map(([a, c]) => `${a} ${f(c / nd)}`).join(', ') || '-')).join('; ')); }
console.log(out.join('\n'));
