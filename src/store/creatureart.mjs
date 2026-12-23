// The reader of the creature pack (baked/pack/creature.pack): a row for each kind of the home region, the kinds' frames and minis (palette
// numbers of the walk art's palette, 0 clear) and the colours of them the palette lacked, which it puts on the palette at the numbers the
// baker found free. The bytes come in from the caller. A bad file comes back as a code (store/pack.mjs), not a throw.
import {
  CREATURE_SIZE, CREATURE_MINI_SIZE, CREATURE_ROWS, CREATURE_MINIS, CREATURE_FRAMES, CREATURE_ROW_N, CREATURE_ROW_FIRST,
  CREATURE_ROW_FRAMES, CREATURE_ROW_MINI, CREATURE_ENTRY_ROWS, CREATURE_ENTRY_FRAME, CREATURE_ENTRY_MINI, CREATURE_ENTRY_DUSK,
  CREATURE_ENTRY_NIGHT,
  CREATURE_ENTRY_EXTRA_AT, CREATURE_ENTRY_EXTRA_COLOUR, CREATURE_ENTRY_TOP, CREATURE_ENTRIES, CREATURE_ENTRY_CURL, CREATURE_CURL_FRAMES,
  CREATURE_SADDLED_CURL_FRAMES, CREATURE_IDLE_FRAMES, CREATURE_WALK_FRAMES,
  CREATURE_ENTRY_SADDLED, CREATURE_SADDLED_FRAMES, CREATURE_ENTRY_SADDLED_CURL, CREATURE_ENTRY_BEAT, CREATURE_BEATS,
  CREATURE_ENTRY_EAT, CREATURE_EAT_FRAMES, CREATURE_ENTRY_ALERT, CREATURE_ALERT_FRAMES, CREATURE_ENTRY_SHAKE, CREATURE_SHAKE_FRAMES,
  CREATURE_ENTRY_UNTUVA_EAT, CREATURE_ENTRY_UNTUVA_CURL, CREATURE_ENTRY_AZKON_CURL,
  CREATURE_ENTRY_TUIKIS_EAT, CREATURE_ENTRY_TUIKIS_CURL, CREATURE_ENTRY_TUIKIS_DRINK, CREATURE_DRINK_FRAMES,
  CREATURE_ENTRY_RUPAR_EAT, CREATURE_ENTRY_RUPAR_CURL, CREATURE_ENTRY_FLEE, CREATURE_FLEE_FRAMES, CREATURE_ENTRY_TUIKIS_FLEE,
  CREATURE_ENTRY_UNTUVA_FLINCH, CREATURE_FLINCH_FRAMES, CREATURE_ENTRY_AZKON_PLANTED, CREATURE_PLANTED_FRAMES,
  CREATURE_ENTRY_RUPAR_GROUND, CREATURE_GROUND_FRAMES, CREATURE_ENTRY_RUPAR_DIG, CREATURE_DIG_FRAMES,
  CREATURE_ENTRY_TUIKIS_EMBER, CREATURE_EMBER_FRAMES, CREATURE_ENTRY_PEPLOS, CREATURE_PEPLOS_FRAMES, CREATURE_ENTRY_PEPLOS_MINI,
  CREATURE_ENTRY_PEPLOS_BOB, CREATURE_PEPLOS_BOB_FRAMES, CREATURE_ENTRY_PEPLOS_SETTLED, CREATURE_PEPLOS_SETTLED_FRAMES,
  CREATURE_ENTRY_PEPLOS_CURL, CREATURE_ENTRY_PEPLOS_DRINK, CREATURE_ENTRY_PEPLOS_SHADOW, CREATURE_PEPLOS_SHADOW_W, CREATURE_PEPLOS_SHADOW_H,
  CREATURE_ENTRY_UNTUVA_SNIFF, CREATURE_SNIFF_FRAMES, CREATURE_ENTRY_RUPAR_SLAT, CREATURE_SLAT_FRAMES,
} from '../data/creatures.mjs';
import {
  CREATURE_ENTRY_WICKLE, CREATURE_WICKLE_FRAMES, CREATURE_ENTRY_WICKLE_MINI, CREATURE_ENTRY_WICKLE_GAZE, CREATURE_WICKLE_GAZE_FRAMES,
  CREATURE_ENTRY_WICKLE_DRINK, CREATURE_ENTRY_WICKLE_CURL, CREATURE_WICKLE_CURL_FRAMES,
} from '../data/creature-wickle.mjs';
import {
  CREATURE_ENTRY_TULIKO, CREATURE_TULIKO_FRAMES, CREATURE_ENTRY_TULIKO_MINI, CREATURE_ENTRY_TULIKO_EAT, CREATURE_TULIKO_EAT_FRAMES,
  CREATURE_ENTRY_TULIKO_HOP, CREATURE_TULIKO_HOP_FRAMES, CREATURE_ENTRY_TULIKO_AIR, CREATURE_TULIKO_AIR_FRAMES,
  CREATURE_ENTRY_TULIKO_CURL, CREATURE_TULIKO_CURL_FRAMES,
} from '../data/creature-tuliko.mjs';
import {
  CREATURE_ENTRY_TUIKIS_DIG, CREATURE_TUIKIS_GRIT_FRAMES, CREATURE_ENTRY_TUIKIS_DIG_IN, CREATURE_ENTRY_TUIKIS_GAP_BACK,
  CREATURE_ENTRY_TUIKIS_GAP_FRONT, CREATURE_GAP_W,
} from '../data/creature-tuikis-dig.mjs';
import { PACK_CREATURE } from '../data/pack-file.mjs';
import { SP_TUIKIS } from '../data/species.mjs';
import { pack_new, pack_open_n, pack_pic_of, pack_table, pack_table_of, PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';

// The extra colours of the pack put on `palette` (768 bytes) at the numbers the baker found free; false when a number is not 1 to 255.
function palette_extra(at, colour, palette) {
  for (let i = 0; i < at.length; i++) {
    if (at[i] < 1 || at[i] > 255) return false;
    palette[at[i] * 3] = (colour[i] >>> 16) & 255;
    palette[at[i] * 3 + 1] = (colour[i] >>> 8) & 255;
    palette[at[i] * 3 + 2] = colour[i] & 255;
  }
  return true;
}

// `n` pictures from entry `first` on, each size x size, as their palette numbers; null when one is not.
function pictures_of(pack, first, count, size) {
  const pics = [];
  for (let i = 0; i < count; i++) pics.push(pack_pic_of(pack, first + i, size, size));
  return pics.includes(null) ? null : pics.map((pic) => pic.pixels);
}

// The Untuva's own frames: her flinch frame, then her sniff frame (null when one is not whole).
function untuva_own(pack) {
  const flinch = pictures_of(pack, CREATURE_ENTRY_UNTUVA_FLINCH, CREATURE_FLINCH_FRAMES, CREATURE_SIZE);
  const sniff = pictures_of(pack, CREATURE_ENTRY_UNTUVA_SNIFF, CREATURE_SNIFF_FRAMES, CREATURE_SIZE);
  return flinch === null || sniff === null ? null : flinch.concat(sniff);
}

// Do the rows keep to the pictures there are? The frames of the kinds with pictures are the file's frames in order, a kind with none has
// a row of zeros, and a mini is one of the file's minis.
function rows_whole(rows) {
  let next = 0;
  for (let k = 0; k < CREATURE_ROWS; k++) {
    const row = rows.subarray(k * CREATURE_ROW_N, (k + 1) * CREATURE_ROW_N);
    const frames = row[CREATURE_ROW_FRAMES];
    if (frames === 0 && row.every((number) => number === 0)) continue;
    const too_many = frames > CREATURE_IDLE_FRAMES + CREATURE_WALK_FRAMES;
    if (row[CREATURE_ROW_FIRST] !== next || frames < 1 || too_many || row[CREATURE_ROW_MINI] > CREATURE_MINIS) return false;
    next += frames;
  }
  return next === CREATURE_FRAMES;
}

// Every picture list the creature pack holds (the fields of art above that are lists of pictures).
const ENTRY_AZKON_EAT = 119;   // the Azkon's four eat frames, after the Tuikis's drink (signed the same way): down, bite, bite held, up

// The pictures of runs of entries as one list (null when a run is not whole): the Peplos's, the Wickle's and the
// Tuliko's pictures come at the pack's end.
const joined = (...runs) => (runs.includes(null) ? null : runs.flat());

// The Peplos's pictures that are lists of their own (her frames and mini are joined to the others' in pictures_all): her bob, settled,
// curled and drink frames, and her shadow (one picture, with holes, as her frames are).
function peplos_pictures(pack) {
  return {
    peplos_bob: pictures_of(pack, CREATURE_ENTRY_PEPLOS_BOB, CREATURE_PEPLOS_BOB_FRAMES, CREATURE_SIZE),
    peplos_settled: pictures_of(pack, CREATURE_ENTRY_PEPLOS_SETTLED, CREATURE_PEPLOS_SETTLED_FRAMES, CREATURE_SIZE),
    peplos_curl: pictures_of(pack, CREATURE_ENTRY_PEPLOS_CURL, CREATURE_CURL_FRAMES, CREATURE_SIZE),
    peplos_drink: pictures_of(pack, CREATURE_ENTRY_PEPLOS_DRINK, CREATURE_DRINK_FRAMES, CREATURE_SIZE),
    peplos_shadow: pack_pic_of(pack, CREATURE_ENTRY_PEPLOS_SHADOW, CREATURE_PEPLOS_SHADOW_W, CREATURE_PEPLOS_SHADOW_H),
  };
}

// The Wickle's pictures that are lists of their own (her frames and mini are joined to the others' in pictures_all): her gaze, her drink
// and her asleep, two pictures played as the curled four (0, 1, 1, 0).
function wickle_pictures(pack) {
  const asleep = pictures_of(pack, CREATURE_ENTRY_WICKLE_CURL, CREATURE_WICKLE_CURL_FRAMES, CREATURE_SIZE);
  return {
    wickle_gaze: pictures_of(pack, CREATURE_ENTRY_WICKLE_GAZE, CREATURE_WICKLE_GAZE_FRAMES, CREATURE_SIZE),
    wickle_drink: pictures_of(pack, CREATURE_ENTRY_WICKLE_DRINK, CREATURE_DRINK_FRAMES, CREATURE_SIZE),
    wickle_curl: asleep === null ? null : [asleep[0], asleep[1], asleep[1], asleep[0]],
  };
}

// The Tuliko's pictures that are lists of their own (her frames and mini are joined to the others' in pictures_all): her eat (three
// pictures played as four: down, bite, bite, up = 0, 1, 2, 0), her hop (crouch, in the air, landing), her air (the scales' top row, all
// rows, settling) and her asleep (two pictures played as the curled four, 0, 1, 1, 0).
function tuliko_pictures(pack) {
  const eat = pictures_of(pack, CREATURE_ENTRY_TULIKO_EAT, CREATURE_TULIKO_EAT_FRAMES, CREATURE_SIZE);
  const asleep = pictures_of(pack, CREATURE_ENTRY_TULIKO_CURL, CREATURE_TULIKO_CURL_FRAMES, CREATURE_SIZE);
  return {
    tuliko_eat: eat === null ? null : [eat[0], eat[1], eat[2], eat[0]],
    tuliko_hop: pictures_of(pack, CREATURE_ENTRY_TULIKO_HOP, CREATURE_TULIKO_HOP_FRAMES, CREATURE_SIZE),
    tuliko_air: pictures_of(pack, CREATURE_ENTRY_TULIKO_AIR, CREATURE_TULIKO_AIR_FRAMES, CREATURE_SIZE),
    tuliko_curl: asleep === null ? null : [asleep[0], asleep[1], asleep[1], asleep[0]],
  };
}

// The Tuikis's dig: the three grits, her head-in picture, and the two rocks (44 wide), each palette numbers; null if not whole.
function tuikis_dig_pictures(pack) {
  const grit = pictures_of(pack, CREATURE_ENTRY_TUIKIS_DIG, CREATURE_TUIKIS_GRIT_FRAMES, CREATURE_SIZE);
  const head = pack_pic_of(pack, CREATURE_ENTRY_TUIKIS_DIG_IN, CREATURE_SIZE, CREATURE_SIZE);
  const back = pack_pic_of(pack, CREATURE_ENTRY_TUIKIS_GAP_BACK, CREATURE_GAP_W, CREATURE_SIZE);
  const front = pack_pic_of(pack, CREATURE_ENTRY_TUIKIS_GAP_FRONT, CREATURE_GAP_W, CREATURE_SIZE);
  if (grit === null || head === null || back === null || front === null) return null;
  return { grit, head: head.pixels, back: back.pixels, front: front.pixels };
}

function pictures_all(pack) {
  return {
    frames: joined(
      pictures_of(pack, CREATURE_ENTRY_FRAME, CREATURE_FRAMES - CREATURE_PEPLOS_FRAMES - CREATURE_WICKLE_FRAMES - CREATURE_TULIKO_FRAMES,
        CREATURE_SIZE),
      pictures_of(pack, CREATURE_ENTRY_PEPLOS, CREATURE_PEPLOS_FRAMES, CREATURE_SIZE),
      pictures_of(pack, CREATURE_ENTRY_WICKLE, CREATURE_WICKLE_FRAMES, CREATURE_SIZE),
      pictures_of(pack, CREATURE_ENTRY_TULIKO, CREATURE_TULIKO_FRAMES, CREATURE_SIZE)),
    minis: joined(pictures_of(pack, CREATURE_ENTRY_MINI, CREATURE_MINIS - 3, CREATURE_MINI_SIZE),
      pictures_of(pack, CREATURE_ENTRY_PEPLOS_MINI, 1, CREATURE_MINI_SIZE),
      pictures_of(pack, CREATURE_ENTRY_WICKLE_MINI, 1, CREATURE_MINI_SIZE),
      pictures_of(pack, CREATURE_ENTRY_TULIKO_MINI, 1, CREATURE_MINI_SIZE)),
    ...peplos_pictures(pack),
    ...wickle_pictures(pack),
    ...tuliko_pictures(pack),
    curl: pictures_of(pack, CREATURE_ENTRY_CURL, CREATURE_CURL_FRAMES, CREATURE_SIZE),
    saddled: pictures_of(pack, CREATURE_ENTRY_SADDLED, CREATURE_SADDLED_FRAMES, CREATURE_SIZE),
    saddled_curl: pictures_of(pack, CREATURE_ENTRY_SADDLED_CURL, CREATURE_SADDLED_CURL_FRAMES, CREATURE_SIZE),
    beats: pictures_of(pack, CREATURE_ENTRY_BEAT, CREATURE_BEATS, CREATURE_SIZE),
    eat: pictures_of(pack, CREATURE_ENTRY_EAT, CREATURE_EAT_FRAMES, CREATURE_SIZE),
    alert: pictures_of(pack, CREATURE_ENTRY_ALERT, CREATURE_ALERT_FRAMES, CREATURE_SIZE),
    shake: pictures_of(pack, CREATURE_ENTRY_SHAKE, CREATURE_SHAKE_FRAMES, CREATURE_SIZE),
    flee: pictures_of(pack, CREATURE_ENTRY_FLEE, CREATURE_FLEE_FRAMES, CREATURE_SIZE),
    tuikis_flee: pictures_of(pack, CREATURE_ENTRY_TUIKIS_FLEE, CREATURE_FLEE_FRAMES, CREATURE_SIZE),
    untuva_flinch: untuva_own(pack),
    tuikis_dig: tuikis_dig_pictures(pack),
    azkon_planted: pictures_of(pack, CREATURE_ENTRY_AZKON_PLANTED, CREATURE_PLANTED_FRAMES, CREATURE_SIZE),
    rupar_ground: pictures_of(pack, CREATURE_ENTRY_RUPAR_GROUND, CREATURE_GROUND_FRAMES, CREATURE_SIZE),
    rupar_dig: pictures_of(pack, CREATURE_ENTRY_RUPAR_DIG, CREATURE_DIG_FRAMES, CREATURE_SIZE),
    rupar_slat: pictures_of(pack, CREATURE_ENTRY_RUPAR_SLAT, CREATURE_SLAT_FRAMES, CREATURE_SIZE),
    tuikis_ember: pictures_of(pack, CREATURE_ENTRY_TUIKIS_EMBER, CREATURE_EMBER_FRAMES, CREATURE_SIZE),
    untuva_eat: pictures_of(pack, CREATURE_ENTRY_UNTUVA_EAT, CREATURE_EAT_FRAMES, CREATURE_SIZE),
    untuva_curl: pictures_of(pack, CREATURE_ENTRY_UNTUVA_CURL, CREATURE_CURL_FRAMES, CREATURE_SIZE),
    azkon_curl: pictures_of(pack, CREATURE_ENTRY_AZKON_CURL, CREATURE_CURL_FRAMES, CREATURE_SIZE),
    tuikis_eat: pictures_of(pack, CREATURE_ENTRY_TUIKIS_EAT, CREATURE_EAT_FRAMES, CREATURE_SIZE),
    tuikis_curl: pictures_of(pack, CREATURE_ENTRY_TUIKIS_CURL, CREATURE_CURL_FRAMES, CREATURE_SIZE),
    tuikis_drink: pictures_of(pack, CREATURE_ENTRY_TUIKIS_DRINK, CREATURE_DRINK_FRAMES, CREATURE_SIZE),
    azkon_eat: pictures_of(pack, ENTRY_AZKON_EAT, CREATURE_EAT_FRAMES, CREATURE_SIZE),
    rupar_eat: pictures_of(pack, CREATURE_ENTRY_RUPAR_EAT, CREATURE_EAT_FRAMES, CREATURE_SIZE),
    rupar_curl: pictures_of(pack, CREATURE_ENTRY_RUPAR_CURL, CREATURE_CURL_FRAMES, CREATURE_SIZE),
  };
}

// The Tuikis's four ember pictures (idle 0, idle 1, curled 0, curled 1) paired with her frames: her idle frames 0 and 3 share the first,
// 1 and 2 the second, and likewise her curled frames. Her six walk frames (the next six) carry the bulb on the same pixels as one of the
// two idle poses (checked on the pack: 35 of 35), so they take the same pictures; the partner at his heel steps in them. The four come
// out of the art once paired.
function ember_pairs(art) {
  const first = art.rows[SP_TUIKIS * CREATURE_ROW_N + CREATURE_ROW_FIRST];
  const [idle_0, idle_1, curl_0, curl_1] = art.tuikis_ember;
  art.ember_idle = art.frames.map(() => null);
  const poses = [idle_0, idle_1, idle_1, idle_0, idle_0, idle_1, idle_0, idle_0, idle_1, idle_0];
  poses.forEach((picture, k) => { art.ember_idle[first + k] = picture; });
  art.ember_curl = [curl_0, curl_1, curl_1, curl_0];
  delete art.tuikis_ember;
}

// bytes: the file; palette: the walk art's 768 bytes (red, green, blue for each of 256), to which the extra colours are written. Returns {
// err, art }: art.rows the kinds' rows (CREATURE_ROWS rows of CREATURE_ROW_N numbers, by `cr_sp`: read them with creature_row_get);
// art.frames the CREATURE_FRAMES walk pictures and
// art.minis the minis, each a CREATURE_SIZE or CREATURE_MINI_SIZE square of palette numbers; art.curl the Loika's four sleeping frames;
// art.untuva_eat and art.untuva_curl the Untuva's four eat and four curled frames, art.azkon_curl the Azkon's four curled frames,
// art.tuikis_eat and art.tuikis_curl the Tuikis's four eat and four curled frames, art.tuikis_drink her three drink frames,
// art.azkon_eat the Azkon's four eat frames, art.rupar_eat and art.rupar_curl the Rupar's four eat and four curled,
// art.eat her four eat frames, art.alert her two alert frames, art.shake her four shake frames, art.flee her four flee frames,
// art.tuikis_flee the Tuikis's four flee frames, art.untuva_flinch the Untuva's flinch frame and then her sniff frame,
// art.azkon_planted the Azkon's two planted frames, art.rupar_ground her four go-to-ground pictures,
// art.rupar_dig her three soils of a dig, art.rupar_slat her two slat pictures lying in the sun,
// art.tuikis_dig the Tuikis's { grit (three),
// head (her head-in picture), back and front (the rocks) },
// art.ember_idle a list by art.frames of her tail ember (null but for her four idle
// frames) and art.ember_curl one for each of art.tuikis_curl (render/ember.mjs; the signed set's four pictures, paired with her frames),
// art.saddled her saddled idle and step, art.saddled_curl her saddled curled frames; art.beats her 17 idle-beat pictures
// (CREATURE_BEAT_* in data/creatures.mjs name where each beat's frames start);
// art.loika_top the first row of the Loika that is drawn, the higher of her two idle frames' (the name tag's place above her); art.dusk
// and art.night the tables the page draws a wild one through at those hours (256 numbers each, made for the kinds' colours).
export function creatureart_load(bytes, palette) {
  const out = { err: PACK_OK, art: null };
  const pack = pack_new();
  out.err = pack_open_n(bytes, PACK_CREATURE, CREATURE_ENTRIES, pack);
  if (out.err !== PACK_OK) return out;
  const at = pack_table(pack, CREATURE_ENTRY_EXTRA_AT);
  const art = {
    rows: pack_table_of(pack, CREATURE_ENTRY_ROWS, CREATURE_ROWS * CREATURE_ROW_N),
    ...pictures_all(pack), loika_top: 0,
    dusk: pack_table_of(pack, CREATURE_ENTRY_DUSK, 256), night: pack_table_of(pack, CREATURE_ENTRY_NIGHT, 256),
  };
  const colour = pack_table_of(pack, CREATURE_ENTRY_EXTRA_COLOUR, at.length);
  const top = pack_table_of(pack, CREATURE_ENTRY_TOP, 1);
  const whole = !Object.values(art).includes(null) && colour !== null && top !== null && top[0] <= CREATURE_SIZE && rows_whole(art.rows);
  if (!whole || !palette_extra(at, colour, palette)) {
    out.err = PACK_ERR_PICTURE;
    return out;
  }
  art.loika_top = top[0];
  ember_pairs(art);
  out.art = art;
  return out;
}
