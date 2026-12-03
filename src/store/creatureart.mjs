// The reader of the wild Loika's pack (baked/pack/creature.pack): her pictures (palette numbers of the walk art's palette, 0 clear) and the
// colours of them the palette lacked, which it puts on the palette at the numbers the baker found free. The bytes come in from the caller.
// A bad file comes back as a code (store/pack.mjs), not a throw.
import {
  LOIKA_FRAMES, LOIKA_SIZE, CREATURE_ENTRY_FRAME, CREATURE_ENTRY_DUSK, CREATURE_ENTRY_NIGHT, CREATURE_ENTRY_EXTRA_AT,
  CREATURE_ENTRY_EXTRA_COLOUR, CREATURE_ENTRY_TOP, CREATURE_ENTRIES,
} from '../data/creatures.mjs';
import { PACK_CREATURE } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, pack_table, pack_table_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

// The extra colours of the pack put on `palette` (768 bytes) at the numbers the baker found free; false when a number is not 1 to 255.
function palette_extra(at, colour, palette) {
  for (let i = 0; i < at.length; i++) {
    if (at[i] < 1 || at[i] > 255) return false;
    palette[at[i] * 3] = (colour[i] >>> 16) & 255;
    palette[at[i] * 3 + 1] = (colour[i] >>> 8) & 255;
    palette[at[i] * 3 + 2] = colour[i] & 255;
  }
  return true;
}

// The three frames of the pack, or null when one is not LOIKA_SIZE square.
function frames_of(pack) {
  const frames = [];
  for (let f = 0; f < LOIKA_FRAMES; f++) frames.push(pack_pic_of(pack, CREATURE_ENTRY_FRAME + f, LOIKA_SIZE, LOIKA_SIZE));
  return frames.includes(null) ? null : frames.map((pic) => pic.pixels);
}

// bytes: the file; palette: the walk art's 768 bytes (red, green, blue for each of 256), to which the extra colours are written. Returns {
// err, art }: art.loika is LOIKA_FRAMES pictures of LOIKA_SIZE x LOIKA_SIZE palette numbers: idle, then the two step frames; art.loika_top
// the first row of her that is drawn, the higher of her two idle frames' (the name tag's place above her); art.dusk and art.night are the
// tables the page draws a wild one through at those hours (256 numbers each, made for the Loika's colours).
export function creatureart_load(bytes, palette) {
  const out = { err: PACK_OK, art: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_CREATURE, CREATURE_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  const at = pack_table(pack, CREATURE_ENTRY_EXTRA_AT);
  const art = {
    loika: frames_of(pack), loika_top: 0,
    dusk: pack_table_of(pack, CREATURE_ENTRY_DUSK, 256), night: pack_table_of(pack, CREATURE_ENTRY_NIGHT, 256),
  };
  const colour = pack_table_of(pack, CREATURE_ENTRY_EXTRA_COLOUR, at.length);
  const top = pack_table_of(pack, CREATURE_ENTRY_TOP, 1);
  if (Object.values(art).includes(null) || colour === null || top === null || top[0] > LOIKA_SIZE || !palette_extra(at, colour, palette)) {
    out.err = PACK_ERR_PICTURE;
    return out;
  }
  art.loika_top = top[0];
  out.art = art;
  return out;
}
