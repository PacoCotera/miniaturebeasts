// The one copy of the press loop of the old-save recorders (record-ref-8.mjs, record-ref-12.mjs): `count` presses of the keys next_key(before) names, each through the page's own act(), each recorded with look();
// the loop stops when the screen is no longer a place. Returns { start, steps }.
export function record_loop(p, count, next_key, look) {
  const start = look();
  const steps = [];
  let before = start;
  for (let i = 0; i < count; i++) {
    const key = next_key(before);
    p.run("STEP_WHY = '';");
    p.key(key);
    const s = look();
    steps.push({ key, ...s });
    before = s;
    if (s.phase !== 'patch') break;
  }
  return { start, steps };
}
