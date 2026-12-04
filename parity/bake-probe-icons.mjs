// Step 11a: the field menu's two icons for its Probe row and its first row (her page), as the reference page's own menuIcon draws them on a canvas that keeps palette numbers; each 28 x 28, the pictures'
// format of baked/hold-art.json's icons (palette numbers of baked/walk-art.json's palette, 0 where nothing is drawn; the colours are the page's 48 core colours).
// usage: REF_TREE=<tree> node parity/bake-probe-icons.mjs [out.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { makePage } from './ref-plain.mjs';

const out = process.argv[2] || 'baked/probe-icons.json';

// Palette number 0 is "nothing" in every baked picture, but in the page's palette it is a colour (12, 10, 18): her mini's dark body is drawn with it. It goes to the number that holds the same colour once
// the creature art has put its colours on the walk art's palette (baked/creature-art.json palette_extra), so the body is kept and not cleared.
function ink_number() {
  const walk = JSON.parse(readFileSync(new URL('../baked/walk-art.json', import.meta.url), 'utf8')).palette.slice();
  for (const e of JSON.parse(readFileSync(new URL('../baked/creature-art.json', import.meta.url), 'utf8')).palette_extra) walk[e.index] = e.colour;
  const at = walk.findIndex((c, i) => i > 0 && c === walk[0]);
  if (at < 0) throw new Error('no palette number holds the page\'s colour 0; bake the creature art first');
  return at;
}
const INK = ink_number();

function menu_icon(id) {
  const q = makePage({ console: 'silent', canvas: true });
  q.run('newWorld(1);');
  q.run(`menuIcon('${id}', 0, 0)`);
  const px = q.run('Array.from(scr.px())');
  const w = q.run('scr.width');
  const pixels = [];
  for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) { const v = px[y * w + x]; pixels.push(v === 0 ? INK : v >= 1 && v < 48 ? v : 0); }   // the canvas holds -1 where nothing is drawn
  return { w: 28, h: 28, dx: 0, dy: 0, pixels };
}

// The paw on a row of "Where she keeps": the page's own ICON.paw('bark') (9 x 9) drawn by blitScaled at 2x, so 18 x 18 here (the page's
// shared paw sign; -1 where nothing is drawn).
function paw_icon() {
  const q = makePage({ console: 'silent', canvas: true });
  q.run('newWorld(1);');
  const pb = q.run("(() => { const p = ICON.paw('bark'); return { w: p.w, h: p.h, p: Array.from(p.p) }; })()");
  const pixels = [];
  for (let y = 0; y < 2 * pb.h; y++) for (let x = 0; x < 2 * pb.w; x++) { const v = pb.p[(y >> 1) * pb.w + (x >> 1)]; pixels.push(v === 0 ? INK : v >= 1 && v < 48 ? v : 0); }
  return { w: 2 * pb.w, h: 2 * pb.h, dx: 0, dy: 0, pixels };
}

// The Map row's icon is not the reference's: it is the pixel desk's signed picture (icon-map-28.json, sha bdbb4a4755ff), already in the file, and the bake keeps it.
const kept = JSON.parse(readFileSync(out, 'utf8'));
const icons = { probe: menu_icon('probe'), her: menu_icon('her'), map: kept.icons.map, next: menu_icon('next'), riding: menu_icon('riding'), world: menu_icon('world'), wait: menu_icon('wait'), paw: paw_icon() };
writeFileSync(out, '{\n"format":1,\n"reference":"f901589",\n"about":' + JSON.stringify(kept.about) + ',\n"icons":' + JSON.stringify(icons) + '\n}\n');
console.log(JSON.stringify({ out, probe_px: icons.probe.pixels.filter((v) => v).length, her_px: icons.her.pixels.filter((v) => v).length }));
