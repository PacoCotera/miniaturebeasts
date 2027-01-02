// The card under the menu's map (docs/map.md): what he knows of the place under the cursor, in the editor's words (data/map-words.mjs), one
// line each, in this order: the place, its slow beat and bolt, the way to it when it is the target, a landmark, who was seen, a pod, fruit,
// the Loikas that keep there, the kinds seen, tracks, the gates, the trail. It asks only what the marks ask (state/map-known.mjs), so a
// card and a mark cannot disagree. Pure: the game and the page's files in, an array of lines out; the box that says them is
// ui/screen.mjs's, with its own four labels.
// Not said, for want of what the game keeps: a creature seen by kind (a sighting is kept for a Loika by her id only), so no "{Kind} · seen"
// and no "Creature · seen" line.
import {
  WORD_CARD_SEEN_TODAY, WORD_CARD_SEEN_BEFORE, WORD_CARD_SURVEYED, WORD_CARD_NOT_KNOWN, WORD_CARD_WHO_TODAY, WORD_CARD_TRACKS,
  WORD_CARD_POD, WORD_CARD_FRUIT_ONE, WORD_CARD_FRUIT_MORE, WORD_CARD_LANDMARK, WORD_CARD_LANDMARK_NO_NAME, WORD_CARD_LANDMARK_TOLD,
  WORD_CARD_REST, WORD_CARD_REST_TOLD, WORD_FAR_LAND,
  WORD_CARD_LANDMARK_REST, WORD_CARD_GIFT, WORD_CARD_TRAIL, WORD_WAY_CROSSING, WORD_WAY_CROSSINGS, WORD_WAY_LIGHT, WORD_WAY_THEN_FLAG,
  WORD_WAY_TO_FLAG, WORD_WAY_NONE, WORD_GO_THERE, WORD_WAY_BACK, WORD_FIND_PLACE, WORD_FIND_PLACES, WORD_FIND_HERE, WORD_CARD_KEEPS,
  WORD_CARD_KINDS, WORD_CARD_MORE, WORD_CARD_SKULL, WORD_CARD_BEAT, WORD_CARD_BOLT, WORD_CARD_WARM, WORD_CARD_SIDE, WORD_CARD_MIDDLE,
} from '../data/map-words.mjs';
import { WORD_SPECIES } from '../data/species-words.mjs';
import { WORD_CARD_HERE } from '../data/find-words.mjs';
import { FIND_NONE } from '../data/find.mjs';
import { find_in_cell } from '../state/find-kind.mjs';
import { SP_N } from '../data/species.mjs';
import { DAY_PART_N } from '../data/day.mjs';
import { COST_MAP_STEP } from '../data/day.mjs';
import { map_way_crossings, map_go_there_crossings } from '../state/map-way.mjs';
import { way_drawn } from '../state/way-line.mjs';
import { word_of_land, WORD_WAY } from '../data/words.mjs';
import { realm_land_written, realm_land_kind } from '../state/realm.mjs';
import {
  MAPCARD_LINES, MAPCARD_ICON_STEP, SIGN_BEAT, SIGN_BOLT, SIGN_WARM, SIGN_TRACKS, MAPPIECE_SKULL_20, MAPPIECE_BEAT_20,
  MAPPIECE_BOLT_20, MAPPIECE_WARM_20,
  MAPPIECE_LANDMARK_Q_20, MAPPIECE_LANDMARK_FOUND_20, LANDK_MEADOWS,
} from '../data/map.mjs';
import { LANDMARK_SPLIT, LANDMARK_REEDPOOL, LANDMARK_DRAWN } from '../data/marks.mjs';
import { gift_split_has, gift_reed_has } from '../state/landmark-gift.mjs';
import { target_place } from '../state/map-target.mjs';
import { finder_distance } from '../state/map-finder.mjs';
import { ID_MAX } from '../data/night.mjs';
import { loika_name } from '../data/loika-names.mjs';
import {
  known_place_seen, known_place_today, known_place_trodden, known_has_landmark, known_landmark_found, known_landmark_name,
  known_pod, known_fruit, known_sighting_today,
  known_keeps, known_kinds,
} from '../state/map-known.mjs';
import { known_signs } from '../state/map-signs.mjs';
import { strike_skull_at } from '../state/strike.mjs';
import { text_cap, MID } from './text.mjs';
import { sweep_find, sweep_find_new, sweep_side } from '../state/sweep-find.mjs';
import { WAY_CLOSE } from '../data/walk.mjs';
import { type_clean, type_w, MSG_ROOM } from './type.mjs';

const WORD_THE = 'the ';   // a drawn landmark's name in a sentence: "in the Watch Stone"
const who = [];      // the Loikas seen in the place being asked about

// The word of a land code in the land in play: open ground is the heath in the Hills, the wood in the Tallwood, the meadow elsewhere.
export function land_word(game, land) {
  return word_of_land(realm_land_written(game.world, land));
}

// The place's name: its found landmark's, else its land's word with a capital. The band under the top bar names the target by it too.
export function place_name(loaded, game, cell) {
  if (known_landmark_found(game, loaded.map, cell) === 1) {
    const name = known_landmark_name(loaded.map, cell);
    if (name !== '') return name;
  }
  return text_cap(land_word(game, loaded.realm.land[cell]));
}

// The place as a sentence says it ("in the meadow"): its found landmark's name, else its land's word as it is. The goal band's last-seen
// line names where she was seen by it.
export function place_where(loaded, game, cell) {
  if (known_landmark_found(game, loaded.map, cell) === 1) {
    const name = known_landmark_name(loaded.map, cell);
    if (name !== '') return loaded.map.lm_kind[cell] - 1 >= LANDMARK_DRAWN ? WORD_THE + name : name;
  }
  return land_word(game, loaded.realm.land[cell]);
}

// Is the place on the map, told of though he has not seen it?
function place_surveyed(loaded, cell) {
  return loaded.map.ok === 1 && loaded.map.told[cell] === 1;
}

// The name a card may head itself with: the place's, where he has seen it or the map tells of it; '' for a place not known at all.
export function place_title(loaded, game, cell) {
  return known_place_seen(game, cell) === 1 || place_surveyed(loaded, cell) ? place_name(loaded, game, cell) : '';
}

// The land he is in after the place's name, outside the Meadows ("Rock field · the Cliffs · seen today"): the crossing box's word.
function land_tail(game) {
  if (game.world === null) return '';
  const kind = realm_land_kind(game.world.realm, game.world.slot);
  return kind === LANDK_MEADOWS ? '' : MID + WORD_FAR_LAND[kind];
}

// The place's own line. A name that would crowd the line out of its room stands alone.
function place_line(loaded, game, cell) {
  if (known_place_seen(game, cell) === 0) return place_surveyed(loaded, cell) ? WORD_CARD_SURVEYED : WORD_CARD_NOT_KNOWN;
  const name = place_name(loaded, game, cell);
  const line = name + land_tail(game) + (known_place_today(game, cell) === 1 ? WORD_CARD_SEEN_TODAY : WORD_CARD_SEEN_BEFORE);
  return type_w(type_clean(line), 0) > MSG_ROOM ? name : line;
}

function landmark_line(loaded, game, cell) {
  if (known_has_landmark(loaded.map, cell) === 0) return '';
  if (known_landmark_found(game, loaded.map, cell) === 0) return WORD_CARD_LANDMARK_TOLD;
  const name = known_landmark_name(loaded.map, cell);
  return name === '' ? WORD_CARD_LANDMARK_NO_NAME : name + WORD_CARD_LANDMARK;
}

// The landmark's promise, a line of its own under its first line (a name never crowds it: it is the same words for every name). A found
// landmark's line says "a landmark · rest here at night" in one (the place's line says its name), so this line is for the rest of the
// others: one not found, or a found one the Station has not named, whose one line would not fit.
function landmark_rest_line(loaded, game, cell) {
  if (known_has_landmark(loaded.map, cell) === 0) return '';
  if (known_landmark_found(game, loaded.map, cell) === 0) return WORD_CARD_REST_TOLD;
  return WORD_CARD_REST;
}

// The one line of a found landmark that is named: "a landmark · rest here at night". A not found or an unnamed one has the two lines.
function landmark_card_line(loaded, game, cell) {
  if (known_has_landmark(loaded.map, cell) === 0) return '';
  const named = known_landmark_found(game, loaded.map, cell) === 1 && known_landmark_name(loaded.map, cell) !== '';
  return named ? WORD_CARD_LANDMARK_REST : landmark_line(loaded, game, cell);
}

// The gift of a found landmark, its own line: '' for one not found, a kind that keeps none to say, or a place where the gift has nothing
// to act on (a Split Stone with no stone near its tile, a Reedpool whose place has no dew cup known).
function landmark_gift_line(loaded, game, cell) {
  if (known_has_landmark(loaded.map, cell) === 0 || known_landmark_found(game, loaded.map, cell) === 0) return '';
  const kind = loaded.map.lm_kind[cell] - 1;
  if (kind === LANDMARK_SPLIT && !gift_split_has(game, game.world, cell)) return '';
  if (kind === LANDMARK_REEDPOOL && !gift_reed_has(game.world, cell)) return '';
  return WORD_CARD_GIFT[kind];
}

// The same for a landmark found only: '' when the place has none or it is not found.
export function landmark_found_line(loaded, game, cell) {
  if (known_has_landmark(loaded.map, cell) === 0 || known_landmark_found(game, loaded.map, cell) === 0) return '';
  return landmark_line(loaded, game, cell);
}

// The Loikas last seen in the place at `cell`, those of today first, then the latest turn first (insertion: a place holds few).
function who_gather(game, cell) {
  who.length = 0;
  for (let id = 0; id < ID_MAX; id++) {
    if (game.her.seen_cell[id] !== cell) continue;
    let at = who.length;
    while (at > 0 && sighting_before(game, who[at - 1], id)) at--;
    who.splice(at, 0, id);
  }
}

// Does sighting `id` come before sighting `prior` on the card?
function sighting_before(game, prior, id) {
  const today_prior = known_sighting_today(game, prior);
  const today_id = known_sighting_today(game, id);
  return today_id !== today_prior ? today_id > today_prior : game.her.seen_turn[id] > game.her.seen_turn[prior];
}

function who_line(game, id) {
  const name = loika_name(game.night.name_no, id);
  if (known_sighting_today(game, id) === 0) return name + WORD_CARD_SEEN_BEFORE;
  return name + WORD_CARD_WHO_TODAY + (game.her.seen_turn[id] + 1);   // her page's T: the turns are counted from T1 (rules/her.mjs)
}

function fruit_line(game, cell) {
  const count = known_fruit(game, cell);
  if (count === 0) return '';
  return count === 1 ? WORD_CARD_FRUIT_ONE : count + WORD_CARD_FRUIT_MORE;
}

const SWEEP_AT = sweep_find_new();
const NOT_FOUND = sweep_find_new();

// What the sweep read in the place he stands in and he cannot see: its tiles (none found in any other place).
function found_at(game, cell) {
  if (cell !== game.cell || game.slot < 0 || game.world === null) return NOT_FOUND;
  return sweep_find(game, game.world.lv[game.slot], SWEEP_AT);
}

// " · north side" (" · in the middle"): the side of the place the tile lies in; nothing for no tile.
function side_words(game, x, y) {
  if (x < 0) return '';
  const side = sweep_side(game.world.lv[game.slot], x, y);
  return MID + (side === WAY_CLOSE ? WORD_CARD_MIDDLE : WORD_WAY[side] + WORD_CARD_SIDE);
}

// What the skull, the slow beat and the bolt the map marks the place with mean, one line, joined "x, y". The pod and the tracks have lines
// of their own, said later in the card. Whole meanings only: the last ones that would crowd the line out of its room are left out.
// `pieces` (emptied first): the map's piece of each meaning said, in the same order; they stand before the words.
function sign_line(game, cell, pieces) {
  const meanings = [];
  const at = found_at(game, cell);   // the place he stands in says where, out of sight
  const skull = strike_skull_at(game.strike, cell);
  const signs = known_signs(game)[cell];
  // with their sides first; when that is too long, the same meanings without them
  sign_meanings(skull, signs, [side_words(game, at.pod_x, at.pod_y), side_words(game, at.stone_x, at.stone_y)], meanings, pieces);
  if (!line_fits(meanings, pieces)) sign_meanings(skull, signs, ['', ''], meanings, pieces);
  while (meanings.length > 1 && !line_fits(meanings, pieces)) {
    meanings.pop();
    pieces.pop();
  }
  return meanings.join(', ');
}

// The skull's, the slow beat's, the bolt's and the warm stone's meanings into `meanings`, their map pieces into `pieces` (both emptied
// first); `sides` are the words after the beat's and the stone's meaning.
function sign_meanings(skull, signs, sides, meanings, pieces) {
  meanings.length = 0;
  pieces.length = 0;
  if (skull === 1) { meanings.push(WORD_CARD_SKULL); pieces.push(MAPPIECE_SKULL_20); }
  if ((signs & SIGN_BEAT) !== 0) { meanings.push(WORD_CARD_BEAT + sides[0]); pieces.push(MAPPIECE_BEAT_20); }
  if ((signs & SIGN_BOLT) !== 0) { meanings.push(WORD_CARD_BOLT + sides[1]); pieces.push(MAPPIECE_BOLT_20); }
  if ((signs & SIGN_WARM) !== 0) { meanings.push(WORD_CARD_WARM + sides[1]); pieces.push(MAPPIECE_WARM_20); }
}

function line_fits(meanings, pieces) {
  return type_w(type_clean(meanings.join(', ')), 0) + pieces.length * MAPCARD_ICON_STEP <= MSG_ROOM;
}

function pod_line(game, cell) {
  for (let i = 0; i < game.place[cell].pod.count; i++) if (known_pod(game, cell, i) === 1) return WORD_CARD_POD;
  return '';
}

// A line of names after `words`, joined with ', ': the whole of them when it fits its room, else cut at the last name that does and
// ended with the count left out, "Kinds seen · Tuikis, Hiljan +3". '' for no names. One name that alone overruns its room still stands.
function names_line(words, names) {
  if (names.length === 0) return '';
  for (let shown = names.length; shown > 1; shown--) {
    const left = names.length - shown;
    const line = words + names.slice(0, shown).join(', ') + (left > 0 ? WORD_CARD_MORE + left : '');
    if (type_w(type_clean(line), 0) <= MSG_ROOM) return line;
  }
  return words + names[0] + (names.length > 1 ? WORD_CARD_MORE + (names.length - 1) : '');
}

// The Loikas whose haunts lie in the place at `cell`, by id, named as her page names her.
function keeps_line(game, cell) {
  const names = [];
  for (let id = 0; id < ID_MAX; id++) {
    for (let part = 0; part < DAY_PART_N; part++) {
      if (known_keeps(game, cell, id * DAY_PART_N + part) === 0) continue;
      names.push(loika_name(game.night.name_no, id));
      break;
    }
  }
  return names_line(WORD_CARD_KEEPS, names);
}

// The kind the Map was paid to mark, where the land's list holds it in the place at `cell` today (state/find-kind.mjs).
function here_line(game, cell) {
  const kind = game.find_kind;
  return kind !== FIND_NONE && find_in_cell(game, kind, cell) === 1 ? names_line(WORD_CARD_HERE, [WORD_SPECIES[kind]]) : '';
}

// The kinds seen in the place at `cell`, in the kinds' order, as the game names them.
function kinds_line(game, cell) {
  const names = [];
  const kinds = known_kinds(game, cell);
  for (let sp = 0; sp < SP_N; sp++) if (((kinds >>> sp) & 1) === 1) names.push(WORD_SPECIES[sp]);
  return names_line(WORD_CARD_KINDS, names);
}

// The way to the target and its price in light, on the card of the place that is the target: "3 crossings · 30 light · +10 to the flag",
// the part after the dot left out where the flag is that place or no way to it is known, and the whole line where it would crowd its room.
// Where Go there is offered the line begins with its words. The place the walk stands in has no way: it is here.
function way_line(game, cell) {
  if (cell !== target_place(game) || cell === game.cell) return '';
  const seen = way_drawn(game, game.cell, cell) - 1;   // the card says what the map draws: its crossings, none where it draws none
  const go = map_go_there_crossings(game);   // Go there walks the way over places he has been in, which can be longer than the seen way
  if (seen < 0 && go <= 0) return WORD_WAY_NONE;   // the none-words only where neither the map nor Go there has a way
  const crossings = go > 0 ? go : seen;
  const lead = go > 0 ? WORD_GO_THERE : '';
  const count = crossings + (crossings === 1 ? WORD_WAY_CROSSING : WORD_WAY_CROSSINGS);
  const price = lead + count + MID + crossings * COST_MAP_STEP + WORD_WAY_LIGHT;
  const home = map_way_crossings(game, cell, game.start_cell);
  const full = home > 0 ? price + WORD_WAY_THEN_FLAG + home * COST_MAP_STEP + WORD_WAY_TO_FLAG : price;
  return type_w(type_clean(full), 0) > MSG_ROOM ? price : full;
}

// What the band under the top bar names the target by: the Loika's name, or the place's as the card says it.
export function target_name(loaded, game) {
  return game.target_who >= 0 ? loika_name(game.night.name_no, game.target_who) : place_name(loaded, game, target_place(game));
}

// How far she is from his place, in the words after her name: " · 2 places north", " · here" in his own place. `way`: the compass way
// to her (a WAY_* code, rules/target.mjs finder_way).
function finder_words(game, id, way) {
  const places = finder_distance(game, id);
  if (places === 0) return WORD_FIND_HERE;
  return MID + places + (places === 1 ? WORD_FIND_PLACE : WORD_FIND_PLACES) + WORD_WAY[way];
}

// The finder's line for Loika `id`: her name, when she was seen, and the way to her, "Mallow · seen today · 2 places north". What would
// crowd out its room goes in turn: when she was seen, then the way, leaving the name.
function finder_line(game, id, way) {
  const name = loika_name(game.night.name_no, id);
  const seen = known_sighting_today(game, id) === 1 ? WORD_CARD_SEEN_TODAY : WORD_CARD_SEEN_BEFORE;
  const words = finder_words(game, id, way);
  for (const line of [name + seen + words, name + words]) if (type_w(type_clean(line), 0) <= MSG_ROOM) return line;
  return name;
}

// The card's landmark lines: its line with its piece, its promise (on the line when it fits, else under it) and the gift of a found one.
function landmark_lines(loaded, game, cell, put) {
  const found = known_landmark_found(game, loaded.map, cell) === 1;
  const piece = [found ? MAPPIECE_LANDMARK_FOUND_20 : MAPPIECE_LANDMARK_Q_20];
  const first = landmark_card_line(loaded, game, cell);
  const joined = first === WORD_CARD_LANDMARK_NO_NAME && found ? first + MID + WORD_CARD_REST : '';
  if (joined !== '' && type_w(type_clean(joined), 0) + MAPCARD_ICON_STEP <= MSG_ROOM) {
    put(joined, piece);
  } else {
    put(first, piece);
    if (first !== WORD_CARD_LANDMARK_REST) put(landmark_rest_line(loaded, game, cell));
  }
  put(landmark_gift_line(loaded, game, cell));
}

// The lines of the place at `cell` after the first: what is known there, in the card's order. A full card keeps its four places (KEEP_*)
// and gives up the rest, the last first. `skip`: the id of a Loika whose line is not said (the finder's line says her).
function place_lines(loaded, game, cell, put, skip) {
  const signs = [];
  const way = way_line(game, cell);
  put(here_line(game, cell), undefined, KEEP_HERE);
  put(sign_line(game, cell, signs), signs, KEEP_SIGN);
  put(way, undefined, way === WORD_WAY_NONE ? KEEP_NONE : KEEP_PRICE);   // no price in "no way known": the Map draws the way, so it gives way
  landmark_lines(loaded, game, cell, put);
  if (cell === game.start_cell && known_has_landmark(loaded.map, cell) === 0) put(WORD_CARD_REST);   // the camp: the flag's place rests too
  who_gather(game, cell);
  for (const id of who) if (id !== skip) put(who_line(game, id));
  put(pod_line(game, cell));
  put(fruit_line(game, cell));
  put(keeps_line(game, cell));
  put(kinds_line(game, cell));
  if ((known_signs(game)[cell] & SIGN_TRACKS) !== 0) put(WORD_CARD_TRACKS);
  if (known_place_trodden(game, cell) === 1) put(WORD_CARD_TRAIL);
  if (game.cell !== game.start_cell && game.target !== game.start_cell) put(WORD_WAY_BACK, undefined, PUT_LAST);
}

// The map's pieces that stand before each line of the last card made: for each line an array of MAPPIECE_* codes, [] for none.
export const card_pieces = [];

// The card's four places, in the one order a full card keeps them (a lower number is kept over a higher): the top line (the place, and her
// line on the finder's card), the way with its price (what ✓ does and what it costs), "Here today" on a framed place, a sign. Every other
// line is given up first, the last one first, and a PUT_LAST line takes the room of the last of those: none left, it is not said.
const KEEP_TOP = 1;
const KEEP_PRICE = 2;
const KEEP_HERE = 3;
const KEEP_SIGN = 4;
const KEEP_NONE = 0;
const PUT_LAST = 9;

// Makes room in a full card for a line of `kind`: the last line that is kept by none goes; failing that a kept line goes to a line kept
// over it (the last of the lowest-kept). 0 when there is no line to give, and for a line that is neither kept nor PUT_LAST.
function room_make(lines, ranks, kind) {
  if (kind === KEEP_NONE) return 0;
  let at = ranks.lastIndexOf(KEEP_NONE);
  if (at < 0 && kind !== PUT_LAST) {
    const worst = Math.max(...ranks);
    at = worst > kind ? ranks.lastIndexOf(worst) : -1;
  }
  if (at < 0) return 0;
  lines.splice(at, 1);
  ranks.splice(at, 1);
  card_pieces.splice(at, 1);
  return 1;
}

// The `put` of a card: adds a line (not '') while there is room, and the pieces that stand before it to card_pieces. `kind`: a KEEP_* rank
// or PUT_LAST; a full card gives up its unkept lines to them (room_make).
function card_put(lines, most) {
  card_pieces.length = 0;
  const ranks = [];
  return (line, pieces, kind = KEEP_NONE) => {
    if (line === '' || (lines.length >= most && room_make(lines, ranks, kind) === 0)) return;
    lines.push(line);
    ranks.push(kind);
    card_pieces.push(pieces === undefined ? [] : pieces.slice());
  };
}

// Fills `lines` (an array, emptied first) with up to `most` lines of the card of the place at `cell`: the place's first. loaded: the page's
// files (the realm, the map file).
export function map_card_lines(loaded, game, cell, lines, most) {
  lines.length = 0;
  const put = card_put(lines, most);
  put(place_line(loaded, game, cell), undefined, KEEP_TOP);
  place_lines(loaded, game, cell, put, -1);
}

// The same for the finder on Loika `id`, to the card's own room: her line first, then the place she was last seen in, which says her no
// more. `way`: the compass way to her.
export function map_card_finder(loaded, game, id, way, lines) {
  lines.length = 0;
  const put = card_put(lines, MAPCARD_LINES);
  const cell = game.her.seen_cell[id];
  put(finder_line(game, id, way), undefined, KEEP_TOP);
  put(place_line(loaded, game, cell), undefined, KEEP_TOP);
  place_lines(loaded, game, cell, put, id);
}
