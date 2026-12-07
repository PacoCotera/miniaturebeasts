// Which picture a Loika's idle beat shows (the reference's beatTok and beatDip, index.html f901589 :3507-3519): by the ms her hold has run,
// the place in art.beats (store/creatureart.mjs) of the signed picture, or -1 for her idle. A look runs the nine frames BEAT_LOOK_MS each,
// the first and the last two her idle; a groom runs its cycle, looped for the whole hold; a sniff and a graze have no picture and only
// sink her idle BEAT_DIP pixels. Pure reads of the beat's numbers; nothing is drawn here.
import {
  BEAT_GROOM, BEAT_SNIFF, BEAT_GRAZE, BEAT_LOOK, BEAT_LOOK_MS, BEAT_LOOK_FRAMES, BEAT_LOOK_SHOWN, BEAT_GROOM_CYCLE,
  BEAT_GROOM_CYCLE_SADDLED, BEAT_DIP,
  BEAT_PIC_LOOK_PLAIN, BEAT_PIC_LOOK_SADDLED, BEAT_PIC_GROOM_PLAIN, BEAT_PIC_GROOM_SADDLED,
} from '../data/beat.mjs';

// The place in the cycle `cycle` (ms each) that `ms` of a looping hold has reached.
function cycle_part(cycle, ms) {
  let total = 0;
  for (let part = 0; part < cycle.length; part++) total += cycle[part];
  let at = ms % total;
  for (let part = 0; part < cycle.length; part++) {
    if (at < cycle[part]) return part;
    at -= cycle[part];
  }
  return 0;
}

// The groom: plain, her idle, the half-turn, the groom held, the half-turn; saddled, her idle, the groom held, her idle.
function groom_pic(hold, saddled) {
  if (saddled === 1) return cycle_part(BEAT_GROOM_CYCLE_SADDLED, hold) === 1 ? BEAT_PIC_GROOM_SADDLED : -1;
  const part = cycle_part(BEAT_GROOM_CYCLE, hold);
  if (part === 0) return -1;
  return BEAT_PIC_GROOM_PLAIN + (part === 2 ? 1 : 0);
}

// The place in art.beats of the picture of a beat of `kind` whose hold has run `hold` ms, or -1 for her idle.
export function beat_pic(kind, hold, saddled) {
  if (kind === BEAT_LOOK) {
    const frame = Math.floor(hold / BEAT_LOOK_MS) % BEAT_LOOK_FRAMES;
    if (frame < 1 || frame > BEAT_LOOK_SHOWN) return -1;
    return (saddled === 1 ? BEAT_PIC_LOOK_SADDLED : BEAT_PIC_LOOK_PLAIN) + frame - 1;
  }
  return kind === BEAT_GROOM ? groom_pic(hold, saddled) : -1;
}

// The pixels her idle sinks to the plant for the whole hold: a sniff and a graze only.
export function beat_dip(kind) {
  return kind === BEAT_SNIFF || kind === BEAT_GRAZE ? BEAT_DIP : 0;
}
