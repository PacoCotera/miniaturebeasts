// The effects of the world view, on the frame clock: what a press's events make (the table is data/effects.mjs), and how long each lives.
// The record holds plain numbers: bursts, glints, the Call's pulse, the pawn's bump, the floating +N chips (ui/fx-floats.mjs shows them),
// the counters' brackets (ui/counters.mjs) and the wild Loikas' slides. Drawn after the world into the same picture of palette numbers
// (render/fx-draw.mjs). Time is handed in (ms on the page's clock); with less motion asked for (`motion` 0) the effects the reference shows
// only in motion are not made.
import {
  EVENT_FLAGS, EVENT_AT, EVENT_TAKES, FXF_BURST, FXF_FLOAT, FXF_GLINT, FXF_PULSE, FXF_BUMP, FXF_GLINT_PODS, FXF_FLASH, FXF_RING_HEARD,
  AT_PAWN, AT_FRONT,
  AT_BUSH, AT_SLAB_LEFT, AT_LOIKA, AT_TILE,
  BURST_MS, FLOAT_MS, GLINT_MS, GLINT_CALL_DELAY_MS, PULSE_MS, FLASH_MS, BUMP_MS, BUMP_STEP_MS, POP_MS, FX_BURST_MAX, FX_FLOAT_MAX,
  FX_GLINT_MAX, FX_MAPFLASH_MAX, FX_PSTRIKE_MAX, WILD_TWEEN_MS,
} from '../data/effects.mjs';
import { tdig_pose } from './tuikis-dig.mjs';
import {
  wild_motion, wild_walks, wild_acts, eat_marks, act_beat, ghost_of, fruit_put, alert_note, watch_state, flinch_note, flinch_near,
  glow_note, glowing_of, sniff_since, MOTION_BOB, MOTION_SHAKE, walk_frame, foot_row,
} from './wild-motion.mjs';
import { wild_beats, wild_jiggle } from './wild-beat.mjs';
import { EV_TOOK_POD, EV_TOOK_HER, EV_PLATE_LOST, EV_PUSHED } from '../data/codes.mjs';
import { MAT_COUNT, UNDER_NONE } from '../data/hold.mjs';
import { PLATE_BLINK_MS } from '../data/strike.mjs';
import { MAPSTRIKE_MS, MAPFLASH_MS } from '../data/map.mjs';
import { PSTRIKE_MS } from '../data/weather.mjs';
import { RING_HEARD_MS } from '../data/ring.mjs';
import { CR_MAX, CREATURE_GAME_KINDS } from '../data/creatures.mjs';
import { SP_LOIKA } from '../data/species.mjs';
import { foot_at, slide_ms, slide_step, walk_from, dropping } from './foot-walk.mjs';
import { DIR_DX, DIR_DY, TILE, APRON, EDGE_M, PLACE_MAX_W, PLACE_MAX_H } from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { pawn_slide_new } from './pawnslide.mjs';
import { slab_slide_new, slab_slide_start, slab_sliding } from './slabslide.mjs';
import { slab_x_now, slab_y_now } from '../state/hold.mjs';
import { way_pull } from './dig.mjs';

export const FLOAT_POD = -1;   // a float's supply when it shows a pod

export function fx_new() {
  return {
    burst_n: 0, burst_x: new Int16Array(FX_BURST_MAX), burst_y: new Int16Array(FX_BURST_MAX), burst_at: new Int32Array(FX_BURST_MAX),
    float_n: 0, float_x: new Int16Array(FX_FLOAT_MAX), float_y: new Int16Array(FX_FLOAT_MAX), float_at: new Int32Array(FX_FLOAT_MAX),
    float_k: new Int8Array(FX_FLOAT_MAX), float_v: new Int16Array(FX_FLOAT_MAX),
    glint_n: 0, glint_x: new Int16Array(FX_GLINT_MAX), glint_y: new Int16Array(FX_GLINT_MAX), glint_at: new Int32Array(FX_GLINT_MAX),
    pulse_at: -1, pulse_x: 0, pulse_y: 0, pulse_r: 0,
    bump_at: -1,
    ring_heard_at: -1,   // a wild one heard him: when (ms); the carry ring is its heard picture for RING_HEARD_MS (render/ring.mjs)
    flash_at: -1,   // the Call's flash of the tiles it lifted in the top bar's corner map (ui/screen.mjs shows it): when (ms)
    strike_at: -1, strike_cell: -1,   // a strike landed on the map: when (ms) and where (render/mapstrike.mjs draws it)
    // strikes that landed on a tile of the place: how many, their tiles and when (ms) (render/weather.mjs strike_bolts_draw draws them)
    pstrike_n: 0, pstrike_x: new Int16Array(FX_PSTRIKE_MAX), pstrike_y: new Int16Array(FX_PSTRIKE_MAX),
    pstrike_at: new Int32Array(FX_PSTRIKE_MAX),
    // the band's flashes of the last beats on the map: how many, their realm cells and when (ms) (render/mapflash.mjs draws them)
    mapflash_n: 0, mapflash_cell: new Int16Array(FX_MAPFLASH_MAX), mapflash_at: new Int32Array(FX_MAPFLASH_MAX),
    plate_at: -1, plate_i: -1,   // a plate lost: when (ms) and its place in the bar (ui/plates.mjs blinks its fill)
    pop_at: new Int32Array(MAT_COUNT).fill(-1), wild_foot: new Uint8Array(CR_MAX),   // wild_foot: foot_row of the kind
    wild_n: 0, wild_id: new Int16Array(CR_MAX), wild_from_x: new Int16Array(CR_MAX), wild_from_y: new Int16Array(CR_MAX),
    wild_to_x: new Int16Array(CR_MAX), wild_to_y: new Int16Array(CR_MAX), wild_at: new Int32Array(CR_MAX),
    wild_cell: -1, sniff_at: new Int32Array(CR_MAX).fill(-1), wild_sniffing: 0,   // an Untuva's tell: when it began; bit s: slot s tells
    tdig_stage: new Int8Array(CR_MAX).fill(-1), tdig_at: new Int32Array(CR_MAX),   // a Tuikis's dig: the show on screen and when it began
    wild_eating: 0,   // bit s is set while the creature of slot s eats: her wild_at is then when she began (she stands still)
    watch_at: new Int32Array(CR_MAX), watch_off: new Int32Array(CR_MAX).fill(-1), wild_watching: 0,   // an Azkon's watch (alert_note)
    flinch_tile: -1, flinch_at: -1, glow_bits: 0,   // a warned strike's tile, when seen (flinch_note); glow_bits: bit s glows, s + 16 sinks
    wild_alerted: 0,   // bit s is set while the creature of slot s is alert: her wild_at is then when she stopped (she stands still)
    wild_fruit: [0, 0],   // the tile of the fruit the Azkon of slot s eats, a nibble a slot (wild-motion.mjs)
    curled: 0,   // bit i is set for each creature i of the place that is a Loika asleep at her bed (main-fx.mjs sets it before a draw)
    saddled: 0,   // bit i is set for each creature i of the place that is a Loika drawn in the saddled coat (main-fx.mjs sets it too)
    // What each creature i of the place is drawn with for her idle beat (main-fx.mjs sets them before a draw; render/beat-pic.mjs): the
    // picture (a place in art.creature_beats, -1 for her idle's), the pixels she is drawn from her tile on her way to her plant and back,
    // her step picture (0 or 1, -1 for none), the way she faces (-1, 1, 0 for her own) and the pixels her idle sinks.
    beat_pic: new Int8Array(CR_MAX).fill(-1), beat_dx: new Int16Array(CR_MAX), beat_dy: new Int16Array(CR_MAX),
    beat_step: new Int8Array(CR_MAX).fill(-1), beat_face: new Int8Array(CR_MAX), beat_dip: new Uint8Array(CR_MAX),
    pl: pawn_slide_new(),   // the pawn's slide (render/pawnslide.mjs)
    glide: slab_slide_new(),   // the pushed slab's glide (render/slabslide.mjs)
    // the veil before the press (fx_snapshot)
    snap: new Uint8Array((PLACE_MAX_W + 2 * EDGE_M) * (PLACE_MAX_H + 2 * EDGE_M)), snap_slot: -1,
  };
}

// ---------- what an event makes ----------
const pos = { x: 0, y: 0, ok: 0 };

// Where an event's effect stands, in place tiles: pos.ok is 0 when the thing is not found; a slab's (`moves` 1) is where it stands now.
function pos_of(at, game, lv, first, second) {
  pos.ok = 1;
  if (at === AT_PAWN) { pos.x = game.x; pos.y = game.y; return; }
  if (at === AT_FRONT) { pos.x = game.x + DIR_DX[game.facing]; pos.y = game.y + DIR_DY[game.facing]; return; }
  if (at === AT_TILE) { pos.x = first; pos.y = second; return; }
  if (at === AT_BUSH) pos_of_piece(game, lv, second, 0);
  else if (at === AT_SLAB_LEFT) pos_of_piece(game, lv, first, 1);
  else if (at === AT_LOIKA) pos_of_loika(game, first);
  else pos.ok = 0;
}

// The bush or slab (`moves` 1) at place `piece` of the level's pieces: a slab is where it stands now, mid-slide.
function pos_of_piece(game, lv, piece, moves) {
  if (piece < 0 || piece >= lv.feat_n) { pos.ok = 0; return; }
  pos.x = moves === 1 ? slab_x_now(game_here(game).slab, piece, lv.feat_x[piece]) : lv.feat_x[piece];
  pos.y = moves === 1 ? slab_y_now(game_here(game).slab, piece, lv.feat_y[piece]) : lv.feat_y[piece];
}

// The wild one whose id is `id`, where she stands in this place.
function pos_of_loika(game, id) {
  const pl = game_here(game);
  pos.ok = 0;
  for (let i = 0; i < pl.cr_n; i++) {
    if (pl.cr_id[i] === id) { pos.x = pl.cr_x[i]; pos.y = pl.cr_y[i]; pos.ok = 1; return; }
  }
}

function burst_add(fx, x, y, now) {
  if (fx.burst_n >= FX_BURST_MAX) return;
  fx.burst_x[fx.burst_n] = x;
  fx.burst_y[fx.burst_n] = y;
  fx.burst_at[fx.burst_n] = now;
  fx.burst_n += 1;
}

function glint_add(fx, x, y, at) {
  if (fx.glint_n >= FX_GLINT_MAX) return;
  fx.glint_x[fx.glint_n] = x;
  fx.glint_y[fx.glint_n] = y;
  fx.glint_at[fx.glint_n] = at;
  fx.glint_n += 1;
}

// The oldest float goes first when the pool is full (the reference keeps the newest twenty). `where`: its place ({ x, y }, place tiles).
function float_add(fx, where, k, value, now) {
  if (fx.float_n >= FX_FLOAT_MAX) {
    for (let i = 1; i < fx.float_n; i++) {
      fx.float_x[i - 1] = fx.float_x[i]; fx.float_y[i - 1] = fx.float_y[i]; fx.float_at[i - 1] = fx.float_at[i];
      fx.float_k[i - 1] = fx.float_k[i]; fx.float_v[i - 1] = fx.float_v[i];
    }
    fx.float_n -= 1;
  }
  const i = fx.float_n;
  fx.float_x[i] = where.x; fx.float_y[i] = where.y; fx.float_at[i] = now; fx.float_k[i] = k; fx.float_v[i] = value;
  fx.float_n += 1;
}

// The Call's glints: each pod in reach and out, a moment after the ring.
function glint_pods(fx, game, now, reach) {
  const pl = game_here(game);
  for (let i = 0; i < pl.pod.count; i++) {
    const dx = pl.pod.x[i] - game.x;
    const dy = pl.pod.y[i] - game.y;
    if (pl.pod.hid[i] === 0 && pl.pod.out[i] === 1 && dx * dx + dy * dy <= reach * reach)
      glint_add(fx, pl.pod.x[i], pl.pod.y[i], now + GLINT_CALL_DELAY_MS);
  }
}

// The floating chip of a take: the supply's number and count (`first`, `second`), or the pod's picture for a pod or her taken.
function float_event(fx, kind, first, second, now) {
  if (EVENT_TAKES[kind] === 1 && second > 0) {
    float_add(fx, pos, first, second, now);
    fx.pop_at[first] = now;
  } else if (kind === EV_TOOK_POD || kind === EV_TOOK_HER) float_add(fx, pos, FLOAT_POD, 0, now);
}

// The effects that only move: with less motion asked for the reference does not show them.
function motion_fx(fx, game, flags, clock) {
  if (flags & FXF_BURST) burst_add(fx, pos.x, pos.y, clock.now);
  if (flags & FXF_PULSE) { fx.pulse_at = clock.now; fx.pulse_x = game.x; fx.pulse_y = game.y; fx.pulse_r = clock.reach; }
  if (flags & FXF_BUMP) fx.bump_at = clock.now;
  if (flags & FXF_FLASH) fx.flash_at = clock.now;
}

// A slab pushed, standing now where it slid to: it slides from the tile it left; its star shows on that tile, and only when something lay
// under it (0 when not). `pos` moves to the tile it left.
function slab_pushed(fx, game, slot, under, clock) {
  if (clock.motion === 1) slab_slide_start(fx.glide, slot, pos, game.facing, clock.now);
  pos.x -= DIR_DX[game.facing];
  pos.y -= DIR_DY[game.facing];
  return under === UNDER_NONE ? 0 : 1;
}

// One event's row (event `event` of the press).
function event_fx(fx, game, lv, event, clock) {
  const kind = game.ev_kind[event];
  const flags = EVENT_FLAGS[kind];
  if (flags === 0) return;
  const first = game.ev_a[event];
  const second = game.ev_b[event];
  pos_of(EVENT_AT[kind], game, lv, first, second);
  if (pos.ok === 0) return;
  if (kind === EV_PUSHED && slab_pushed(fx, game, first, second, clock) === 0) return;
  if (clock.motion === 1) motion_fx(fx, game, flags, clock);
  if (flags & FXF_RING_HEARD) fx.ring_heard_at = clock.now;
  if (flags & FXF_GLINT) glint_add(fx, pos.x, pos.y, clock.now);
  if (flags & FXF_FLOAT) float_event(fx, kind, first, second, clock.now);
  if (flags & FXF_GLINT_PODS) glint_pods(fx, game, clock.now, clock.reach);
}

// The events of the press that was just made: each reads its row of data/effects.mjs. `clock` is { now: ms on the page's clock, motion: 0
// when the player asks for less, reach: the Call's range in tiles }.
export function fx_events(fx, game, lv, clock) {
  for (let event = 0; event < game.ev_count; event++) {
    if (game.ev_kind[event] === EV_PLATE_LOST) { fx.plate_at = clock.now; fx.plate_i = game.ev_a[event]; }
    event_fx(fx, game, lv, event, clock);
  }
}

// ---------- the Call's sweep: the veil lifts behind the ring ----------
// Before a press the page keeps the veil as it was (far: 1 under the veil, the picture's source, with EDGE_M tiles of margin round the
// place). While the Call's ring is out, the tiles that Call lifted show only inside the ring (the reference's pulse test: a lifted tile
// is seen once (dx^2 + dy^2) <= (ring + 1/2)^2, the ring being reach * age / 300 tiles), in whole numbers.
export function fx_snapshot(fx, game, far) {
  fx.snap.set(far);
  fx.snap_slot = game.slot;
}

// far: the veil as the picture reads it (1 under the veil) as a picture of the place's width x height tiles; the tiles this Call lifted
// that the ring has not reached are put back under it.
export function fx_sweep(fx, game, far, now) {
  const age = now - fx.pulse_at;
  if (fx.pulse_at < 0 || age >= PULSE_MS || fx.snap_slot !== game.slot) return;
  const { pixels, width, height } = far;
  const stride = width + 2 * EDGE_M;
  const reach = 2 * fx.pulse_r * age + PULSE_MS;
  const room = reach * reach;   // 4 * 90000 * (ring + 1/2)^2
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y + EDGE_M) * stride + x + EDGE_M;
      if (pixels[i] !== 0 || fx.snap[i] !== 1) continue;
      const dx = x - fx.pulse_x;
      const dy = y - fx.pulse_y;
      if (360000 * (dx * dx + dy * dy) > room) pixels[i] = 1;
    }
  }
}

function burst_expire(fx, now) {
  let kept = 0;
  for (let i = 0; i < fx.burst_n; i++) {
    if (now - fx.burst_at[i] >= BURST_MS) continue;
    fx.burst_x[kept] = fx.burst_x[i]; fx.burst_y[kept] = fx.burst_y[i]; fx.burst_at[kept] = fx.burst_at[i];
    kept += 1;
  }
  fx.burst_n = kept;
}

function float_expire(fx, now) {
  let kept = 0;
  for (let i = 0; i < fx.float_n; i++) {
    if (now - fx.float_at[i] >= FLOAT_MS) continue;
    fx.float_x[kept] = fx.float_x[i];
    fx.float_y[kept] = fx.float_y[i];
    fx.float_at[kept] = fx.float_at[i];
    fx.float_k[kept] = fx.float_k[i];
    fx.float_v[kept] = fx.float_v[i];
    kept += 1;
  }
  fx.float_n = kept;
}

function glint_expire(fx, now) {
  let kept = 0;
  for (let i = 0; i < fx.glint_n; i++) {
    if (now - fx.glint_at[i] >= GLINT_MS) continue;
    fx.glint_x[kept] = fx.glint_x[i]; fx.glint_y[kept] = fx.glint_y[i]; fx.glint_at[kept] = fx.glint_at[i];
    kept += 1;
  }
  fx.glint_n = kept;
}

// The place's strikes that have run their length are put away; the others keep their order.
function pstrike_expire(fx, now) {
  let kept = 0;
  for (let i = 0; i < fx.pstrike_n; i++) {
    if (now - fx.pstrike_at[i] >= PSTRIKE_MS) continue;
    fx.pstrike_x[kept] = fx.pstrike_x[i];
    fx.pstrike_y[kept] = fx.pstrike_y[i];
    fx.pstrike_at[kept] = fx.pstrike_at[i];
    kept += 1;
  }
  fx.pstrike_n = kept;
}

// A strike landed on tile (x, y) of the place (the event EV_STRIKE_PLACE): its bolt and ring play from now. One more than the room
// holds within 380 ms is not kept.
export function fx_pstrike(fx, tile_x, tile_y, now) {
  if (fx.pstrike_n >= FX_PSTRIKE_MAX) return;
  fx.pstrike_x[fx.pstrike_n] = tile_x;
  fx.pstrike_y[fx.pstrike_n] = tile_y;
  fx.pstrike_at[fx.pstrike_n] = now;
  fx.pstrike_n += 1;
}

// The band's flashes that have run their length are put away; the others keep their order.
function mapflash_expire(fx, now) {
  let kept = 0;
  for (let i = 0; i < fx.mapflash_n; i++) {
    if (now - fx.mapflash_at[i] >= MAPFLASH_MS) continue;
    fx.mapflash_cell[kept] = fx.mapflash_cell[i];
    fx.mapflash_at[kept] = fx.mapflash_at[i];
    kept += 1;
  }
  fx.mapflash_n = kept;
}

// A timer that has run its length is put away (-1).
const over = (started, now, length) => started >= 0 && now - started >= length;

// What has played out is dropped.
export function fx_expire(fx, now) {
  burst_expire(fx, now);
  float_expire(fx, now);
  glint_expire(fx, now);
  mapflash_expire(fx, now);
  pstrike_expire(fx, now);
  if (over(fx.pulse_at, now, PULSE_MS)) fx.pulse_at = -1;
  if (over(fx.bump_at, now, BUMP_MS)) fx.bump_at = -1;
  if (over(fx.ring_heard_at, now, RING_HEARD_MS)) fx.ring_heard_at = -1;
  if (over(fx.flash_at, now, FLASH_MS)) fx.flash_at = -1;
  if (over(fx.plate_at, now, PLATE_BLINK_MS)) fx.plate_at = -1;
  if (over(fx.strike_at, now, MAPSTRIKE_MS)) fx.strike_at = -1;
}

// A strike landed on the map's place at realm cell `cell` (the event EV_STRIKE_LANDED): the map flashes it from now.
export function fx_strike(fx, cell, now) {
  fx.strike_at = now;
  fx.strike_cell = cell;
}

// The band's flash of a beat fell on the map's cell `cell` (the event EV_STORM_FLASH): outlined from now. One more than the room
// holds within 300 ms is not kept.
export function fx_mapflash(fx, cell, now) {
  if (fx.mapflash_n >= FX_MAPFLASH_MAX) return;
  fx.mapflash_cell[fx.mapflash_n] = cell;
  fx.mapflash_at[fx.mapflash_n] = now;
  fx.mapflash_n += 1;
}

// Whether anything shown is still moving (the page redraws each frame while it is).
export function fx_live(fx, now) {
  if (fx.burst_n + fx.float_n + fx.glint_n + fx.pstrike_n > 0 || slab_sliding(fx.glide, fx.glide.slot, now) === 1) return 1;
  if (Math.max(fx.pulse_at, fx.bump_at, fx.plate_at, fx.flash_at, fx.ring_heard_at) >= 0) return 1;
  for (let k = 0; k < MAT_COUNT; k++) if (fx.pop_at[k] >= 0 && now - fx.pop_at[k] < POP_MS) return 1;
  return 0;
}

// The pawn's jitter after a refused press: a pixel left or right every 40 ms for 160.
export function fx_bump_dx(fx, now) {
  if (fx.bump_at < 0 || now - fx.bump_at >= BUMP_MS) return 0;
  return Math.floor((now - fx.bump_at) / BUMP_STEP_MS) % 2 === 1 ? 1 : -1;
}

// ---------- the wild ones alive ----------
export function wild_slot(fx, id) {
  for (let i = 0; i < fx.wild_n; i++) if (fx.wild_id[i] === id) return i;
  return -1;
}

// Each wild one of the place and where she stands: she slides from her last tile to the new in WILD_TWEEN_MS (the reference's tween of a
// creature); a new one stands where she is. With less motion she does not slide. Called after each press and before each draw.
export function wild_sync(fx, game, now, motion) {
  const pl = game_here(game);
  if (fx.wild_cell !== game.cell) {
    fx.wild_cell = game.cell; fx.wild_n = 0; fx.glow_bits = 0; fx.wild_sniffing = 0; fx.tdig_stage.fill(-1);
  }
  flinch_note(fx, game, now);
  for (let i = 0; i < pl.cr_n; i++) {
    const tx = (pl.cr_x[i] + APRON) * TILE;
    const ty = (pl.cr_y[i] + APRON) * TILE;
    let slot = wild_slot(fx, pl.cr_id[i]);
    if (slot < 0) {
      if (fx.wild_n >= CR_MAX) continue;
      slot = fx.wild_n;
      fx.wild_n += 1;
      fx.wild_id[slot] = pl.cr_id[i]; fx.wild_foot[slot] = foot_row(pl.cr_sp[i]);   // she walks by her feet: foot-walk.mjs
      fx.wild_from_x[slot] = tx; fx.wild_from_y[slot] = ty; fx.wild_to_x[slot] = tx; fx.wild_to_y[slot] = ty;
      fx.wild_at[slot] = now - WILD_TWEEN_MS; fx.wild_watching &= ~(1 << slot); fx.watch_off[slot] = -1;
      fx.wild_alerted &= ~(0x10001 << slot); fx.wild_eating &= ~(0x10001 << slot); fruit_put(fx, slot, 0);   // and her up bit, her fruit
    } else if (fx.wild_to_x[slot] !== tx || fx.wild_to_y[slot] !== ty) {
      const was = walk_from(fx, slot, wild_at(fx, slot, now, motion), tx, ty);
      fx.wild_from_x[slot] = was.x; fx.wild_from_y[slot] = was.y; fx.wild_to_x[slot] = tx; fx.wild_to_y[slot] = ty; fx.wild_at[slot] = now;
    }
    alert_note(fx, slot, watch_state(pl, i), now); glow_note(fx, slot, glowing_of(pl, i) === 1, now);
    eat_marks(fx, slot, game, i, now);
  }
}

const at_pos = { x: 0, y: 0 };

// Where slot `slot` stands now, in place pixels (the tile's corner).
function wild_at(fx, slot, now, motion) {
  const elapsed = now - fx.wild_at[slot];
  if (motion === 0 || elapsed >= slide_ms(fx, slot)) { at_pos.x = fx.wild_to_x[slot]; at_pos.y = fx.wild_to_y[slot]; return at_pos; }
  if (fx.wild_foot[slot] > 0) return foot_at(fx, slot, now, at_pos);
  at_pos.x = fx.wild_from_x[slot] + Math.round(((fx.wild_to_x[slot] - fx.wild_from_x[slot]) * elapsed) / WILD_TWEEN_MS);
  at_pos.y = fx.wild_from_y[slot] + Math.round(((fx.wild_to_y[slot] - fx.wild_from_y[slot]) * elapsed) / WILD_TWEEN_MS);
  return at_pos;
}

// A wild one's picture and place now: { x, y } the tile's corner in place pixels (sliding), step the half of the slide she is in (0 or 1)
// or -1 when she is not stepping, beat her own beat (0 or 1: her bob's pixel, and the frame of her curled picture), dy the pixel her
// state bobs her (the beat, or 0) and dx the pixel her shake jiggles her. The draw decides if the bob stops for a step frame (none: bobs).
// A plain Loika is drawn from her game frames (game 1): at the place of her frame in her row (her idle's four, then her walk's six), curl
// the frame of her sleep, eat, alert and shake the frame of what she does (wild-motion.mjs; -1 if not), bob 1 while dy is the bob's pixel.
export const wild = {
  x: 0, y: 0, step: -1, beat: 0, dy: 0, dx: 0, pic: -1, face: 0, game: 0, at: 0, curl: 0, bob: 0, frame: 0, idle: 0, slat: -1,
  eat: -1, eat_at: 0, alert: -1, shake: -1, flee: -1, flinch: -1, flinch_at: -1, planted: -1, watch_at: -1, watch_off: -1,
  rest: 0, asleep: 0, motion: 1, dig: -1, tdig: -1, drink: -1, settled: -1, bounce: -1, shadow: 0, lean: 0, up: 0, ghost: 0, side: 0,
  kept: 0, sniff: -1, sniff_at: -1, slot: -1, gaze: -1, sway: -1, air: -1, hop: -1, drop: 0,
};

// Where and how creature i is drawn now: her slide, her step, her bob or jiggle, then her idle beat's own (the shift, the step picture, the
// picture, the sink: the reference's bdx, bdy, beatTok and beatDip) and the way she faces.
const is_game_kind = (kind) => ((CREATURE_GAME_KINDS >> kind) & 1) === 1;

// Is creature i drawn from game frames: a kind of CREATURE_GAME_KINDS, and not a Loika in her saddle. Her eat, alert, shake, curl,
// saddle and beats are the Loika's alone.
function game_pictures(fx, game, i) {
  return is_game_kind(game_here(game).cr_sp[i]) && ((fx.saddled >> i) & 1) === 0 ? 1 : 0;
}

// When creature i became alert (ms: her wild_at), -1 when she is not.
function since_alert(fx, game, i) {
  const slot = wild_slot(fx, game_here(game).cr_id[i]);
  return slot < 0 || ((fx.wild_alerted >> slot) & 1) === 0 ? -1 : Math.max(0, fx.wild_at[slot]);
}

// Sets pose.eat_at (when creature i began to eat, ms; now if not yet) and pose.up (1 on her drink's last action, eat_note's bit 16 up).
function eat_clock(pose, fx, game, i, now) {
  const slot = wild_slot(fx, game_here(game).cr_id[i]);
  const bits = slot < 0 ? 0 : fx.wild_eating >>> slot;
  pose.eat_at = (bits & 1) === 1 ? fx.wild_at[slot] : now;
  pose.up = (bits >>> 16) & bits & 1; pose.side = pose.ghost = slot < 0 ? 0 : ghost_of(fx, slot); pose.kept = bits & 1;
  pose.watch_at = slot < 0 || ((fx.wild_watching >> slot) & 1) === 0 ? -1 : fx.watch_at[slot];   // an Azkon's watch began (-1: none)
  pose.watch_off = slot < 0 ? -1 : fx.watch_off[slot]; pose.sniff_at = sniff_since(fx, slot, now);   // and ended; an Untuva's sniff began
}

export function wild_pose(fx, game, i, now, motion) {
  const pose = wild_moved(fx, game, i, now, motion);
  pose.y += fx.beat_dy[i];
  pose.x += fx.beat_dx[i] + way_pull(game, pose.x, pose.y);   // on the dug way's rock rows she is drawn toward its middle
  if (fx.beat_step[i] >= 0) pose.step = fx.beat_step[i];
  pose.pic = fx.beat_pic[i];
  if (pose.pic >= 0) { pose.dy = 0; pose.bob = 0; }
  else if (fx.beat_dip[i] > 0) { pose.dy = fx.beat_dip[i]; pose.bob = 0; }
  pose.game = game_pictures(fx, game, i); pose.asleep = (fx.curled >> i) & 1;   // asleep at her bed (main-fx.mjs sets curled)
  if (pose.game === 1 && pose.bob === 1) pose.dy = 0;   // her idle frames move her, not a pixel of bob
  pose.curl = pose.game === 1 ? pose.frame : pose.beat;
  eat_clock(pose, fx, game, i, now);
  pose.flinch_at = flinch_near(game, i) === 1 ? fx.flinch_at : -1;
  // a Tuikis's dig (render/tuikis-dig.mjs)
  tdig_pose(pose, fx, game, i, now);
  wild_acts(pose, game, i, since_alert(fx, game, i), now);
  pose.at = pose.step >= 0 ? walk_frame(game, i, now, pose.step) : pose.idle;
  pose.face = fx.beat_face[i] !== 0 ? fx.beat_face[i] : game_here(game).cr_face[i];
  return pose;
}

function wild_moved(fx, game, i, now, motion) {
  const pl = game_here(game);
  const slot = wild_slot(fx, pl.cr_id[i]);
  wild.x = (pl.cr_x[i] + APRON) * TILE;
  wild.y = (pl.cr_y[i] + APRON) * TILE;
  wild.step = -1;
  wild.beat = 0;
  wild.frame = 0;
  wild.idle = 0;
  wild.motion = motion;
  wild.bob = wild.drop = 0;
  wild.dy = 0;
  wild.dx = 0;
  wild.slot = slot;
  if (slot < 0 || motion === 0) return wild;
  const slid = wild_at(fx, slot, now, motion);
  wild.x = slid.x;
  wild.y = slid.y;
  wild.step = slide_step(fx, slot, now, wild_walks(pl, i)); wild.drop = wild.step >= 0 ? dropping(fx, slot) : 0;   // down a face
  const beats = wild_beats(pl.cr_id[i], now);
  wild.beat = beats & 1;
  wild.frame = beats & 3;
  const moves = wild_motion(pl, i);
  if (moves === MOTION_BOB) { wild.dy = wild.beat; wild.bob = 1; wild.idle = wild.frame; }
  if (moves === MOTION_SHAKE) wild.dx = wild_jiggle(now);
  return wild;
}

// What creature i of the place turns on (0 to 3): her shake or alert frame, the side of her jiggle, or her idle beat.
function beat_phase(fx, game, i, now, motion) {
  const pl = game_here(game);
  const pose = wild_pose(fx, game, i, now, motion);
  if (act_beat(pose) >= 0) return act_beat(pose);
  if (wild_motion(pl, i) === MOTION_SHAKE) return wild_jiggle(now) === 1 ? 1 : 0;
  return wild_beats(pl.cr_id[i], now) & (is_game_kind(pl.cr_sp[i]) ? 3 : 1);
}

// A key for what moves every wild one in the place: it changes when one of them takes her next beat or her next jiggle, so the page
// redraws then and not every frame.
export function wild_beat(fx, game, now, motion) {
  if (motion === 0) return 0;
  const pl = game_here(game);
  let key = 0, lean = 0;
  for (let i = 0; i < pl.cr_n; i++) {
    const phase = beat_phase(fx, game, i, now, motion);
    key |= (phase & 3) << ((i & 15) * 2); lean += phase >> 2;   // a drinker's lean moves between her frames: it is in the key too
  }
  return lean === 0 ? key : (key * 31 + lean) | 0;
}

// Is a wild one still sliding to her tile?
export function wild_sliding(fx, now) {
  for (let slot = 0; slot < fx.wild_n; slot++)
    if (now - fx.wild_at[slot] < slide_ms(fx, slot)
      && (fx.wild_from_x[slot] !== fx.wild_to_x[slot] || fx.wild_from_y[slot] !== fx.wild_to_y[slot])) return 1;
  return 0;
}
