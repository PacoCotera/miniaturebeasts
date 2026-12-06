// Copies the 2D gradient table of the package fastnoise-lite out of the reference's tree into src/land/simplex-k.mjs, with the package's
// version and the table's sha256 in the file's head.
//   node tools/land/gradients-in.mjs            write src/land/simplex-k.mjs
//   node tools/land/gradients-in.mjs --check    say whether the file holds the package's table, and print the version and the sha
// The reference tree is LAND_REF, else .scratch/refx (tools/land/ref.mjs). The sha is of the table written as its numbers
// joined by commas, each as JavaScript prints it.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { ref_root } from './ref.mjs';

const OUT = new URL('../../src/land/simplex-k.mjs', import.meta.url);
const PER_LINE = 6;

export async function package_table(ref = ref_root()) {
  const dir = ref.replace(/\/$/, '') + '/prototypes/exploration/node_modules/fastnoise-lite/';
  const mod = await import(pathToFileURL(dir + 'FastNoiseLite.js').href);
  const FastNoiseLite = mod.default;
  const version = JSON.parse(readFileSync(dir + 'package.json', 'utf8')).version;
  const table = Array.from(new FastNoiseLite()._Gradients2D);
  const sha = createHash('sha256').update(table.join(',')).digest('hex');
  return { version, table, sha };
}

export function file_text({ version, table, sha }) {
  const lines = [];
  for (let i = 0; i < table.length; i += PER_LINE) lines.push('  ' + table.slice(i, i + PER_LINE).join(', ') + ',');
  return [
    `// The 2D gradient table of the package fastnoise-lite ${version}, copied by tools/land/gradients-in.mjs `
      + `(never edited by hand): ${table.length} numbers, two a direction.`,
    `// sha256 of the table as its numbers joined by commas: ${sha}`,
    `export const SIMPLEX_PACKAGE = 'fastnoise-lite ${version}';`,
    `export const SIMPLEX_TABLE_SHA256 = '${sha}';`,
    'export const SIMPLEX_GRADIENTS = new Float64Array([',
    ...lines,
    ']);',
    '',
  ].join('\n');
}

async function main() {
  const made = await package_table();
  const text = file_text(made);
  if (process.argv.includes('--check')) {
    const now = readFileSync(OUT, 'utf8');
    console.log(`fastnoise-lite ${made.version} table ${made.sha}: ` + (now === text ? 'the file holds it' : 'the file differs'));
    process.exit(now === text ? 0 : 1);
  }
  writeFileSync(OUT, text);
  console.log(`wrote src/land/simplex-k.mjs from fastnoise-lite ${made.version}, ${made.table.length} numbers, sha256 ${made.sha}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
