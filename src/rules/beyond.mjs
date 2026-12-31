// The land beyond the Meadows, told on the start map (owner line 2026-12-31 09:20): once his first pod is home, each side of the map
// that has a baked land beyond it carries that land's name. The rules say which sides, and which places the chips keep clear of (the
// start places, the cursor, the flag, his own marks and the partner's ring); ui/beyond-marks.mjs stands them. Writes only the record.
import { first_walk } from './first-walk.mjs';
import { once_has } from '../state/once.mjs';
import { ONCE_BEYOND } from '../data/once.mjs';
import { PHASE_START, MAP_W, MAP_H } from '../data/expedition.mjs';
import { LAND_BAKED, SIGN_BOLT, SIGN_WARM } from '../data/map.mjs';
import { TIER_RANGE } from '../data/fit.mjs';
import { MSG_NONE, MSG_PLACE_NAMED, MSG_LAND_NAMED } from '../data/codes.mjs';
import { game_set_msg } from '../state/game.mjs';
import { realm_land_at, realm_land_kind, realm_first_cell } from '../state/realm.mjs';
import { ring_extra } from '../state/ring.mjs';
import { weather_band_bolt_column } from './weather.mjs';

// The realm cells of what a chip must not cover: the places a start can be chosen at, the cursor, the flag, his own marks, every sign the
// start map draws (the bolts and warm stones of the set-out, the storm band's bolt), and the square of the partner's ring round the cursor.
function clear_fill(out, game, realm, signs) {
  out.length = 0;
  for (let i = 0; i < realm.start_n; i++) out.push(realm.start_cell[i]);
  out.push(game.cursor);
  if (game.last_start >= 0) out.push(game.last_start);
  for (let i = 0; i < game.own_marks.count; i++) out.push(game.own_marks.cell[i]);
  for (let cell = 0; cell < signs.length; cell++) if ((signs[cell] & (SIGN_BOLT | SIGN_WARM)) !== 0) out.push(cell);
  const bolt = weather_band_bolt_column(game, realm.seed, realm_first_cell(realm, game.trip.atlas));   // a cell of the top row
  if (bolt >= 0) out.push(bolt);
  if (ring_extra(game) === 0) return;
  const range = TIER_RANGE[game.dock.tier] + 1;
  const col = game.cursor % MAP_W;
  const row = (game.cursor / MAP_W) | 0;
  for (let down = Math.max(0, row - range); down <= Math.min(MAP_H - 1, row + range); down++) {
    for (let across = Math.max(0, col - range); across <= Math.min(MAP_W - 1, col + range); across++) {
      out.push(down * MAP_W + across);
    }
  }
}

// Fills status.start_beyond[side] for the four sides N, S, W, E with the LANDK_ kind of the baked land beyond that side of the land at
// atlas slot `slot` (the land in play; the Meadows are kind 0), else -1, and status.start_clear with the cells to keep clear. All -1
// before the first pod is home and on every screen but the start map.
export function beyond_fill(status, game, realm, slot) {
  const shown = game.phase === PHASE_START && (first_walk(game) === 0 || once_has(game.once, ONCE_BEYOND) === 1);
  for (let side = 0; side < 4; side++) {
    const beside = realm_land_at(realm, slot, side);
    status.start_beyond[side] = shown && beside >= LAND_BAKED ? realm_land_kind(realm, beside - LAND_BAKED) : -1;
  }
  if (shown) clear_fill(status.start_clear, game, realm, status.start_signs);
}

// The box after a crossing: the land's name, at its first crossing or when the box holds nothing or only a place's name (so it never
// covers a line that matters, such as the skull's).
export function beyond_land_named(game, world, opened) {
  if (opened === 1 || game.msg_kind === MSG_NONE || game.msg_kind === MSG_PLACE_NAMED)
    game_set_msg(game, MSG_LAND_NAMED, realm_land_kind(world.realm, world.slot), opened);
}
