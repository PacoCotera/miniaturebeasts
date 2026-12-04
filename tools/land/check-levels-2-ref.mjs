// Makes the private reference copy the levels-2 checker reads (docs/land-maker-port.md rule 7): `export` on the functions of
// gen7/levels.mjs
// lines 721-1374 the checker calls, and one tap line at the head of landPipeline that hands the checker its arguments (the window's inputs
// are made inside windowLevelsMake). Nothing else is changed in the copy.
//   bash parity/ref-unpack.sh /tmp/<id>/refx-land
//   node tools/land/check-levels-1-ref.mjs /tmp/<id>/refx-land      (the exports and taps of the first half: the raster tools)
//   node tools/land/check-levels-2-ref.mjs /tmp/<id>/refx-land
// then LAND_REF=/tmp/<id>/refx-land node tools/land/check-levels-2.mjs. Refuses a path under .scratch (that tree is shared by every
// worktree).
import { readFileSync, writeFileSync } from 'node:fs';

const EXPORT_ONLY = ['windowLevelsMake', 'noBankWindow', 'siteOf', 'natSite', 'rf0Cell', 'rfCell', 'rfAt', 'partAt', 'partRuns',
    'bankSiteAt', 'landNB',
  'landComp', 'noBankPockets', 'pieceWays', 'checkSite', 'blockOf0', 'jogX', 'bkOf', 'seenByWindows'];
const TAPPED = ['landPipeline'];
// the one tap line also hands over the flag the reference flips round a window made with no banks (BANKS_SKIP), the state the call runs in
const TAP_EXTRA = { landPipeline: ', BANKS_SKIP' };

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
      const args = params_of(lines[i].slice(0, at)).join(', ') + (TAP_EXTRA[name] || '');
      lines[i] = lines[i].slice(0, at) + ` if (globalThis.LAND_TAP) globalThis.LAND_TAP('${name}', ${args});` + lines[i].slice(at);
    }
  }
  return lines.join('\n');
}

const root = process.argv[2];
if (!root || root.includes('.scratch')) {
  console.log('usage: node tools/land/check-levels-2-ref.mjs /tmp/<id>/refx-land (never a path under .scratch)');
  process.exit(1);
}
const file = root.replace(/\/$/, '') + '/prototypes/exploration/src/gen7/levels.mjs';
const text = readFileSync(file, 'utf8');
if (text.includes("LAND_TAP('landPipeline'")) {
  console.log('already patched: ' + file);
  process.exit(0);
}
writeFileSync(file, patch(text));
console.log('patched: ' + file);
