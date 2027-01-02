// What main hands to the effects and the sounds, kept out of main.mjs: after a press its events go through the event-to-effect table
// (data/effects.mjs) to what is seen (render/fx.mjs) and what is heard (sound/sound.mjs); no rule calls either. The record of the effects
// lives here, the page's clock comes from main.
import { pawn_sync, pawn_sliding } from './render/pawnslide.mjs';
import {
  fx_new, fx_events, fx_expire, fx_live, fx_bump_dx, wild_sync, wild_beat, wild_sliding, fx_snapshot, fx_sweep, fx_strike, fx_mapflash,
  fx_pstrike,
} from './render/fx.mjs';
import { PHASE_MAP, PHASE_PLACE } from './data/expedition.mjs';
import { fx_draw } from './render/fx-draw.mjs';
import { pic_of, port_of } from './render/blit.mjs';
import { strike_outline_beat } from './render/weather.mjs';
import {
  sound_new, sound_play, sound_event, sound_drop, sound_samples, sound_take, sound_tally, sound_tally_open, sound_set_on,
} from './sound/sound.mjs';
import {
  RAIN_DROP_HZ, RAIN_DROP_SPAN, RAIN_GAP_MIN_MS, RAIN_GAP_SPAN_MS, SND_HATCH, SND_PROOF, SND_THEME_OUT, SND_THEME_HOME,
} from './data/effects.mjs';
import { RATE } from './sound/synth.mjs';
import { weather_rain } from './state/weather.mjs';
import { MAP_W } from './data/expedition.mjs';
import { EV_PLATE_LOST, EV_DOCKED, EV_STRIKE_LANDED, EV_STORM_FLASH, EV_STRIKE_PLACE } from './data/codes.mjs';
import { hole_event, hole_going } from './render/holes.mjs';
import { dig_help_event } from './render/dig.mjs';
import { HIT_LOCK_MS } from './data/strike.mjs';
import { MAPSTRIKE_MS } from './data/map.mjs';
import { sight_call_reach } from './state/night.mjs';
import { partner_lee } from './rules/lee.mjs';
import { partner_drawn } from './render/partner.mjs';
import { wild_beats } from './render/wild-beat.mjs';
import { PARTNER_HEEL } from './data/partner.mjs';
import { wild_saddled } from './rules/wild-coat.mjs';
import { SP_LOIKA } from './data/species.mjs';
import { BEAT_TICK_MS } from './data/beat.mjs';
import { creatures_beats, wild_curled } from './rules/creatures.mjs';
import { beat_pose, beat_pose_new } from './rules/beat.mjs';
import { beat_any } from './state/beat.mjs';
import { beat_pic, beat_dip } from './render/beat-pic.mjs';
import { ring_beat } from './render/ring.mjs';
import { ID_MAX } from './data/night.mjs';
import { game_events_clear } from './state/game.mjs';
import { TALLY_N } from './data/end.mjs';
import { MAT_COUNT } from './data/hold.mjs';
import { counters_show, counters_busy, counters_reset } from './ui/counters.mjs';
import { plates_show } from './ui/plates.mjs';
import { floats_build, floats_show, floats_end } from './ui/fx-floats.mjs';
import { nametag_show } from './ui/nametag.mjs';
import { tag_is_faced, tag_is_playing } from './rules/her-screen.mjs';
import { tag_in_new } from './render/tag.mjs';
import { night_cross_of } from './render/light.mjs';
import { game_here } from './state/game.mjs';
import { screen_root, message_rect } from './ui/screen.mjs';
import { screen_up, SCREEN_MAP, SCREEN_FIELD } from './main-screen.mjs';
import { end_tally_probe } from './ui/end.mjs';
import { pod_image } from './main-load.mjs';
import { platform_samples, platform_audio_running } from './platform/audio.mjs';
import { platform_mute_bind } from './platform/mute.mjs';
import { station_sound_muted } from './platform/station-sound.mjs';
import { platform_element, platform_random } from './platform/browser.mjs';

const RING_KEY_STEP = 1 << 24;   // the ring's part of the beat key, above the wild ones' bits (one a creature of the place)
const MUTE_KEY = 'mbrw-mute-1';   // the rewrite's own key: the live game's options are never touched

export const fxs = {
  lock_until: 0, fx: fx_new(), snd: sound_new(), motion: 1, was_live: 0, beat: 0, bump: 0, tally_on: 0, shown: new Int16Array(TALLY_N),
  struck: 0,        // 1 while a strike's or a beat's flash was live at the last frame (the map draws once more when it ends)
  beat_at: -1e9,    // when the Loikas' idle beats were last tried by the clock (ms)
  beat_was: 0,      // 1 if a Loika was making a beat at the last frame (the view draws once more when it ends)
  ring_on: 0,       // 1 while the last picture drew the carry ring (fx_screen sets it): its dash crawls on the clock
  layer: null,      // the weather's layer of the map (loaded.mapweather), bound by fx_build
  view: () => 1,    // 1 while the Companion's tab is in view (the page binds it with fx_view_bind)
  rain_at: -1,      // when the next raindrop sounds (ms), or -1 while it is not raining where he walks
};

const tag_in = tag_in_new();   // what the wild one's name tag is asked from, filled in fx_screen
const POSE = beat_pose_new();  // the idle beat of the creature being looked at (beat_look)

// The page tells which tab is in view; rain is heard only on the Companion's.
export function fx_view_bind(gate) { fxs.view = gate; }

// The floats' chips over the screen, the mute from the Options panel.
export function fx_build(lvgl, loaded, scene, hud) {
  fxs.layer = loaded.mapweather;
  floats_build(screen_root(), hud, pod_image(lvgl, loaded, scene));
  counters_reset();
  platform_mute_bind(platform_element('op-mute'), MUTE_KEY, (muted) => {
    sound_set_on(fxs.snd, muted === 1 ? 0 : 1);
    station_sound_muted(muted);
  });
}

// A sound the Station's page asks for (its word `mb-sound`): by name, on the Companion's queue and player; an unknown name asks nothing.
const STATION_SOUNDS = { hatch: SND_HATCH, proof: SND_PROOF };
export function fx_station_sound(name) {
  const code = STATION_SOUNDS[name];
  if (code === undefined) return;
  sound_play(fxs.snd, code);
  sound_flush();
}

// The Dock control is no press: the events it makes (EV_DOCKED, EV_LIFTED) are cleared before it and heard after it.
export function fx_dock_before(game) {
  game_events_clear(game);
}
export function fx_dock_heard(game) {
  for (let event_i = 0; event_i < game.ev_count; event_i++) {
    sound_event(fxs.snd, game.ev_kind[event_i]);
    if (game.ev_kind[event_i] === EV_DOCKED) sound_play(fxs.snd, SND_THEME_HOME);   // once per dock: a re-seat makes no EV_DOCKED
  }
  sound_flush();
}

// The page's first key or tap, while the Companion is in view: the tune rises once, as the audio starts. Returns 1 when that was
// the moment (muted too: the tune is then not asked, and it does not come later), else 0 and the watch goes on. Not the moment: a tap
// on the Station half of the switch or on the Dock key (their click comes after and leaves the Companion's view), a tap on the
// Options button or in its panel (the mute may be ticked there: the tune would sound before it), a modifier key alone, and
// Shift+D (the Dock chord, which is no key press of the Companion's walk).
const MODIFIER_KEYS = ['Shift', 'Control', 'Alt', 'Meta'];
export function fx_opening(event) {
  if (fxs.view() !== 1) return 0;
  if (event.type === 'pointerup' && event.target.closest?.('#tab-station, #dock-key, #options-btn, #options') != null) return 0;
  if (event.type === 'keydown' && (MODIFIER_KEYS.includes(event.key) || (event.shiftKey && event.code === 'KeyD'))) return 0;
  sound_play(fxs.snd, SND_THEME_OUT);
  sound_flush();
  return 1;
}

// The queue goes to the player.
function sound_flush() {
  const taken = sound_take(fxs.snd);
  for (let i = 0; i < taken; i++) platform_samples(sound_samples(fxs.snd.code[i], fxs.snd.pitch[i]), RATE);
}

// 1 while he is on a screen he walks on (the place or the map), not over a card, the case or a menu.
function walking() {
  const up = screen_up();
  return up === SCREEN_FIELD || up === SCREEN_MAP ? 1 : 0;
}

// 1 while rain at his column is heard: he walks, it rains there, a key has started the audio, the Companion's tab is in view.
function rain_heard(game) {
  const here = (game.phase === PHASE_PLACE || game.phase === PHASE_MAP) && weather_rain(game.weather, game.cell % MAP_W);
  return walking() === 1 && here && platform_audio_running() === 1 && fxs.view() === 1 ? 1 : 0;
}

// Rain at his column makes a drop now and then, 200 to 600 ms apart, of a pitch 900 to 1600 Hz. The gaps and the pitches come from the
// page's own random, never the game's seeded one, so a replay stays the same. Silent while it is not raining there, he is not walking,
// no key has started the audio yet, or the Station's tab is in view.
function rain_drops(game, now) {
  if (rain_heard(game) === 0) { fxs.rain_at = -1; return; }
  if (fxs.rain_at >= 0 && now >= fxs.rain_at) sound_drop(fxs.snd, RAIN_DROP_HZ + Math.floor(platform_random() * RAIN_DROP_SPAN));
  if (fxs.rain_at < 0 || now >= fxs.rain_at) fxs.rain_at = now + RAIN_GAP_MIN_MS + Math.floor(platform_random() * RAIN_GAP_SPAN_MS);
}

// Before a key is read: what the last press left is not read again; the clock the press's idle beats begin by.
// far: the veil as it was drawn, kept so the Call's ring can lift it behind itself.
export function fx_before_press(game, far, now) {
  if (game.slot >= 0) fx_snapshot(fxs.fx, game, far);
  game_events_clear(game);
  game.beat.now = now;
}

// Twice a second the Loikas he watches try an idle beat by the clock (the reference's wildLifeTick); picture only.
function fx_beats(game, lv, now) {
  if (lv === null || !lv.cw || game.slot < 0 || now - fxs.beat_at < BEAT_TICK_MS) return;
  fxs.beat_at = now;
  game.beat.now = now;
  creatures_beats(game, lv);
}

// The veil as the picture reads it, with the tiles the Call's ring has not yet reached put back under it.
export function fx_veil(game, far, width, height, now) {
  fx_sweep(fxs.fx, game, pic_of(far, width, height, false), now);
}

// After a key: the events of its press, through the table. motion: 0 when the player asks for less motion.
export function fx_press(game, lv, now, motion) {
  fxs.motion = motion;
  const reach = sight_call_reach(game);
  if (game.slot >= 0 && lv !== null) fx_events(fxs.fx, game, lv, { now, motion, reach });
  for (let event_i = 0; event_i < game.ev_count; event_i++) {
    // a strike's sound only while he walks
    if (game.ev_kind[event_i] !== EV_STRIKE_LANDED || walking() === 1) sound_event(fxs.snd, game.ev_kind[event_i]);
    if (game.ev_kind[event_i] === EV_PLATE_LOST) fxs.lock_until = now + HIT_LOCK_MS;   // a plate lost: the keys wait (lockInput(250))
    if (game.ev_kind[event_i] === EV_STRIKE_LANDED) fx_strike(fxs.fx, game.ev_a[event_i], now);
    if (game.ev_kind[event_i] === EV_STRIKE_PLACE) fx_pstrike(fxs.fx, game.ev_a[event_i], game.ev_b[event_i], now);
    if (game.ev_kind[event_i] === EV_STORM_FLASH) fx_mapflash(fxs.fx, game.ev_a[event_i], now);
    hole_event(game.ev_kind[event_i], game.ev_a[event_i], game.ev_b[event_i], now, motion);
    dig_help_event(game, event_i, now, motion);
  }
  sound_flush();
}

// The scene's clock and the wild ones' places for the draw about to be made.
export function fx_before_draw(game, scene, now, motion) {
  scene.fx = fxs.fx;
  scene.now = now;
  scene.motion = motion;
  scene.lee = partner_lee(game);
  wild_sync(fxs.fx, game, now, motion);
  pawn_sync(fxs.fx.pl, game, now, motion, scene.walk);
  fxs.fx.curled = 0;
  fxs.fx.saddled = 0;
  if (game.slot < 0) return;
  game.beat.now = now;
  const here = game_here(game);
  for (let i = 0; i < here.cr_n; i++) {
    fxs.fx.curled |= wild_curled(game, i) << i;
    if (here.cr_sp[i] === SP_LOIKA && here.cr_id[i] < ID_MAX) fxs.fx.saddled |= wild_saddled(game, here.cr_id[i]) << i;
    beat_look(game, i);
  }
}

// What creature i is drawn with for her idle beat (rules/beat.mjs beat_pose, render/beat-pic.mjs): nothing but her own when she makes none.
function beat_look(game, i) {
  const fx = fxs.fx;
  fx.beat_pic[i] = -1;
  fx.beat_dx[i] = 0;
  fx.beat_dy[i] = 0;
  fx.beat_step[i] = -1;
  fx.beat_face[i] = 0;
  fx.beat_dip[i] = 0;
  beat_pose(game, i, POSE);
  if (POSE.on === 0) return;
  fx.beat_dx[i] = POSE.dx;
  fx.beat_dy[i] = POSE.dy;
  fx.beat_step[i] = POSE.step;
  fx.beat_face[i] = POSE.face;
  if (POSE.hold < 0) return;
  fx.beat_pic[i] = beat_pic(POSE.kind, POSE.hold, (fx.saddled >> i) & 1);
  fx.beat_dip[i] = beat_dip(POSE.kind);
}

// After the world: the effects painted into its picture.
export function fx_over(view, cam, art, now) {
  fx_draw(port_of(view, cam), fxs.fx, art, now);
}

// Fills what the name tag of creature `id` is asked from (render/tag.mjs tag_in_new): placed firmly for the one he faces and for one who
// plays or sleeps; only the faced one's may cover a neighbour, when nothing else is left.
function tag_ask(game, look, world, id, spent) {
  tag_in.sc = look.scene;
  tag_in.night_cross = night_cross_of(spent);   // the world's own flag is put back to 0 once it is drawn
  tag_in.art = look.art;
  tag_in.cam = look.cam;
  tag_in.self = world !== 0 ? creature_of(game, id) : -1;
  const faced = world !== 0 ? tag_is_faced(game, id) : 0;
  tag_in.faced = faced === 1 || world === 0 ? faced : tag_is_playing(game, look.scene.lv, id);
  tag_in.clear_only = 1 - faced;
  tag_in.now = look.now;
  tag_in.motion = look.motion;
  message_rect(tag_in.msg);
}

// The counters and chips for the screen. world: 1 the place alone, 2 the place with a menu over it (no chips; the tag stays), 0 any other.
// look: { cam, now, motion, scene, art }, what this frame is drawn with.
export function fx_screen(game, look, world, status) {
  fxs.ring_on = status.wl.ring > 0 ? 1 : 0;
  counters_show(game.hold.mat, fxs.fx.pop_at, look.now, look.motion);
  const plates = { have: game.dock.exp_shield, max: game.dock.exp_smax, lost: fxs.fx.plate_i, at: fxs.fx.plate_at, pods: game.hold.pod_n };
  plates_show(plates, look.now, look.motion);
  floats_end(fxs.fx, look, game);
  floats_show(fxs.fx, look.cam, look.now, look.motion, world === 1 ? 1 : 0);
  tag_ask(game, look, world, status.tag, status.spent);
  nametag_show(tag_in, status.names, status.tag, world !== 0 ? 1 : 0);
}

// Her place in the creature list of the place the game stands in, or -1.
function creature_of(game, id) {
  const pl = game_here(game);
  for (let i = 0; i < pl.cr_n; i++) if (pl.cr_id[i] === id) return i;
  return -1;
}

// 1 while the tiles the Call lifted flash in the top bar's corner map (render/cornermap.mjs); never with less motion asked for.
export function fx_flash() {
  return fxs.fx.flash_at >= 0 ? 1 : 0;
}

// 1 while the keys wait: on a plate lost (a held walk has stopped on it: main.mjs arrow_step), and while a rest at camp has slices to run.
export function fx_keys_wait(game, now) {
  return now < fxs.lock_until || game.rest.on === 1 ? 1 : 0;
}

// A key for what turns on a beat in the place, never every frame: her partner's idle beat (the lowest digit), the wild ones' idle bobs and
// the aimed tile's blink (0 to 2), and above them the carry ring's dash while a ring is up (its frame, from 1).
function beat_key(game, now, motion) {
  const ring = fxs.ring_on * (1 + ring_beat(now, motion));
  const wild = wild_beat(fxs.fx, game, now, motion) * 4 + strike_outline_beat(game.strike, game.cell, now, motion);
  return ring * RING_KEY_STEP + wild * 4 + partner_beat(game, now, motion);
}

// Her idle beat (0 to 3) while she is at his heel, as a wild one's, so a place with no wild one draws her beats too; else 0.
function partner_beat(game, now, motion) {
  if (motion === 0 || partner_drawn(game) === 0 || game_here(game).pt_stay !== PARTNER_HEEL) return 0;
  return wild_beats(game.partner, now) & 3;
}

// What the effects give each draw of the map. Returns the pixels the pawn's jitter has moved him across on the reach view (render/fx.mjs
// fx_bump_dx), and hands the weather's layer (render/mapweather.mjs) the page's clock for what falls and flashes, with the strike that has
// landed on the map: its cell and age (-1 for none).
export function fx_map_look(now, motion) {
  const fx = fxs.fx;
  const layer = fxs.layer;
  layer.now = now;
  layer.motion = motion;
  const live = fx.strike_at >= 0 && now - fx.strike_at < MAPSTRIKE_MS;
  layer.strike_cell = live ? fx.strike_cell : -1;
  layer.strike_age = live ? now - fx.strike_at : -1;
  layer.flash_n = fx.mapflash_n;
  layer.flash_cell = fx.mapflash_cell;
  layer.flash_at = fx.mapflash_at;
  return fx_bump_dx(fx, now);
}

// 1 when the reach view's jitter has turned a step or ended since the last frame, else 0: the key is the pawn's x as the bump has it, so
// the page draws again then and never otherwise. With less motion asked for no bump is made and the key stays 0.
function bump_turned(game, now) {
  const key = game.phase === PHASE_MAP ? fx_bump_dx(fxs.fx, now) : 0;
  const turned = key !== fxs.bump ? 1 : 0;
  fxs.bump = key;
  return turned;
}

// 1 while the weather moves on a map in view, so every frame draws it again: the rain falls (the band is on the map and the player has not
// asked for less motion), or a strike's or a beat's flash is playing or has just ended (its last frame is drawn once more, without it).
function map_weather_moves(game, motion) {
  const struck = fxs.fx.strike_at >= 0 || fxs.fx.mapflash_n > 0 ? 1 : 0;
  const flashed = Math.max(struck, fxs.struck);
  fxs.struck = struck;
  const rains = motion !== 0 && game.weather.band_on !== 0 ? 1 : 0;
  const map_up = game.phase !== PHASE_PLACE || screen_up() === SCREEN_MAP ? 1 : 0;   // as main.mjs world_redraw draws the map
  return map_up === 1 ? Math.max(rains, flashed) : 0;
}

// 1 when something in the world's picture moves this frame, or has just stopped: a slide, a creature's beat or jiggle, or an effect gone.
function world_moves(game, now, motion, gone) {
  const fx = fxs.fx;
  const beat = beat_key(game, now, motion);
  const beating = beat_any(game.beat) === 1 || fxs.beat_was === 1 ? 1 : 0;   // a beat moves her every frame; last frame drawn once more
  const sliding = fx_live(fx, now) === 1 || wild_sliding(fx, now) === 1 || pawn_sliding(fx.pl, now) === 1;
  const moves = sliding || beat !== fxs.beat || gone || beating === 1 || hole_going(now) === 1 ? 1 : 0;
  fxs.beat = beat;
  fxs.beat_was = beat_any(game.beat);
  return moves;
}

// Each frame: what has played out goes; the tally's sounds follow its count. Returns 1 when the view has to be drawn again
// (something moves, or has just stopped).
export function fx_frame(game, now, motion, world, lv = null) {
  const fx = fxs.fx;
  if (world !== 0) fx_beats(game, lv, now);
  const plate = fx.plate_at >= 0 ? 1 : 0;   // a blink that ends in this frame is drawn once more, off
  fx_expire(fx, now);
  const gone = world === 1 && fxs.was_live === 1 && fx_live(fx, now) === 0;
  let want = counters_busy(game.hold.mat, fx.pop_at, now);
  want = Math.max(want, plate, bump_turned(game, now), map_weather_moves(game, motion));
  if (world === 1) want = Math.max(want, world_moves(game, now, motion, gone));
  fxs.was_live = fx_live(fx, now);
  rain_drops(game, now);
  sound_flush();
  return want;
}

// The end tally while it is open: its counts make their sounds (only with motion, as the reference); a tally that has closed starts again
// from nothing when it next opens.
export function fx_tally(game, now, motion, open) {
  if (open === 0) { fxs.tally_on = 0; return; }
  if (fxs.tally_on === 0) { fxs.tally_on = 1; sound_tally_open(fxs.snd); }
  const tally = end_tally_probe(game, now, fxs.shown);
  if (motion === 1) sound_tally(fxs.snd, fxs.shown, tally);
  sound_flush();
}

// For the stills beside the reference's: every effect alive is made ms older, so a still is taken at a chosen frame of it.
export function fx_age(ms) {
  const fx = fxs.fx;
  for (let i = 0; i < fx.burst_n; i++) fx.burst_at[i] -= ms;
  for (let i = 0; i < fx.float_n; i++) fx.float_at[i] -= ms;
  for (let i = 0; i < fx.glint_n; i++) fx.glint_at[i] -= ms;
  if (fx.pulse_at >= 0) fx.pulse_at -= ms;
  if (fx.bump_at >= 0) fx.bump_at -= ms;
  if (fx.flash_at >= 0) fx.flash_at -= ms;
  for (let k = 0; k < MAT_COUNT; k++) if (fx.pop_at[k] >= 0) fx.pop_at[k] -= ms;
}

// What the played tests read: the sounds asked and the effects alive.
export function fx_look(now) {
  const fx = fxs.fx;
  const pops = [];
  for (let k = 0; k < MAT_COUNT; k++) pops.push(fx.pop_at[k] >= 0 && now - fx.pop_at[k] < 1000 ? 1 : 0);
  const floats = [];
  for (let i = 0; i < fx.float_n; i++) floats.push([fx.float_x[i], fx.float_y[i], fx.float_k[i], fx.float_v[i]]);
  return {
    played: fxs.snd.played, last: fxs.snd.last, on: fxs.snd.on, bursts: fx.burst_n, floats, glints: fx.glint_n,
    pulse: fx.pulse_at >= 0 ? 1 : 0, bump: fx.bump_at >= 0 ? 1 : 0, flash: fx.flash_at >= 0 ? 1 : 0, pops,
    ring_heard: fx.ring_heard_at >= 0 ? 1 : 0,
    wild: fx.wild_n,
  };
}

