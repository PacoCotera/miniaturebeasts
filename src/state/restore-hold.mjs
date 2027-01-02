// The hold, the notes held back and the night's lists, between the game record and the save record: load_* put the save record into the
// game (restore_load calls them), write_* put the game into the save record (restore_write). Like the other restore-*.mjs files they assign
// the records directly and go through no rule.
import { POD_MAX, SAMPLE_MAX, MAT_E, MAT_D, MAT_S } from '../data/hold.mjs';
import { NOTE_MAX } from '../data/day.mjs';

export function load_hold(rec, game) {
  const hold = game.hold;
  hold.mat[MAT_E] = rec.cargo_e;
  hold.mat[MAT_D] = rec.cargo_d;
  hold.mat[MAT_S] = rec.cargo_s;
  hold.pod_n = rec.hold_pod_n;
  hold.sample_n = rec.hold_sample_n;
  for (let i = 0; i < POD_MAX; i++) {
    hold.pod_ground[i] = rec.hold_pod_ground[i];
    hold.pod_how[i] = rec.hold_pod_how[i];
    hold.pod_day[i] = rec.hold_pod_day[i];
    hold.pod_loika[i] = rec.hold_pod_loika[i];
    hold.pod_bx[i] = rec.hold_pod_bx[i];
    hold.pod_by[i] = rec.hold_pod_by[i];
  }
  for (let i = 0; i < SAMPLE_MAX; i++) {
    hold.sample_item[i] = rec.hold_sample_item[i];
    hold.sample_from[i] = rec.hold_sample_from[i];
  }
}

export function write_hold(rec, game) {
  const hold = game.hold;
  rec.cargo_e = hold.mat[MAT_E];
  rec.cargo_d = hold.mat[MAT_D];
  rec.cargo_s = hold.mat[MAT_S];
  rec.hold_pod_n = hold.pod_n;
  rec.hold_sample_n = hold.sample_n;
  for (let i = 0; i < POD_MAX; i++) {
    rec.hold_pod_ground[i] = hold.pod_ground[i];
    rec.hold_pod_how[i] = hold.pod_how[i];
    rec.hold_pod_day[i] = hold.pod_day[i];
    rec.hold_pod_loika[i] = hold.pod_loika[i];
    rec.hold_pod_bx[i] = hold.pod_bx[i];
    rec.hold_pod_by[i] = hold.pod_by[i];
  }
  for (let i = 0; i < SAMPLE_MAX; i++) {
    rec.hold_sample_item[i] = hold.sample_item[i];
    rec.hold_sample_from[i] = hold.sample_from[i];
  }
}

export function load_held(rec, game) {
  game.held_n = rec.held_n;
  for (let i = 0; i < NOTE_MAX; i++) {
    game.held_kind[i] = rec.held_kind[i];
    game.held_a[i] = rec.held_a[i];
    game.held_b[i] = rec.held_b[i];
    game.held_pri[i] = rec.held_pri[i];
    game.held_age[i] = rec.held_age[i];
  }
}

export function write_held(rec, game) {
  rec.held_n = game.held_n;
  for (let i = 0; i < NOTE_MAX; i++) {
    rec.held_kind[i] = game.held_kind[i];
    rec.held_a[i] = game.held_a[i];
    rec.held_b[i] = game.held_b[i];
    rec.held_pri[i] = game.held_pri[i];
    rec.held_age[i] = game.held_age[i];
  }
}

// Who is named (in the order met), who is fed today, who stands eating, whose pod opened this press, and the confirm that waits.
export function load_night(rec, game) {
  const night = game.night;
  night.met_n = rec.named_count;
  for (let i = 0; i < rec.named_count; i++) {
    night.met_id[i] = rec.named_id[i];
    night.named[rec.named_id[i]] = 1;
  }
  night.fed_n = rec.night_fed_count;
  for (let i = 0; i < rec.night_fed_count; i++) {
    night.fed_id[i] = rec.night_fed_id[i];
    night.fed[rec.night_fed_id[i]] = 1;
  }
  night.eat.set(rec.night_eat);
  night.woke.set(rec.night_woke);
  night.sleep.set(rec.night_sleep);
  night.shake.set(rec.night_shake);
  night.calmed.set(rec.night_calmed);
  night.calm_win.set(rec.night_calm_win);
  night.hab_rec.set(rec.night_hab_rec);
  night.noted.set(rec.night_noted);
  night.read_n = rec.night_read_n;
  night.read_id.set(rec.night_read_id);
  night.read_x.set(rec.night_read_x);
  night.read_y.set(rec.night_read_y);
  night.home.set(rec.night_home);
  night.earned.set(rec.night_earned);
  night.confirm = rec.night_confirm;
}

export function write_night(rec, game) {
  const night = game.night;
  rec.named_id.fill(0);
  rec.night_fed_id.fill(0);
  rec.named_count = night.met_n;
  for (let i = 0; i < night.met_n; i++) rec.named_id[i] = night.met_id[i];
  rec.night_fed_count = night.fed_n;
  for (let i = 0; i < night.fed_n; i++) rec.night_fed_id[i] = night.fed_id[i];
  rec.night_eat.set(night.eat);
  rec.night_woke.set(night.woke);
  rec.night_sleep.set(night.sleep);
  rec.night_shake.set(night.shake);
  rec.night_calmed.set(night.calmed);
  rec.night_calm_win.set(night.calm_win);
  rec.night_hab_rec.set(night.hab_rec);
  rec.night_noted.set(night.noted);
  rec.night_read_n = night.read_n;
  rec.night_read_id.set(night.read_id);
  rec.night_read_x.set(night.read_x);
  rec.night_read_y.set(night.read_y);
  rec.night_home.set(night.home);
  rec.night_earned.set(night.earned);
  rec.night_confirm = night.confirm;
}
