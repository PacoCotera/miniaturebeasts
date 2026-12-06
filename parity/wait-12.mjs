// Waits until no process matches the pattern, or the seconds are up (default 540); prints which. For the pass's long bakes.
// usage: node parity/wait-12.mjs <pattern> [seconds]
import { execFileSync } from 'node:child_process';

const [pattern, secs = '540'] = process.argv.slice(2);
const alive = () => { try { return execFileSync('pgrep', ['-f', pattern]).toString().trim().split('\n').filter((p) => Number(p) !== process.pid).length > 0; } catch (e) { return false; } };
const end = Date.now() + Number(secs) * 1000;
while (alive() && Date.now() < end) await new Promise((r) => setTimeout(r, 5000));
console.log(alive() ? 'still running' : 'finished');
