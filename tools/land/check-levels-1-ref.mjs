// Makes the private reference copy the raster part of the levels checker reads (docs/land-maker-port.md rule 7): `export` on each function
// of gen7/levels.mjs lines 1-720 the checker calls, and one tap line
// at the head of each raster tool that hands the checker its arguments (`if (globalThis.LAND_TAP) globalThis.LAND_TAP('<name>',
// <arguments>)`). Nothing else is changed in the copy.
//   bash parity/ref-unpack.sh /tmp/<id>/refx-land
//   node tools/land/check-levels-1-ref.mjs /tmp/<id>/refx-land          (then LAND_REF=/tmp/<id>/refx-land
//   node tools/land/check-levels-1.mjs --part raster)
// Refuses a path under .scratch (that tree is shared by every worktree).
import { readFileSync, writeFileSync } from 'node:fs';

const EXPORT_ONLY = ['qTile', 'qMacro', 'qAtLeast', 'wetTile', 'coastQ16', 'rimWobbleQ8', 'elemOf'];
const TAPPED = ['packBits', 'unpackBits', 'repad', 'stageBits', 'openClose', 'leanAt', 'fixPatterns', 'dropSmall', 'openCloseNear',
  'cleanup', 'recleanNear', 'violAt', 'blockedAt', 'blockedEdge',
  'fixGaps', 'flattenBumps', 'fixLeft', 'walkParts', 'components', 'blobOf'];

function params_of(head) {
  const inner = head.slice(head.indexOf('(') + 1, head.lastIndexOf(')'));
  return inner.split(',').map((parameter) => parameter.trim().replace(/\s*=.*$/, '')).filter((parameter) => parameter !== '');
}

function patch(text) {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const found = /^(export )?function ([A-Za-z0-9_]+)\(/.exec(lines[i]);
    if (!found) continue;
    const name = found[2];
    const tapped = TAPPED.includes(name);
    if (!tapped && !EXPORT_ONLY.includes(name)) continue;
    if (!found[1]) lines[i] = 'export ' + lines[i];
    if (tapped) {
      const at = lines[i].indexOf(') {') + 3;
      const tap = ` if (globalThis.LAND_TAP) globalThis.LAND_TAP('${name}', ${params_of(lines[i].slice(0, at)).join(', ')});`;
      lines[i] = lines[i].slice(0, at) + tap + lines[i].slice(at);
    }
  }
  lines.push('export const fpOk = () => FP_OK;');
  return lines.join('\n');
}

const root = process.argv[2];
if (!root || root.includes('.scratch')) {
  console.log('usage: node tools/land/check-levels-1-ref.mjs /tmp/<id>/refx-land (never a path under .scratch)');
  process.exit(1);
}
const file = root.replace(/\/$/, '') + '/prototypes/exploration/src/gen7/levels.mjs';
const text = readFileSync(file, 'utf8');
if (text.includes('LAND_TAP')) {
  console.log('already patched: ' + file);
  process.exit(0);
}
writeFileSync(file, patch(text));
console.log('patched: ' + file);
