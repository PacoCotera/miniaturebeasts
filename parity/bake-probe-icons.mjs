// Step 11a: the field menu's two icons for its Probe row and its first row (her page), as the reference page's own menuIcon draws them on a canvas that keeps palette numbers; each 28 x 28, the pictures'
// format of baked/hold-art.json's icons (palette numbers of baked/walk-art.json's palette, 0 where nothing is drawn; the colours are the page's 48 core colours).
// usage: REF_TREE=<tree> node parity/bake-probe-icons.mjs [out.json]
import { writeFileSync } from 'node:fs';
import { makePage } from './ref-plain.mjs';

const out = process.argv[2] || 'baked/probe-icons.json';

function menu_icon(id) {
  const q = makePage({ console: 'silent', canvas: true });
  q.run('newWorld(1);');
  q.run(`menuIcon('${id}', 0, 0)`);
  const px = q.run('Array.from(scr.px())');
  const w = q.run('scr.width');
  const pixels = [];
  for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) { const v = px[y * w + x]; pixels.push(v >= 1 && v < 48 ? v : 0); }
  return { w: 28, h: 28, dx: 0, dy: 0, pixels };
}

const icons = { probe: menu_icon('probe'), her: menu_icon('her') };
writeFileSync(out, '{\n"format":1,\n"reference":"f901589",\n"about":"the field menu\'s Probe and her-page icons, 28 x 28, palette numbers of baked/walk-art.json (parity/bake-probe-icons.mjs)",\n"icons":' + JSON.stringify(icons) + '\n}\n');
console.log(JSON.stringify({ out, probe_px: icons.probe.pixels.filter((v) => v).length, her_px: icons.her.pixels.filter((v) => v).length }));
