// economy-flows-1: the numbers of the runs, as markdown. usage: node numbers.mjs <folder> base|whatif
import { readFileSync } from 'node:fs';
const [dir, kind] = process.argv.slice(2);
const K = ['e', 'd', 's'], NAME = { e: 'Energy', d: 'Data', s: 'Essence' };
const q = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const f = (x) => (Math.round(x * 10) / 10).toString();
const out = [];
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const PLAYERS = ['stroller', 'chaser', 'builder'];
const result = {};
for (const who of PLAYERS) {
  const rs = JSON.parse(readFileSync(`${dir}/${kind}-${who}.json`, 'utf8')).filter((r) => !r.error);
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
  result[who] = R;
}
const row = (...c) => '| ' + c.join(' | ') + ' |';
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
console.log(out.join('\n'));
