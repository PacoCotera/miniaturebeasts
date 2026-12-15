// The Station's room sounds: each of its four rooms has a quiet bed (layers that play over and over, one pass cross-fading into the next)
// and rare single sounds placed at random times. Every file and number comes from the pack's manifest (baked/sound/station/manifest.json);
// swapping the files and the manifest changes every sound and needs no change here. Only this module knows which Station screen is
// which room. The files are fetched and decoded when a room is first heard, never with the page. Web Audio only after a key or a tap (the
// browser's rule). Not C-shaped, never ported (the device has its own sound).
const PACK = new URL('../../baked/sound/station/', import.meta.url).href;
const FADE_ROOM = 2;      // seconds: a room taking over from the last, and a room coming in from silence
const IN_LIFT = 0.4;      // the curve power of a room coming in over another (see curve)
const FADE_OUT = 0.4;     // seconds: the Station stopping (Companion in view, page hidden, muted)
const SINGLE_APART = 60;  // seconds between the starts of two single sounds of a room (kept across visits to the room)
const TICK = 1000;        // ms between looks at the bed passes still to schedule

// The Station screens of each room. A screen that is none of the four (Home, Settings, Idle) keeps the last room's bed.
const ROOM_OF = {
  vivarium: 'vivarium', habitat: 'vivarium', sitting: 'vivarium', map: 'vivarium',
  pods: 'lab', incubator: 'lab', bench: 'lab',
  cargo: 'cargo', library: 'library',
};
const FIRST_ROOM = 'vivarium';   // before any room has been shown (the Station opens on Home)

const state = { context: null, master: null, manifest: null, want: { view: 0, visible: 1, muted: 0, key: 0 }, wanted: '', room: null };
state.single_at = {};   // room name -> context time its last single sound started

// A half cross-fade as the table a gain parameter follows: `lift` 1 is equal power (the two sides sum to the same power). A room
// taking over from another comes in with IN_LIFT, below 1: it is audible sooner, so the two together stay above the quieter of the
// two rooms even when the old one is at one of its own quiet moments (the vivarium swings 5 dB) as it leaves.
function curve(rising, lift) {
  const points = new Float32Array(128);
  for (let i = 0; i < points.length; i++) {
    const angle = (i / (points.length - 1)) * Math.PI / 2;
    points[i] = (rising ? Math.sin(angle) : Math.cos(angle)) ** lift;
  }
  return points;
}

function fade(gain_node, rising, at, seconds, lift = 1) {
  gain_node.gain.cancelScheduledValues(at);
  gain_node.gain.setValueAtTime(rising ? 0 : 1, at);
  gain_node.gain.setValueCurveAtTime(curve(rising, lift), at, seconds);
}

// The seconds, at random, from `least` to `most`.
function between(least, most) { return least + Math.random() * (most - least); }

async function buffer_of(file) {
  const response = await fetch(PACK + file);
  if (!response.ok) throw new Error('no ' + file);
  return state.context.decodeAudioData(await response.arrayBuffer());
}

async function manifest_get() {
  if (!state.manifest) state.manifest = await (await fetch(PACK + 'manifest.json')).json();
  return state.manifest;
}

// One bed layer: passes of the file one after another, each starting `cross` seconds before the last ends, the last fading out as the
// next fades in. The first pass starts whole (the room's own fade brings it in).
function bed_start(room, entry, buffer, cross) {
  const layer = { timer: 0, next: state.context.currentTime + 0.05, first: true };
  const volume = state.context.createGain();
  volume.gain.value = 10 ** (entry.gain_db / 20);
  volume.connect(room.out);
  function schedule() {
    if (state.context.currentTime < layer.next - 3) return;
    const at = layer.next;
    const pass = state.context.createGain();
    const source = state.context.createBufferSource();
    source.buffer = buffer;
    source.connect(pass);
    pass.connect(volume);
    if (!layer.first) fade(pass, true, at, cross);
    fade(pass, false, at + buffer.duration - cross, cross);
    source.start(at);
    source.stop(at + buffer.duration);
    room_track(room, source);
    layer.first = false;
    layer.next = at + buffer.duration - cross;
  }
  schedule();
  layer.timer = setInterval(schedule, TICK);
  return layer;
}

// A room keeps its playing sources until each ends, so room_end can stop them all.
function room_track(room, source) {
  room.sources.add(source);
  source.onended = () => room.sources.delete(source);
}

// A single sound: waits a random time from the manifest's least to most, plays, and waits again. Two singles of a room never start
// less than SINGLE_APART seconds apart: one that comes due sooner waits until that is over (a little later, at random).
function single_start(room, entry, buffer) {
  const single = { timer: 0 };
  function wait(seconds) { single.timer = setTimeout(due, seconds * 1000); }
  function due() {
    const left = (state.single_at[room.name] || -SINGLE_APART) + SINGLE_APART - state.context.currentTime;
    if (left > 0) { wait(left + between(0, 5)); return; }
    const source = state.context.createBufferSource();
    const volume = state.context.createGain();
    volume.gain.value = 10 ** (entry.gain_db / 20);
    source.buffer = buffer;
    source.connect(volume);
    volume.connect(room.out);
    source.start();
    room_track(room, source);
    state.single_at[room.name] = state.context.currentTime;
    wait(between(entry.gap_min_s, entry.gap_max_s));
  }
  wait(between(entry.gap_min_s, entry.gap_max_s));
  return single;
}

// The files of one room, decoded.
async function room_load(name) {
  const manifest = await manifest_get();
  const entries = manifest.entries.filter((entry) => entry.room === name);
  const buffers = await Promise.all(entries.map((entry) => buffer_of(entry.file)));
  return { name, entries, buffers };
}

// A room's sounds begin, fading in over FADE_ROOM (from silence too). This fade-in is the only one: it starts when the sound does,
// not when the Station was asked to sound (the files take a while to come).
function room_begin(loaded, manifest, lift) {
  const out = state.context.createGain();
  const exit = state.context.createGain();
  out.connect(exit);
  exit.connect(state.master);
  fade(out, true, state.context.currentTime, FADE_ROOM, lift);
  const room = { name: loaded.name, out, exit, beds: [], singles: [], sources: new Set() };
  loaded.entries.forEach((entry, index) => {
    if (entry.role === 'bed') room.beds.push(bed_start(room, entry, loaded.buffers[index], manifest.cross_s));
    else room.singles.push(single_start(room, entry, loaded.buffers[index]));
  });
  return room;
}

// A room's sounds end: faded out over `seconds` on its own exit gain (so a fade-in still running is not cut and nothing jumps), then every
// source is stopped and the room let go. Nothing new is scheduled from now on.
function room_end(room, seconds) {
  room.beds.forEach((layer) => clearInterval(layer.timer));
  room.singles.forEach((single) => clearTimeout(single.timer));
  fade(room.exit, false, state.context.currentTime, seconds);
  setTimeout(() => {
    room.sources.forEach((source) => source.stop());
    room.sources.clear();
    room.exit.disconnect();
  }, (seconds + 0.2) * 1000);
}

// The room that should be sounding is `state.wanted`; this brings it in, once its files are in, and takes the last one out.
async function room_change() {
  const name = state.wanted;
  if (!room_due(name)) return;
  try {
    const loaded = await room_load(name);
    if (!room_due(name)) return;
    const last = state.room;
    state.room = room_begin(loaded, state.manifest, last ? IN_LIFT : 1);
    if (last) room_end(last, FADE_ROOM);
  } catch { /* the pack is not on this server: the Station stays silent */ }
}

// Is `name` the room to bring in now: wanted, sounding, and not already the one playing?
function room_due(name) {
  if (!state.context || sounding() === 0 || name === '' || state.wanted !== name) return false;
  return !(state.room && state.room.name === name);
}

function sounding() {
  const want = state.want;
  return want.view === 1 && want.visible === 1 && want.muted === 0 && want.key === 1 ? 1 : 0;
}

function context_open() {
  if (state.context || typeof AudioContext === 'undefined') return;
  state.context = new AudioContext();
  state.master = state.context.createGain();
  state.master.connect(state.context.destination);
}

// Everything the want says: the Station's room comes in (room_change) when it should sound, and goes out quickly when it should not.
function apply() {
  if (sounding() === 1) {
    context_open();
    if (!state.context) return;
    state.context.resume();
    room_change();
  } else if (state.context && state.room) {
    room_end(state.room, FADE_OUT);
    state.room = null;
  }
}

function want_set(name, value) {
  if (state.want[name] === value) return;
  state.want[name] = value;
  apply();
}

// The Station's face in view (1) or the Companion (0).
export function station_sound_view(station_in_view) { want_set('view', station_in_view); }

// The Options mute: 1 is muted.
export function station_sound_muted(muted) { want_set('muted', muted); }

// The room a Station screen is in, '' where it is none of the four.
export function station_sound_room_of(screen) { return ROOM_OF[screen] || ''; }

// The room the Station's screen is in; a screen of no room changes nothing. screen: the name the Station sends with `mb-focus`.
export function station_sound_screen(screen) {
  const room = station_sound_room_of(screen);
  if (room !== '' && room !== state.wanted) { state.wanted = room; room_change(); }
}

// Starts the page's watch of the browser: a hidden page is silent, and the first key or tap on the page lets sound start.
export function station_sound_watch() {
  state.wanted = FIRST_ROOM;
  document.addEventListener('visibilitychange', () => want_set('visible', document.hidden ? 0 : 1));
  want_set('visible', document.hidden ? 0 : 1);
  station_sound_key(window);
}

// A key or a tap on a window (the page's, or the Station's frame, whose keys the player presses too) lets the page play sound. A tap
// counts at pointerup (not pointerdown) on a touch screen, and every one is heard: a context still not running when the Station should
// sound (made outside a gesture, or the page was hidden) is resumed inside this gesture.
export function station_sound_key(target) {
  const gesture = () => {
    want_set('key', 1);
    if (state.context && sounding() === 1 && state.context.state !== 'running') state.context.resume();
  };
  for (const type of ['keydown', 'pointerup']) target.addEventListener(type, gesture, { capture: true });
}
