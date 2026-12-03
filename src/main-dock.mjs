// The hand-over between the game and the old Station: the Dock control's presses to the dock rules, dock_out to the adapter and the word to the Station's frame, and what the Station wrote back to
// dock_take. main.mjs calls these and redraws; the rules know nothing of pages, the adapter nothing of rules (platform/station-old.mjs). One writer of the two records, here: dock_offer fills dock_out, dock_take reads dock_in.
// The Station's part of the shared save is never written here (the adapter keeps it as stored).
import { EV_CRATES_TAKEN, MSG_STATION_HAS } from './data/codes.mjs';
import { dock_out_new, dock_in_new, dock_trips_handed } from './state/dock.mjs';
import { game_set_msg } from './state/game.mjs';
import { dock_seat, dock_lift, dock_offer, dock_take } from './rules/dock.mjs';
import { station_open, station_offer, station_poll, OLD_WROTE, OLD_HELD_NEWER, OLD_HELD_BROKEN, OLD_FAILED } from './platform/station-old.mjs';
import { frame_dock } from './platform/station-frame.mjs';
import { platform_store_get, platform_store_set, platform_wall, platform_random } from './platform/browser.mjs';

const STATION_KEY_PREFIX = 'mbrw-';   // the staged Station's keys (tools/stage-station.sh renames every `mb-` key of the copy): on the live hostname the live game's are never named
const COMPANION_NAME = 'Companion';
const NOTES = {
  [OLD_HELD_NEWER]: 'The Station holds a newer save than this page reads: nothing was handed over.',
  [OLD_HELD_BROKEN]: 'The Station\'s save does not read: nothing was handed over.',
  [OLD_FAILED]: 'The browser would not keep the dock\'s save: the dock goes on in this visit only.',
};

const link = { ad: null, out: dock_out_new(), inn: dock_in_new(), posted: -1, note: '' };

// The browser's storage as the adapter asks for it: a write that fails throws, as the adapter expects.
const store = {
  getItem: (key) => platform_store_get(key),
  setItem: (key, text) => { if (platform_store_set(key, text) === 0) throw new Error('store'); },
};

// The adapter, with its Companion id made once and kept. Returns the key of the Station's shared save, for the page to listen to.
export function link_open() {
  link.ad = station_open(store, STATION_KEY_PREFIX, platform_wall, platform_random);
  return link.ad.keys.save(link.ad.id);
}

export function link_id() {
  return link.ad.id;
}

// The line the page says about the dock beside the screen ('' when all is well).
export function link_note() {
  return link.note;
}

// dock_out filled from the game and written into the Station's shared save; the trips in it are then handed over.
function offer(g) {
  dock_offer(g, link.out);
  const r = station_offer(link.ad, link.out);
  if (r === OLD_WROTE) {
    dock_trips_handed(g.dock);
    link.note = '';
  } else link.note = NOTES[r] || '';
  return r;
}

// The Dock control pressed while lifted: the Companion is seated, the Station is told. keys_elsewhere: the keys are not on the Station (the Companion is in view). Returns 1 when the game changed.
export function link_dock(g, keys_elsewhere) {
  if (dock_seat(g) === 0) return 0;
  offer(g);
  frame_dock(1, keys_elsewhere, link.ad.id, COMPANION_NAME);
  link.posted = 1;
  return 1;
}

// The Dock control pressed while docked: lifted, the Station is told.
export function link_lift(g, keys_elsewhere) {
  if (dock_lift(g) === 0) return 0;
  frame_dock(0, keys_elsewhere, link.ad.id, COMPANION_NAME);
  link.posted = 0;
  return 1;
}

// The crates the Station took, from the events dock_take left: the pods in them, or -1 when none left.
function crates_taken(g) {
  for (let i = 0; i < g.ev_count; i++) if (g.ev_kind[i] === EV_CRATES_TAKEN) return g.ev_b[i];
  return -1;
}

// The Station wrote (its `storage` event, or its word after a dock): what it says is read once and applied once. Returns 1 when the game changed. The Bay changed means dock_out says something else now, so it is written again.
export function link_read(g) {
  if (link.ad === null || station_poll(link.ad, link.inn) === 0) return 0;
  dock_take(g, link.inn);
  const pods = crates_taken(g);
  if (pods >= 0) game_set_msg(g, MSG_STATION_HAS, pods, 0);
  if (g.ev_count > 0) offer(g);
  return 1;
}

// The Station's word `mb-caddy` says it is docked or not. The page's seat is the game's: where the two differ the Station is told once more (once for each seat, so a Station that cannot dock is not asked in a loop).
export function link_reconcile(g, station_docked) {
  const want = g.dock.seated;
  if ((station_docked ? 1 : 0) === want || link.posted === want) return;
  frame_dock(want, 1, link.ad.id, COMPANION_NAME);
  link.posted = want;
}
