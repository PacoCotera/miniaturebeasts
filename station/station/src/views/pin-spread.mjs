// Where each of your other mibis' pins stand on her scale. A pin and its name are about 0.12 of the bar wide, so two mibis near
// one another (or at the very same place)
// cannot both stand at their true spot: each pin moves to the nearest free place that keeps a pin's width from the others,
// never her own (fixed). Every mibi has a pin.
export const PIN_GAP = 0.12, PIN_EDGE = 0.07;

// ats: where each other mibi stands (0..1); fixed: places taken (her own). Returns each one's pin place, in the order given.
export function spreadPins(ats, fixed = []) {
  const taken = [...fixed], out = new Array(ats.length);
  const free = (at) => at >= PIN_EDGE - 1e-9 && at <= 1 - PIN_EDGE + 1e-9 && taken.every((place) => Math.abs(place - at) >= PIN_GAP - 1e-9);
  ats.map((at, i) => [at, i]).sort((left, right) => left[0] - right[0] || left[1] - right[1]).forEach(([at, i]) => {
    const want = Math.min(1 - PIN_EDGE, Math.max(PIN_EDGE, at));
    const tries = [want, ...taken.flatMap((place) => [place - PIN_GAP, place + PIN_GAP])].filter(free)
      .sort((near, far) => Math.abs(near - want) - Math.abs(far - want));
    const pin = tries[0] ?? want; out[i] = pin; taken.push(pin);
  });
  return out;
}
