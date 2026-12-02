// The reader of baked/cards.json and the three baked/cards/<name>.bin: each card as a table of colours (blue, green, red, alpha a byte each, the order LVGL's ARGB8888 reads them in) and one colour number a
// pixel. The bytes come in from the caller. A bad file comes back as an error code, not a throw (same shape as store/hudart.mjs).
import { CARD_N, CARD_W, CARD_H, CARD_COLOURS } from '../data/cards.mjs';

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
