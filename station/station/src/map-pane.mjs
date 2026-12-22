// The Station's map pane: the Companion's own map, drawn bigger for the map room, by the device that owns the room. The dock carries the
// Companion's save into the shared file as its own codec text (`doc.save`); this module decodes it with the Companion's codec and restore,
// applies this dock's plan (his marks and target, set at home on the Station: platform/station-old-plan.mjs) to the working copy, loads the
// land's files through the Companion's store/ readers, and calls the one map drawer (render/mappane.mjs). The copy is never written back:
// the Companion takes the plan at lift. The Station keeps no second idea of what is known.
// Files are read through `read(name)`, a function from a path under baked/ to the file's bytes (a Promise): a page fetches, the Pi reads
// the disk. The Station's tree imports named files of src/ and src/ never imports the Station (docs/architecture.md).
import { codec_read } from '../../../src/store/save/codec.mjs';
import { restore_load } from '../../../src/state/restore.mjs';
import { game_new, game_set_out } from '../../../src/state/game.mjs';
import { PHASE_PLACE, PHASE_MAP } from '../../../src/data/expedition.mjs';
import { TIER_RANGE } from '../../../src/data/fit.mjs';
import { station_in_read } from '../../../src/platform/station-old-in.mjs';
import { dock_in_new } from '../../../src/state/dock.mjs';
import { dock_plan_take } from '../../../src/rules/dock.mjs';
import { tiles_load } from '../../../src/store/tiles.mjs';
import { walkart_load } from '../../../src/store/walkart.mjs';
import { creatureart_load } from '../../../src/store/creatureart.mjs';
import { mapart_load } from '../../../src/store/mapart.mjs';
import { mapfile_place } from '../../../src/store/mapfile.mjs';
import { set_build, set_add, SET_OK } from '../../../src/store/set.mjs';
import { land_missing, land_of_record } from '../../../src/store/land.mjs';
import { mapweather_new } from '../../../src/render/mapweather.mjs';
import { known_place_seen } from '../../../src/state/map-known.mjs';
import { target_place } from '../../../src/state/map-target.mjs';
import { MAP_CELLS } from '../../../src/data/expedition.mjs';
import { map_card_lines, place_name, place_title } from '../../../src/ui/map-card.mjs';
import { own_marks_new, own_marks_put, own_marks_clear } from '../../../src/state/own-marks.mjs';
import { MAPMARK_CLEAR, ATLAS_W } from '../../../src/data/map.mjs';
import { LAND_MEADOWS } from '../../../src/data/hold.mjs';
import {
  mappane_new, mappane_draw, mappane_seen_new, mappane_seen_take, mappane_trip, markrow_draw, MAPPANE_W, MAPPANE_H, MAPPANE_LEVEL,
  MAPPANE_LEVEL_WHOLE, MARKROW_W, MARKROW_H,
} from '../../../src/render/mappane.mjs';
import { window_around } from './map-room.mjs';
import { PACK_NAME, PACK_EXT, PACK_TILES, PACK_WALK, PACK_CREATURE, PACK_MAPMARKS } from '../../../src/data/pack-file.mjs';
import { SET_LAND_DIR } from '../../../src/data/sets.mjs';
import { SAVE_OK } from '../../../src/data/save-limits.mjs';

const BAKED = new URL('../../../baked/', import.meta.url).href;
const SEEN_BYTES = 40960;   // mappane_seen_new's record: 10,240 numbers of four bytes

export const bakedPack = (family) => 'pack/' + PACK_NAME[family] + PACK_EXT;

// The bytes of a file under baked/ as a page fetches them; a refused request throws.
export async function baked_fetch(name) {
  const answer = await fetch(BAKED + name);
  if (!answer.ok) throw new Error('could not load ' + name + ' (' + answer.status + ')');
  return new Uint8Array(await answer.arrayBuffer());
}

// The files shared by every land, read once and kept (a failed read is tried again at the next ask).
let shared = null;
export function map_pane_open(read = baked_fetch) {
  if (shared === null) shared = map_pane_files(read).catch((error) => { shared = null; throw error; });
  return shared;
}

// What every land shares, read once: the tile set, the walk art (its palette is the pane's), the creature art and the map's pieces, as
// the page's `loaded` holds them. `lands` keeps each seed's places as they are read; `read` is how a file is got.
export async function map_pane_files(read) {
  const families = [PACK_TILES, PACK_WALK, PACK_CREATURE, PACK_MAPMARKS];
  const [tiles, walk, creature, mapmarks] = await Promise.all(families.map((family) => read(bakedPack(family))));
  const set = tiles_load(tiles);
  const art = walkart_load(walk);
  const wild = creatureart_load(creature, art.art.palette);
  const mapart = mapart_load(mapmarks);
  for (const made of [set, art, wild, mapart]) {
    if (made.err !== 0) throw new Error('a file of the map is not whole (code ' + made.err + ')');
  }
  art.art.creature_rows = wild.art.rows;
  art.art.creature_minis = wild.art.minis;
  return {
    loaded: {
      set: set.set, blocked: set.set.blocked, art: art.art, mapart, mapweather: mapweather_new(),
      realm: null, map: null, map_place: mapfile_place,
    },
    lands: new Map(), read,
  };
}

// The land the record is in (the Meadows, or the land at atlas slot rec.land_slot[rec.land_now], whose files are in lands/<across>-<down>/ of
// the seed's folder) with the places the record names: its realm, manifest, stones, roam and map, then each place the record has been to
// that is not in yet. Read once for a land; a later save of it adds only the places it names that are new.
async function land_get(files, rec) {
  const slot = rec.land_slot[rec.land_now];
  const key = rec.seed + '/' + slot;
  let land = files.lands.get(key);
  if (land === undefined) {
    const own = slot === LAND_MEADOWS ? '' : 'lands/' + (slot % ATLAS_W) + '-' + ((slot / ATLAS_W) | 0) + '/';
    const dir = SET_LAND_DIR + rec.seed + '/' + own;
    const [realm, creatures, stones, roam, map] = await Promise.all(
      ['realm.bin', 'manifest.bin', 'stones.bin', 'roam.bin', 'map.bin'].map((name) => files.read(dir + name)),
    );
    land = set_build({ realm, creatures, stones, roam, map, places: [], blocked: files.loaded.blocked, tiles: files.loaded.set });
    if (land.err !== SET_OK) throw new Error('the land of seed ' + rec.seed + ' is not whole (code ' + land.err + ')');
    land.dir = dir;
    land.world.slot = slot;
    files.lands.set(key, land);
  }
  const want = land_missing(land.world, land_of_record(rec, land.has));
  const places = await Promise.all(want.map((cell) => files.read(land.dir + 'places/' + cell + '.bin')));
  for (let i = 0; i < places.length; i++) {
    if (set_add(land, places[i]) !== SET_OK) throw new Error('the place ' + want[i] + ' of seed ' + rec.seed + ' is not whole');
  }
  return land;
}

// The places the way to the target crosses: every place he has seen (lifted a tile of, or been in) and the target's own. The record names
// only the places he has been in, but the Companion holds every place it has peeked at (src/store/land.mjs land_need), and the way
// (state/map-way.mjs) crosses only places whose levels are held, so the pane reads these too or it finds no way where the Companion does.
async function land_way_add(files, land, game) {
  const target = target_place(game);
  const cells = [];
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    if (land.has[cell] === 1 && (cell === target || known_place_seen(game, cell) === 1)) cells.push(cell);
  }
  const want = land_missing(land.world, cells);
  const places = await Promise.all(want.map((cell) => files.read(land.dir + 'places/' + cell + '.bin')));
  for (let i = 0; i < places.length; i++) {
    if (set_add(land, places[i]) !== SET_OK) throw new Error('the place ' + want[i] + ' of the land is not whole');
  }
}

// The game of the docked save, as the Companion opens it, with this dock's plan on it: `doc` is the shared file's parsed document (the
// save in `doc.save`, the Station's part with its plan). Returns { game, land } or throws when the save does not read.
export async function map_pane_game(files, doc) {
  const decoded = codec_read(doc.save);
  if (decoded.err !== SAVE_OK) throw new Error('the docked save does not read (code ' + decoded.err + ')');
  const land = await land_get(files, decoded.record);
  const game = game_new();
  if (restore_load(decoded.record, game, land.world) !== SAVE_OK) throw new Error('the docked save does not stand on its land');
  const inn = dock_in_new();
  if (station_in_read(doc, doc.companionId, inn) === 1) dock_plan_take(game, inn);
  // with the trip ended the game has no start and no reach; the pane stands as the reach view does at the last set-out (its flag, the
  // Probe's reach, the place he stands in), so the card prices the way to the target from there. A trip still open (docked in the
  // middle of it) keeps its own place: the walk goes on from where he stands.
  if (game.phase !== PHASE_PLACE && game.phase !== PHASE_MAP && game.last_start >= 0) {
    game_set_out(game, game.last_start, TIER_RANGE[game.dock.tier]);
    game.cell = game.last_start;
  }
  await land_way_add(files, land, game);
  return { game, land };
}

// The record of what the docked save shows, to keep at lift (mappane_seen_take's), as { text, exp }: the land as it stands before the trip
// that follows, tagged with that trip's number (the game's exp_n). `doc` is the shared file's document as it stands at the lift: the save
// the Companion docked with (the plan is not land seen). Returns null when the record already kept is this trip's (a dock in the middle of
// a trip leaves the land as it was before the trip, so the trip's new land stays outlined at every dock of it) and in the first trip,
// whose land before it is none (map_pane_before).
export async function map_pane_keep(files, doc) {
  const { game } = await map_pane_game(files, doc);
  if (game.exp_n === 1 || (map_pane_seen_read(doc.st.mapSeen) !== null && doc.st.mapSeenExp === game.exp_n)) return null;
  const seen = mappane_seen_new();
  mappane_seen_take(game, seen);
  const bytes = new Uint8Array(seen.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { text: btoa(text), exp: game.exp_n };
}

// The record kept at an earlier lift, from its text, or null when there is none or it is not a record.
export function map_pane_seen_read(text) {
  if (typeof text !== 'string') return null;
  let raw = '';
  try { raw = atob(text); } catch { return null; }
  if (raw.length !== SEEN_BYTES) return null;
  const seen = mappane_seen_new();
  const bytes = new Uint8Array(seen.buffer);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return seen;
}

// The land seen before this trip, to tell the trip's new land by: the record kept at the lift, else (no lift of the Companion has
// been made: its first trip, docked in the middle or at the end) none of it. A later trip with no record has nothing to tell by: null.
export function map_pane_before(doc, game) {
  const kept = map_pane_seen_read(doc.st.mapSeen);
  return kept !== null || game.exp_n > 2 ? kept : mappane_seen_new();
}

// What the face's table takes of a picture: its size and rgba() (RGBA bytes, straight alpha), as pixels.mjs's PB offers.
class PanePicture {
  constructor(rgba, ms, width = MAPPANE_W, height = MAPPANE_H) {
    this.w = width;
    this.h = height;
    this.bytes = rgba;
    this.ms = ms;
  }
  rgba() { return this.bytes; }
}

// The files the Companion's drawers read, with the land of the docked save's seed.
function map_pane_loaded(files, made) {
  return { ...files.loaded, realm: made.land.world.realm, map: made.land.map };
}

// The Companion's own card of the place at realm cell `cell`: up to `most` lines, the place's first.
export function map_pane_card(files, made, cell, most) {
  const lines = [];
  map_card_lines(map_pane_loaded(files, made), made.game, cell, lines, most);
  return lines;
}

// The name the card heads a place with, '' where the place is not known (map-card.mjs place_title).
export function map_pane_title(files, made, cell) {
  return place_title(map_pane_loaded(files, made), made.game, cell);
}

// The place's name as the card says it, for any place of the land.
export function map_pane_place(files, made, cell) {
  return place_name(map_pane_loaded(files, made), made.game, cell);
}

// His marks as they stand at home, a list of its own to put a new one into (platform/station-old-plan.mjs station_plan_mark): this
// dock's plan when it holds marks, else the marks of the docked save. Read from the document, not from the picture's copy, which can
// be a press behind the plan.
export function map_pane_marks(made, doc) {
  const marks = own_marks_new();
  const base = made.game.own_marks;
  for (let i = 0; i < base.count; i++) own_marks_put(marks, base.cell[i], base.tile_x[i], base.tile_y[i], base.shape[i]);
  const inn = dock_in_new();
  if (station_in_read(doc, doc.companionId, inn) === 1 && inn.plan_marks) {
    own_marks_clear(marks);
    for (let i = 0; i < inn.plan_marks_n; i++) {
      own_marks_put(marks, inn.plan_marks_cell[i], inn.plan_marks_x[i], inn.plan_marks_y[i], inn.plan_marks_shape[i]);
    }
  }
  return marks;
}

// What the trip counts: { walked, fresh } as mappane_trip's, against the record kept at the lift (-1 fresh: none kept).
export function map_pane_trip(made, doc) {
  return mappane_trip(made.game, map_pane_before(doc, made.game));
}

// The place the way to the target is counted from, as the Companion counts it after the lift: the place he stands in.
// -1 before any set-out.
export function map_pane_from(game) {
  return game.last_start >= 0 ? game.cell : -1;
}

// The pane's picture as RGBA, from what map_pane_game made: `room` is mappane_draw's ({ level, col, row, cursor, from, before }). Returns
// a PanePicture: the palette numbers made into colours, and the draw's own time.
export function map_pane_picture(files, made, room) {
  const start = performance.now();
  const loaded = map_pane_loaded(files, made);
  const pane = mappane_new();
  mappane_draw(pane, loaded, made.game, room);
  const palette = loaded.art.palette;
  const rgba = new Uint8ClampedArray(MAPPANE_W * MAPPANE_H * 4);
  for (let i = 0; i < pane.pixels.length; i++) {
    const colour = pane.pixels[i] * 3;
    rgba[i * 4] = palette[colour];
    rgba[i * 4 + 1] = palette[colour + 1];
    rgba[i * 4 + 2] = palette[colour + 2];
    rgba[i * 4 + 3] = 255;
  }
  return new PanePicture(rgba, performance.now() - start);
}

// The row of the four shapes, as a picture the face cuts its cards from: RGBA with the clear pixels clear.
export function map_pane_markrow_picture(files) {
  const start = performance.now();
  const palette = files.loaded.art.palette;
  const numbers = markrow_draw(files.loaded.mapart);
  const rgba = new Uint8ClampedArray(numbers.length * 4);
  for (let i = 0; i < numbers.length; i++) {
    if (numbers[i] === MAPMARK_CLEAR) continue;
    rgba.set([palette[numbers[i] * 3], palette[numbers[i] * 3 + 1], palette[numbers[i] * 3 + 2], 255], i * 4);
  }
  return new PanePicture(rgba, performance.now() - start, MARKROW_W, MARKROW_H);
}

// The request for the row's picture: one for every land, made once by the face when it first needs its pixels.
export function map_pane_markrow(files) {
  return { kind: 'markrow', id: 'mappane-markrow', size: [MARKROW_W, MARKROW_H], input: { files } };
}

// The id of a picture of the pane: the digest of what it draws, as the lineage picture's is, so a new cursor, window, plan or dock is a new
// picture and the same ask is the same one.
function map_pane_id(doc, room) {
  const text = JSON.stringify([room.level, room.col, room.row, room.cursor, room.from, doc.st.dockN, doc.st.plan]);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return 'mappane-' + room.level + '-' + hash.toString(16).padStart(8, '0');
}

// The request for the pane's picture (pictures.mjs registers it by its id, and drops the one before): the docked save decoded with this
// dock's plan on it, and the window `room` ({ level, col, row, cursor }) looks through; a window with no place (col -1) opens round the
// last set-out. The way starts at the last set-out, and the land new since the Companion left is outlined against the record kept at the
// lift (st.mapSeen; none: the first trip's land is all new, a later trip's has no outline).
// The save is read off the open path: this is asked when the room opens, and the picture is drawn when the face first asks for its pixels.
export async function map_pane_request(files, doc, room) {
  const made = await map_pane_game(files, doc);
  const window = room.col < 0 ? window_around(made.game.last_start) : room;
  const full = { ...room, col: window.col, row: window.row, from: map_pane_from(made.game), before: map_pane_before(doc, made.game) };
  return { kind: 'mappane', id: map_pane_id(doc, full), size: [MAPPANE_W, MAPPANE_H], input: { files, made, room: full, doc } };
}

// What the room asks of the pane now: `ui` is the room's state (ui.map: cursor, whole, col, row, and asked and pane, which this keeps),
// `doc` the shared file's document. A change of what is asked starts a new request; the picture stays the last one made until it comes.
// Returns that request, or null before the first one. A failure is told once and the room stays without its picture.
export function map_pane_now(ui, doc) {
  const room = { level: ui.whole ? MAPPANE_LEVEL_WHOLE : MAPPANE_LEVEL, col: ui.col, row: ui.row, cursor: ui.cursor };
  const asked = JSON.stringify([room, doc.st.dockN, doc.st.plan]);
  if (ui.asked === asked) return ui.pane;
  ui.asked = asked;
  map_pane_open().then((files) => map_pane_request(files, doc, room)).then((pane) => {
    if (ui.asked !== asked) return;
    ui.pane = pane;
    ui.col = pane.input.room.col;   // the window opened round the last set-out: the room keeps it
    ui.row = pane.input.room.row;
    ui.asked = JSON.stringify([{ ...room, col: ui.col, row: ui.row }, doc.st.dockN, doc.st.plan]);
  }).catch((error) => console.warn("the map room's pane was not drawn: " + error.message));
  return ui.pane;
}
