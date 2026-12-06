// What the words checks of parity/ share: the reference tree (REF_TREE, else .scratch/refx of this tree), a way to load its modules or read
// its text, and the count of lines compared. A check makes one `compare()`, asks it `same` (an exact value), `literals` (every string of a
// table is a literal of the reference's text, bar the named wanted ones) or `wanted` (a table the editor changed on purpose, pinned by a
// hash of its JSON so that a later change is seen), and ends with `finish`, which prints the one line and sets the exit code.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const EXPLORATION = 'prototypes/exploration';
const MIN_LITERAL = 2;

function all_strings(value, found) {
  if (typeof value === 'string') found.push(value);
  else if (value && typeof value === 'object') Object.values(value).forEach((one) => all_strings(one, found));
  return found;
}

export function pin_of(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);
}

export function compare() {
  const tree = process.env.REF_TREE || new URL('../.scratch/refx', import.meta.url).pathname;
  const dir = join(tree, EXPLORATION);
  const count = { bad: 0, total: 0 };
  const fault = (what, text) => { count.bad += 1; console.error(what + ': ' + text); };
  return {
    load: (path) => import(pathToFileURL(join(dir, path)).href),
    // The text of the reference's files, joined, for `literals`.
    text: (...paths) => paths.map((path) => readFileSync(join(dir, path), 'utf8')).join('\n'),
    same(what, want, got) {
      count.total += 1;
      if (JSON.stringify(want) !== JSON.stringify(got)) fault(what, 'reference ' + JSON.stringify(want) + '; rewrite ' + JSON.stringify(got));
    },
    // Every string of `table` of two letters or more is a literal of `text`; `wanted` lists the strings that are not, each with its reason.
    literals(what, table, text, wanted = {}) {
      for (const one of all_strings(table, [])) {
        if (one.length < MIN_LITERAL) continue;
        count.total += 1;
        if (!text.includes(one) && !(one in wanted)) fault(what, JSON.stringify(one) + ' is not in the reference and is not a wanted difference');
      }
    },
    // A table the editor wrote or changed on purpose (docs/differences.md names it in `reason`): it stands as the hash says.
    wanted(what, table, pin, reason) {
      count.total += 1;
      if (pin_of(table) !== pin) fault(what, 'changed from the pinned words (' + pin + ', ' + reason + '); now ' + pin_of(table) + '; a change to them is the editor\'s');
    },
    finish(label) {
      console.log(count.bad === 0 ? label + ': ' + count.total + ' of ' + count.total : count.bad + ' of ' + count.total + ' differ');
      process.exit(count.bad === 0 ? 0 : 1);
    },
  };
}
