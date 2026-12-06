// Prints the reference's named colours (its C table) as palette number and 0xRRGGBB, for the screens' colours.
// usage: REF_TREE=<reference tree> node parity/show-colours.mjs name [name ...]
import { plain_page } from './ref-plain.mjs';

const page = plain_page(1, 29);
const C = page.run('C');
const RGB = page.run('RGB');
for (const name of process.argv.slice(2)) {
  const i = C[name];
  const c = RGB[i];
  console.log(name, i, '0x' + (((c[0] << 16) | (c[1] << 8) | c[2]) >>> 0).toString(16).padStart(6, '0'));
}
