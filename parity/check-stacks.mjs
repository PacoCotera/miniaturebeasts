// The satchel's stacks against the reference's own (habits.mjs stacks / stackRoom / capStacks, imported from the pinned tree): random runs of samples of three kinds are put in both, and after each
// one the rewrite's stacks (the kinds in the order each first came, each with its size) and its answer to "does one more of this kind fit" must be the reference's.
// usage: REF_TREE=<tree> node parity/check-stacks.mjs [runs] [samples a run]
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { REF_TREE } from './ref-plain.mjs';
import { game_new } from '../src/state/game.mjs';
import { hold_sample_add, hold_sample_room } from '../src/rules/hold.mjs';
import { hold_stack_count, hold_stack_item, hold_stack_size } from '../src/state/hold.mjs';
import { ITEM_TUFT, ITEM_WHISKER, ITEM_CLAW } from '../src/data/hold.mjs';

const ref = await import(pathToFileURL(join(REF_TREE, 'prototypes/exploration/src/logic/habits.mjs')).href);
const ITEMS = [[ITEM_TUFT, 'tuft'], [ITEM_WHISKER, 'whisker'], [ITEM_CLAW, 'claw']];
const NAME_OF = new Map(ITEMS);
const runs = Number(process.argv[2] || 200);
const per_run = Number(process.argv[3] || 90);

let rng = 12345;
const next = () => { rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0; return rng / 4294967296; };

let checked = 0;
let bad = 0;
for (let r = 0; r < runs; r++) {
  const g = game_new();
  let samples = [];
  for (let n = 0; n < per_run; n++) {
    const [code, name] = ITEMS[Math.floor(next() * 3)];
    const room_ref = ref.stackRoom(samples, name);
    const room_mine = hold_sample_room(g, code) === 1;
    if (room_ref !== room_mine) { bad++; console.error(`run ${r} sample ${n}: room for ${name}: reference ${room_ref}; rewrite ${room_mine}`); }
    if (room_ref) { samples = samples.concat([{ item: name }]); hold_sample_add(g, code, 0); }
    const want = ref.stacks(samples).map((s) => [s.item, s.list.length]);
    const got = [];
    for (let i = 0; i < hold_stack_count(g.hold); i++) { const item = hold_stack_item(g.hold, i); got.push([NAME_OF.get(item), hold_stack_size(g.hold, item)]); }
    if (JSON.stringify(want) !== JSON.stringify(got)) { bad++; console.error(`run ${r} sample ${n}: stacks: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); }
    // capStacks of the flat list is the list itself when each kind's run is whole
    if (ref.capStacks(samples).length !== g.hold.sample_n) { bad++; console.error(`run ${r} sample ${n}: capStacks length ${ref.capStacks(samples).length}; rewrite ${g.hold.sample_n}`); }
    checked++;
  }
}
console.log(`${checked} states of ${runs} runs: ${bad === 0 ? 'ALL equal to the reference' : bad + ' differences'}`);
process.exit(bad === 0 ? 0 : 1);
