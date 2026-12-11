// What makes a patch fit "Your land" (art and design, land-build-2b): open green where a crowd can stand, no walls, few blocked tiles
// (fences mark a pale second ground), grey ground under a fifth, no pale path ground, water that bends, and a count of the ponds. Pure:
// takes the patch's rows (classes.mjs, 28 rows of 48 letters). What a count cannot say (does the stone look glued on, does the shore
// read) is judged by eye on the contact sheet.
const WIDTH = 48, HEIGHT = 28, TOTAL = WIDTH * HEIGHT;
const WATER = new Set(['s', 'd']);
const OPEN_SIDE = 6;   // a crowd stands on a square of grass this many tiles wide

export function counts_of(rows) {
  const counts = {};
  for (const letter of rows.join('')) counts[letter] = (counts[letter] ?? 0) + 1;
  return counts;
}

// the longest unbroken run of water along one row (or one column when `by_column`)
export function longest_run(rows, by_column) {
  const lines = by_column ? [...rows[0]].map((_, x) => rows.map((row) => row[x]).join('')) : rows;
  let best = 0;
  for (const line of lines) for (const run of line.split(/[^sd]+/)) best = Math.max(best, run.length);
  return best;
}

// a square of OPEN_SIDE x OPEN_SIDE tiles of grass or shore, nothing else, anywhere in the patch
export function has_open_green(rows) {
  const open = (x, y) => rows[y]?.[x] === 'g';
  for (let y = 0; y + OPEN_SIDE <= HEIGHT; y++) for (let x = 0; x + OPEN_SIDE <= WIDTH; x++) {
    let all = true;
    for (let j = 0; j < OPEN_SIDE && all; j++) for (let i = 0; i < OPEN_SIDE && all; i++) all = open(x + i, y + j);
    if (all) return true;
  }
  return false;
}

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// the body of water that holds the tile (x, y): the tiles touching by a side, [x, y] each; `seen` is added to
function flood(rows, x, y, seen) {
  const body = [], todo = [[x, y]];
  seen.add(x + ',' + y);
  while (todo.length) {
    const [bx, by] = todo.pop();
    body.push([bx, by]);
    for (const [dx, dy] of SIDES) {
      const key = (bx + dx) + ',' + (by + dy);
      if (!WATER.has(rows[by + dy]?.[bx + dx]) || seen.has(key)) continue;
      seen.add(key); todo.push([bx + dx, by + dy]);
    }
  }
  return body;
}

// the water bodies: lists of [x, y] of tiles of water touching by a side
export function water_bodies(rows) {
  const seen = new Set(), bodies = [];
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    if (WATER.has(rows[y][x]) && !seen.has(x + ',' + y)) bodies.push(flood(rows, x, y, seen));
  }
  return bodies;
}

// a pond: a body of water of at least 20 tiles that fills at least 6 tenths of its box and is at most three times as long as it is
// wide (a stream is long and thin, or bends through a big box)
export function ponds_of(rows) {
  return water_bodies(rows).filter((body) => {
    const xs = body.map(([x]) => x), ys = body.map(([, y]) => y);
    const across = Math.max(...xs) - Math.min(...xs) + 1, down = Math.max(...ys) - Math.min(...ys) + 1;
    return body.length >= 20 && body.length >= 0.6 * across * down && Math.max(across, down) <= 3 * Math.min(across, down);
  }).length;
}

// the ground rules a patch fails, as words
function ground_failures(count) {
  const fails = [];
  if (count('g') < 0.4 * TOTAL) fails.push('grass under 4 tenths');
  if (count('w') > 0) fails.push('walls');
  if (count('x') > 0.03 * TOTAL) fails.push('fences, boulders or trunks over 3 in 100');
  if (count('r') >= TOTAL / 5) fails.push('grey ground a fifth or more');
  if (count('p') > 0.12 * TOTAL) fails.push('a pale second ground');
  return fails;
}

// the water rules a patch fails, as words
function water_failures(rows, count) {
  const fails = [];
  if (count('s') + count('d') < 40) fails.push('little water');
  if (longest_run(rows, false) > WIDTH / 3) fails.push('water runs straight along');
  if (longest_run(rows, true) > HEIGHT / 3) fails.push('water runs straight across');
  return fails;
}

// the rules a patch fails, as words (empty when it passes)
export function failures_of(rows) {
  const counts = counts_of(rows), count = (letter) => counts[letter] ?? 0;
  const open = has_open_green(rows) ? [] : ['no open green'];
  return [...ground_failures(count), ...open, ...water_failures(rows, count)];
}
