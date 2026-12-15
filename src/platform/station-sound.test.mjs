import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { station_sound_room_of, station_sound_view, station_sound_screen, station_sound_watch } from './station-sound.mjs';

const PACK = new URL('../../baked/sound/station/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', PACK), 'utf8'));
const ROOMS = ['vivarium', 'lab', 'cargo', 'library'];

test('the pack names a file that is there for every entry, with its recordings, author and licence, and says it is a placeholder', () => {
  assert.ok(manifest.cross_s > 0);
  for (const entry of manifest.entries) {
    assert.ok(existsSync(new URL(entry.file, PACK)), entry.file);
    assert.ok(ROOMS.includes(entry.room), entry.file);
    assert.ok(entry.role === 'bed' || entry.role === 'single', entry.file);
    assert.equal(typeof entry.gain_db, 'number');
    assert.equal(entry.placeholder, true);
    if (!entry.own) assert.ok(entry.sources.length > 0);
    for (const source of entry.sources || []) assert.ok(source.id && source.author && source.licence && source.url, entry.file);
    if (entry.role === 'single') assert.ok(entry.gap_min_s > 0 && entry.gap_max_s >= entry.gap_min_s, entry.file);
  }
});

test('each of the four rooms has a bed, and no file is listed twice', () => {
  for (const room of ROOMS) assert.ok(manifest.entries.some((entry) => entry.room === room && entry.role === 'bed'), room);
  const files = manifest.entries.map((entry) => entry.file);
  assert.equal(new Set(files).size, files.length);
});

test('the Station screens are mapped to their room; Home, Settings and Idle are no room', () => {
  assert.equal(station_sound_room_of('habitat'), 'vivarium');
  assert.equal(station_sound_room_of('vivarium'), 'vivarium');
  assert.equal(station_sound_room_of('incubator'), 'lab');
  assert.equal(station_sound_room_of('pods'), 'lab');
  assert.equal(station_sound_room_of('cargo'), 'cargo');
  assert.equal(station_sound_room_of('library'), 'library');
  for (const none of ['home', 'settings', 'idle', '']) assert.equal(station_sound_room_of(none), '');
});

// A small stand-in for Web Audio that records what the module does with it.
let shared = null;   // the module keeps one context for the page, so the tests share one stand-in
function fake_audio() {
  if (shared) { shared.gains.length = 0; shared.sources.length = 0; shared.singles.length = 0; return shared; }
  const made = shared = { gains: [], sources: [], resumes: 0, singles: [] };
  class Param {
    constructor() { this.value = 0; this.ops = []; }
    cancelScheduledValues(at) { this.ops.push(['cancel', at]); }
    setValueAtTime(v, at) { this.ops.push(['set', v, at]); }
    setValueCurveAtTime(c, at, d) { this.ops.push(['curve', c[0], c[c.length - 1], at, d]); }
  }
  class Context {
    constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; made.context = this; }
    resume() { made.resumes++; this.state = 'running'; return Promise.resolve(); }
    createGain() { const g = { gain: new Param(), connect() {}, disconnect() { g.gone = true; } }; made.gains.push(g); return g; }
    createBufferSource() {
      // stopped: stop() with no time; a start with no time is a single sound, noted at the context's time
      const n = {
        connect() {},
        start(at) { if (at === undefined) made.singles.push(made.context.currentTime); },
        stop(at) { if (at === undefined) n.stopped = true; },
      };
      made.sources.push(n);
      return n;
    }
    decodeAudioData() { return Promise.resolve({ duration: 30 }); }
  }
  globalThis.AudioContext = Context;
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), { hidden: false });
  globalThis.fetch = async (url) => ({ ok: true, json: async () => manifest, arrayBuffer: async () => new ArrayBuffer(1) });
  return made;
}
const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };

test('a tap counts at pointerup, every one is heard, and a context that is not running is resumed inside it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const made = fake_audio();
  station_sound_watch();
  station_sound_view(1);
  window.dispatchEvent(new Event('pointerdown'));
  assert.equal(made.context, undefined, 'a pointerdown is no gesture: no context yet');
  window.dispatchEvent(new Event('pointerup'));
  assert.equal(made.resumes, 1);
  assert.equal(made.context.state, 'running');
  made.context.state = 'suspended';   // the page was hidden and shown again
  window.dispatchEvent(new Event('pointerup'));
  assert.equal(made.resumes, 2, 'not once only: the next tap resumes it again');
  window.dispatchEvent(new Event('keydown'));
  assert.equal(made.resumes, 2, 'a running context is left alone');
  station_sound_view(0);
});

test('a room change stops the old room\'s sources when its fade ends; its exit fade leaves the fade-in gain alone', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const made = fake_audio();
  station_sound_view(0);
  station_sound_screen('pods');
  station_sound_view(1);
  window.dispatchEvent(new Event('keydown'));
  await settle();
  const before = made.gains.length;
  const first = made.sources.slice();
  assert.ok(first.length > 0);
  station_sound_screen('cargo');
  await settle();
  assert.ok(made.gains.length > before);
  t.mock.timers.tick(2100);
  assert.ok(first.every((s) => !s.stopped), 'still sounding while it fades');
  t.mock.timers.tick(200);
  assert.ok(first.every((s) => s.stopped), 'every source of the old room is stopped when its fade ends');
  const fresh = made.sources.filter((s) => !first.includes(s));
  assert.ok(fresh.length > 0 && fresh.every((s) => !s.stopped), 'the new room is untouched');
  // gains 0 and 1 are the first room's own (fade-in) gain and its exit gain: the exit fades out, the fade-in is never rewritten
  const [out, exit] = made.gains;
  assert.deepEqual(out.gain.ops.map((o) => o[0]), ['cancel', 'set', 'curve']);
  assert.ok(out.gain.ops[2][2] > 0.99, 'the fade-in curve rises to 1 and is left alone');
  assert.deepEqual(exit.gain.ops.map((o) => o[0]), ['cancel', 'set', 'curve']);
  assert.ok(exit.gain.ops[2][1] > 0.99 && exit.gain.ops[2][2] < 0.01, 'the exit falls from 1 to 0');
  assert.ok(exit.gone, 'and is let go');
  station_sound_view(0);
});

test('no two single sounds of a room start less than 60 s apart, even entered again', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const made = fake_audio();
  const lab = manifest.entries.filter((e) => e.room === 'lab' && e.role !== 'bed');
  assert.ok(lab.length >= 2);
  const real = Math.random;
  try {
    for (const seed of [1, 2, 3]) {   // three runs of pseudo-random gaps
      let n = seed * 2654435761 % 4294967296;
      Math.random = () => { n = (n * 1664525 + 1013904223) % 4294967296; return n / 4294967296; };
      station_sound_view(0);
      station_sound_screen('pods');
      station_sound_view(1);
      window.dispatchEvent(new Event('keydown'));
      await settle();
      for (let second = 0; second < 6 * 3600; second++) { made.context.currentTime += 1; t.mock.timers.tick(1000); }
    }
  } finally { Math.random = real; }
  assert.ok(made.singles.length >= 3, 'singles sounded: ' + made.singles.length);
  for (let i = 1; i < made.singles.length; i++) {
    const gap = made.singles[i] - made.singles[i - 1];
    assert.ok(gap >= 60, 'gap ' + gap);
  }
  station_sound_view(0);
});
