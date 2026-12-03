// The two keys a game saved before format 17 kept beside the save: the Log's rows and when and where each Loika was met. They are read
// into the record once (store/save/side-lift.mjs) and removed once the
// record holding them is written; a game saved since has neither key.
import { platform_store_get, platform_store_remove } from './platform/browser.mjs';
import { side_lift } from './store/save/side-lift.mjs';

const BOOK_KEY = 'mbrw-companion-book-1';
const HER_KEY = 'mbrw-companion-her-1';

// Lifts what the two keys hold into `record`, as the lands of `realm`. Returns 1 when either key was there (the record must be written
// and side_drop called), else 0.
export function side_take(record, realm) {
  const book_text = platform_store_get(BOOK_KEY);
  const her_text = platform_store_get(HER_KEY);
  side_lift(record, realm, book_text, her_text);
  return book_text !== null || her_text !== null ? 1 : 0;
}

export function side_drop() {
  platform_store_remove(BOOK_KEY);
  platform_store_remove(HER_KEY);
}
