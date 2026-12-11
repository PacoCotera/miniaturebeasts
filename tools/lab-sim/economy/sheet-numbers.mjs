// economy-verify-1: the numbers of the price-sheet run, as markdown. usage: node sheet-numbers.mjs <folder>   (reads sheet-, sheet28- and sheet-cas- files of the three players)
// The counts are those of numbers.mjs (economy-flows-2): a pile seed has a day ending above 20; a stall is a booked act wanted with the stock short (the "energy"/"data"/"essence" words of the short line);
// days are counted from 0 (day 0 is the first day), as run 2 counted them.
import { readFileSync } from 'node:fs';
const dir = process.argv[2];
const PLAYERS = ['stroller', 'chaser', 'builder'], K = ['e', 'd', 's'], NAME = { e: 'Energy', d: 'Data', s: 'Essence' }, WORD = { e: 'energy', d: 'data', s: 'essence' };
const START = { e: 4, d: 6, s: 6 };
const RUN2 = { stroller: [3, 4], chaser: [4, 5], builder: [4, 4] };   // run 2 "played": days to the first young of an own pair (median, p80)
const q = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const f = (x) => (x === null || x === undefined ? '-' : (Math.round(x * 10) / 10).toString());
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const row = (...c) => '| ' + c.join(' | ') + ' |';
const load = (kind, who) => JSON.parse(readFileSync(`${dir}/${kind}-${who}.json`, 'utf8'));
const out = [];
// economy-verify-2 ruling 2: a run is 3 or more days in a row that all meet the test (a missing day breaks it)
const run3 = (days, test) => { let n = 0; for (const d of days) { if (d && test(d)) { if (++n >= 3) return true; } else n = 0; } return false; };

function earnedOf(r, d, k) {
  let e = 0;
  for (const t of d.trips) for (const c of t.crate || []) e += c[k] || 0;
  for (const h of r.books.home || []) if (h.day === d.day && h.k === k) e += h.n;
  return e;
}

function lines(kind) {
  const L = {}, T = {};
  out.push(`### ${kind}: the five lines, each player`);
  out.push(row('player', 'currency', 'biggest sink (share of all spent)', 'line 1: at most 80%', 'pile seeds (a day above 20)', 'stall seeds', 'line 2: each at most 4 seeds'));
  out.push(row(...Array(7).fill('---')));
  for (const who of PLAYERS) {
    const rs = load(kind, who).filter((r) => !r.error);
    const n = rs.length;
    L[who] = { n, l1: true, l2: true, l2b: true };
    for (const k of K) {
      const bysink = {}; const pile = new Set(), stall = new Set(), pile3 = new Set(), stall3 = new Set();
      for (const r of rs) for (const d of r.days) {
        if (!d) continue;
        for (const [a, c] of Object.entries(d.spent[k])) bysink[a] = (bysink[a] || 0) + c;
        if (d.stock && d.stock[k] > 20) pile.add(r.seed);
        if (d.stalls.some((x) => (x.short || '').includes(WORD[k]))) stall.add(r.seed);
      }
      for (const r of rs) {
        if (run3(r.days, (d) => d.stock && d.stock[k] > 20)) pile3.add(r.seed);
        if (run3(r.days, (d) => d.stalls.some((x) => (x.short || '').includes(WORD[k])))) stall3.add(r.seed);
      }
      const tot = sum(bysink), top = Object.entries(bysink).sort((a, b) => b[1] - a[1])[0];
      const share = top && tot ? top[1] / tot : 0;
      const p1 = share <= 0.8, p2 = pile.size <= 4 && stall.size <= 4;
      const p2b = pile3.size <= 4 && stall3.size <= 4;
      L[who].l1 &&= p1; L[who].l2 &&= p2; L[who].l2b &&= p2b;
      (L[who].detail ??= {})[k] = { top: top ? top[0] : '-', share, pile: pile.size, stall: stall.size };
      (L[who].d3 ??= []).push(`${NAME[k]}: piles ${pile3.size}, stalls ${stall3.size}`);
      out.push(row(who, NAME[k], tot ? `${top[0]} ${Math.round(share * 100)}% (of ${tot})` : 'nothing spent', p1 ? 'PASS' : 'MISS', `${pile.size} of ${n}`, `${stall.size} of ${n}`, p2 ? 'PASS' : 'MISS'));
    }
    // line 3
    const fp = rs.map((r) => r.books.firstPair).filter((x) => x !== undefined);
    L[who].l3 = fp.length >= Math.ceil(n * 40 / 48); L[who].pair = fp.length;
    // line 4
    const fy = rs.map((r) => r.books.firstYoung).filter((x) => x !== undefined);
    L[who].young = [q(fy, 0.5), q(fy, 0.8), fy.length];
    L[who].l4 = fy.length > 0 && q(fy, 0.5) <= RUN2[who][0] && q(fy, 0.8) <= RUN2[who][1];
    // line 5 (the storm-chaser)
    const storm = [], calm = [];
    for (const r of rs) for (const d of r.days) if (d) for (const t of d.trips) { if (t.light_used < 100) continue; let e = 0; for (const c of t.crate || []) e += c.e || 0; (t.storm ? storm : calm).push(e - (t.hits || 0)); }
    L[who].c2 = { storm: [storm.length, q(storm, 0.5), mean(storm)], calm: [calm.length, q(calm, 0.5), mean(calm)] };
    L[who].l5 = q(storm, 0.5) > q(calm, 0.5) && mean(storm) > mean(calm);
  }
  out.push('');
  out.push(row('line', ...PLAYERS.map((w) => w), ''));
  out.push(row(...Array(5).fill('---')));
  const pf = (b) => (b ? 'PASS' : 'MISS');
  out.push(row('1 no currency over 80% on one sink', ...PLAYERS.map((w) => pf(L[w].l1)), ''));
  out.push(row('2 no pile or stall on more than 4 seeds', ...PLAYERS.map((w) => pf(L[w].l2)), ''));
  out.push(row('2b the same on runs of 3 days or more (ruling 12-11; one-day counts are line 2 above)', ...PLAYERS.map((w) => `${pf(L[w].l2b)} (${L[w].d3.join('; ')})`), ''));
  out.push(row('3 at least 40 of 48 seeds pair within 14 days', ...PLAYERS.map((w) => `${pf(L[w].l3)} (${L[w].pair} of ${L[w].n})`), kind === 'sheet28' ? '(28 days, 16 seeds: shown for the record)' : ''));
  out.push(row('4 first young (median, p80) no later than run 2', ...PLAYERS.map((w) => `${pf(L[w].l4)} (${f(L[w].young[0])}, ${f(L[w].young[1])}; run 2 ${RUN2[w].join(', ')}; ${L[w].young[2]} seeds had one)`), ''));
  out.push(row('5 C2: storm trips pay the chaser more Energy than calm ones, net of the shield', '-', `${pf(L.chaser.l5)} (storm n ${L.chaser.c2.storm[0]} median ${f(L.chaser.c2.storm[1])} mean ${f(L.chaser.c2.storm[2])}; calm n ${L.chaser.c2.calm[0]} median ${f(L.chaser.c2.calm[1])} mean ${f(L.chaser.c2.calm[2])})`, '-', ''));
  out.push('');
  return L;
}

function shares(kind) {
  out.push(`### ${kind}: the share each sink takes of each currency (all seeds, all days)`);
  for (const who of PLAYERS) {
    const rs = load(kind, who).filter((r) => !r.error);
    for (const k of K) {
      const bysink = {};
      for (const r of rs) for (const d of r.days) if (d) for (const [a, c] of Object.entries(d.spent[k])) bysink[a] = (bysink[a] || 0) + c;
      const tot = sum(bysink);
      out.push(`- ${who} ${NAME[k]}: ${Object.entries(bysink).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]).map(([a, c]) => `${a} ${Math.round((c / tot) * 100)}%`).join(', ') || 'nothing spent'} (total ${tot}, ${f(tot / rs.length)} a seed)`);
    }
  }
  out.push('');
}

function weeks(kind) {
  out.push(`### ${kind}: earned / spent a seed by week (mean over seeds; week 1 = days 1 to 7)`);
  out.push(row('player', 'currency', ...[1, 2, 3, 4].map((w) => `week ${w}`)));
  out.push(row(...Array(6).fill('---')));
  for (const who of PLAYERS) {
    const rs = load(kind, who).filter((r) => !r.error);
    for (const k of K) {
      const cells = [0, 7, 14, 21].map((a) => {
        if (a >= (rs[0].days.length || 0)) return '-';
        const e = [], s = [];
        for (const r of rs) { let ee = 0, ss = 0; for (const d of r.days) if (d && d.day >= a && d.day < a + 7) { ee += earnedOf(r, d, k); ss += sum(d.spent[k]); } e.push(ee); s.push(ss); }
        return `${f(mean(e))} / ${f(mean(s))}`;
      });
      out.push(row(who, NAME[k], ...cells));
    }
  }
  out.push('');
}

function atEnd(kind) {
  out.push(`### ${kind}: the Station at the end (median, min to max over seeds)`);
  for (const who of PLAYERS) {
    const rs = load(kind, who).filter((r) => !r.error), m = rs.map((r) => r.mibis).sort((a, b) => a - b), ro = rs.map((r) => r.rooms).sort((a, b) => a - b);
    const ft = rs.map((r) => r.features || 0).sort((a, b) => a - b);
    out.push(`- ${who}: mibis ${m[m.length >> 1]} (${m[0]} to ${m[m.length - 1]}); rooms ${ro[ro.length >> 1]} (${ro[0]} to ${ro[ro.length - 1]}); features ${ft[ft.length >> 1]} (${ft[0]} to ${ft[ft.length - 1]}; cap 4 a room); pairings ${f(mean(rs.map((r) => r.books.acts.pair)))} a seed; second pods ${f(mean(rs.map((r) => r.books.acts.secondpod || 0)))} a seed; days finished ${[...new Set(rs.map((r) => r.finalDays))].join(', ')}`);
  }
  out.push('');
}

// the week in the life, laid out as sheet.md's: earned / spent, ends
const RANGES = [[0, 2, '1 to 3'], [3, 6, '4 to 7'], [7, 13, '8 to 14']];
const LIFE = {};
function life(kind) {
  out.push(`### ${kind}: a week in the life, measured (mean over seeds; "earned / spent, ends held in the Station"; start ${START.e} Energy, ${START.d} Data, ${START.s} Essence)`);
  for (const who of PLAYERS) {
    const rs = load(kind, who).filter((r) => !r.error);
    out.push('');
    out.push(`**${who}**`);
    out.push(row('Days', 'Energy', 'Data', 'Essence'));
    out.push(row(...Array(4).fill('---')));
    for (const [a, b, label] of RANGES) {
      const cells = K.map((k) => {
        const e = [], s = [], h = [];
        for (const r of rs) { let ee = 0, ss = 0; for (const d of r.days) if (d && d.day >= a && d.day <= b) { ee += earnedOf(r, d, k); ss += sum(d.spent[k]); } e.push(ee); s.push(ss); const last = r.days[b]; h.push(last && last.stock ? last.stock[k] : null); }
        const hh = h.filter((x) => x !== null);
        (LIFE[who] ??= {})[label + k] = { e: mean(e), s: mean(s), h: mean(hh) };
        return `${f(mean(e))} / ${f(mean(s))}, ends ${f(mean(hh))}`;
      });
      out.push(row(label, ...cells));
    }
  }
  out.push('');
}

function pods(kind) {
  out.push(`### ${kind}: the pods, per seed`);
  out.push('Fed = Loikas fed (a pod expected). Taken = pods taken up. Lost = pods not taken, with the reason the bot logged. Slab = pods from slabs. First pair = day of the first pairing (- = none). Lacked = for a seed that did not pair, what it lacked at the end (fewer than two adults / Essence / Energy / other).');
  for (const who of PLAYERS) {
    const rs = load(kind, who).filter((r) => !r.error);
    out.push('');
    out.push(`**${who}**`);
    out.push(row('seed', 'fed', 'taken', 'lost (why)', 'slab', 'pods in crates', 'first pair', 'lacked'));
    out.push(row(...Array(8).fill('---')));
    let fed = 0, taken = 0, slab = 0; const lostWhy = {}, lackN = {}; let nopair = 0, nopairNoLoika = 0;
    for (const r of rs) {
      const pl = r.podlog || [], tk = pl.filter((p) => p.taken).length, lost = pl.filter((p) => !p.taken), sl = r.podsIn.filter((p) => p.how === 'slab').length, ni = r.podsIn.filter((p) => p.how === 'night').length;
      fed += pl.length; taken += tk; slab += sl; for (const p of lost) lostWhy[p.why || 'none'] = (lostWhy[p.why || 'none'] || 0) + 1;
      const lack = r.lack ? `${r.lack.why} (adults ${r.lack.adults}, E ${r.lack.e}, S ${r.lack.s})` : '';
      if (r.lack) { nopair++; lackN[r.lack.why] = (lackN[r.lack.why] || 0) + 1; if (ni === 0) nopairNoLoika++; }
      out.push(row(r.seed, pl.length, tk, lost.map((p) => p.why || 'none').join(', ') || '-', sl, `${ni} night, ${sl} slab`, r.books.firstPair ?? '-', lack || '-'));
    }
    out.push('');
    out.push(`- ${who} totals: fed ${fed}, taken ${taken}, lost ${fed - taken} (${Object.entries(lostWhy).map(([a, c]) => `${a} ${c}`).join(', ') || 'none'}), slab pods ${slab}.`);
    out.push(`- ${who}: ${nopair} seeds did not pair${nopair ? ' (' + Object.entries(lackN).map(([a, c]) => `${a} ${c}`).join(', ') + `); ${nopairNoLoika} of them brought home no Loika pod at all` : ''}.`);
  }
  out.push('');
}

// economy-verify-2 D: in week 2 (days 8 to 14 = day index 7 to 13), what stops a pairing on a day the bot wanted one: the day's last stop of the first pairing of a visit that did not happen
function stops(kind) {
  out.push(`### ${kind}: week 2, what stops a pairing on a day the bot wanted one (share of such seed-days, per player)`);
  out.push('A day counts once, by its last logged stop; a day on which a pairing did happen is not a stop day. "pair blocked" = the pair rules refused every pair (not the rest, not a place).');
  out.push(row('player', 'seed-days', 'no pair free of the rest', 'no free place', 'Energy', 'Essence', 'Energy and Essence', 'pair blocked'));
  out.push(row(...Array(8).fill('---')));
  for (const who of PLAYERS) {
    const rs = load(kind, who).filter((r) => !r.error), c = { rest: 0, place: 0, energy: 0, essence: 0, 'energy and essence': 0, blocked: 0 }; let n = 0;
    for (const r of rs) {
      const byDay = {};
      for (const x of r.books.pairStops || []) if (x.day >= 7 && x.day <= 13) byDay[x.day] = x.why;
      const paired = new Set(r.days.filter((d) => d && ((d.spent.s.pair || 0) > 0 || (d.spent.e.pair || 0) > 0)).map((d) => d.day));
      for (const [day, why] of Object.entries(byDay)) { if (paired.has(+day)) continue; c[why]++; n++; }
    }
    const pc = (k) => (n ? Math.round((c[k] / n) * 100) + '%' : '-');
    out.push(row(who, n, pc('rest'), pc('place'), pc('energy'), pc('essence'), pc('energy and essence'), pc('blocked')));
  }
  out.push('');
}

for (const kind of ['sheet', 'sheet28', 'sheet-cas']) {
  out.push(`## Scenario \`${kind}\``);
  out.push('');
  lines(kind); shares(kind); weeks(kind); atEnd(kind);
  if (kind === 'sheet') { life(kind); stops(kind); pods(kind); }
}

// the estimate of sheet.md, section 3: [earned, spent, ends] per days range, per currency E D S
const EST = {
  stroller: { '1 to 3': [[8, 1, 11], [8, 6, 8], [3, 3, 6]], '4 to 7': [[10, 8, 13], [13, 12, 9], [4, 6, 4]], '8 to 14': [[20, 20, 13], [15, 15, 9], [6, 6, 4]] },
  chaser: { '1 to 3': [[7, 5, 6], [4, 3, 7], [4, 3, 7]], '4 to 7': [[9, 14, 1], [6, 9, 4], [6, 6, 7]], '8 to 14': [[15, 15, 1], [1, 4, 1], [8, 10, 5]] },
  builder: { '1 to 3': [[10, 5, 9], [8, 6, 8], [4, 4, 6]], '4 to 7': [[13, 17, 5], [12, 13, 7], [5, 6, 5]], '8 to 14': [[25, 27, 3], [15, 19, 3], [8, 11, 2]] },
};
out.push('## Where the measured week differs from the estimate by more than a third (`sheet`)');
out.push('');
out.push("One line a player and days (nine lines): each figure of sheet.md that the measured one misses by more than a third (measured vs estimate), per currency.");
const diffs = [];
for (const who of PLAYERS) for (const [, , label] of RANGES) {
  const cells = [];
  K.forEach((k, i) => {
    const m = LIFE[who][label + k], est = EST[who][label][i], parts = [];
    [['earned', m.e, est[0]], ['spent', m.s, est[1]], ['ends', m.h, est[2]]].forEach(([n, mv, ev]) => { if (Math.abs(mv - ev) > ev / 3) parts.push(`${n} ${f(mv)} vs ${ev}`); });
    if (parts.length) cells.push(`${NAME[k]}: ${parts.join(', ')}`);
  });
  diffs.push(`- ${who}, days ${label}: ${cells.join('; ') || 'no row differs by more than a third'}`);
}
out.push('');
out.push(...diffs);
console.log(out.join('\n'));
