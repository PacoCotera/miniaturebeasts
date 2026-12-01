// The reference game (pinned commit) started from an old save: the save's bytes are put under the page's own storage key and the page loads them through its normal path.
// A save is read-only here: it is read from disk and never written back. Prints nothing of it.
import { readFileSync } from 'node:fs';
import { makePage } from './ref-plain.mjs';

// file: the save file; opts go to makePage (the clock, the console). Returns the page.
export function page_from_save(file, opts) {
  const text = readFileSync(file, 'utf8');
  const store = { 'mb-save-v8': text };   // the shared save of earlier builds: the page of Companion A reads it where it is (index.html load())
  return makePage({ console: 'silent', ...opts, store });
}

if (process.argv[1] && process.argv[1].endsWith('ref-from-save.mjs') && process.argv[2]) {
  const p = page_from_save(process.argv[2]);
  console.log(p.run('JSON.stringify({ phase: S.phase, pos: S.exp && S.exp.pos, patch: !!(S.exp && S.exp.patch), v: S.v, spent: S.day.spent })'));
}
