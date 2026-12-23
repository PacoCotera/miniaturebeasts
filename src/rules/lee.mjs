// In her lee: a grown Azkon at his heel shields him from the storm. With rain over the place he has stopped (his last press was no step),
// she is his partner at his heel, her kind has the help (data/partner.mjs PARTNER_LEE_KINDS), and she stands beside him (the tile he left),
// she plants herself at his side: a strike cannot take a plate from his Probe there (rules/strike.mjs) and the open-ground sign stays
// silent (rules/signs.mjs). Told to stay she gives none, and a young one is never the partner (rules/partner.mjs). Reads only.
import { MAP_W } from '../data/expedition.mjs';
import { PARTNER_LEE_KINDS } from '../data/partner.mjs';
import { game_here } from '../state/game.mjs';
import { weather_rain } from '../state/weather.mjs';
import { partner_heel } from '../state/partner-lights.mjs';

// Is he in her lee now?
export function partner_lee(game) {
  if (game.still === 0 || partner_heel(game) === 0) return 0;
  if (PARTNER_LEE_KINDS.indexOf(game.dock.mibi_sp[game.partner]) < 0) return 0;
  if (!weather_rain(game.weather, game.cell % MAP_W)) return 0;
  const place = game_here(game);
  const dx = Math.abs(place.pt_x - game.x);
  const dy = Math.abs(place.pt_y - game.y);
  return place.pt_x >= 0 && dx <= 1 && dy <= 1 && dx + dy > 0 ? 1 : 0;
}
