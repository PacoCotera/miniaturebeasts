// What the page loads before a game starts, kept out of main.mjs: the files every game shares (one table of parts, read in order), the
// places of a seed, and the pictures made into LVGL images in the module's memory. `loaded` and `scene` are main's records
// (main-scene.mjs); this fills them. A load that fails comes back as a failure record (a code, the part's number), never as a throw.
import { tiles_load } from './store/tiles.mjs';
import { walkart_load } from './store/walkart.mjs';
import { hudart_load } from './store/hudart.mjs';
import { HUD_PIECES } from './data/hud.mjs';
import { set_build, set_add, SET_OK } from './store/set.mjs';
import { land_missing, land_of_record } from './store/land.mjs';
import { holdart_load } from './store/holdart.mjs';   // the slab and the pods
import { cassette_set } from './state/cassette.mjs';
import { cassettes_make } from './platform/cassettes.mjs';
import { piecesart_load } from './store/piecesart.mjs';   // the stones, cups, strike marks and tufts
import { light_load } from './store/light.mjs';   // the day's light tables
import { light_new } from './render/light.mjs';
import { veil_cover_load } from './render/veil.mjs';
import { daystrip_load } from './store/daystrip.mjs';
import { creatureart_load } from './store/creatureart.mjs';   // the wild creatures
import { lookart_load } from './store/lookart.mjs';   // the peek's marks and the wind's
import { mapart_load } from './store/mapart.mjs';   // the flag on the map
import {
  MAPMARK_CLEAR, MAPPIECE_SKULL_20, MAPPIECE_BEAT_20, MAPPIECE_BOLT_20, MAPPIECE_WARM_20, MAPPIECE_LANDMARK_Q_20,
  MAPPIECE_LANDMARK_FOUND_20,
} from './data/map.mjs';
import { faceart_load } from './store/faceart.mjs';   // the part-of-day pictures and the Log's sketch
import { cardart_load } from './store/cardart.mjs';   // the dusk, night and dawn cards
import { fxart_load } from './store/fxart.mjs';   // the effects' glint and icons
import { weatherart_load } from './store/weatherart.mjs';
import { probeart_load } from './store/probeart.mjs';   // the Probe screen and her page, and the menus' icons
import { WIND_DIRS } from './data/wind.mjs';
import { WIND_MARK_SIZE } from './data/look.mjs';
import {
  PACK_NAME, PACK_EXT, PACK_TILES, PACK_WALK, PACK_HUD, PACK_LOOK, PACK_FX, PACK_WEATHER, PACK_MAPMARKS, PACK_HOLD, PACK_PIECES,
  PACK_CREATURE, PACK_LIGHT,
  PACK_DAYSTRIP, PACK_FACES, PACK_CARDS, PACK_PROBE,
} from './data/pack-file.mjs';
import {
  PROBE_ICON_PROBE, PROBE_ICON_HER, PROBE_ICON_MAP, PROBE_ICON_NEXT, PROBE_ICON_RIDING, PROBE_ICON_WORLD, PROBE_ICON_WAIT,
} from './data/probe.mjs';
import { POD_SHELL_COUNT, POD_ICON, LAND_MEADOWS } from './data/hold.mjs';
import { CASSETTE_BLOCK } from './data/cassette.mjs';
import { CASSETTE_BLOCK_CODE } from './data/cassette-kinds.mjs';
import { VIEW_W, VIEW_H, COVER_CLEAR } from './data/walk.mjs';
import { MAPFILE_TILES_W, MAPFILE_TILES_H } from './data/mapfile.mjs';
import { FACE_DAY_ONE, FACE_DAY_TWO, FACE_SKETCH, FACE_CUT } from './data/day.mjs';
import { SET_LAND_DIR } from './data/sets.mjs';
import { ATLAS_W } from './data/map.mjs';
import { WORD_NOT_BAKED, WORD_NOT_HELD } from './data/save-words.mjs';
import {
  LOAD_OK, LOAD_ERR_FILE, LOAD_ERR_WHOLE, LOAD_ERR_NOT_BAKED, LOAD_FILE_PARTS, LOAD_PART_PLACES, LOAD_PARTS,
  LOAD_PART_TILE_SET, LOAD_PART_WALK_ART, LOAD_PART_HUD_ART, LOAD_PART_LOOK_ART, LOAD_PART_FX_ART,
  LOAD_PART_WEATHER_ART, LOAD_PART_MAP_ART, LOAD_PART_HOLD_ART, LOAD_PART_PIECES_ART, LOAD_PART_CREATURE_ART, LOAD_PART_LIGHT,
  LOAD_PART_DAY_STRIP, LOAD_PART_FACE_ART, LOAD_PART_CARDS, LOAD_PART_PROBE_ART,
} from './data/load.mjs';
import { platform_image, platform_view_palette, platform_fetch, platform_fetch_json, platform_page_url } from './platform/browser.mjs';
import { platform_image_indexed } from './platform/image-live.mjs';

export const BAKED = new URL('../baked/', import.meta.url).href;   // beside src/, whatever the page's own address

const YELLOW_NO = 42;   // the bolt's yellow in the walk art's palette

// The HUD: each piece of the top bar and bottom line as an image in the module's memory: { dsc, width, height
// } in the order of data/hud.mjs.
export function hud_images(module, loaded) {
  const out = [];
  const hud = loaded.hud;
  for (let i = 0; i < HUD_PIECES; i++) out.push({ dsc: platform_image(module, hud.widths[i], hud.heights[i], hud.bgra[i]),
    width: hud.widths[i], height: hud.heights[i] });
  return out;
}

// the day strip's pictures as images in the module's memory (image descriptor handles).
export function day_images(module, loaded) {
  const make = (pic) => platform_image(module, pic.width, pic.height, pic.bgra);
  return { frame: make(loaded.strip.frame), overlay: make(loaded.strip.overlay), strips: loaded.strip.strips.map(make) };
}

// The cover (ui/screen.mjs): an indexed picture the view's size in the module's memory, its palette the page's with one number
// see-through. Returns what platform_image_indexed does: { dsc, palette(), pixels() }.
export function cover_image(module, loaded) {
  const cover = platform_image_indexed(module, VIEW_W, VIEW_H);
  platform_view_palette(cover.palette(), loaded.art.palette);
  cover.palette()[COVER_CLEAR * 4 + 3] = 0;
  return cover;
}

// The top bar's corner map (render/cornermap.mjs): an indexed picture of a place at one pixel a tile in the module's memory, its palette
// the page's. Returns what platform_image_indexed does: { dsc, palette(), pixels() }.
export function corner_image(module, loaded) {
  const corner = platform_image_indexed(module, MAPFILE_TILES_W, MAPFILE_TILES_H);
  platform_view_palette(corner.palette(), loaded.art.palette);
  return corner;
}

// The part-of-day pictures at 1x and 2x, the Log's sketch and the watch view's cuts as images in the module's memory.
export function face_images(module, loaded) {
  const make = (bgra, size) => platform_image(module, size, size, bgra);
  return {
    one: loaded.faces.one.map((face) => make(face, FACE_DAY_ONE)), two: loaded.faces.two.map((face) => make(face, FACE_DAY_TWO)),
    sketch: make(loaded.faces.sketch, FACE_SKETCH), cut: loaded.faces.cut.map((cut) => make(cut, FACE_CUT)), mask: loaded.faces.mask,
  };
}

// The pod's picture (the default shell, at 1x) as an image in the module's memory for the float chip: { dsc, width, height
// }. Palette number 0 is nothing.
export function pod_image(module, loaded, scene) {
  const pic = scene.hold_art.pod_one[POD_SHELL_COUNT];
  return { dsc: palette_image(module, loaded.art.palette, pic), width: pic.width, height: pic.height };
}

// A picture of palette numbers as an image in the module's memory (0 is nothing): its image descriptor handle.
function palette_image(module, pal, pic, clear = 0) {
  const bgra = new Uint8Array(pic.width * pic.height * 4);
  for (let k = 0; k < pic.width * pic.height; k++) {
    const colour = pic.pixels[k];
    if (colour === clear) continue;
    bgra[k * 4] = pal[colour * 3 + 2];
    bgra[k * 4 + 1] = pal[colour * 3 + 1];
    bgra[k * 4 + 2] = pal[colour * 3];
    bgra[k * 4 + 3] = 255;
  }
  return platform_image(module, pic.width, pic.height, bgra);
}

// The map's 20 px pieces the card's lines stand on (ui/screen.mjs): { MAPPIECE_* code: image descriptor handle }; and the Case's pods at
// 1x for the swap question's rows, shell s at POD_ICON + s.
export function card_icons(module, loaded, scene) {
  const out = {};
  const codes = [MAPPIECE_SKULL_20, MAPPIECE_BEAT_20, MAPPIECE_BOLT_20, MAPPIECE_WARM_20,
    MAPPIECE_LANDMARK_Q_20, MAPPIECE_LANDMARK_FOUND_20];
  for (const code of codes) {
    const pic = { width: loaded.mapart.widths[code], height: loaded.mapart.heights[code], pixels: loaded.mapart.pixels[code] };
    out[code] = palette_image(module, loaded.art.palette, pic, MAPMARK_CLEAR);
  }
  for (let shell = 0; shell < POD_SHELL_COUNT; shell++) {
    out[POD_ICON + shell] = palette_image(module, loaded.art.palette, scene.hold_art.pod_one[shell]);
  }
  return out;
}

// The bottom line's conditions pictures: the bolt in yellow and cream, the fog's mark, the four wind marks (image descriptor handles)
// and the bolt's yellow as a colour number 0xRRGGBB.
export function cond_images(module, loaded, scene) {
  const pal = loaded.art.palette;
  const wind = [];
  for (let dir = 0; dir < WIND_DIRS; dir++) wind.push(platform_image(module, WIND_MARK_SIZE, WIND_MARK_SIZE, loaded.look.wind[dir]));
  const yellow = (pal[YELLOW_NO * 3] << 16) | (pal[YELLOW_NO * 3 + 1] << 8) | pal[YELLOW_NO * 3 + 2];
  return {
    bolt: palette_image(module, pal, scene.wart.bolt_yellow),
    cream: palette_image(module, pal, scene.wart.bolt_cream),
    fog: palette_image(module, pal, scene.wart.fog_mark),
    wind,
    yellow,
  };
}

// How a load ended: { code, part, err, said }. part: the part's number (data/load.mjs); err: the reader's own code when the file was
// not whole; said: the page's words for a file that did not come, or the words of what was not whole.
const LOAD_FINE = { code: LOAD_OK, part: 0, err: 0, said: '' };

export function load_failure(code, part, err, said) {
  return { code, part, err, said };
}

// The words of a failure, for the failure screen and the line under the page.
export function load_why(fail) {
  if (fail.code === LOAD_ERR_FILE) return fail.said;
  if (fail.code === LOAD_ERR_WHOLE) return fail.said + ' (code ' + fail.err + ')';
  return fail.code === LOAD_ERR_NOT_BAKED ? WORD_NOT_BAKED : WORD_NOT_HELD;
}

// Did the load stop on a file (one that did not come, or is not whole), rather than on a seed or a save this game does not hold?
export function load_stopped(fail) {
  return fail.code === LOAD_ERR_FILE || fail.code === LOAD_ERR_WHOLE;
}

// The part the failure screen names.
export function load_part_name(fail) {
  return LOAD_PARTS[fail.part].name;
}

// The parts every game shares, in the order they are read; a row's place is its part's number (data/load.mjs).
// files: the names under baked/ (the packs, fetched as bytes); parse(contents, loaded) is the reader in store/ and answers {
// err, ... }; take(made, loaded, scene) puts what it made in the records.
export const LOAD_TABLE = [];

// A pack's name under baked/ (docs/art-format.md): the art is fetched as bytes, one file a family.
function pack_file(family) {
  return 'pack/' + PACK_NAME[family] + PACK_EXT;
}

LOAD_TABLE[LOAD_PART_TILE_SET] = {
  files: [pack_file(PACK_TILES)],
  parse: (chunks) => tiles_load(chunks[0]),
  take: (made, loaded) => { loaded.set = made.set; loaded.blocked = made.set.blocked; },
};
LOAD_TABLE[LOAD_PART_WALK_ART] = {
  files: [pack_file(PACK_WALK)],
  parse: (chunks) => walkart_load(chunks[0]),
  take: (made, loaded) => { loaded.art = made.art; },
};
LOAD_TABLE[LOAD_PART_HUD_ART] = {   // the reference's top-bar and bottom-line pieces
  files: [pack_file(PACK_HUD)],
  parse: (chunks) => hudart_load(chunks[0]),
  take: (made, loaded) => { loaded.hud = made; },
};
LOAD_TABLE[LOAD_PART_LOOK_ART] = {   // the peek's marks and the wind's
  files: [pack_file(PACK_LOOK)],
  parse: (chunks) => lookart_load(chunks[0]),
  take: (made, loaded) => { loaded.look = made; },
};
LOAD_TABLE[LOAD_PART_FX_ART] = {   // the find glint and the supplies' icons
  files: [pack_file(PACK_FX)],
  parse: (chunks) => fxart_load(chunks[0]),
  take: (made, loaded, scene) => { loaded.fxart = made; scene.glint = made.glint; scene.marks = made; },
};
LOAD_TABLE[LOAD_PART_WEATHER_ART] = {   // the rain, the bolt, the fog's mark and the puffs
  files: [pack_file(PACK_WEATHER)],
  parse: (chunks) => weatherart_load(chunks[0]),
  take: (made, loaded, scene) => { scene.wart = made; loaded.mapweather.bolt = made.bolt_yellow; loaded.mapweather.rain = made.rain; },
};
LOAD_TABLE[LOAD_PART_MAP_ART] = {   // the flag on the map
  files: [pack_file(PACK_MAPMARKS)],
  parse: (chunks) => mapart_load(chunks[0]),
  take: (made, loaded) => { loaded.mapart = made; },
};
LOAD_TABLE[LOAD_PART_HOLD_ART] = {
  files: [pack_file(PACK_HOLD)],
  parse: (chunks) => holdart_load(chunks[0]),
  take: (made, loaded, scene) => { scene.hold_art = made.art; },
};
LOAD_TABLE[LOAD_PART_PIECES_ART] = {
  files: [pack_file(PACK_PIECES)],
  parse: (chunks) => piecesart_load(chunks[0]),
  take: (made, loaded, scene) => { scene.pieces_art = made.art; },
};
// The wild creatures' pictures (and the colours the palette lacked): read after the walk art, whose palette it adds to.
LOAD_TABLE[LOAD_PART_CREATURE_ART] = {
  files: [pack_file(PACK_CREATURE)],
  parse: (chunks, loaded) => creatureart_load(chunks[0], loaded.art.palette),
  take: (made, loaded) => {
    loaded.art.creature_rows = made.art.rows;
    loaded.art.creature_frames = made.art.frames;
    loaded.art.creature_minis = made.art.minis;
    loaded.art.creature_curl = made.art.curl;
    loaded.art.creature_saddled = made.art.saddled;
    loaded.art.creature_saddled_curl = made.art.saddled_curl;
    loaded.art.creature_beats = made.art.beats;
    loaded.art.creature_eat = made.art.eat;
    loaded.art.creature_untuva_eat = made.art.untuva_eat;
    loaded.art.creature_untuva_curl = made.art.untuva_curl;
    loaded.art.creature_azkon_curl = made.art.azkon_curl;
    loaded.art.creature_tuikis_eat = made.art.tuikis_eat;
    loaded.art.creature_tuikis_curl = made.art.tuikis_curl;
    loaded.art.creature_tuikis_drink = made.art.tuikis_drink;
    loaded.art.creature_azkon_eat = made.art.azkon_eat;
    loaded.art.creature_rupar_eat = made.art.rupar_eat;
    loaded.art.creature_rupar_curl = made.art.rupar_curl;
    loaded.art.creature_peplos_bob = made.art.peplos_bob;
    loaded.art.creature_peplos_settled = made.art.peplos_settled;
    loaded.art.creature_peplos_curl = made.art.peplos_curl;
    loaded.art.creature_peplos_drink = made.art.peplos_drink;
    loaded.art.creature_peplos_shadow = made.art.peplos_shadow;
    loaded.art.creature_wickle_curl = made.art.wickle_curl;
    loaded.art.creature_wickle_drink = made.art.wickle_drink;
    loaded.art.creature_wickle_gaze = made.art.wickle_gaze;
    loaded.art.creature_tuliko_eat = made.art.tuliko_eat;
    loaded.art.creature_tuliko_hop = made.art.tuliko_hop;
    loaded.art.creature_tuliko_air = made.art.tuliko_air;
    loaded.art.creature_tuliko_curl = made.art.tuliko_curl;
    loaded.art.creature_alert = made.art.alert;
    loaded.art.creature_shake = made.art.shake;
    loaded.art.creature_flee = made.art.flee;
    loaded.art.creature_tuikis_flee = made.art.tuikis_flee;
    loaded.art.creature_untuva_flinch = made.art.untuva_flinch;
    loaded.art.creature_azkon_planted = made.art.azkon_planted;
    loaded.art.creature_rupar_ground = made.art.rupar_ground;
    loaded.art.creature_rupar_dig = made.art.rupar_dig;
    loaded.art.creature_tuikis_dig = made.art.tuikis_dig;
    loaded.art.creature_rupar_slat = made.art.rupar_slat;
    loaded.art.creature_ember_idle = made.art.ember_idle;
    loaded.art.creature_ember_curl = made.art.ember_curl;
    loaded.art.loika_top = made.art.loika_top;
    loaded.art.creature_dusk = made.art.dusk;
    loaded.art.creature_night = made.art.night;
  },
};
// The module keeps the veil's cover table (render/veil.mjs): the light's pack holds it beside the tables, and only
// the tables go in the records.
LOAD_TABLE[LOAD_PART_LIGHT] = {
  files: [pack_file(PACK_LIGHT)],
  parse: (chunks) => {
    const made = light_load(chunks[0]);
    if (made.err === LOAD_OK) made.err = veil_cover_load(made.veil_cover);
    return made;
  },
  take: (made, loaded, scene) => { scene.light = light_new(made.tables); loaded.mapweather.storm = made.tables.storm; },
};
LOAD_TABLE[LOAD_PART_DAY_STRIP] = {
  files: [pack_file(PACK_DAYSTRIP)],
  parse: (chunks) => daystrip_load(chunks[0]),
  take: (made, loaded) => { loaded.strip = made; },
};
LOAD_TABLE[LOAD_PART_FACE_ART] = {   // the Log's and the Case's faces
  files: [pack_file(PACK_FACES)],
  parse: (chunks) => faceart_load(chunks[0]),
  take: (made, loaded) => { loaded.faces = made; },
};
LOAD_TABLE[LOAD_PART_CARDS] = {
  files: [pack_file(PACK_CARDS)],
  parse: (chunks) => cardart_load(chunks[0]),
  take: (made, loaded) => { loaded.cards = made; },
};
LOAD_TABLE[LOAD_PART_PROBE_ART] = {   // the menus' icons join the hold's art, where the menu reads them
  files: [pack_file(PACK_PROBE)],
  parse: (chunks) => probeart_load(chunks[0]),
  take: (made, loaded, scene) => {
    loaded.probe = made;
    scene.hold_art.icon_probe = made.icon[PROBE_ICON_PROBE];
    scene.hold_art.icon_her = made.icon[PROBE_ICON_HER];
    scene.hold_art.icon_map = made.icon[PROBE_ICON_MAP];
    scene.hold_art.icon_next = made.icon[PROBE_ICON_NEXT];
    scene.hold_art.icon_riding = made.icon[PROBE_ICON_RIDING];
    scene.hold_art.icon_world = made.icon[PROBE_ICON_WORLD];
    scene.hold_art.icon_wait = made.icon[PROBE_ICON_WAIT];
  },
};

async function files_read(names) {
  const out = [];
  for (const name of names) out.push(await platform_fetch(BAKED + name));
  return out;
}

// The page's own build, as the failure screens tell it: { short } from the build.json beside the page, null where there is none
// (a page served from the tree).
export async function build_read() {
  try {
    return { short: String((await platform_fetch_json(platform_page_url('build.json'))).commit).slice(0, 7) };
  } catch { return null; }
}

// What every game shares, part by part: the tile set, the art, the light. The places of a seed are loaded when a game starts
// (set_fetch). prog = { done }: how many parts are read (the wait's pips). Stops at the first part that fails and says which. The
// page's fetch throws when a file does not come (platform/browser.mjs): that is the one throw caught here.
export async function load_files(loaded, scene, prog) {
  for (let part = 0; part < LOAD_FILE_PARTS; part++) {
    const row = LOAD_TABLE[part];
    let contents = null;
    try { contents = await files_read(row.files); } catch (error) { return load_failure(LOAD_ERR_FILE, part, 0, error.message); }
    const made = row.parse(contents, loaded);
    if (made.err !== LOAD_OK) return load_failure(LOAD_ERR_WHOLE, part, made.err, LOAD_PARTS[part].whole);
    if (row.take !== undefined) row.take(made, loaded, scene);
    prog.done += 1;
  }
  return LOAD_FINE;
}

// The land of a seed with no place in it yet: its realm and its manifest (which cell has which place, who lives there), as the rules
// read them: { fail, set }, the set { err, world, places, has, dir } from store/set.mjs (null when the load failed). `has[cell]` is 1
// where the manifest has a place, 0 for a cell the reference makes none of. The places come with land_fetch, as they are wanted.
// A land other than the Meadows (`slot`, its place in the realm's atlas) is fetched from its own folder in the seed's:
// lands/<across>-<down>/.
export async function set_fetch(loaded, seed, slot = LAND_MEADOWS) {
  const own = slot === LAND_MEADOWS ? '' : 'lands/' + (slot % ATLAS_W) + '-' + ((slot / ATLAS_W) | 0) + '/';
  const dir = BAKED + SET_LAND_DIR + seed + '/' + own;
  let got = null;
  try {
    got = await Promise.all([
      platform_fetch(dir + 'realm.bin'), platform_fetch(dir + 'manifest.bin'), platform_fetch(dir + 'stones.bin'),
      platform_fetch(dir + 'roam.bin'), platform_fetch(dir + 'map.bin'),
    ]);
  } catch (error) { return { fail: load_failure(LOAD_ERR_FILE, LOAD_PART_PLACES, 0, error.message), set: null }; }
  const [realm, creatures, stones, roam, map] = got;
  const set = set_build({ realm, creatures, stones, roam, map, places: [], blocked: loaded.blocked, tiles: loaded.set });
  if (set.err !== SET_OK) return { fail: load_failure(LOAD_ERR_NOT_BAKED, LOAD_PART_PLACES, set.err, ''), set: null };
  set.dir = dir;
  set.world.slot = slot;
  return { fail: LOAD_FINE, set };
}

// The Meadows' set and the set of the land `record` stands in (the same set when that is the Meadows): { fail, home, own }.
export async function sets_fetch(loaded, seed, record) {
  const home = await set_fetch(loaded, seed);
  const slot = record.land_slot[record.land_now];
  const own = slot === LAND_MEADOWS || home.fail.code !== LOAD_OK ? home : await set_fetch(loaded, seed, slot);
  return { fail: own.fail, home: home.set, own: own.set };
}

// The places a game opened from `record` stands on (a new game's record names none): every place the record names, and the places a
// first start offers. Returns how the load ended.
export async function land_first(set, record) {
  const realm = set.world.realm;
  const cells = land_of_record(record, set.has);
  for (let i = 0; i < realm.start_n; i++) if (set.has[realm.start_cell[i]] === 1) cells.push(realm.start_cell[i]);
  return land_fetch(set, cells);
}

// The places of `cells` the set does not hold, fetched and added (the page keeps them for the session). Returns how the load ended: a
// file that does not come, or is not whole, is a failure the screen names.
export async function land_fetch(set, cells) {
  const want = land_missing(set.world, cells);
  let places = null;
  try {
    places = await Promise.all(want.map((cell) => platform_fetch(set.dir + 'places/' + cell + '.bin')));
  } catch (error) { return load_failure(LOAD_ERR_FILE, LOAD_PART_PLACES, 0, error.message); }
  for (let i = 0; i < places.length; i++) {
    const err = set_add(set, places[i]);
    if (err !== SET_OK) return load_failure(LOAD_ERR_WHOLE, LOAD_PART_PLACES, err, 'the place ' + want[i] + ' is not whole');
  }
  return LOAD_FINE;
}

// The realm's cassettes (platform/cassettes.mjs: the Station's sets, made from the seed alone) handed to the game that is opened; a build
// with no Station beside it hands in none.
export async function cassettes_open(game, seed) {
  cassette_set(game.cassette, await cassettes_read(seed));
}

// The same cassettes, read ahead of a game that is made later. The last seed's are kept (they do not change while he walks, and a land
// crossing carries them over); another seed drops them, and a make that gave none is not kept.
let cassettes_kept = null;
export async function cassettes_read(seed) {
  if (cassettes_kept !== null && cassettes_kept.seed === seed) return cassettes_kept.rows;
  const rows = (await cassettes_make(seed, CASSETTE_BLOCK_CODE)).map((row) => ({ ...row, no: row.block * CASSETTE_BLOCK + row.place }));
  cassettes_kept = rows.length === 0 ? null : { seed, rows };
  return rows;
}
