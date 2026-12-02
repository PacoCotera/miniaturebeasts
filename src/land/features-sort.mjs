// A stable sort of whole numbers by a named compare, for the reference's sorts (they are stable; C's qsort is not).
// The compare is a top-level function cmp(ctx, a, b) giving a negative, zero or positive whole number; ties keep their order.
// Kept in this module only until the land layer's own num_sort (rewrite-land-num-1) can be imported; the two are the same bottom-up merge.

function merge_run(src, dst, lo, mid, hi, ctx, cmp) {
  let i = lo;
  let j = mid;
  let k = lo;
  while (i < mid && j < hi) {
    if (cmp(ctx, src[j], src[i]) < 0) dst[k++] = src[j++];
    else dst[k++] = src[i++];
  }
  while (i < mid) dst[k++] = src[i++];
  while (j < hi) dst[k++] = src[j++];
}

// Sorts a[0..n) in place; tmp is a scratch array at least as long as n.
export function stable_sort(a, n, tmp, ctx, cmp) {
  let src = a;
  let dst = tmp;
  for (let w = 1; w < n; w *= 2) {
    for (let lo = 0; lo < n; lo += 2 * w) merge_run(src, dst, lo, Math.min(lo + w, n), Math.min(lo + 2 * w, n), ctx, cmp);
    const t = src;
    src = dst;
    dst = t;
  }
  if (src !== a) for (let i = 0; i < n; i++) a[i] = src[i];
}
