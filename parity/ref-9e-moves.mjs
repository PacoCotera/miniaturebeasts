// The moves the step 9e recorder makes on the pin's play page, as a person would: walk to a tile beside a bush or a Loika and face it, pick fruit, feed her, let the light pass, take her up. The same planner as
// record-ref-6.mjs (a route over the ground the explorer walks, round what stands in the way), over the page's own layout; the page is only read and pressed. `rec` is the recorder: { press(key), look() }.
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const RIM_BIT = { up: 0, down: 1, left: 2, right: 3 };

// The place's ground as plain data, read from the page.
export async function layout_read(ref) {
  return ref.mb((a, w) => { const m = w.__mb, l = m.curLay(), S = m.S;
    return { w: l.w, h: l.h, tiles: Array.from(l.tiles), reach: Array.from(l.reach), rim: Array.from(l.rimSteps), blocks: Array.from(m.T_BLOCK),
      feats: l.feats.map((f) => ({ id: f.id, kind: f.kind, x: f.x, y: f.y })), bare: l.feats.filter((f) => f.kind === 'b').map((f) => !!(((S.cells[S.exp.patch.key] || {})[f.id]) || {}).bare) }; });
}

function route(lay, from, goals, others) {
  const key = (x, y) => y * lay.w + x;
  const taken = new Set([...lay.feats.map((f) => key(f.x, f.y)), ...others.map((o) => key(o.x, o.y))]);
  const walkable = (x, y) => x >= 0 && y >= 0 && x < lay.w && y < lay.h && lay.reach[key(x, y)] && !lay.blocks[lay.tiles[key(x, y)]] && !taken.has(key(x, y));
  const want = new Set(goals.map((g) => key(g.x, g.y)));
  const prev = new Map([[key(from.x, from.y), null]]);
  const queue = [from];
  let hit = want.has(key(from.x, from.y)) ? from : null;
  while (queue.length && !hit) {
    const c = queue.shift();
    for (const name of Object.keys(DIRS)) {
      const x = c.x + DIRS[name][0], y = c.y + DIRS[name][1];
      if (!walkable(x, y) || prev.has(key(x, y)) || (lay.rim[key(c.x, c.y)] >> RIM_BIT[name]) & 1) continue;
      prev.set(key(x, y), { c, name });
      if (want.has(key(x, y))) { hit = { x, y }; break; }
      queue.push({ x, y });
    }
  }
  if (!hit) return null;
  const keys = [];
  for (let s = prev.get(key(hit.x, hit.y)); s; s = prev.get(key(s.c.x, s.c.y))) keys.unshift(s.name);
  return keys;
}

const others_of = (s, except) => [...s.cr.filter((c) => c.id !== except && !c.hide).map((c) => ({ x: c.x, y: c.y })), ...s.pods.map((q) => ({ x: q.x, y: q.y }))];
const facing_of = (s, t) => { const dx = t.x - s.x, dy = t.y - s.y; return Math.abs(dx) + Math.abs(dy) === 1 ? (dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'down' : 'up') : null; };

// Goes to a neighbour tile of a target and faces it; `target(s)` gives the tile now (she moves). Returns when facing it.
export async function approach(rec, lay, target, except) {
  for (let guard = 0; guard < 200; guard++) {
    const s = rec.now, t = target(s);
    if (!t) throw new Error('the target is gone');
    const face = facing_of(s, t);
    if (face) { if (s.dir !== face) await rec.press(face); return; }
    const goals = Object.values(DIRS).map(([dx, dy]) => ({ x: t.x - dx, y: t.y - dy }));
    const r = route(lay, { x: s.x, y: s.y }, goals, others_of(s, except));
    if (!r || !r.length) { await rec.press(Object.keys(DIRS)[guard % 4]); continue; }
    await rec.press(r[0]);
  }
  throw new Error('could not reach the target');
}

// Light passes by the explorer shuttling between two tiles (creeping, so nothing is heard); a press that is refused costs nothing, so another way is tried.
export async function shuttle_until(rec, done) {
  const order = ['left', 'right', 'up', 'down'];
  let i = 0;
  for (let guard = 0; guard < 1500 && !done(rec.now); guard++) {
    const at = rec.now.spent, days = rec.now.days;
    const s = await rec.press(order[i % 4]);
    if (s.spent === at && s.days === days) i += 1;
    else i += (i % 2 === 0 ? 1 : 3);   // a left goes with a right: back where it was
  }
}

export async function pick_fruit(rec, lay) {
  const bushes = [];
  let b = 0;
  for (const f of lay.feats) if (f.kind === 'b') { if (!lay.bare[b]) bushes.push(f); b += 1; }   // lay.bare lists the bushes in the order of the feats
  if (!bushes.length) throw new Error('no bush with fruit left');
  const s = rec.now;
  bushes.sort((a, b) => Math.max(Math.abs(a.x - s.x), Math.abs(a.y - s.y)) - Math.max(Math.abs(b.x - s.x), Math.abs(b.y - s.y)));
  await approach(rec, lay, () => bushes[0], -1);
  await rec.press('confirm');
}

export async function feed(rec, lay, id) {
  for (let tries = 0; tries < 60; tries++) {
    await approach(rec, lay, (s) => s.cr.find((c) => c.id === id), id);
    if (rec.now.label.startsWith('Offer fruit')) { await rec.press('confirm'); return; }
    await rec.press(['left', 'right'][tries % 2]);   // she is not to be offered to now (a habit, her ears up): light passes
  }
  throw new Error('she was never to be fed');
}

export async function take_up(rec, lay, id) {
  await approach(rec, lay, (s) => s.pods.find((q) => q.loika === id), -1);
  await rec.press('confirm');   // opens the confirm, nothing spent
  await rec.press('confirm');   // takes her up
}
