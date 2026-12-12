import { readFileSync } from 'node:fs';
const rs = JSON.parse(readFileSync(process.argv[2]));
const r = rs[+process.argv[3] || 0];
console.log('seed', r.seed, r.who, 'finalDays', r.finalDays, 'mibis', r.mibis, 'rooms', r.rooms, 'tier', r.tier, r.error || '');
for (const d of r.days) console.log(d.day, JSON.stringify(d.trips.filter((t) => t.light_used > 60 || t.held.some((x) => x)).map((t) => [t.light_used, t.places, t.storm, t.held.join('/')])), JSON.stringify(d.stock));
console.log(JSON.stringify(r.books.acts), JSON.stringify(r.books.wanted), JSON.stringify(r.books.stalls.slice(0, 3)), JSON.stringify(r.books.spent));
