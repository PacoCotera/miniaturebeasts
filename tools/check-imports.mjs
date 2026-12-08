// Lists every import of src/ that the layer table of docs/rewrite-plan-2.md (b) does not allow: a layer imports itself
// and the layers its row names, and nothing else.
// Tests (*.test.mjs) are not read: a test builds its fixtures through the readers of store/ whatever folder it stands in.
// usage: node tools/check-imports.mjs      prints the offenders and the counts; exit code 1 when there are any
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = new URL('../src/', import.meta.url).pathname;
const ALL = ['data', 'state', 'rules', 'store', 'convert', 'lvgl', 'render', 'ui', 'input', 'sound', 'platform', 'land', 'main'];
const MAY = {
  data: [], state: ['data'], rules: ['data', 'state'], store: ['data', 'state'], lvgl: [],
  render: ['data', 'state', 'lvgl'], ui: ['data', 'state', 'render', 'lvgl'], input: ['data'], sound: ['data'],
  platform: ['lvgl'],   // the module loader (the table says nothing of the game; the review of 12-01 allows the loader)
  // the old-save converter (browser only, never ported): reads data, state and the save's record (store/save/record.mjs)
  convert: ['data', 'state', 'store'],
  // The land maker (docs/land-maker-port.md): the realm's one hash is rules/dice.mjs; a second copy is refused. Only
  // tools/ imports land: no layer may, main included.
  land: ['data'],
  main: ALL.filter((layer) => layer !== 'land'),
};
const LAND_FILES = ['rules/dice.mjs'];   // the one file outside data/ that land may import

// The one exception of the layer table (DECISIONS): the adapter of the old Station reads constants of data/ (record sizes,
// codes, her names). It is the stand-in for the wire and the old file's shape, never ported.
const EXCEPT = { 'platform/station-old.mjs': ['data'], 'platform/station-old-in.mjs': ['data'], 'platform/station-old-out.mjs': ['data'],
  'platform/station-old-plan.mjs': ['data', 'state'] };

function files(dir, out) {
  for (const name of readdirSync(dir)) {
    const path = dir + name;
    if (statSync(path).isDirectory()) {
      if (path.endsWith('/lvgl/dist') || path.endsWith('/lvgl/gen')) continue;
      files(path + '/', out);
    } else if (name.endsWith('.mjs') && !name.endsWith('.test.mjs')) out.push(path);
  }
  return out;
}

function layer_of(path) {
  const rel = relative(root, path);
  if (!rel.includes('/')) return 'main';   // main.mjs and the files it splits into (main-load, main-page, main-dock): the composition root
  return rel.split('/')[0];
}

// The relative imports and re-exports of a source text as [{ spec, index }]. The whole text is read, so an import written over several
// lines is one statement; no quote or ; may stand between the keyword and from.
// tools/check-structure.mjs builds its graph with this reading.
export function imports_of(text) {
  const found = text.matchAll(/^(?:import|export)\s[^;'"]*?\bfrom\s+'(\.[^']*)'|^import\s+'(\.[^']*)'/gm);
  return [...found].map((found_import) => ({ spec: found_import[1] || found_import[2], index: found_import.index }));
}

function main() {
  let bad = 0;
  let seen = 0;
  const count = {};
  for (const path of files(root, [])) {
    const from = layer_of(path);
    if (!(from in MAY)) { console.log(`${relative(root, path)}: a folder the layer table does not name (${from})`); bad += 1; continue; }
    const text = readFileSync(path, 'utf8');
    for (const { spec, index } of imports_of(text)) {
      const line = text.slice(0, index).split('\n').length;
      seen += 1;
      const target = resolve(dirname(path), spec);
      const to = layer_of(target);
      if (from === 'land' && LAND_FILES.includes(relative(root, target))) continue;
      if (to === from || MAY[from].includes(to) || (EXCEPT[relative(root, path)] || []).includes(to)) continue;
      bad += 1;
      count[from + ' -> ' + to] = (count[from + ' -> ' + to] || 0) + 1;
      console.log(`${relative(root, path)}:${line}: ${from} imports ${to} (${spec})`);
    }
  }
  for (const k of Object.keys(count).sort()) console.log(`${k}: ${count[k]}`);
  console.log(`${seen} imports read, ${bad} not allowed`);
  process.exit(bad ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
