// The wait and the notice, as the reference's drawWait and drawNotice: the wait is its line and ten pips that fill from real steps; the notice is lines centred a little above the middle with ✓ and its word under.
import { COL_BONE } from './parts.mjs';
import { face_set, PIPS } from './boot-face.mjs';
import { RESET_TEXT, LAND_COMING } from '../data/boot-words.mjs';

const WAIT_Y = 289;
const NOTICE_Y = 279;
const NOTICE_STEP = 24;

// The pips that `done` of `of` finished steps light: never all ten while the wait is on (the screen goes away when the land is ready), never fewer than before (the caller keeps the largest).
export function boot_pips(done, of) {
  if (of <= 0) return 0;
  return Math.min(PIPS - 1, Math.floor((done * PIPS) / of));
}

// The wait: "The Probe is reading the land" and `lit` pips; ok: the words of ✓ ('' while it only waits).
export function boot_wait(lit, ok) {
  face_set({ lines: [{ text: LAND_COMING, y: WAIT_Y, colour: COL_BONE }], small: [], pips: lit, ok });
}

// A notice: its lines (given, or the release's own words) and ✓ with its word. The release's two lines stand where the reference puts them; more lines grow both ways round the same middle.
export function boot_notice(lines, button) {
  const list = lines === null ? RESET_TEXT.lines : lines;
  const top = NOTICE_Y - (Math.max(list.length, 2) - 2) * (NOTICE_STEP >> 1);
  face_set({
    lines: list.map((text, i) => ({ text, y: top + i * NOTICE_STEP, colour: COL_BONE })),
    small: [],
    pips: -1,
    ok: button === '' ? RESET_TEXT.button : button,
  });
}
