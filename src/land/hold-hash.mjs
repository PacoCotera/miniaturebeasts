// The hold's draws (reference gen7/hold.mjs: H and U, roulette): H(...k) is hash(seed, 'gen7', 'hold', X, Y, ...k), U(...k) its share of
// one (a double: the hash over 100000), and a roulette picks the entry a share falls on. The head of the hash (the seed, the tags and the
// cell) is folded once a cell and kept in S.h0; the parts after it are named by their types: s a word, i a whole number.
import { dice_start, dice_str, dice_int, dice_end } from '../rules/dice.mjs';

const UNIT = 100000;

// The head of a cell's hash, not yet finished.
export function hold_head(seed, X, Y) {
  return dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), 'hold'), X), Y);
}

export function hold_h_s(h0, a) {
  return dice_end(dice_str(h0, a));
}

export function hold_h_si(h0, a, n) {
  return dice_end(dice_int(dice_str(h0, a), n));
}

function share(h) {
  return (h % UNIT) / UNIT;
}

export function hold_u_s(h0, a) {
  return share(hold_h_s(h0, a));
}

export function hold_u_si(h0, a, n) {
  return share(hold_h_si(h0, a, n));
}

export function hold_u_ss(h0, a, b) {
  return share(dice_end(dice_str(dice_str(h0, a), b)));
}

export function hold_u_sii(h0, a, x, y) {
  return share(dice_end(dice_int(dice_int(dice_str(h0, a), x), y)));
}

export function hold_u_sss(h0, a, b, c) {
  return share(dice_end(dice_str(dice_str(dice_str(h0, a), b), c)));
}

// The index of the entry the share u falls on when each entry takes its weight of the total (-1 when there is none or the total is not
// above zero); the last entry when rounding leaves the share past them all.
export function hold_roulette(wt, n, u) {
  let tot = 0;
  for (let i = 0; i < n; i++) tot += wt[i];
  if (n === 0 || tot <= 0) return -1;
  let r = u * tot;
  for (let i = 0; i < n; i++) {
    r -= wt[i];
    if (r < 0) return i;
  }
  return n - 1;
}

// The same for n entries of weight one.
export function hold_roulette_ones(n, u) {
  if (n === 0) return -1;
  let r = u * n;
  for (let i = 0; i < n; i++) {
    r -= 1;
    if (r < 0) return i;
  }
  return n - 1;
}
