// The dock's screen button beside the Dock key ("Out" / "Docked", a glyph and one word) and the sheet it opens, as the reference's
// (play/options/src/docksheet.jsx): the two cradle lamps with their words, and Done. The reference's sheet also shows the dock's e-paper
// picture, which the Caddy's face draws from the service's state; the rewrite has no Caddy, so that picture is an empty slot
// (docs/differences.md). The lamp pictures are the Station's own (ui/assets/masters/pods/frame-lamp-8-*.png), shown at 2x,
// nearest-neighbour; the amber one is the mint master's light in amber, made as the reference makes it. Not C-shaped, never ported.
const el = {};
let lamp_amber = '';

// The 8 px amber lamp: the mint master's light in amber (play/src/shell.mjs, LAMP_SRC).
function amber_make(mint_src) {
  const im = new Image();
  im.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 8;
    const x = canvas.getContext('2d');
    x.drawImage(im, 0, 0);
    const pixels = x.getImageData(0, 0, 8, 8);
    for (let i = 0; i < 256; i += 4) {
      const k = Math.max(pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]) / 255;
      pixels.data[i] = Math.round(0xff * k);
      pixels.data[i + 1] = Math.round(0xa8 * k);
      pixels.data[i + 2] = Math.round(0x3f * k);
    }
    x.putImageData(pixels, 0, 0);
    lamp_amber = canvas.toDataURL();
  };
  im.src = mint_src;
}

// ids are the page's element ids; root: the Station's tree where there is one ('' for none: the lamps then stay unlit pictures-less).
export function sheet_open(root, on_close) {
  for (const id of ['out-btn', 'out-word', 'dock-sheet', 'dock-sheet-done', 'lamp-companion', 'lamp-station', 'out-dot'])
    el[id] = document.getElementById(id);
  el.root = root;
  if (root !== '') amber_make(root + 'ui/assets/masters/pods/frame-lamp-8-mint.png');
  el['out-btn'].addEventListener('click', () => { el['dock-sheet'].showModal(); });
  el['dock-sheet-done'].addEventListener('click', () => el['dock-sheet'].close());
  el['dock-sheet'].addEventListener('close', () => { el['out-btn'].blur(); on_close(); });
}

function lamp_set(img, colour, root) {
  if (root === '') { img.hidden = true; return; }
  img.hidden = false;
  img.dataset.lamp = colour;
  if (colour === 'amber' && lamp_amber !== '') img.src = lamp_amber;
  else img.src = root + 'ui/assets/masters/pods/frame-lamp-8-' + (colour === 'stone' ? 'stone' : 'mint') + '.png';
}

// The button's word and the lamps as the game stands. docked: seated; hand: crates wait aboard (the Companion's lamp needs a hand);
// station: the Station is on this server (its cradle is lit).
export function sheet_set(docked, hand, station) {
  el['out-word'].textContent = docked ? 'Docked' : 'Out';
  el['out-btn'].dataset.docked = docked ? '1' : '0';
  el['out-dot'].hidden = !hand;
  lamp_set(el['lamp-companion'], docked ? 'mint' : hand ? 'amber' : 'stone', el.root);
  lamp_set(el['lamp-station'], station ? 'mint' : 'stone', el.root);
}
