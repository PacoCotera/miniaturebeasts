// The hand-over between the game and the old Station: the Dock control's presses to the dock rules, dock_out to the adapter and the word to
// the Station's frame, and what the Station wrote back to dock_take. main.mjs calls these and redraws; the rules know nothing of pages, the
// adapter nothing of rules (platform/station-old.mjs). One writer of the two records, here: dock_offer fills dock_out, dock_take reads
// dock_in. The Station's part of the shared save is never written here (the adapter keeps it as stored).
import { EV_CRATES_TAKEN, EV_ENDED, MSG_STATION_HAS } from './data/codes.mjs';
import { dock_out_new, dock_in_new, dock_trips_handed } from './state/dock.mjs';
import { game_set_msg } from './state/game.mjs';
import { cassette_home, cassette_dock_rows } from './state/cassette.mjs';
import { dock_seat, dock_lift, dock_offer, dock_take, dock_on_exp } from './rules/dock.mjs';
import { dock_trip_names, dock_trip_kinds } from './rules/signs-marks.mjs';
import {
  station_open, station_offer, station_poll, OLD_WROTE, OLD_HELD_NEWER, OLD_HELD_BROKEN, OLD_FAILED, OLD_OTHER_REALM
} from './platform/station-old.mjs';
import { station_wid } from './platform/station-old-out.mjs';
import { cross_map } from './main-cross.mjs';
import { frame_dock } from './platform/station-frame.mjs';
import { sign_key, sign_file, sign_challenge } from './platform/station-sign.mjs';
import { platform_store_get, platform_store_set, platform_wall, platform_random } from './platform/browser.mjs';

// the staged Station's keys (tools/stage-station.sh renames every `mb-` key of the copy): on the live hostname
// the live game's are never named
const STATION_KEY_PREFIX = 'mbrw-';
const COMPANION_NAME = 'Companion';
const NOTES = {
  [OLD_HELD_NEWER]: 'The Station holds a newer save than this page reads: nothing was handed over.',
  [OLD_HELD_BROKEN]: 'The Station\'s save does not read: nothing was handed over.',
  [OLD_OTHER_REALM]: 'This Companion holds another realm. Nothing here has changed.',
  [OLD_FAILED]: 'The browser would not keep the dock\'s save: the dock goes on in this visit only.',
};

const link = {
  ad: null, out: dock_out_new(), inn: dock_in_new(), posted: -1, note: '', save_text: null, key: null, keying: null, elsewhere: 1,
  waking: 0, wid: null, played: 0
};

// A sleeping realm is waking in the Station: until the page starts again the Dock control does nothing and nothing of the old realm
// is handed over (a press in that half second would write the old Companion's save over the realm that came in).
export function link_waking_set(on) { link.waking = on; }
export function link_waking() { return link.waking; }

// The browser's storage as the adapter asks for it: a write that fails throws, as the adapter expects.
const store = {
  getItem: (key) => platform_store_get(key),
  setItem: (key, text) => { if (platform_store_set(key, text) === 0) throw new Error('store'); },
};

// The adapter, with its Companion id made once and kept. save_text: the Companion's save as codec text, as it stands now, which the dock
// carries; began: when its realm began. Returns the key of the Station's shared save, for the page to listen to.
export function link_open(save_text, began = () => 0) {
  link.save_text = save_text;
  link.ad = station_open(store, STATION_KEY_PREFIX, platform_wall, platform_random, began);
  // The Companion's signing key (station-sign.mjs): made once for this id. Its pub goes to the Station in the dock word; the first dock
  // may come before it is made, so it is said
  // again as soon as it is.
  link.keying = sign_key(link.ad.id).then((key) => {
    link.key = key;
    if (key !== null && link.posted === 1) tell(1);
    return key;
  });
  return link.ad.keys.save(link.ad.id);
}

// The word to the Station's frame: docked (want 1) or lifted (0), with the Companion's key once there is one.
function tell(want, keys_elsewhere = link.elsewhere) {
  link.elsewhere = keys_elsewhere;
  const pub = link.key === null ? null : link.key.pub;
  const who = { id: link.ad.id, name: COMPANION_NAME, pub, wid: link.wid, began: link.ad.began(), played: link.played };
  frame_dock(want, keys_elsewhere, who);
}

// The Station's page has loaded: a word said before it could listen was lost, so the last one is said again.
export function link_say_again() {
  if (link.posted !== -1) tell(link.posted);
}

// What the Station asks about a Companion that is not the household's: the world this one plays and whether it has walked in it.
function world_note(game) {
  link.wid = station_wid(game.trip.seed);
  link.played = game.trip.turn > 0 || game.dock.trip_n > 0 || dock_on_exp(game) === 1 ? 1 : 0;
}

// The Station asks the Companion to sign the realm file it took out (station-frame.mjs on.sleep): only while the Companion is docked.
export async function link_sign(signed) {
  if (link.ad === null || link.posted !== 1) return { ok: false, why: 'lifted' };
  return sign_file(await link.keying, link.ad.id, signed);
}

// The Station asks the Companion to prove a realm file is its own (a file it took out comes back without the key): only while docked.
export async function link_proof(challenge) {
  if (link.ad === null || link.posted !== 1) return { ok: false, why: 'lifted' };
  return sign_challenge(await link.keying, challenge);
}

// The line the page says about the dock beside the screen ('' when all is well).
export function link_note() {
  return link.note;
}

// dock_out filled from the game and written into the Station's shared save; the trips in it are then handed over.
function offer(game) {
  dock_offer(game, link.out);
  const cassettes = cassette_dock_rows(game.cassette, game.night.name_no, game.trip.seed, game.world?.realm?.land, game.trip.atlas);
  const names = dock_trip_names(game, cross_map), kinds = dock_trip_kinds(game, cross_map);
  const answer = station_offer(link.ad, link.out, link.save_text(), cassettes, { names, kinds });
  if (answer === OLD_WROTE) {
    dock_trips_handed(game.dock);
    cassette_home(game.cassette);   // written in the shared save: they have left the satchel
    link.note = '';
  } else link.note = NOTES[answer] || '';
  return answer;
}

// The Dock control pressed while lifted: the Companion is seated, the Station is told. keys_elsewhere: the keys are not on the Station (the
// Companion is in view). Returns 1 when the game changed.
export function link_dock(game, keys_elsewhere) {
  if (link.waking === 1) return 0;
  world_note(game);
  if (dock_seat(game) === 0) return 0;
  offer(game);
  tell(1, keys_elsewhere);
  link.posted = 1;
  return 1;
}

// A press ended the expedition while the Companion sits docked: the Station is told again (the crate sealed, no expedition out), and it
// takes the crate as at a dock.
export function link_ended(game) {
  if (link.ad === null || game.dock.seated === 0) return;
  for (let i = 0; i < game.ev_count; i++) if (game.ev_kind[i] === EV_ENDED) { offer(game); return; }
}

// The Dock control pressed while docked: lifted, the Station is told.
export function link_lift(game, keys_elsewhere) {
  if (link.waking === 1) return 0;
  if (link.ad !== null) station_poll(link.ad, link.inn, station_wid(game.trip.seed));
  if (dock_lift(game) === 0) return 0;
  tell(0, keys_elsewhere);
  link.posted = 0;
  return 1;
}

// The crates the Station took, from the events dock_take left: the pods in them, or -1 when none left.
function crates_taken(game) {
  for (let i = 0; i < game.ev_count; i++) if (game.ev_kind[i] === EV_CRATES_TAKEN) return game.ev_b[i];
  return -1;
}

// The Station wrote (its `storage` event, or its word after a dock): what it says is read once and applied once. Returns 1 when the game
// changed. The Bay changed means dock_out says something else now, so it is written again.
export function link_read(game) {
  if (link.ad === null || station_poll(link.ad, link.inn, station_wid(game.trip.seed)) === 0) return 0;
  dock_take(game, link.inn);
  const pods = crates_taken(game);
  if (pods >= 0) game_set_msg(game, MSG_STATION_HAS, pods, 0);
  if (game.ev_count > 0) offer(game);
  return 1;
}

// The Station's word `mb-caddy` says it is docked or not. The page's seat is the game's: where the two differ the Station is told once more
// (once for each seat, so a Station that cannot dock is not asked in a loop).
export function link_reconcile(game, station_docked) {
  const want = game.dock.seated;
  world_note(game);
  if ((station_docked ? 1 : 0) === want) {
    // After a reload the Station already agrees: the word was not said in this visit, so count it as said (with the key, if there is one).
    if (want === 1 && link.posted !== 1) {
      link.posted = 1;
      if (link.key !== null) tell(1);
    }
    return;
  }
  if (link.posted === want) return;
  tell(want, 1);
  link.posted = want;
}
