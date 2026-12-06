// Replays a full-loop recording's keys on the reference from its save up to a press and prints what one expression says in the page (for finding the cause of a difference). Output stays on the terminal; for a
// save of his it is not for the committed report.
// usage: node parity/probe-ref-12.mjs <save file> <recording.json> <after press n> <js expression run in the page>
import { readFileSync } from 'node:fs';
import { page_from_save } from './ref-from-save.mjs';

const [file, rec, n, expr] = process.argv.slice(2);
const doc = JSON.parse(readFileSync(rec, 'utf8'));
const p = page_from_save(file);
p.run('S.exp.storm = null; S.exp.hadStorm = true; S.exp.tripStorm = null;');
for (let i = 0; i < Number(n); i++) { p.run("STEP_WHY = '';"); p.key(doc.steps[i].key); }
console.log(p.run(`JSON.stringify((() => { return ${expr}; })())`));
