// The household of the goal's walkthrough (seed 1657, three Loikas made with the Station's own state code): Tita carries bands, Kenya the saddle, Simba bands.
// On the shelf: two pods of Tita + Kenya, one of Tita + Simba, a wild Loika pod whose parent was seen with a saddle.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { setFrames, frameOf, podGenome } from "../../src/genome.mjs";
import * as S from "../../src/state.mjs";
import * as N from "../../src/nursery.mjs";

const here = import.meta.dirname, fdir = path.resolve(here, "../../../species/frames/language");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
S.useNameList("en-short-1");
export const settings = { ...S.DEFAULT_SETTINGS };
const NOW = Date.UTC(2026, 11, 10, 12), DAY = 864e5;
const rngOf = (seed) => { let x = seed >>> 0; return () => { x = (x + 0x6d2b79f5) >>> 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; }; };

export function household() {
  const st = S.freshSt("w4242", 3, NOW); S.normalize(st, NOW); st.e = 99; st.d = 99; st.s = 99;
  if (S.seedAdults(st, "S01", 1657, 3, settings).mibis.length !== 3) throw new Error("adults");
  const sv = { v: 8, mibis: [], trips: [], carried: [], bay: [], turn: 3 };
  let clock = NOW - 5 * DAY;
  const pair = (x, y, seed) => { st.e = 99; st.d = 99; st.s = 99; clock += 3600000; x.rests = false; y.rests = false; const r = S.pairPod(st, sv, x, y, settings, clock, rngOf(seed)); if (!r.ok) throw new Error("pair " + r.msg); };
  const [tita, kenya, simba] = st.mibis;
  pair(tita, kenya, 901); pair(tita, kenya, 902); pair(tita, simba, 903);
  for (const mibi of st.mibis) mibi.rests = false;   // the household starts rested
  const fr = frameOf("S01");
  for (let gs = 1; gs < 4000; gs++) {
    const genome = podGenome(fr, gs);
    if (N.knownWords({ species: "S01", sp: "S01", genome }).some((w) => w.word === "saddle")) { const w = S.seedPodFromGenome(st, genome, settings, NOW - DAY); if (!w.ok) throw new Error(w.msg); S.skipRead(st, w.pod, settings); break; }
  }
  return st;
}
