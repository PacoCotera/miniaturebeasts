// The browser's sound: each sound's PCM (rendered once by sound/synth.mjs and kept by sound/sound.mjs) played as a buffer on the Web Audio
// clock. Where there is no audio the game goes on in silence. A page may only start audio after a key: the first sound is asked
// by a key, so the context starts then.
let ac = null;
const buffers = new Map();   // the AudioBuffer of each PCM, made once

// samples: Float32Array of mono samples; rate: samples a second.
export function platform_samples(samples, rate) {
  if (typeof AudioContext === 'undefined') return;
  try {
    ac = ac || new AudioContext();
    if (ac.state === 'suspended') ac.resume();
    let buffer = buffers.get(samples);
    if (buffer === undefined) {
      buffer = ac.createBuffer(1, samples.length, rate);
      buffer.copyToChannel(samples, 0);
      buffers.set(samples, buffer);
    }
    const source = ac.createBufferSource();
    source.buffer = buffer;
    source.connect(ac.destination);
    source.start();
  } catch { /* no audio on this machine: silence */ }
}
