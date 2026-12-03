// The reader of baked/cards.json and the three baked/cards/<name>.bin: each card as a table of colours (blue, green, red, alpha a byte each, the order LVGL's ARGB8888 reads them in) and one colour number a
// pixel. The bytes come in from the caller. A bad file comes back as an error code, not a throw (same shape as store/hudart.mjs).
import { CARD_N, CARD_W, CARD_H, CARD_COLOURS, CARD_ENTRIES } from '../data/cards.mjs';
import { PACK_CARDS } from '../data/pack-file.mjs';
import { pack_new, pack_open_n, pack_pic_of, pack_table_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

export const CARDART_OK = 0;
export const CARDART_ERR_FORMAT = 1;
export const CARDART_ERR_CARD = 2;

// rec: the parsed cards.json; bins: the card files' bytes in the order of data/cards.mjs. Returns { err, table, px }: table[k] is a Uint8Array of CARD_COLOURS * 4 bytes, px[k] the card's colour numbers.
export function cardart_load(rec, bins) {
  const out = { err: CARDART_OK, table: [], px: [] };
  if (!rec || rec.format !== 1 || rec.w !== CARD_W || rec.h !== CARD_H || !rec.cards || rec.cards.length !== CARD_N || bins.length !== CARD_N) { out.err = CARDART_ERR_FORMAT; return out; }
  for (let k = 0; k < CARD_N; k++) {
    const colours = rec.cards[k].colours;
    if (colours.length < 1 || colours.length > CARD_COLOURS || bins[k].length !== CARD_W * CARD_H) { out.err = CARDART_ERR_CARD; return out; }
    const table = new Uint8Array(CARD_COLOURS * 4);
    for (let i = 0; i < colours.length; i++) {
      table[i * 4] = colours[i] & 255;
      table[i * 4 + 1] = (colours[i] >> 8) & 255;
      table[i * 4 + 2] = (colours[i] >> 16) & 255;
      table[i * 4 + 3] = 255;
    }
    for (let i = 0; i < bins[k].length; i++) if (bins[k][i] >= colours.length) { out.err = CARDART_ERR_CARD; return out; }
    out.table.push(table);
    out.px.push(bins[k]);
  }
  return out;
}

// The same from the pack (baked/pack/cards.pack): bytes is the file. Returns { err, table, px } as cardart_load does; the pack's tool has
// checked that every pixel of a card has a colour.
export function cardart_from_pack(bytes) {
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
