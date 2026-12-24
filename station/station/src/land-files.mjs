// Your land's files (land-build-2c): the shipped patches (ui/assets/land/land-<patch>.json and .png, made by tools/land-patches) and
// the Companion's
// frames of the kinds (baked/pack/creature.pack with the walk art's palette), fetched the first time the land view asks. They are
// not masters: no
// index, no groups. A view that needs a patch not yet in throws LandPending; the host holds the face as it is, loads it (core.mjs
// holdOn) and asks again.
// Browser and Pi alike fetch the same files beside the page (PROTOTYPES) and under baked/.
import { PROTOTYPES } from "../../ui/site-base.mjs";
import { decodePNGAsync, canvasRound } from "../../ui/png.mjs";
import { walkart_load } from "../../../src/store/walkart.mjs";
import { creatureart_load } from "../../../src/store/creatureart.mjs";
import { PACK_WALK, PACK_CREATURE } from "../../../src/data/pack-file.mjs";
import { baked_fetch, bakedPack } from "./map-pane.mjs";
import { standingPatch } from "./land.mjs";
import { curl_own, curl_art } from "../../../src/render/creaturepose.mjs";
import { CREATURE_ROWS, CREATURE_ROW_FRAMES, creature_row_get } from "../../../src/data/creatures.mjs";

const PATCHES = new Map();   // patch id -> { data (the class rows), w, h, rgba }
let creatures = null;        // { palette, frames, rows, curlAt } once read
const MARKS = new Map();     // landmark file -> { width, height, rgba }: a signed piece (ui/assets/land/landmarks/<file>.png)
const PLACES = new Map();    // place file letter -> { w, h, rgba }: the painted place of a ground class (the close view)

export class LandPending extends Error {
  constructor(id) { super(`the land ${id} is not loaded yet`); this.name = "LandPending"; this.id = id; }
}

// Put a patch or the creature art in by hand (the tests read them from disk).
export const setLandPatch = (id, patch) => PATCHES.set(id, patch);
export const setLandCreatures = (art) => { creatures = art; };

// The patch `id` ("7-26"): its data and its decoded ground picture, or LandPending while it is not in. With the land `st` the tiles of the
// patch's landmark are blocked in its rows (land.mjs standingPatch): ask with it wherever someone stands or walks.
export function landPatch(id, st = null) {
  const patch = PATCHES.get(id);
  if (!patch || !creatures) throw new LandPending(id);
  return st ? standingPatch(st, id, patch) : patch;
}
export const landCreatures = () => creatures;

// The painted place of the ground file `file` (the letter of its ground class: g, p, r, e, h, s), 1024 x 512, or LandPending while it is not in.
export function landPlace(file) {
  const place = PLACES.get(file);
  if (!place) throw new LandPending("place-" + file);
  return place;
}
export const setLandPlace = (file, place) => PLACES.set(file, place);

// The landmark piece `file` ("willow-big"), or LandPending while it is not in.
export function landMark(file) {
  const mark = MARKS.get(file);
  if (!mark) throw new LandPending("mark-" + file);
  return mark;
}
export const setLandMark = (file, mark) => MARKS.set(file, mark);
async function loadMark(file) {
  if (MARKS.has(file)) return;
  const bytes = await fetch(new URL(`ui/assets/land/landmarks/${file}.png`, PROTOTYPES)).then((answer) => answer.arrayBuffer());
  const png = await decodePNGAsync(new Uint8Array(bytes));
  MARKS.set(file, { width: png.width, height: png.height, rgba: canvasRound(png.rgba()) });
}

async function loadPlace(file) {
  if (PLACES.has(file)) return;
  const bytes = await fetch(new URL(`ui/assets/land/place-${file}.png`, PROTOTYPES)).then((answer) => answer.arrayBuffer());
  const png = await decodePNGAsync(new Uint8Array(bytes));
  PLACES.set(file, { w: png.width, h: png.height, rgba: canvasRound(png.rgba()) });
}

async function loadPatch(id) {
  if (PATCHES.has(id)) return;
  const base = new URL("ui/assets/land/", PROTOTYPES);
  const [data, bytes] = await Promise.all([
    fetch(new URL(`land-${id}.json`, base)).then((answer) => answer.json()),
    fetch(new URL(`land-${id}.png`, base)).then((answer) => answer.arrayBuffer()),
  ]);
  const png = await decodePNGAsync(new Uint8Array(bytes));
  PATCHES.set(id, { ...data, w: png.width, h: png.height, rgba: canvasRound(png.rgba()) });
}
// The creature art of the land: the kinds' frames, and after them each kind's curled frames (the walk's own, creaturepose.mjs curl_art),
// `curlAt[kind]` the number of the first. A kind without curled pictures (yet) has no entry: it stays as she is.
export function landCreatureArt(palette, wild) {
  const shim = {};
  for (const name of Object.keys(wild)) if (name.endsWith("curl")) shim["creature_" + name] = wild[name];
  const frames = [...wild.frames], curlAt = {};
  for (let kind = 0; kind < CREATURE_ROWS; kind++) {
    const curled = curl_own(kind) && creature_row_get(wild.rows, kind, CREATURE_ROW_FRAMES) ? curl_art(shim, kind, false) : null;
    if (!curled?.length || !curled[0]) continue;
    curlAt[kind] = frames.length;
    frames.push(...curled);
  }
  return { palette, frames, rows: wild.rows, curlAt };
}
async function loadCreatures() {
  if (creatures) return;
  const [walk, pack] = await Promise.all([baked_fetch(bakedPack(PACK_WALK)), baked_fetch(bakedPack(PACK_CREATURE))]);
  const art = walkart_load(walk), wild = creatureart_load(pack, art.art.palette);
  if (art.err !== 0 || wild.err !== 0) throw new Error("the creature art is not whole");
  creatures = landCreatureArt(art.art.palette, wild.art);
}

// Load what the land `id` needs; resolves when landPatch(id) will answer. One fetch for every frame that asks while it is on its
// way; a failed one is asked again.
const LOADING = new Map();
export function loadLand(id) {
  if (!LOADING.has(id)) {
    const forget = (error) => { LOADING.delete(id); throw error; };
    const place = /^place-(\w)$/.exec(id), mark = /^mark-([\w-]+)$/.exec(id);
    const load = place ? loadPlace(place[1]) : mark ? loadMark(mark[1]) : Promise.all([loadPatch(id), loadCreatures()]);
    LOADING.set(id, load.then(() => {}, forget));
  }
  return LOADING.get(id);
}
