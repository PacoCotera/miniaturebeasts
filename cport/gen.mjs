// The generator: reads the JS of the rewrite's data, rules and state modules (src/<key>.mjs) and writes C for them as an ESP-IDF component (cport/components/mb_game):
//   include/  <module>.h for each module, records.h (every record's struct), words.h, pulled.h, cport_rt.h
//   src/      <module>.c for each module: what ships
//   test/     registry.c (the modules the host test runner walks) and manifest.json (what the JS recorder reads): not part of what ships
// usage: node cport/gen.mjs [--out <component folder>] [--slice all|data/day,rules/ease,...]     (default: the whole tree, into cport/components/mb_game)
// It prints one line for each function or constant it did not translate, with the construct that stopped it.
import { writeFileSync, mkdirSync, copyFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { new_ctx, load_module, classify, classify_records, translate, propagate } from './analyse.mjs';
import { emit_module, records_h, words_h } from './emit.mjs';
import { registry, pulled_h, manifest } from './reflect.mjs';

const here = dirname(fileURLToPath(import.meta.url));

// opts.lax: assume every record's type and every name of another module known (for the scan only: the C is not meant to be built).
export function generate(slice, hints, opts = {}) {
  const ctx = new_ctx(resolve(here, '../src'), { hints, ...opts });
  for (const key of slice) load_module(ctx, key);
  for (const M of ctx.mods.values()) classify_records(ctx, M);
  for (const M of ctx.mods.values()) classify(ctx, M);
  for (const F of ctx.funcs) translate(ctx, F);
  propagate(ctx.funcs);
  const files = { 'records.h': records_h(ctx), 'words.h': words_h(ctx), 'pulled.h': pulled_h(ctx), 'registry.c': registry(ctx), 'manifest.json': JSON.stringify(manifest(ctx), null, 1) + '\n' };
  for (const M of ctx.mods.values()) {
    const out = emit_module(ctx, M, ctx.funcs.filter((F) => F.M === M));
    files[M.cn + '.h'] = out.h;
    files[M.cn + '.c'] = out.c;
  }
  return { ctx, files };
}

// Every module of src/data, src/rules and src/state (tests excluded): the whole of what the port is meant to translate.
export function all_modules() {
  const out = [];
  for (const dir of ['data', 'rules', 'state']) for (const f of readdirSync(resolve(here, '../src', dir))) if (f.endsWith('.mjs') && !f.endsWith('.test.mjs')) out.push(dir + '/' + f.slice(0, -4));
  // the save's record: the type of `rec` in the restore functions (read, never changed)
  for (const f of readdirSync(resolve(here, '../src/store/save'))) if (/^record.*\.mjs$/.test(f) && !f.endsWith('.test.mjs')) out.push('store/save/' + f.slice(0, -4));
  return out.sort();
}

// Which folder of the component a generated file belongs in.
const folder_of = (name) => (name.endsWith('.h') ? 'include' : name === 'registry.c' || name === 'manifest.json' ? 'test' : 'src');

function arg(name, def) {
  const k = process.argv.indexOf(name);
  return k < 0 ? def : process.argv[k + 1];
}

// Writes the files into the component, replacing the generated ones (CMakeLists.txt and the test runner stay).
function write_component(dir, files) {
  for (const sub of ['include', 'src', 'test']) {
    rmSync(resolve(dir, sub), { recursive: true, force: true });
    mkdirSync(resolve(dir, sub), { recursive: true });
  }
  for (const [name, text] of Object.entries(files)) writeFileSync(resolve(dir, folder_of(name), name), text);
  copyFileSync(resolve(here, 'rt/cport_rt.h'), resolve(dir, 'include/cport_rt.h'));
}

function report(ctx, dir, count) {
  let fns = 0;
  let refused = 0;
  for (const M of ctx.mods.values()) {
    for (const r of M.refused) console.log('refused ' + M.key + ' ' + r.name + ' [' + r.kind + '] ' + r.why);
    refused += M.refused.filter((r) => r.what !== 'constant').length;   // a function refused before its body was read (its parameters)
    for (const F of ctx.funcs.filter((x) => x.M === M)) {
      if (F.refusal) console.log('refused ' + M.key + ' ' + F.name + '() [' + F.refusal.kind + '] ' + F.refusal.message);
      F.refusal ? refused++ : fns++;
    }
  }
  const chars = ctx.funcs.filter((F) => !F.refusal).reduce((n, F) => n + F.c.text.length, 0);
  console.log('translated ' + fns + ' functions (' + chars + ' characters of C), refused ' + refused + '; wrote ' + count + ' files to ' + dir);
}

function main() {
  const want = arg('--slice', 'all');
  const slice = want === 'all' ? all_modules() : want.split(',');
  const dir = resolve(arg('--out', resolve(here, 'components/mb_game')));
  const { ctx, files } = generate(slice, {});
  write_component(dir, files);
  report(ctx, dir, Object.keys(files).length + 1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
