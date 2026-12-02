// The reader of baked/hold-art.json: the slab's picture and the pods' (one for each shell, at 1x in a place and 2x in the Case's cradle), as palette numbers of baked/walk-art.json's palette.
// The bytes come in from the caller. A bad file comes back as an error code, not a throw (same shape as store/walkart.mjs).
import { POD_SHELL_COUNT, SLAB_W, SLAB_H } from '../data/hold.mjs';

export const HOLDART_OK = 0;
export const HOLDART_ERR_FORMAT = 1;
export const HOLDART_ERR_SIZE = 2;

// A picture of the file as a record: width, height, where the page lays it in its box, and the palette numbers.
function pic_load(rec) {
  if (!rec || rec.pixels.length !== rec.w * rec.h) return null;
  return { w: rec.w, h: rec.h, dx: rec.dx, dy: rec.dy, pixels: Uint8Array.from(rec.pixels) };
}


// rec: the parsed JSON. Returns { err, art }: art.slab is one picture; art.pod_one[s] and art.pod_two[s] are the pictures of shell s, s in 0 .. POD_SHELL_COUNT (the last is the default shell).
export function holdart_load(rec) {
  const out = { err: HOLDART_OK, art: null };
  if (!rec || rec.format !== 1) { out.err = HOLDART_ERR_FORMAT; return out; }
  const slab = pic_load(rec.slab);
  if (!slab || slab.w !== SLAB_W || slab.h !== SLAB_H || !rec.pods || rec.pods.length !== POD_SHELL_COUNT + 1) { out.err = HOLDART_ERR_SIZE; return out; }
  const art = { slab, pod_one: [], pod_two: [] };
  for (let s = 0; s < rec.pods.length; s++) {
    const one = pic_load(rec.pods[s].one);
    const two = pic_load(rec.pods[s].two);
    if (!one || !two || two.w !== one.w * 2 || two.h !== one.h * 2) { out.err = HOLDART_ERR_SIZE; return out; }
    art.pod_one.push(one);
    art.pod_two.push(two);
  }
  const lid = rec.crates ? pic_load(rec.crates.lid) : null;   // step 7: the sealed crate's pictures
  const icon = rec.crates ? pic_load(rec.crates.icon) : null;
  if (!lid || !icon) { out.err = HOLDART_ERR_SIZE; return out; }
  const send = rec.icons ? pic_load(rec.icons.send) : null;   // the field menu's icons
  const cargo = rec.icons ? pic_load(rec.icons.cargo) : null;
  const log = rec.icons ? pic_load(rec.icons.log) : null;   // step 11b: the Log's
  if (!send || !cargo || !log) { out.err = HOLDART_ERR_SIZE; return out; }
  art.icon_log = log;
  art.crate_lid = lid;
  art.crate_icon = icon;
  art.icon_send = send;
  art.icon_cargo = cargo;
  out.art = art;
  return out;
}
