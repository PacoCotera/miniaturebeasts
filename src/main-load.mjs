// What the page loads before a game starts, kept out of main.mjs: the files every game shares (the tile set, the art, the light, the day strip), the places of a seed, and the pictures made into LVGL images in the
// module's memory. `loaded` and `scene` are main's records; this fills them.
import { baked_walk_load, baked_tiles_load, BAKED_OK } from './store/baked.mjs';
import { walkart_load, WALKART_OK } from './store/walkart.mjs';
import { hudart_load, HUDART_OK } from './store/hudart.mjs';
import { HUD_PIECES } from './data/hud.mjs';
import { set_build, set_add, SET_OK } from './store/set.mjs';
import { land_missing, land_of_record } from './store/land.mjs';
import { holdart_load, HOLDART_OK } from './store/holdart.mjs';   // the slab and the pods
import { piecesart_load, PIECESART_OK } from './store/piecesart.mjs';   // the stones, cups, strike marks and tufts
import { light_load, LIGHT_OK } from './store/light.mjs';   // the day's light tables
import { light_new } from './render/light.mjs';
import { veil_cover_load, VEIL_OK } from './render/veil.mjs';
import { daystrip_load, DAYSTRIP_OK } from './store/daystrip.mjs';
import { creatureart_load, CREATUREART_OK } from './store/creatureart.mjs';   // the wild Loikas
import { lookart_load, LOOKART_OK } from './store/lookart.mjs';   // the peek's marks and the wind's
import { mapart_load, MAPART_OK } from './store/mapart.mjs';   // the flag on the map
import { WIND_DIRS } from './data/wind.mjs';
import { WIND_MARK_SIZE } from './data/look.mjs';

const YELLOW_NO = 42;   // the bolt's yellow in the walk art's palette
import { faceart_load, FACEART_OK } from './store/faceart.mjs';   // the part-of-day pictures and the Log's sketch
import { cardart_load, CARDART_OK } from './store/cardart.mjs';   // the dusk, night and dawn cards
import { CARD_NAMES } from './data/cards.mjs';
import { fxart_load, FXART_OK } from './store/fxart.mjs';   // the effects' glint and icons
import { weatherart_load, WEATHERART_OK } from './store/weatherart.mjs';
import { POD_SHELL_COUNT } from './data/hold.mjs';
import { SET_SEEDS, SET_LAND_DIR } from './data/sets.mjs';
import { MAP_CELLS } from './data/expedition.mjs';
import { platform_image, platform_fetch, platform_fetch_json, platform_page_url } from './platform/browser.mjs';

export const BAKED = new URL('../baked/', import.meta.url).href;   // beside src/, whatever the page's own address

// polish 1: each piece of the top bar and bottom line as an image in the module's memory: { dsc, w, h } in the order of data/hud.mjs.
export function hud_images(module, loaded) {
  const out = [];
  const hud = loaded.hud;
  for (let i = 0; i < HUD_PIECES; i++) out.push({ dsc: platform_image(module, hud.w[i], hud.h[i], hud.bgra[i]), w: hud.w[i], h: hud.h[i] });
  return out;
}

// the day strip's pictures as images in the module's memory (image descriptor handles).
export function day_images(module, loaded) {
  const make = (p) => platform_image(module, p.w, p.h, p.bgra);
  return { frame: make(loaded.strip.frame), overlay: make(loaded.strip.overlay), strips: loaded.strip.strips.map(make) };
}

// The part-of-day pictures at 1x and 2x and the Log's sketch as images in the module's memory (image descriptor handles).
export function face_images(module, loaded) {
  const make = (bgra, size) => platform_image(module, size, size, bgra);
  return { one: loaded.faces.one.map((b) => make(b, 14)), two: loaded.faces.two.map((b) => make(b, 28)), sketch: make(loaded.faces.sketch, 48) };
}

// The pod's picture (the default shell, at 1x) as an image in the module's memory for the float chip: { dsc, w, h }. Palette number 0 is nothing.
export function pod_image(module, loaded, scene) {
  const pic = scene.hold_art.pod_one[POD_SHELL_COUNT];
  return { dsc: palette_image(module, loaded.art.palette, pic), w: pic.w, h: pic.h };
}

// A picture of palette numbers as an image in the module's memory (0 is nothing): its image descriptor handle.
function palette_image(module, pal, pic) {
  const bgra = new Uint8Array(pic.w * pic.h * 4);
  for (let k = 0; k < pic.w * pic.h; k++) {
    const c = pic.pixels[k];
    if (c === 0) continue;
    bgra[k * 4] = pal[c * 3 + 2];
    bgra[k * 4 + 1] = pal[c * 3 + 1];
    bgra[k * 4 + 2] = pal[c * 3];
    bgra[k * 4 + 3] = 255;
  }
  return platform_image(module, pic.w, pic.h, bgra);
}

// The bottom line's conditions pictures: the bolt in yellow and cream, the fog's mark, the four wind marks (image descriptor handles) and the bolt's yellow as a colour number 0xRRGGBB.
export function cond_images(module, loaded, scene) {
  const pal = loaded.art.palette;
  const wind = [];
  for (let d = 0; d < WIND_DIRS; d++) wind.push(platform_image(module, WIND_MARK_SIZE, WIND_MARK_SIZE, loaded.look.wind[d]));
  const yellow = (pal[YELLOW_NO * 3] << 16) | (pal[YELLOW_NO * 3 + 1] << 8) | pal[YELLOW_NO * 3 + 2];
  return {
    bolt: palette_image(module, pal, scene.wart.bolt_yellow),
    cream: palette_image(module, pal, scene.wart.bolt_cream),
    fog: palette_image(module, pal, scene.wart.fog_mark),
    wind,
    yellow,
  };
}

function check(err, what) {
  if (err !== BAKED_OK) throw new Error(what + ' is not whole (code ' + err + ')');
}

// The wait's measure: the parts load_files takes one after another and the places of the seed after them. prog = { part, done }: the part being read (the failure screen names it) and how many are read.
export const LOAD_STEPS = 11;
function at(prog, part) {
  if (prog.part !== '') prog.done += 1;
  prog.part = part;
}

// The page's own build, as the failure screens tell it: { short } from the build.json beside the page, null where there is none (a page served from the tree).
export async function build_read() {
  try { return { short: String((await platform_fetch_json(platform_page_url('build.json'))).commit).slice(0, 7) }; } catch (e) { return null; }
}

// What every game shares: the tile set, the art, the light. The places of a seed are loaded when a game starts (set_fetch).
export async function load_files(loaded, scene, prog) {
  at(prog, 'walk table');
  const walk = baked_walk_load(await platform_fetch_json(BAKED + 'walk.json'));
  check(walk.err, 'the walk table');
  loaded.blocked = walk.blocked;
  at(prog, 'tile set');
  const tiles = baked_tiles_load(await platform_fetch_json(BAKED + 'tiles/ninja-test.json'),
    await platform_fetch(BAKED + 'tiles/ninja-test.atlas48.bin'), await platform_fetch(BAKED + 'tiles/ninja-test.sprites48.bin'));
  check(tiles.err, 'the tile set');
  at(prog, 'walk art');
  const art = walkart_load(await platform_fetch_json(BAKED + 'walk-art.json'));
  if (art.err !== WALKART_OK) throw new Error('the walk art is not whole (code ' + art.err + ')');
  at(prog, 'HUD art');
  const hud = hudart_load(await platform_fetch_json(BAKED + 'hud-art.json'));   // polish 1: the reference's top-bar and bottom-line pieces
  if (hud.err !== HUDART_OK) throw new Error('the HUD art is not whole (code ' + hud.err + ')');
  loaded.hud = hud;
  at(prog, 'look art');
  const look = lookart_load(await platform_fetch_json(BAKED + 'look-art.json'));   // the peek's marks and the wind's
  if (look.err !== LOOKART_OK) throw new Error('the look art is not whole (code ' + look.err + ')');
  loaded.look = look;
  const fxa = fxart_load(await platform_fetch_json(BAKED + 'fx-art.json'));   // the find glint and the supplies' icons for the effects
  if (fxa.err !== FXART_OK) throw new Error('the effects art is not whole (code ' + fxa.err + ')');
  loaded.fxart = fxa;
  const wart = weatherart_load(await platform_fetch_json(BAKED + 'weather-art.json'));   // the rain, the bolt, the fog's mark and the puffs
  if (wart.err !== WEATHERART_OK) throw new Error('the weather art is not whole (code ' + wart.err + ')');
  scene.wart = wart;
  const mart = mapart_load(await platform_fetch_json(BAKED + 'map-art.json'));   // the flag on the map
  if (mart.err !== MAPART_OK) throw new Error('the map art is not whole (code ' + mart.err + ')');
  loaded.mapart = mart;
  at(prog, 'hold art');
  const hold_art = holdart_load(await platform_fetch_json(BAKED + 'hold-art.json'));   // the slab and the pods
  if (hold_art.err !== HOLDART_OK) throw new Error('the slab and pod art is not whole (code ' + hold_art.err + ')');
  scene.hold_art = hold_art.art;
  const pieces_art = piecesart_load(await platform_fetch_json(BAKED + 'pieces-art.json'));   // the stones, cups, strike marks and tufts
  if (pieces_art.err !== PIECESART_OK) throw new Error('the stones, cups and marks art is not whole (code ' + pieces_art.err + ')');
  scene.pieces_art = pieces_art.art;
  loaded.set = tiles.set;
  loaded.art = art.art;
  // the wild Loika's pictures (and the colour the palette lacked)
  at(prog, 'creature art');
  const cr_art = creatureart_load(await platform_fetch_json(BAKED + 'creature-art.json'), loaded.art.palette);
  if (cr_art.err !== CREATUREART_OK) throw new Error('the creature art is not whole (code ' + cr_art.err + ')');
  loaded.art.loika = cr_art.art.loika;
  loaded.art.loika_dusk = cr_art.art.dusk;
  loaded.art.loika_night = cr_art.art.night;
  at(prog, 'light');
  const light = light_load(await platform_fetch_json(BAKED + 'light.json'));
  if (light.err !== LIGHT_OK) throw new Error('the light tables are not whole (code ' + light.err + ')');
  scene.light = light_new(light.tables);
  at(prog, 'veil');
  if (veil_cover_load(await platform_fetch(BAKED + 'veil-cover.bin')) !== VEIL_OK) throw new Error('the veil table is not whole');
  at(prog, 'day strip');
  const strip = daystrip_load(await platform_fetch_json(BAKED + 'day-strip.json'));
  if (strip.err !== DAYSTRIP_OK) throw new Error('the day strip is not whole (code ' + strip.err + ')');
  loaded.strip = strip;
  const faces = faceart_load(await platform_fetch_json(BAKED + 'face-art.json'));   // the Log's and the Case's faces
  if (faces.err !== FACEART_OK) throw new Error('the face art is not whole (code ' + faces.err + ')');
  loaded.faces = faces;
  const cards = cardart_load(await platform_fetch_json(BAKED + 'cards.json'), await Promise.all(CARD_NAMES.map((n) => platform_fetch(BAKED + 'cards/' + n + '.bin'))));
  if (cards.err !== CARDART_OK) throw new Error('the cards are not whole (code ' + cards.err + ')');
  loaded.cards = cards;
  // the seeds a game can be played on: every one the reference's new world picks from, each baked whole (tools/bake-all.sh)
  at(prog, 'seeds');
  loaded.seeds = SET_SEEDS;
}

// The land of a seed with no place in it yet: its realm and its manifest (which cell has which place, who lives there), as the rules read them: { err, world, places, ids, dir } from store/set.mjs.
// `ids[cell]` is the id of the cell's place, undefined for a cell the reference makes none of. The places come with land_fetch, as they are wanted.
export async function set_fetch(loaded, seed) {
  const dir = BAKED + SET_LAND_DIR + seed + '/';
  const [realm, creatures, stones, roam, map] = await Promise.all([platform_fetch_json(dir + 'realm.json'), platform_fetch_json(dir + 'creatures.json'), platform_fetch_json(dir + 'stones.json'), platform_fetch_json(dir + 'roam.json'), platform_fetch(dir + 'map.bin')]);
  const set = set_build({ realm, creatures, stones, roam, map, places: [], blocked: loaded.blocked, sprites: loaded.set.sprites });
  set.dir = dir;
  set.ids = new Array(MAP_CELLS).fill(undefined);
  for (const id of Object.keys(creatures.places)) set.ids[creatures.places[id].cell] = id;
  return set;
}

// The places a game opened from `record` stands on (a new game's record names none): every place the record names, and the places a first start offers.
export async function land_first(set, record) {
  const realm = set.world.realm;
  const cells = land_of_record(record, set.ids);
  for (let i = 0; i < realm.start_n; i++) if (set.ids[realm.start_cell[i]] !== undefined) cells.push(realm.start_cell[i]);
  return land_fetch(set, cells);
}

// The places of `cells` the set does not hold, fetched and added (the page keeps them for the session). A file that does not come, or is not whole, throws: the failure screen names it.
export async function land_fetch(set, cells) {
  const want = land_missing(set.world, cells);
  const recs = await Promise.all(want.map((cell) => platform_fetch_json(set.dir + 'places/' + set.ids[cell] + '.json')));
  for (let i = 0; i < recs.length; i++) {
    if (set_add(set, recs[i]) !== SET_OK) throw new Error('the place ' + set.what + ' is not whole');
  }
  return want.length;
}
