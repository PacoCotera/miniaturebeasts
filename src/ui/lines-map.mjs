// The words of the maps and the edge for the bars and the message box: the line that says what the next step across an edge costs, and the
// messages of the map that need numbers or the place's word. Pure: strings in, strings out, no LVGL call. The sentences are the editor's,
// by code (data/words.mjs). Joined to their codes by ui/line-table.mjs.
import { COST_MAP_STEP } from '../data/day.mjs';
import { WORD_EDGE_COST, WORD_NEXT_DOOR, WORD_LAND_NAME, WORD_EXPLORED } from '../data/words.mjs';
import {
  WORD_STORM_IN, WORD_STORM_BEHIND, WORD_STORM_LIGHT, WORD_MAP_AHEAD, WORD_MAP_CLIFF, WORD_MAP_FOG, WORD_MAP_RANGE_EDGE,
  WORD_MAP_SCREE, WORD_MAP_BANK, WORD_MAP_MORE_LAND, WORD_MAP_HIGH_CLIFFS, WORD_MAP_SHORE, WORD_SIGN_POD, WORD_SIGN_TRACKS,
  WORD_SIGN_BEAT, WORD_SIGN_BOLT, WORD_SIGN_WARM, WORD_FAR_LAND, WORD_LAND_NEW_A, WORD_LAND_END, WORD_LAND_NEW, WORD_START_COLD,
  WORD_TOWARD, WORD_AT_START, WORD_ARRIVE_LANDMARK_TOLD, WORD_CARD_LANDMARK,
} from '../data/map-words.mjs';
import {
  AHEAD_NONE, AHEAD_LAND, AHEAD_FOG, AHEAD_RANGE, AHEAD_SHORE, AHEAD_HIGH_CLIFFS, AHEAD_MORE_LAND, AHEAD_FAR_LAND,
  SIDE_CLIFF, SIDE_SCREE, SIDE_BANK,
  SIGN_BEAT, SIGN_POD, SIGN_TRACKS, SIGN_BOLT, SIGN_WARM,
} from '../data/map.mjs';
import { GAP_NONE, GAP_IN, GAP_BEHIND } from '../data/weather.mjs';
import { text_cap, MID } from './text.mjs';
import { type_clean, type_w, MSG_ROOM } from './type.mjs';

// Facing an edge the next step crosses, the bottom line says what it costs, alone. Empty otherwise.
export function lines_map_edge(st) {
  return st.edge ? COST_MAP_STEP + WORD_EDGE_COST : '';
}

// The Call's round reached next door: how many cells it lifted a part of, or the plain line when none is counted.
export function lines_map_next_door(st) {
  return WORD_NEXT_DOOR[0] + (st.msg_a === 0 ? WORD_NEXT_DOOR[1] : st.msg_a + (st.msg_a === 1 ? WORD_NEXT_DOOR[2] : WORD_NEXT_DOOR[3]));
}

// The start map's storm words for the cell under the cursor (status.storm, rules/weather.mjs weather_start_gap); empty with no storm.
export function lines_map_storm(gap) {
  if (gap === GAP_NONE) return '';
  if (gap === GAP_IN) return WORD_STORM_IN;
  if (gap === GAP_BEHIND) return WORD_STORM_BEHIND;
  return WORD_STORM_LIGHT[0] + gap + WORD_STORM_LIGHT[1];
}

// The start map's middle: the place and the storm's words (the reference's first-placement forms), the storm alone, then the place.
// A place that brings him nearer a land beyond (status.start_toward) says so after its name; the form without it follows each. Where the
// name is too long for it, "toward <land>" stands alone just before the bare name.
export function lines_map_start(st, land) {
  const plain = start_forms(st, land);
  if (st.start_toward < 0) return plain;
  const way = WORD_TOWARD + WORD_FAR_LAND[st.start_toward];
  const toward = start_forms(st, land + MID + way);
  const forms = plain.flatMap((form, i) => [toward[i], form]).filter((form, i, all) => all.indexOf(form) === i);
  forms.splice(forms.length - 1, 0, way);
  return forms;
}

function start_forms(st, land) {
  const storm = lines_map_storm(st.storm);
  if (st.start_cold !== 1) return storm === '' ? [land] : [land + MID + storm, storm, land];
  // a start with no bolt, after the first expedition: its words are kept before the storm's; the place's name goes when they are long
  const cold = WORD_START_COLD;
  if (storm === '') return [land + MID + cold, cold, land];
  return [land + MID + storm + MID + cold, land + MID + cold, cold, land + MID + storm, storm, land];
}

// The words for a cell the map shows no land for, by status.ahead.
const BEYOND_WORDS = [];
BEYOND_WORDS[AHEAD_FOG] = WORD_MAP_FOG;
BEYOND_WORDS[AHEAD_RANGE] = WORD_MAP_RANGE_EDGE;
BEYOND_WORDS[AHEAD_SHORE] = WORD_MAP_SHORE;
BEYOND_WORDS[AHEAD_HIGH_CLIFFS] = WORD_MAP_HIGH_CLIFFS;
BEYOND_WORDS[AHEAD_MORE_LAND] = WORD_MAP_MORE_LAND;

// The words of the side he faces when it does not open: the reference's es, '' when it opens.
function side_words(st) {
  if (st.ahead_cliff === SIDE_SCREE) return WORD_MAP_SCREE;
  if (st.ahead_cliff === SIDE_BANK) return WORD_MAP_BANK;
  return st.ahead_cliff === SIDE_CLIFF ? WORD_MAP_CLIFF : '';
}

// What lies in the cell he faces (status.ahead, rules/map-ahead.mjs): its land or its landmark's name once he has been in, "fog" while
// the map does not show it, the reach's edge, or the words for a step off the land.
function beyond_words(st) {
  if (st.ahead === AHEAD_FAR_LAND) return WORD_FAR_LAND[st.ahead_kind];
  if (st.ahead === AHEAD_LAND) return st.ahead_name === '' ? WORD_LAND_NAME[st.ahead_land] : st.ahead_name;
  return BEYOND_WORDS[st.ahead];
}

// The signs a cell carries, as the reference's signWords says them: in its order, joined by a comma. (The map card says what the
// slow beat and the bolt mean instead, ui/map-card.mjs.)
function sign_words(signs) {
  const names = [];
  if ((signs & SIGN_BEAT) !== 0) names.push(WORD_SIGN_BEAT);
  if ((signs & SIGN_POD) !== 0) names.push(WORD_SIGN_POD);
  if ((signs & SIGN_TRACKS) !== 0) names.push(WORD_SIGN_TRACKS);
  if ((signs & SIGN_BOLT) !== 0) names.push(WORD_SIGN_BOLT);
  if ((signs & SIGN_WARM) !== 0) names.push(WORD_SIGN_WARM);
  return names.join(', ');
}

// A cell's words and, after them, the signs it carries.
function with_signs(words, signs) {
  const named = sign_words(signs);
  return named === '' ? words : words + MID + named;
}

// Where he stands: the place's word or its landmark's name once he has been in, and "explored" once walked.
function here_words(st, land) {
  return (st.here_name === '' ? land : st.here_name) + (st.walked ? MID + WORD_EXPLORED : '');
}

// The reach view's middle (the reference's mapContext): where he stands with the signs of his place, then the cell he faces and the side to
// it with its signs, longest first. A side that does not open is never cut away: the cell beyond goes first, then the signs.
// land: the place's word, lower case, which stands for the place's name until he has been in it.
export function lines_map_reach(st, land) {
  const here = here_words(st, land);
  if (st.ahead === AHEAD_NONE) return [here];
  const side = side_words(st);
  const there = side === '' ? beyond_words(st) : side + MID + beyond_words(st);
  const full = WORD_MAP_AHEAD + with_signs(there, st.ahead_signs);
  const short = WORD_MAP_AHEAD + (side === '' ? there : side);
  const head = with_signs(here, st.here_signs);
  const plain = [here + MID + full, full, here + MID + short, short];
  const signed = [head + MID + full, head + MID + short, head, here + MID + full, full];
  // facing out of the land, what lies ahead comes first: his own place's signs never crowd it out
  const out_of_land = st.ahead === AHEAD_FAR_LAND || st.ahead === AHEAD_MORE_LAND;
  const lead = [head + MID + full, here + MID + full, full, head + MID + short, here + MID + short, short, head];
  const forms = head === here ? plain : out_of_land ? lead : signed;
  if (side !== '') forms.push(side);
  forms.push(here);
  return forms.filter((form, i) => forms.indexOf(form) === i);
}

// The line for a land he walks into (msg_a: its LANDK_ kind); the first time ever (msg_b 1) it adds that the ground is new.
export function lines_map_land_named(st) {
  return WORD_LAND_NEW_A + WORD_FAR_LAND[st.msg_a] + WORD_LAND_END + (st.msg_b === 1 ? WORD_LAND_NEW : '');
}

// The place's name, the first time he is in it (land: the place's word, lower case); back in the flag's place (msg_a 1), where he ends it.
// A place that holds a landmark says that instead, read as he came in (msg_b): not found, "A landmark is here. Go find it."; found (its
// name is st.lm_name), "<Name> · a landmark", the name alone where that would be wider than the box.
export function lines_map_place_named(st, land) {
  if (st.msg_a === 1) return WORD_AT_START;
  if (st.msg_b === 1) return WORD_ARRIVE_LANDMARK_TOLD;
  if (st.msg_b === 2 && st.lm_name !== '') {
    const line = st.lm_name + WORD_CARD_LANDMARK;
    return type_w(type_clean(line), 0) > MSG_ROOM ? st.lm_name : line;
  }
  return text_cap(land);
}
