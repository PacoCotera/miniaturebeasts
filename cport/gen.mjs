// The generator: reads the JS of the slice's modules (src/<key>.mjs) and writes C for them into an output folder: <module>.h and <module>.c for each, pulled.h, registry.c and manifest.json.
// usage: node cport/gen.mjs [--out <folder>] [--slice data/day,rules/ease,...]     (default: cport/gen, the slice of cport/slice.json)
// It prints one line for each function or constant it did not translate, with the construct that stopped it.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { new_ctx, load_module, classify, translate, propagate } from './analyse.mjs';
import { emit_module } from './emit.mjs';
import { registry, pulled_h, manifest } from './reflect.mjs';

const here = dirname(fileURLToPath(import.meta.url));

// opts.lax: assume every record's type and every name of another module known (for the scan only: the C is not meant to be built).
export function generate(slice, hints, opts = {}) {
  const ctx = new_ctx(resolve(here, '../src'), { hints, ...opts });
  for (const key of slice) load_module(ctx, key);
  for (const M of ctx.mods.values()) classify(ctx, M);
  for (const F of ctx.funcs) translate(ctx, F);
  propagate(ctx.funcs);
  const files = {};
  for (const M of ctx.mods.values()) {
    const out = emit_module(ctx, M, ctx.funcs.filter((F) => F.M === M));
    files[M.cn + '.h'] = out.h;
    files[M.cn + '.c'] = out.c;
  }
  files['pulled.h'] = pulled_h(ctx);
  files['registry.c'] = registry(ctx);
  files['manifest.json'] = JSON.stringify(manifest(ctx), null, 1) + '\n';
  return { ctx, files };
}

function arg(name, def) {
  const k = process.argv.indexOf(name);
  return k < 0 ? def : process.argv[k + 1];
}

function main() {
  const cfg = JSON.parse(readFileSync(resolve(here, 'slice.json'), 'utf8'));
  const slice = arg('--slice', '') === '' ? cfg.slice : arg('--slice', '').split(',');
  const out = resolve(arg('--out', resolve(here, 'gen')));
  const { ctx, files } = generate(slice, cfg.hints);
  mkdirSync(out, { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(resolve(out, name), text);
  copyFileSync(resolve(here, 'rt/cport_rt.h'), resolve(out, 'cport_rt.h'));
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
  console.log('translated ' + fns + ' functions (' + chars + ' characters of C), refused ' + refused + '; wrote ' + Object.keys(files).length + ' files to ' + out);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
