// The Companion's note-table synth: a table of whole numbers rendered to mono PCM, no Web Audio, so node, the page and the device's own
// player make the same samples. A note is a row [voice, hz, hz_to, at, ms, gain, attack, release] (data/effects.mjs SND_ROWS): the voice
// (VOICE_*), the pitch at its start (a noise's clock in Hz: higher is brighter), the pitch at its end (0: no slide), its start in ms after
// the sound is asked, its length in ms, its gain in thousandths of full scale, its rise from 0 and its fall to 0 over the last ms.
// The sum goes through a one-pole low-pass at LOW_PASS_HZ (the device can do the same) and is held inside full scale.
import { VOICE_PULSE_12, VOICE_PULSE_25, VOICE_SQUARE, VOICE_TRIANGLE, VOICE_NOISE_SHORT } from '../data/effects.mjs';

export const RATE = 22050;
const LOW_PASS_HZ = 6000;
const TAIL_MS = 60;           // silence after the last note, so the low-pass dies away inside the buffer
const NOISE_WARM = 4096;      // register steps run before the first note, past its first, lopsided run
const TRIANGLE_STEPS = 32;

function noise_new(short) {
  const noise = { shift: 1, short };
  for (let i = 0; i < NOISE_WARM; i++) noise_step(noise);
  return noise;
}

// A 15-bit shift register as the old chips' noise channel: its long run, or the short, metallic one.
function noise_step(noise) {
  const bit = (noise.shift ^ (noise.shift >> (noise.short ? 6 : 1))) & 1;
  noise.shift = (noise.shift >> 1) | (bit << 14);
  return (noise.shift & 1) === 1 ? 1 : -1;
}

// A triangle of 32 steps on levels 0 to 15, centred.
const TRIANGLE = new Float64Array(TRIANGLE_STEPS);
for (let i = 0; i < TRIANGLE_STEPS; i++) TRIANGLE[i] = (i < 16 ? 15 - i : i - 16) / 7.5 - 1;

function wave(voice, phase) {
  if (voice === VOICE_TRIANGLE) return TRIANGLE[Math.floor(phase * TRIANGLE_STEPS) & (TRIANGLE_STEPS - 1)];
  const duty = voice === VOICE_PULSE_12 ? 0.125 : voice === VOICE_PULSE_25 ? 0.25 : 0.5;
  return (phase < duty ? 1 : -1) - (2 * duty - 1);   // a pulse sits round zero
}

// The rise and the fall of a note of count samples, at sample i.
function envelope(i, count, rise, fall) {
  const up = i < rise ? i / rise : 1;
  return i > count - fall ? Math.min(up, (count - i) / fall) : up;
}

// One sample of a channel: a wave of its phase, or a noise's level, which the register moves on at the noise clock.
function channel_sample(chan, voice, pitch, shift) {
  if (voice <= VOICE_TRIANGLE) return wave(voice, chan.phase);
  chan.clock += pitch / RATE;
  while (chan.clock >= 1) { chan.level = noise_step(shift); chan.clock -= 1; }
  return chan.level;
}

// One note's samples added into sum, as a chip's channel would make them. noise: the registers of the sound.
function note_add(sum, note, noise) {
  const [voice, hz, hz_to, at, ms, gain, attack, release] = note;
  const first = Math.round((at / 1000) * RATE);
  const count = Math.round((ms / 1000) * RATE);
  const rise = Math.round((attack / 1000) * RATE);
  const fall = Math.round((release / 1000) * RATE);
  const shift = voice === VOICE_NOISE_SHORT ? noise.short : noise.long;
  const chan = { phase: 0, level: 1, clock: 0 };
  for (let i = 0; i < count && first + i < sum.length; i++) {
    const pitch = hz_to !== 0 ? hz + (hz_to - hz) * (i / count) : hz;
    sum[first + i] += channel_sample(chan, voice, pitch, shift) * (gain / 1000) * envelope(i, count, rise, fall);
    chan.phase += pitch / RATE;
    chan.phase -= Math.floor(chan.phase);
  }
}

// The sum through a one-pole low-pass, held inside full scale.
function low_pass(sum) {
  const out = new Float32Array(sum.length);
  const gain = 1 - Math.exp((-2 * Math.PI * LOW_PASS_HZ) / RATE);
  let level = 0;
  for (let i = 0; i < sum.length; i++) {
    level += gain * (sum[i] - level);
    out[i] = Math.max(-1, Math.min(1, level));
  }
  return out;
}

// notes: an array of rows. Returns Float32Array of RATE samples a second, as long as the last note ends plus TAIL_MS.
export function render(notes) {
  let end = 0;
  for (const note of notes) end = Math.max(end, note[3] + note[4]);
  const sum = new Float64Array(Math.ceil(((end + TAIL_MS) / 1000) * RATE));
  const noise = { long: noise_new(false), short: noise_new(true) };   // one register of each kind, running on across the notes
  for (const note of notes) note_add(sum, note, noise);
  return low_pass(sum);
}
