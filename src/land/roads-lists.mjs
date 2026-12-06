// The trail lists of the network (the reference's `lists` and `kinds`): list i is R.ls_cells[ls_start[i] .. + ls_count[i]), its kind
// R.ls_kind[i]. A list is written cell by cell between list_begin and
// list_end; a list or a cell that would pass its size is counted in R.over and dropped, never grown.
import { SIZE } from './roads-k.mjs';

export function list_begin(R) {
  R.lb = R.ncells;
}

export function list_push(R, c) {
  if (R.ncells >= SIZE.LIST_CELLS) {
    R.over++;
    return;
  }
  R.ls_cells[R.ncells++] = c;
}

// Closes the list begun, with its kind; answers its index (or -1 when the lists are full).
export function list_end(R, kind) {
  if (R.nlists >= SIZE.LISTS) {
    R.over++;
    R.ncells = R.lb;
    return -1;
  }
  R.ls_start[R.nlists] = R.lb;
  R.ls_count[R.nlists] = R.ncells - R.lb;
  R.ls_kind[R.nlists] = kind;
  return R.nlists++;
}

// Writes the cells of buf[0 .. n) as one list of the kind, in the order they stand or reversed.
export function list_add(R, buf, n, reversed, kind) {
  list_begin(R);
  for (let i = 0; i < n; i++) list_push(R, buf[reversed ? n - 1 - i : i]);
  return list_end(R, kind);
}

// Marks every cell of the list i on the byte array.
export function list_mark(R, i, bytes) {
  for (let j = 0; j < R.ls_count[i]; j++) bytes[R.ls_cells[R.ls_start[i] + j]] = 1;
}
