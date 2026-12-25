// The map screen opened from the field's menu (in a place at the reach, on the reach view at the whole land): its own state (open, which
// size, where the cursor is) and its bottom line. The picture is
// render/map.mjs's, drawn into the view; the screen's own state is not saved (the target it sets is the game's, state/game.mjs).
// The pad moves the cursor one place; Call changes between the reach and the whole land; back closes the map back to the field. Holding
// Call steps the layers, which main.mjs's hold does on every screen that draws the map (ui/map-layers.mjs).
import { ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_BACK } from '../data/codes.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { way_drawn_places, way_line_new } from '../state/way-line.mjs';
import { target_place } from '../state/map-target.mjs';
import { finder_next } from '../state/map-finder.mjs';
import { MAP_SIZE_REACH, MAP_SIZE_WHOLE, MAPCARD_LINES, LAYER_MIBIS, MARK_SHAPES } from '../data/map.mjs';
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H } from '../data/mapfile.mjs';
import { PHASE_MAP, PHASE_PLACE, PHASE_START } from '../data/expedition.mjs';
import {
  WORD_MAP_CLOSE, WORD_MAP_CALL_WHOLE, WORD_MAP_CALL_CLOSER, WORD_MARK_HERE, WORD_MARK_BACK, WORD_MARK_KEYS, WORD_MARK_OLDEST,
} from '../data/map-words.mjs';
import { map_reach_has } from '../render/map.mjs';
import { screen_line_set, message_lines_show } from './screen.mjs';
import { map_card_lines, map_card_finder, card_pieces, landmark_line } from './map-card.mjs';
import { known_has_landmark, known_landmark_found } from '../state/map-known.mjs';
import { type_clean } from './type.mjs';
import { once_spend } from '../state/once.mjs';
import { ONCE_MET } from '../data/once.mjs';
import { TILE_REACH, TILE_CURSOR } from '../data/probe-tiles.mjs';
import { map_layers, map_layers_forms } from './map-layers.mjs';

// open, the size shown, the cursor: the realm cell of the place the pad has chosen, and who: the Loika the finder is on, -1 for none;
// pick: the shape chosen while the row of shapes is up (his own marks), -1 when it is not; note: the card's line that says the oldest mark
// went, empty for none (it is no part of the game and not saved)
const st = { open: 0, size: MAP_SIZE_REACH, cursor: -1, who: -1, pick: -1, note: '' };
const ask = {
  size: MAP_SIZE_REACH, cursor: -1, bump: 0, layers: 0, way: new Int16Array(MAP_CELLS), way_n: 0, line: way_line_new(), pick: -1,
};
const card = [];   // the lines of the card under the cursor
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
  ask.pick = st.open === 1 ? st.pick : -1;
  const target = target_place(game);
  ask.way_n = target >= 0 && game.phase !== PHASE_START ? way_drawn_places(game, game.cell, target, ask.way, ask.line) : 0;
  return ask;
}

// Opens the map with the cursor on his place: at the reach from a place, at the whole land from the reach view (the reach already).
export function map_open(game) {
  // the reach's square and the cursor's frame join the Probe's signs on the map's first sight
  once_spend(game.once, ONCE_MET + TILE_REACH);
  once_spend(game.once, ONCE_MET + TILE_CURSOR);
  st.open = 1;
  st.size = game.phase === PHASE_MAP ? MAP_SIZE_WHOLE : MAP_SIZE_REACH;
  st.cursor = game.cell;
  st.who = -1;
  st.pick = -1;
  st.note = '';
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
  const shown = (cell) => (st.size === MAP_SIZE_REACH ? map_reach_has(game, cell) : 1);
  const id = finder_next(game, st.who, action === ACT_RIGHT || action === ACT_DOWN ? 1 : -1, shown);
  if (id < 0) return 0;
  st.who = id;
  st.cursor = game.her.seen_cell[id];
  return 1;
}

// The pad: in the Mibis layer the finder's, else (or with no Loika to go to) the cursor's place to place.
function pad_press(game, action) {
  if (map_layers() === LAYER_MIBIS && finder_step(game, action) === 1) return;
  st.who = -1;
  cursor_move(game, action);
}

// Is the row of shapes up: 1 while he picks the shape of a mark to drop.
export function map_picking() {
  return st.open === 1 && st.pick >= 0 ? 1 : 0;
}

// The shape the row is on.
export function map_pick_shape() {
  return st.pick;
}

// The check button on his own place, at the reach, in a place, with no target set: opens the row of shapes. Returns 0 anywhere else, and
// then the button means what it means on any place (a target set is cleared by it first, and a second press opens the row).
export function map_pick_open(game) {
  const here = st.size === MAP_SIZE_REACH && st.cursor === game.cell && game.phase === PHASE_PLACE;
  if (!here || game.target >= 0 || game.target_who >= 0) return 0;
  st.pick = 0;
  st.note = '';
  return 1;
}

// The mark is dropped: the row goes, and the card says so when the ninth took the place of the oldest.
export function map_pick_done(oldest_went) {
  st.pick = -1;
  st.note = oldest_went === 1 ? WORD_MARK_OLDEST : '';
}

// ◀ ▶ move along the row of shapes, round; back puts the row away and leaves the map up; the other keys do nothing.
function pick_key(action) {
  if (action === ACT_BACK) st.pick = -1;
  else if (action === ACT_LEFT) st.pick = (st.pick + MARK_SHAPES - 1) % MARK_SHAPES;
  else if (action === ACT_RIGHT) st.pick = (st.pick + 1) % MARK_SHAPES;
}

// One press on the map: the pad moves the cursor, Call changes the size, back closes it. The check button's target is main-keys.mjs's;
// every other key does nothing here. While the row of shapes is up it takes the keys.
export function map_key(game, action) {
  st.note = '';
  if (st.pick >= 0) pick_key(action);
  else if (action === ACT_BACK) st.open = 0;
  else if (action === ACT_CALL) size_change(game);
  else if (PAD[action] !== undefined) pad_press(game, action);
}

// The card of the place under the cursor in the message box: the place's line and the next three that hold, or the finder's.
// loaded: the page's files; way: the compass way to the Loika the finder is on (rules/target.mjs finder_way).
export function map_card_show(loaded, game, way) {
  if (st.pick >= 0) { card.length = 0; card_pieces.length = 0; card.push(WORD_MARK_HERE); card_pieces.push([]); }
  else if (st.who >= 0) map_card_finder(loaded, game, st.who, way, card);
  else map_card_lines(loaded, game, st.cursor, card, MAPCARD_LINES);
  if (st.note !== '') {
    card.length = Math.min(card.length, MAPCARD_LINES - 1);
    card_pieces.length = card.length;
    card.unshift(st.note);
    card_pieces.unshift([]);
  }
  message_lines_show(card.map(type_clean), -1, 0, card_pieces);
}

// The bottom line while the map is up: back closes it, the state of the layers and what Call changes to, then the hold's hint. While the
// row of shapes is up it says what its keys do.
export function map_line_show() {
  if (st.pick >= 0) { screen_line_set('', WORD_MARK_BACK, false, WORD_MARK_KEYS); return; }
  screen_line_set('', WORD_MAP_CLOSE, false, map_layers_forms(st.size === MAP_SIZE_REACH ? WORD_MAP_CALL_WHOLE : WORD_MAP_CALL_CLOSER));
}

const PEEK_LANDMARK_NEAR = 2;   // look around names a found landmark on his tile or this many tiles from it

// The bottom line of look around: the name and what it is of a found landmark that stands on his tile or within PEEK_LANDMARK_NEAR tiles of
// it in the place he is in; '' for none (a landmark not found is not named).
export function peek_landmark_line(loaded, game) {
  const cell = game.cell;
  if (known_has_landmark(loaded.map, cell) === 0 || known_landmark_found(game, loaded.map, cell) === 0) return '';
  if (Math.max(Math.abs(loaded.map.lm_x[cell] - game.x), Math.abs(loaded.map.lm_y[cell] - game.y)) > PEEK_LANDMARK_NEAR) return '';
  return landmark_line(loaded, game, cell);
}
