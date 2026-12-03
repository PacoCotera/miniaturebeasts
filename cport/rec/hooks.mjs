// A module-loader hook for the recorder: when a unit test imports a module of the slice, every function the generator translated is wrapped, so each call the real tests make is recorded
// (arguments, the record the function takes, the module's own records, and what came back). The wrapper changes nothing the function does. Source changes are made on the text in memory only.
import { readFileSync } from 'node:fs';

const MAN = JSON.parse(readFileSync(process.env.CPORT_MANIFEST, 'utf8')).modules;
const KEY = /\/src\/(.+)\.mjs$/;

function wrap(src, key, spec) {
  let text = src;
  // a function declaration (hoisted): a factory called while the module loads needs it; the module's own records are not there yet then, and the call records none of them
  let tail = '\nfunction __cp_globals() { try { return {' + spec.globals.join(', ') + '}; } catch { return {}; } }\n';
  for (const f of spec.fns) {
    const re = new RegExp('^(export\\s+)?function\\s+' + f.name + '\\s*\\(', 'm');
    const m = re.exec(text);
    if (!m) continue;
    text = text.replace(re, 'function ' + f.name + '__cp(');
    tail += (m[1] ? 'export ' : '') + 'function ' + f.name + '(...a) { return globalThis.__cport.call(' + JSON.stringify(key) + ', ' + f.name + '__cp, a, __cp_globals, ' + JSON.stringify({ ...f, global_records: spec.global_records }) + '); }\n';
  }
  return text + tail;
}

export async function load(url, context, nextLoad) {
  const r = await nextLoad(url, context);
  const m = KEY.exec(url);
  if (!m || r.format !== 'module' || !MAN[m[1]] || url.includes('.test.')) return r;
  return { ...r, source: wrap(r.source.toString(), m[1], MAN[m[1]]) };
}
