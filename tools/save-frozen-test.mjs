// The frozen saves of parity/fixtures/saves (one for each format from the oldest read to the one before the format in force) read up to the
// format in force and compared with the direct build; prints the formats that differ, with the fields. Exit 1 when any does.
// The same comparison is in src/store/save/frozen.test.mjs (run by the unit row); this row names the formats in the gate's own output.
import { FROZEN_FORMATS, frozen_diff } from '../parity/fixtures/saves/frozen.mjs';

let bad = 0;
for (const format of FROZEN_FORMATS) {
  const diff = frozen_diff(format);
  if (diff.length === 0) continue;
  bad += 1;
  console.log(`format ${format}: ${diff.slice(0, 8).join(' ')}${diff.length > 8 ? ' ...' : ''}`);
}
const total = FROZEN_FORMATS.length;
console.log(`frozen saves: ${total - bad} of ${total} read up to the format in force and equal the direct build`);
process.exit(bad === 0 ? 0 : 1);
