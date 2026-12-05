// Runs the views audit (tools/views-audit.mjs) over a range of seeds.
//   node prototypes/exploration/tools/views-audit-run.mjs [seedFrom seedTo]
// It builds one realm a seed (about 10 s) and reads every land cell's IR (35 ms each): a sweep of seeds 1-200 takes an hour on one core, so run it in shards (1 50, 51 100, ...).
import { softGround, bankEdges } from "../src/logic/world.mjs";
import { realm7 } from "../src/gen7/region.mjs";
import { cellIR } from "../src/gen7/place.mjs";
import { ATLAS } from "../src/logic/regions.mjs";
import { newTally, auditGen7, report } from "./views-audit.mjs";

const nums = process.argv.slice(2).filter(a => /^\d+$/.test(a)).map(Number), from = nums[0] ?? 1, to = nums[1] ?? 200;
const t = newTally();
for (let seed = from; seed <= to; seed++) auditGen7(seed, t, { realm7, cellIR, softGround, bankEdges, ATLAS });
console.log(report(t, `seeds ${from}-${to}`));
