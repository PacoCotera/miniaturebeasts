// The one copy of the press loop of the old-save recorders (record-ref-8.mjs, record-ref-12.mjs): `count` presses of the keys next_key(before) names, each through the page's own act(), each recorded with look();
// the loop stops when the screen is no longer a place. `settle`, when given, runs after each key and before the look. Returns { start, steps }.
export function record_loop(p, count, next_key, look, settle = null) {
  const start = look();
  const steps = [];
  let before = start;
  for (let i = 0; i < count; i++) {
    const key = next_key(before);
    if (key === null) break;   // the walk has nothing more to press (NOTE=<range> of record-ref-12.mjs: the note and its repeats are done)
    p.run("STEP_WHY = '';");
    if (key === 'wait') p.run("menuWait('patch')");   // the menu's Wait row (record-ref-12.mjs WAIT=1): what its confirm calls, in the place's scope
    else p.key(key);
    if (settle !== null) settle();   // a rest at camp goes on in timers: the page's clock is passed until it has ended (record-ref-12.mjs REST=1)
    const s = look();
    steps.push({ key, ...s });
    before = s;
    if (s.phase !== 'patch') break;
  }
  return { start, steps };
}
