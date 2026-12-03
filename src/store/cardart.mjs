// The reader of the cards' pack (baked/pack/cards.pack): each card as a table of colours (blue, green, red, alpha a byte each, the order
// LVGL's ARGB8888 reads them in) and one colour number a pixel. The bytes come in from the caller. A bad file comes back as a code
// (store/pack.mjs), not a throw. tools/art-pack.mjs has checked that every pixel of a card names a colour of its table.
import { CARD_N, CARD_W, CARD_H, CARD_COLOURS, CARD_ENTRIES } from '../data/cards.mjs';
import { PACK_CARDS } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, pack_table_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

// bytes: the file. Returns { err, table, px }: table[k] is a Uint8Array of CARD_COLOURS * 4 bytes, px[k] the card's colour numbers, in the
// order of data/cards.mjs.
export function cardart_load(bytes) {
  const out = { err: PACK_OK, table: [], px: [] };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_CARDS, CARD_ENTRIES, pack);
  for (let k = 0; k < CARD_N && out.err === PACK_OK; k++) {
    const pic = pack_pic_of(pack, 2 * k, CARD_W, CARD_H);
    const table = pack_table_of(pack, 2 * k + 1, CARD_COLOURS * 4);
    if (pic === null || table === null) { out.err = PACK_ERR_PICTURE; break; }
    out.table.push(table);
    out.px.push(pic.pixels);
  }
  return out;
}
