// The records of the night inside the one game record (state/game.mjs holds it as g.night): which Loikas have been met and named, which were fed today, who stands eating, who woke this press, and the pod a
// "take her up" waits on. Plain numbers in fixed arrays indexed by the Loika's realm id (the reference's S.named, S.metIds, habDay()['fed:' + id], c.eat and S.ui.swap).
// Each field has one writer, named beside it; nothing outside this file assigns to them. Her pod itself is a row of state/hold.mjs (the ground list or the case): one row, moved, never copied.
import { ID_MAX, FED_MAX, MET_MAX } from '../data/night.mjs';
import { LOIKA_NAME_COUNT } from '../data/loika-names.mjs';

export function night_new() {
  return {
    named: new Uint8Array(ID_MAX),          // writer: night_met_add. 1 once she has been met and named.
    name_no: new Uint8Array(ID_MAX),        // writer: night_met_add. Her name's number (data/loika-names.mjs), 0 until she is met.
    met_n: 0,                               // writer: night_met_add
    met_id: new Int16Array(MET_MAX),        // writer: night_met_add. The order they were met.
    rank: new Int16Array(ID_MAX).fill(-1),  // writer: night_names_set. Her place among the realm's Loikas by id (the reference's rank), -1 for an id the realm has none of.
    order: new Uint8Array(LOIKA_NAME_COUNT),// writer: night_names_set. The realm's seeded order of the names: order[k] is the table place (from 0) of the k-th name.
    fed: new Uint8Array(ID_MAX),            // writer: night_fed_add, night_fed_clear. 1 while she is fed today.
    fed_n: 0,                               // writer: night_fed_add, night_fed_clear
    fed_id: new Int16Array(FED_MAX),        // writer: night_fed_add, night_fed_clear. The order they were fed.
    eat: new Uint8Array(ID_MAX),            // writer: night_eat_set, night_eat_tick. Actions she still stands eating.
    woke: new Uint8Array(ID_MAX),           // writer: night_woke_set, night_woke_take. 1 for a Loika whose pod opened in this press: her routine starts with the next.
    home: new Uint8Array(ID_MAX),           // writer: night_home_set. 1 once her pod went home in a sealed crate: the realm never makes her again.
    confirm: -1,                           // writer: night_set_confirm. The pod (place in the ground list) a "take her up" waits on, -1 when none.
  };
}

// The realm's Loikas and the seeded order of the names, taken once when a game begins (the rank by id from the seed's manifest, the order by rules/loika-names.mjs): the facts a name is chosen from.
export function night_names_set(n, rank, order) {
  n.rank.set(rank);
  n.order.set(order);
}

// She is met: named at first sight with the name number `no`. Returns 1 when she was not named yet.
export function night_met_add(n, id, no) {
  if (n.named[id] || n.met_n >= MET_MAX) return 0;
  n.named[id] = 1;
  n.name_no[id] = no;
  n.met_id[n.met_n] = id;
  n.met_n += 1;
  return 1;
}

export function night_fed_add(n, id) {
  if (n.fed[id] || n.fed_n >= FED_MAX) return;
  n.fed[id] = 1;
  n.fed_id[n.fed_n] = id;
  n.fed_n += 1;
}

// A new day: nobody is fed today.
export function night_fed_clear(n) {
  for (let i = 0; i < n.fed_n; i++) n.fed[n.fed_id[i]] = 0;
  n.fed_n = 0;
}

export function night_eat_set(n, id, left) {
  n.eat[id] = left;
}

// One action of her eating has gone by; returns 1 while she is still eating after it.
export function night_eat_tick(n, id) {
  if (n.eat[id] > 0) n.eat[id] -= 1;
  return n.eat[id] > 0 ? 1 : 0;
}

export function night_woke_set(n, id) {
  n.woke[id] = 1;
}

// The creatures' turn asks whether her pod opened in this press: if so her routine waits for the next one. Returns 1 once.
export function night_woke_take(n, id) {
  const was = n.woke[id];
  n.woke[id] = 0;
  return was;
}

// Her pod went home in the crate sealed into the Bay (the reference's sendSleepersHome).
export function night_home_set(n, id) {
  n.home[id] = 1;
}

export function night_set_confirm(n, pod) {
  n.confirm = pod;
}
