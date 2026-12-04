// The browser's sound: the queue of sound/sound.mjs played as square-wave blips on the Web Audio clock, each note's gain ramping from the
// reference's 0.04 to nothing over its length. Where there is no audio the game goes on in silence. A page may only start audio after a
// key: the first tone is asked by a key, so the context starts then.
let ac = null;

// hz, ms, at: the queue's arrays; n notes. gain: hundredths.
export function platform_tones(hz, ms, at, count, gain) {
  if (count === 0 || typeof AudioContext === 'undefined') return;
  try {
    ac = ac || new AudioContext();
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime;
    for (let i = 0; i < count; i++) {
      const oscillator = ac.createOscillator();
      const gain_node = ac.createGain();
      const start = t0 + at[i] / 1000;
      oscillator.type = 'square';
      oscillator.frequency.value = hz[i];
      gain_node.gain.setValueAtTime(gain / 100, start);
      gain_node.gain.linearRampToValueAtTime(0, start + ms[i] / 1000);
      oscillator.connect(gain_node);
      gain_node.connect(ac.destination);
      oscillator.start(start);
      oscillator.stop(start + ms[i] / 1000);
    }
  } catch { /* no audio on this machine: silence */ }
}
