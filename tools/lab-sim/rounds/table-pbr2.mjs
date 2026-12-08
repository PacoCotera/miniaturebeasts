// pairing-bot-rounds-2: the sweep table from runs-pbr2/*.json (markdown on stdout). node tools/lab-sim/rounds/table-pbr2.mjs [round=b2]
import { readdirSync, readFileSync } from "node:fs";
const D = new URL("../runs-pbr2/", import.meta.url).pathname, R = process.argv[2] ?? "b2";
const h = (v) => (v === "inf" || v == null ? "never" : (v - 8).toFixed(2));   // clock hours since midnight -> hours since the bots' first move (08:00)
const rows = readdirSync(D).filter((f) => f.startsWith(`${R}-`) && f.endsWith(".json")).map((f) => JSON.parse(readFileSync(D + f, "utf8")))
  .sort((a, b) => a.levers.slope - b.levers.slope || a.levers.partner - b.levers.partner);
const base = rows.find((x) => x.levers.slope === 1 && x.levers.partner === 0)?.frames.L;
if (R === "b2") {
  console.log("| slope x | partner | kin-only hours (p80) | kin-only hatches (p80) | wild hours (p80) | wild hatches (p80) | wild hours vs today | kin-only first on | kin share of pairings kin-only / wild | walk turns, wild met | B2 |");
  console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const x of rows) {
    const L = x.frames.L, k = L["KIN-ONLY"], w = L.WILD;
    const rise = base ? ((w.hours.median - 8) / (base.WILD.hours.median - 8) - 1) * 100 : null;
    console.log(`| ${x.levers.slope} | ${x.levers.partner ? `on, k=${x.levers.partner}` : "off"} | ${h(k.hours.median)} (${h(k.hours.p80)}) | ${k.hatches.median} (${k.hatches.p80}) | ${h(w.hours.median)} (${h(w.hours.p80)}) | ${w.hatches.median} (${w.hatches.p80}) | ${rise == null ? "" : (rise >= 0 ? "+" : "") + rise.toFixed(1) + "%"} | ${(L.line.kinOnlyFirstOnSeedsShare * 100).toFixed(1)}% | ${(k.kinShareOfPairings * 100).toFixed(1)}% / ${(w.kinShareOfPairings * 100).toFixed(1)}% | ${w.expeditionsMean.toFixed(1)}, ${w.wildMetMean.toFixed(1)} | ${L.line.pass ? "PASS" : "MISS"} |`);
  }
} else if (R === "b1") {
  console.log("| slope x | partner | BY-LOOK hatches (p80) | TELLS hatches (p80) | ONE-ROW hatches (p80) | reached BY-LOOK / TELLS | hatches saved | L1 | best fixed rule | L2 |");
  console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const x of rows) {
    const L = x.frames.L, m = L.main, best = Object.entries(L.l2.bestMoveShareByRule).filter(([k]) => k !== "TELLS").sort((a, b) => b[1] - a[1])[0];
    console.log(`| ${x.levers.slope} | ${x.levers.partner ? `on, k=${x.levers.partner}` : "off"} | ${m.BYLOOK.hatches.median} (${m.BYLOOK.hatches.p80}) | ${m.TELLS.hatches.median} (${m.TELLS.hatches.p80}) | ${m.ONEROW.hatches.median} (${m.ONEROW.hatches.p80}) | ${m.BYLOOK.reached} / ${m.TELLS.reached} | ${(L.l1.hatchesSaved * 100).toFixed(1)}% | ${L.l1.pass ? "PASS" : "MISS"} | ${best[0]} ${(best[1] * 100).toFixed(1)}% | ${L.l2.pass ? "PASS" : "MISS"} |`);
  }
}
