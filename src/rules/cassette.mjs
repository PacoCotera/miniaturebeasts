// The cassettes of the realm (data/cassette.mjs): one lies by a wild one's place (a Loika's bed, an Untuva's bush) when he comes to know
// the next of her kind: cassette n of a kind waits until he knows CASSETTE_KNOWN_STEPS[n] of it, the rare one 21. It lies by a known one
// who is in his place and owns none. ✓ in front of it opens its card, a second ✓ takes it into one place of the satchel. The set is the
// platform's (platform/cassettes.mjs); what this file keeps is where each one is (state/cassette.mjs). Writes only through state/.
import { CHECK_NONE, CHECK_LOOK_CASSETTE, CHECK_TAKE_CASSETTE, MSG_CASSETTE_FULL, MSG_TOOK_CASSETTE } from '../data/codes.mjs';
import { HAB_N, REC_NOTED } from '../data/habit.mjs';
import { ID_MAX } from '../data/night.mjs';
import { SATCHEL } from '../data/hold.mjs';
import {
  CASSETTE_NONE, CASSETTE_BLOCK, CASSETTE_GROUND,
} from '../data/cassette.mjs';
import {
  CASSETTE_SP_LOIKA, CASSETTE_SP_UNTUVA, CASSETTE_BLOCK_SP, CASSETTE_KNOWN_STEPS, CASSETTE_SPOT_PLACE, CASSETTE_SPOT_STOPS,
  CASSETTE_SPOT_STONE,
  CASSETTE_REACH, CASSETTE_SP_RUPAR as SP_RUPAR, CASSETTE_SP_TUIKIS as SP_TUIKIS,
} from '../data/cassette-kinds.mjs';
import { game_here, game_events_clear, game_msg_clear, game_count_press, game_set_msg } from '../state/game.mjs';
import { book_lies } from './book.mjs';
import { note_cassette_lies } from './notes.mjs';
import { night_rec, night_is_named } from '../state/night.mjs';
import { hold_stack_count } from '../state/hold.mjs';
import {
  cassette_put, cassette_own, cassette_take, cassette_card_set, cassette_visit_set, cassette_carried, cassette_waits, cassette_at,
} from '../state/cassette.mjs';
import { FRONT_BUSH, FRONT_CASSETTE, front_stops } from './front.mjs';
import { haunt_tile, bed_kept } from './bed.mjs';
import { haunts_beside } from './haunts.mjs';
import { round_last_bush, round_cassette_thing, round_cassette_stone } from './pod-stop.mjs';
import { stand_haunt_free, stand_hidden, stand_on, STAND_SET, STAND_POD, STAND_SLAB, STAND_LEFT } from './stand.mjs';

// Does he know wild one `id` of kind `sp`? A Loika: all three habits noted (the bar her own pod stands on). Any other kind: one habit.
function known(game, id, sp) {
  let noted = 0;
  for (let hab = 1; hab < HAB_N; hab++) noted += (night_rec(game.night, id, hab) & REC_NOTED) !== 0 ? 1 : 0;
  return sp === CASSETTE_SP_LOIKA ? (noted === HAB_N - 1 ? 1 : 0) : (noted > 0 ? 1 : 0);
}

// How many of kind `sp` he knows, counted from the habit records (not saved).
function known_count(game, sp) {
  let count = 0;
  for (let id = 0; id < ID_MAX; id++) {
    if (night_is_named(game.night, id) === 1 && game.night.name_no[id] >> 8 === sp && known(game, id, sp) === 1) count += 1;
  }
  return count;
}

// Does wild one `id` of the land in play own a cassette already (one lies by her, rides in the satchel or is home)? Ids repeat in every land.
function owns(game, id) {
  const cassettes = game.cassette;
  for (let k = 0; k < cassettes.count; k++) if (cassettes.owner[k] === id && cassettes.land[k] === game.trip.atlas) return 1;
  return 0;
}

// Is (x, y) closer to the thing the cassette lies beside than the kind's gap: under her own picture (a hole's or a burrow's)?
function too_close(ctx, x, y) {
  return ctx.gap > 1 && Math.max(Math.abs(x - ctx.cx), Math.abs(y - ctx.cy)) < ctx.gap ? 1 : 0;
}

// How many tiles clear of its thing a cassette of block `block` lies: a Rupar's hole and a Tuikis's burrow
// are drawn over the tiles touching them.
function gap_of(block) {
  return CASSETTE_BLOCK_SP[block] === SP_RUPAR || CASSETTE_BLOCK_SP[block] === SP_TUIKIS ? 2 : 1;
}

// Is (x, y) a tile a cassette may lie on: ground a Loika may stand on inside the place's reach, with nothing on it (no stone, pod, slab,
// Loika or other cassette), no picture drawn over it (a crown hid the Tuliko's) and not the tile of any site (a bed is one).
function spot_free(ctx, x, y) {
  const { game, lv } = ctx;
  if (too_close(ctx, x, y) === 1) return 0;
  const held = STAND_SET | STAND_POD | STAND_SLAB | STAND_LEFT;
  if (stand_haunt_free(ctx, x, y) === 0 || stand_hidden(lv, x, y) === 1 || (stand_on(game, lv, x, y, -1) & held) !== 0) return 0;
  if (cassette_at(game.cassette, game.trip.atlas, game.cell, x, y) !== CASSETTE_NONE) return 0;
  const sites = lv.cw ? lv.cw.sites : { count: 0 };
  for (let site = 0; site < sites.count; site++) if (sites.x[site] === x && sites.y[site] === y) return 0;
  return 1;
}

// The free tile (y * 256 + x) nearest `at` (y * 256 + x), never its own tile, at least `gap` and at most `reach` tiles from it; -1 when
// none lies near. A gap of 2 leaves the tiles touching `at` alone (a hole's or burrow's picture is drawn over them).
function beside(game, lv, at, reach = Infinity, gap = 1) {
  const near = haunts_beside(at & 255, at >> 8, spot_free, { game, lv, self: -1, gap, cx: at & 255, cy: at >> 8 });
  if (near < 0) return -1;
  const x = near & 63, y = near >> 6;
  const apart = Math.max(Math.abs(x - (at & 255)), Math.abs(y - (at >> 8)));
  return apart > reach ? -1 : y * 256 + x;   // haunts_beside's tile is y * TILE_KEY (64) + x
}

// Where the cassette of block `block` lies for creature `i` of this place: { tile (y * 256 + x), spot }, tile -1 when no free tile is near.
// A Loika's: beside her bed, else beside the first of her other haunts. An Untuva's: beside the bush of her last stop, else beside the
// tile where she stands now. Another kind's: beside the thing its words name, at most CASSETTE_REACH tiles from it.
function place_of(game, lv, i, block) {
  const pl = game_here(game), id = pl.cr_id[i];
  if (CASSETTE_BLOCK_SP[block] === CASSETTE_SP_LOIKA) {
    const bed = haunt_tile(lv, pl, i);
    const kept = bed >= 0 || game.her.keep_cell[id] !== game.cell ? bed : bed_kept(game, id);   // else the bed her page keeps in this place
    return { tile: kept >= 0 ? beside(game, lv, kept) : -1, spot: CASSETTE_SPOT_PLACE };
  }
  if (CASSETTE_BLOCK_SP[block] !== CASSETTE_SP_UNTUVA) {
    const thing = round_cassette_thing(lv, id, block);
    const spot = round_cassette_stone(lv, id, block) === 1 ? CASSETTE_SPOT_STONE : CASSETTE_SPOT_PLACE;
    return { tile: thing < 0 ? -1 : beside(game, lv, thing, CASSETTE_REACH, gap_of(block)), spot };
  }
  const slot = round_last_bush(game, lv, id);
  if (slot >= 0) return { tile: beside(game, lv, lv.feat_y[slot] * 256 + lv.feat_x[slot]), spot: CASSETTE_SPOT_PLACE };
  return { tile: beside(game, lv, pl.cr_y[i] * 256 + pl.cr_x[i]), spot: CASSETTE_SPOT_STOPS };
}

const RUPAR_BLOCK = 2;   // the block of CASSETTE_BLOCK_SP that is the Rupar's: her cassettes lie by her hole

// The tile (y * 256 + x) of the den, her hole, of wild one `id` of kind `sp` when she is a Rupar, else -1: the thing her cassette lies
// beside (render/holes.mjs draws it; the scene carries this question, as render may not ask the rules).
export function cassette_den_tile(level, sp, id) {
  return sp === CASSETTE_BLOCK_SP[RUPAR_BLOCK] ? round_cassette_thing(level, id, RUPAR_BLOCK) : -1;
}

// The next cassette of the block of kind `sp` that has not come to lie, or -1: the lowest number made and waiting.
function next_waiting(cassettes, block) {
  for (let k = block * CASSETTE_BLOCK; k < (block + 1) * CASSETTE_BLOCK; k++) if (cassette_waits(cassettes, k) === 1) return k;
  return -1;
}

// Does a cassette lie in the place he is in already?
function lies_here(game) {
  const cassettes = game.cassette;
  for (let k = 0; k < cassettes.count; k++) {
    if (cassettes.state[k] === CASSETTE_GROUND && cassettes.land[k] === game.trip.atlas && cassettes.cell[k] === game.cell) return 1;
  }
  return 0;
}

// Is the thing a cassette of block `block` lies by really there for creature `i`, with a free tile within reach of it? A Loika's bed and
// an Untuva's bush have their own rule, which asks neither.
function has_thing(game, lv, i, block) {
  const own_rule = CASSETTE_BLOCK_SP[block] === CASSETTE_SP_LOIKA || CASSETTE_BLOCK_SP[block] === CASSETTE_SP_UNTUVA;
  return own_rule || place_of(game, lv, i, block).tile >= 0;
}

// The creature of this place (its number in the place's list) of kind `sp` that a cassette of block `block` may lie by: named, known, not
// gone home with him, owning none and with her thing really in the place and a free tile by it; the first such, else -1.
function candidate(game, lv, sp, block) {
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) {
    const id = pl.cr_id[i];
    if (pl.cr_sp[i] !== sp || id >= ID_MAX || night_is_named(game.night, id) === 0 || game.night.home[id] !== 0) continue;
    if (known(game, id, sp) === 1 && owns(game, id) === 0 && has_thing(game, lv, i, block)) return i;
  }
  return -1;
}

// How many of its kind he must know before cassette `k` of block `block` lies: its step, the rare one's the last.
function step_of(cassettes, k, block) {
  const steps = CASSETTE_KNOWN_STEPS;
  return cassettes.rare[k] === 1 ? steps[steps.length - 1] : steps[k - block * CASSETTE_BLOCK];
}

// The next cassette of block `block` comes to lie, if a wild one is there to lie by and he knows enough of her kind; 1 when it did.
function put_next(game, lv, block, land) {
  const cassettes = game.cassette, pl = game_here(game), sp = CASSETTE_BLOCK_SP[block], k = next_waiting(cassettes, block);
  const who = k < 0 ? -1 : candidate(game, lv, sp, block);
  if (who < 0 || known_count(game, sp) < step_of(cassettes, k, block)) return 0;
  const at = place_of(game, lv, who, block);
  if (at.tile < 0) return 0;
  cassette_put(cassettes, k, game.trip.atlas, game.cell, at.tile);
  cassette_own(cassettes, k, pl.cr_id[who], at.spot, game.night.name_no[pl.cr_id[who]]);
  cassette_visit_set(cassettes, game.cell);
  note_cassette_lies(game, k);
  book_lies(game, land, pl.cr_id[who]);
  return 1;
}

// After an action in a place: of each kind the cassette that waits next comes to lie by a wild one of that kind who is here, whom he
// knows, who is not gone home with him and who owns none, when he knows as many of the kind as the cassette's step asks; it lies on the
// free tile by her place. None comes while another already lies in this place or one found here on this visit rides in the satchel, so a
// visit leaves one at most; he must have left the place for the next to lie. It leaves the waiting
// state here, so it is never said again, and the field says so once: a note after the act's own (shown on the next step when the box
// holds the act's line) and a row in the Log. land: the place's land for the Log's row (0 when there is no realm).
export function cassettes_after_act(game, lv, land = 0) {
  if (game.cassette.visit !== game.cell) cassette_visit_set(game.cassette, -1);
  if (lies_here(game) === 1 || game.cassette.visit === game.cell) return;
  for (let block = 0; block < CASSETTE_BLOCK_SP.length; block++) if (put_next(game, lv, block, land) === 1) return;
}

// What the check button is with cassette `k` in front: "Look at it", and "Take it" once its card is open.
export function cassettes_check(game, k) {
  if (k < 0) return CHECK_NONE;
  return game.cassette.card === k ? CHECK_TAKE_CASSETTE : CHECK_LOOK_CASSETTE;
}

// A cassette is walked onto like a tuft, so with one under his feet the button is for it until it is taken: `front` is turned into
// that cassette, and "Look at it" is offered where he stands, unless a pod, a slab, a fruit on the ground or a wild
// one is in front (a bush, a stone or a mark do not hold it back). Returns 1 when it was.
export function cassettes_under(game, front) {
  if (front_stops(front.kind) === 1 && front.kind !== FRONT_BUSH) return 0;
  const k = cassette_at(game.cassette, game.trip.atlas, game.cell, game.x, game.y);
  if (k < 0) return 0;
  front.kind = FRONT_CASSETTE; front.slot = k; front.x = game.x; front.y = game.y;
  return 1;
}

// The card is shut (any other key, or back).
export function cassettes_card_close(game) {
  cassette_card_set(game.cassette, CASSETTE_NONE);
}

// The check button pressed on cassette `k`: the first press opens its card and spends nothing; the second takes it, one action. The
// satchel with no place left says so and the cassette stays where it lies. Returns 1 when a turn was spent, else 0.
export function cassettes_confirm(game, k) {
  const cassettes = game.cassette;
  game_events_clear(game);
  game_msg_clear(game);
  if (k < 0) return 0;
  if (cassettes.card !== k) {
    cassette_card_set(cassettes, k);
    return 0;
  }
  cassette_card_set(cassettes, CASSETTE_NONE);
  if (hold_stack_count(game.hold) + cassette_carried(cassettes) >= SATCHEL) {
    game_set_msg(game, MSG_CASSETTE_FULL, k, 0);
    return 0;
  }
  game_count_press(game);
  cassette_take(cassettes, k);
  game_set_msg(game, MSG_TOOK_CASSETTE, k, 0);
  return 1;
}
