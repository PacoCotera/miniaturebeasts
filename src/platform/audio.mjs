// The browser's sound: each sound's PCM (rendered once by sound/synth.mjs and kept by sound/sound.mjs) played as a buffer on the Web Audio
// clock. Where there is no audio the game goes on in silence. A page may only start audio after a key: the first sound is asked
// by a key, so the context starts then.
let ac = null;
const buffers = new Map();   // the AudioBuffer of each PCM, made once

// The context: made only when `make` is 1 (a sound a key asked for), else what is there (null before the first sound).
function context(make) {
  if (ac === null && make === 1 && typeof AudioContext !== 'undefined') ac = new AudioContext();
  return ac;
}

// 1 when a key has already started the audio and it is running: what the game's own sounds (the rain) wait for, so none is asked
// before the first key and none waits on a suspended context to burst out at that key.
export function platform_audio_running() {
  const audio = context(0);
  return audio !== null && audio.state === 'running' ? 1 : 0;
}

// The page's first key or tap: on_gesture(event) is asked at each until it answers 1 (it played), then the watch ends. A tap counts at
// pointerup, as the Station's sound does (a touch screen only unlocks audio there).
export function platform_first_gesture(on_gesture) {
  const types = ['keydown', 'pointerup'];
  const gesture = (event) => {
    if (on_gesture(event) !== 1) return;
    for (const type of types) window.removeEventListener(type, gesture, { capture: true });
  };
  for (const type of types) window.addEventListener(type, gesture, { capture: true });
}

// samples: Float32Array of mono samples; rate: samples a second.
export function platform_samples(samples, rate) {
  if (typeof AudioContext === 'undefined') return;
  try {
    const audio = context(1);
    if (audio.state === 'suspended') audio.resume();
    let buffer = buffers.get(samples);
    if (buffer === undefined) {
      buffer = audio.createBuffer(1, samples.length, rate);
      buffer.copyToChannel(samples, 0);
      buffers.set(samples, buffer);
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.destination);
    source.start();
  } catch { /* no audio on this machine: silence */ }
}
