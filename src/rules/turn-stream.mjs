// The world turn's one stream (the reference's regionTurn :4034-4085): makeRng(hash(seed, 'turn', t)), drawn from in this order: the
// realm's creatures roam (rules/roam.mjs), then each cell the storm marked (the stones' and the strike marks' draws; the cups fill with
// none), then what arrives (rules/turn-arrive.mjs: the bloom's far cell; the ground pods' draws, the young and a missing kind's herd
// are not built yet, docs/differences.md).
import { dice_draw_isi, dice_stream_new } from './dice.mjs';
import { roam_turn } from './roam.mjs';
import { turn_storm } from './turn-storm.mjs';
import { turn_arrive } from './turn-arrive.mjs';

const TURN_TAG = 'turn';

// The turn of night t: the stream, the roam. Returns how many creatures moved to another cell. A game with no world (a test's)
// turns nothing here.
export function turn_stream_run(game) {
  if (game.world === null) return 0;
  const st = dice_stream_new(dice_draw_isi(game.trip.seed, TURN_TAG, game.trip.turn));
  const moved = roam_turn(game.roster, game.world.realm, st);
  turn_storm(game, st);
  turn_arrive(game, st);
  return moved;
}
