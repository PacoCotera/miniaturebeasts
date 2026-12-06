// The fruit lying on the ground in the record and out of it (format 8, the reference's live.fr and live.fid): the record's flat list
// (fr_cell, fr_id, fr_x, fr_y, fr_put) is dealt to the places, in the list's order, and each place's next id is kept by cell (fr_next).
// Like restore.mjs it assigns to the game record's fields and goes through no rule. A save of an older format has no next id: a place then
// goes on after its largest id, which is all the reference needs of it (ids only tell two fruit apart).
import { MAP_CELLS, FRUIT_MAX } from '../data/save-limits.mjs';
import { fruit_load, fruit_set_next } from './fruit.mjs';

export function load_fruit(rec, game) {
  for (let i = 0; i < rec.fr_count; i++) {
    const cell = rec.fr_cell[i];
    if (cell < 0 || cell >= MAP_CELLS || rec.fr_x[i] < 0 || rec.fr_y[i] < 0) continue;
    const fruit = game.place[cell].fruit;
    if (fruit_load(fruit, rec.fr_x[i], rec.fr_y[i], rec.fr_id[i], rec.fr_put[i])) {
      if (rec.fr_id[i] >= fruit.next) fruit_set_next(fruit, rec.fr_id[i] + 1);
    }
  }
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const fruit = game.place[cell].fruit;
    if (rec.fr_next[cell] > fruit.next) fruit_set_next(fruit, rec.fr_next[cell]);
  }
}

export function write_fruit(rec, game) {
  let kept = 0;
  rec.fr_next.fill(0);
  rec.fr_cell.fill(0);
  rec.fr_id.fill(0);
  rec.fr_x.fill(0);
  rec.fr_y.fill(0);
  rec.fr_put.fill(0);
  for (let cell = 0; cell < MAP_CELLS; cell++) {
    const fruit = game.place[cell].fruit;
    rec.fr_next[cell] = fruit.next;
    for (let i = 0; i < fruit.count && kept < FRUIT_MAX; i++) {
      rec.fr_cell[kept] = cell;
      rec.fr_id[kept] = fruit.id[i];
      rec.fr_x[kept] = fruit.x[i];
      rec.fr_y[kept] = fruit.y[i];
      rec.fr_put[kept] = fruit.put[i];
      kept += 1;
    }
  }
  rec.fr_count = kept;
}
