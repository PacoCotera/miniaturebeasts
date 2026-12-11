// economy-flows-1: the dock between the Companion and the Station, on the real files: the Companion's dock rules and adapter write the shared
// save, the Station's own state rules (station/station/src/state.mjs) work on it, the adapter reads the Station's part back and the dock
// rules take what the Station says. An in-memory store stands where the browser's storage stands. Time is simulated: `now` is passed in.
import { readFileSync, readdirSync } from 'node:fs';
import * as S from '../../../station/station/src/state.mjs';
import { setFrames } from '../../../station/station/src/genome.mjs';
import { dock_out_new, dock_in_new } from '../../../src/state/dock.mjs';
import { dock_seat, dock_lift, dock_offer, dock_take } from '../../../src/rules/dock.mjs';
import { station_open, station_offer, station_poll, OLD_WROTE } from '../../../src/platform/station-old.mjs';

const FRAMES = new URL('../../../station/species/frames/language/', import.meta.url).pathname;
let framed = false;
export function frames_once() {
  if (framed) return;
  setFrames(readdirSync(FRAMES).filter((f) => f.startsWith('species-')).map((f) => JSON.parse(readFileSync(FRAMES + f, 'utf8'))));
  framed = true;
}

export const SETTINGS = S.DEFAULT_SETTINGS;

export function link_new(seedrand) {
  frames_once();
  const mem = new Map();
  const store = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, v); } };
  const clock = { now: 0 };
  const ad = station_open(store, 'mbrw-', () => clock.now, seedrand);
  return { mem, store, ad, clock, out: dock_out_new(), inn: dock_in_new(), doc: null };
}

function doc_read(link) {
  link.doc = JSON.parse(link.store.getItem(link.ad.keys.save(link.ad.id)));
  return link.doc;
}
export function doc_write(link) {
  link.store.setItem(link.ad.keys.save(link.ad.id), JSON.stringify(link.doc));
}

// The Companion is seated at the Station: the crates it carries are offered, the Station docks and opens the Bay.
// Returns { doc, st, opened } for the home bot.
export function dock_in(link, g, now) {
  link.clock.now = now;
  dock_seat(g);
  dock_offer(g, link.out);
  const wrote = station_offer(link.ad, link.out, '');
  if (wrote !== OLD_WROTE) throw new Error('the adapter did not write: ' + wrote);
  const doc = doc_read(link);
  if (!doc.st) { doc.st = S.freshSt(doc.wid, doc.turn, now); }
  S.normalize(doc.st, now);
  const st = doc.st;
  const before = { e: st.e, d: st.d, s: st.s };
  const docked = S.dockKey(st, doc, SETTINGS, now);
  const opened = S.openBay(st, doc, SETTINGS, now);
  link.last = { before, docked, opened };
  return { doc, st, docked, opened, before };
}

// The Companion is lifted: the Station's part is stored, read back by the adapter and taken by the dock rules.
export function lift_out(link, g, now) {
  link.clock.now = now;
  const doc = link.doc, st = doc.st;
  if (S.docked(st)) S.dockKey(st, doc, SETTINGS, now);
  doc_write(link);
  if (station_poll(link.ad, link.inn) === 1) dock_take(g, link.inn);
  dock_lift(g);
}
