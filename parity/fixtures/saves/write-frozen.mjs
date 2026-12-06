// Writes the frozen record of one format: the state of state.mjs, written by the save code of the tree it is given (a checkout of the commit
// that made the format). The bytes are what that commit's codec_write returns, as UTF-8 text.
// usage: node parity/fixtures/saves/write-frozen.mjs <tree of the old commit> <format> <out file>
import fs from 'node:fs';
import { state_apply } from './state.mjs';

const [tree, format, out] = process.argv.slice(2);
const { save_new } = await import(`${tree}/src/store/save/record.mjs`);
const { codec_write } = await import(`${tree}/src/store/save/codec.mjs`);
const rec = save_new();
if (rec.format !== Number(format)) throw new Error(`the tree writes format ${rec.format}, not ${format}`);
state_apply(rec, rec.format, true);
fs.writeFileSync(out, codec_write(rec));
