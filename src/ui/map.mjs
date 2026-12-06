// The map screen opened from the field's menu (in a place at the reach, on the reach view at the whole land): its own state (open, which
// size, where the cursor is) and its bottom line. The picture is
// render/map.mjs's, drawn into the view; the screen's own state is not saved (the target it sets is the game's, state/game.mjs).
// The pad moves the cursor one place; Call changes between the reach and the whole land; back closes the map back to the field. Holding
// Call steps the layers, which main.mjs's hold does on every screen that draws the map (ui/map-layers.mjs).
import { ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_BACK } from '../data/codes.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { ID_MAX } from '../data/night.mjs';
import { map_way_places } from '../state/map-way.mjs';
import { target_place } from '../state/map-target.mjs';
import { finder_list } from '../state/map-finder.mjs';
import { MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAPCARD_LINES, LAYER_MIBIS } from '../data/map.mjs';
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H } from '../data/mapfile.mjs';
import { PHASE_MAP, PHASE_START } from '../data/expedition.mjs';
import { WORD_MAP_CLOSE, WORD_MAP_CALL_WHOLE, WORD_MAP_CALL_CLOSER } from '../data/map-words.mjs';
import { map_reach_has } from '../render/map.mjs';
import { screen_line_set, message_lines_show } from './screen.mjs';
import { map_card_lines, map_card_finder } from './map-card.mjs';
import { type_clean } from './type.mjs';
import { map_layers, map_layers_forms } from './map-layers.mjs';

// open, the size shown, the cursor: the realm cell of the place the pad has chosen, and who: the Loika the finder is on, -1 for none (it is
// no part of the game and not saved)
const st = { open: 0, size: MAP_SIZE_REACH, cursor: -1, who: -1 };
const ask = { size: MAP_SIZE_REACH, cursor: -1, bump: 0, layers: 0, way: new Int16Array(MAP_CELLS), way_n: 0 };
const card = [];   // the lines of the card under the cursor
const found = new Int16Array(ID_MAX);   // the finder's list, filled for each press of the pad
const PAD = [];   // the places across and down one press of the pad moves the cursor, by action
PAD[ACT_UP] = [0, -1];
PAD[ACT_DOWN] = [0, 1];
PAD[ACT_LEFT] = [-1, 0];
PAD[ACT_RIGHT] = [1, 0];

export function map_is_open() {
  return st.open;
}

// The size the map is shown at: the one chosen while it is open, else the reach (what the reach view shows).
export function map_size() {
  return st.open === 1 ? st.size : MAP_SIZE_REACH;
}

// The realm cell of the cursor while the menu's map is open, else -1: the reach view before a place has none.
export function map_cursor() {
  return st.open === 1 ? st.cursor : -1;
}

// What the screen asks of the map's draw (render/map.mjs map_draw), one record filled for each draw: the layers are the same on the three
// screens that draw the map (ui/map-layers.mjs). bump: the pixels the pawn's jitter has moved him across, from the effects (main-fx.mjs).
export function map_ask(game, bump) {
  ask.size = map_size();
  ask.cursor = map_cursor();
  ask.layers = map_layers();
  ask.bump = bump;
  const target = target_place(game);
  ask.way_n = target >= 0 && game.phase !== PHASE_START ? map_way_places(game, game.cell, target, ask.way) : 0;
  return ask;
}

// Opens the map with the cursor on his place: at the reach from a place, at the whole land from the reach view (the reach already).
export function map_open(game) {
  st.open = 1;
  st.size = game.phase === PHASE_MAP ? MAP_SIZE_WHOLE : MAP_SIZE_REACH;
  st.cursor = game.cell;
  st.who = -1;
}

// Opens the map on Loika `id` (her page's "Find her"): the cursor on the place she was last seen in, at the reach when that is a place the
// reach shows, else at the whole land.
export function map_open_on(game, id) {
  map_open(game);
  st.who = id;
  st.cursor = game.her.seen_cell[id];
  if (st.size === MAP_SIZE_REACH && map_reach_has(game, st.cursor) === 0) st.size = MAP_SIZE_WHOLE;
}

// The pad moves the cursor one place, and no further than the places the size shows: at the reach the square the Probe reaches, at the
// whole land the land (its window scrolls after it).
function cursor_move(game, action) {
  const col = st.cursor % MAPFILE_CELLS_W + PAD[action][0];
  const row = ((st.cursor / MAPFILE_CELLS_W) | 0) + PAD[action][1];
  if (col < 0 || row < 0 || col >= MAPFILE_CELLS_W || row >= MAPFILE_CELLS_H) return;
  const cell = row * MAPFILE_CELLS_W + col;
  if (st.size === MAP_SIZE_REACH && map_reach_has(game, cell) === 0) return;
  st.cursor = cell;
}

// Call changes the size; the cursor stays where the new size shows its place, else goes back to his place.
function size_change(game) {
  st.size = st.size === MAP_SIZE_REACH ? MAP_SIZE_WHOLE : MAP_SIZE_REACH;
  if (st.size === MAP_SIZE_REACH && map_reach_has(game, st.cursor) === 0) { st.cursor = game.cell; st.who = -1; }
}

// The Loika the finder is on, or -1: the cursor stands on the place she was last seen in.
export function map_finding() {
  return st.open === 1 ? st.who : -1;
}

// The Mibis layer's pad: the cursor goes from one named Loika's sighting to the next in the order of state/map-finder.mjs (right and down
// on, left and up back, round), over those the size shows. Returns 0 where there is none to go to, and then the pad
// moves the cursor from place to place instead.
function finder_step(game, action) {
  const listed = finder_list(game, found);
  let at = -1;
  for (let i = 0; i < listed; i++) if (found[i] === st.who) at = i;
  const dir = action === ACT_RIGHT || action === ACT_DOWN ? 1 : -1;
  for (let k = 1; k <= listed; k++) {
    const id = found[at < 0 ? k - 1 : (((at + dir * k) % listed) + listed) % listed];
    const cell = game.her.seen_cell[id];
    if (st.size === MAP_SIZE_REACH && map_reach_has(game, cell) === 0) continue;
    st.who = id;
    st.cursor = cell;
    return 1;
  }
  return 0;
}

// The pad: in the Mibis layer the finder's, else (or with no Loika to go to) the cursor's place to place.
function pad_press(game, action) {
  if (map_layers() === LAYER_MIBIS && finder_step(game, action) === 1) return;
  st.who = -1;
  cursor_move(game, action);
}

// One press on the map: the pad moves the cursor, Call changes the size, back closes it. The check button's target is main-keys.mjs's;
// every other key does nothing here.
export function map_key(game, action) {
  if (action === ACT_BACK) st.open = 0;
  else if (action === ACT_CALL) size_change(game);
  else if (PAD[action] !== undefined) pad_press(game, action);
}

// The card of the place under the cursor in the message box: the place's line and the next two that hold, or the finder's.
// loaded: the page's files.
export function map_card_show(loaded, game) {
  if (st.who >= 0) map_card_finder(loaded, game, st.who, card, MAPCARD_LINES);
  else map_card_lines(loaded, game, st.cursor, card, MAPCARD_LINES);
  message_lines_show(card.map(type_clean), -1, 0);
}

// The bottom line while the map is up: back closes it, the state of the layers and what Call changes to, then the hold's hint.
export function map_line_show() {
  screen_line_set('', WORD_MAP_CLOSE, false, map_layers_forms(st.size === MAP_SIZE_REACH ? WORD_MAP_CALL_WHOLE : WORD_MAP_CALL_CLOSER));
}
