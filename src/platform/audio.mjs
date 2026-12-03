// The browser's sound: the queue of sound/sound.mjs played as square-wave blips on the Web Audio clock, each note's gain ramping from the
// reference's 0.04 to nothing over its length. Where there is no audio the game goes on in silence. A page may only start audio after a
// key: the first tone is asked by a key, so the context starts then.
let ac = null;

// hz, ms, at: the queue's arrays; n notes. gain: hundredths.
export function platform_tones(hz, ms, at, n, gain) {
  if (n === 0 || typeof AudioContext === 'undefined') return;
  try {
    ac = ac || new AudioContext();
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime;
    for (let i = 0; i < n; i++) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      const t = t0 + at[i] / 1000;
      o.type = 'square';
      o.frequency.value = hz[i];
      g.gain.setValueAtTime(gain / 100, t);
      g.gain.linearRampToValueAtTime(0, t + ms[i] / 1000);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t);
      o.stop(t + ms[i] / 1000);
    }
  } catch (e) { /* no audio on this machine: silence */ }
}
