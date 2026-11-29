// owner note #159: at a scree edge the step crosses wherever both sides of the seam are open ground on the same level; the scree itself keeps the rambler rule.
// The step over the border asks the walk grids alone (src/logic/walk-grid.mjs gridStep): the scree's tiles are grid tiles, walked with a rambler and refused, with its words, without one.
//   node --test prototypes/exploration/tests/scree-edge-tiles-decide.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePage } from "./page-harness.mjs";
import { MW, MH } from "../src/logic/world.mjs";
import { SPECIES } from "../src/logic/species.mjs";

const mibi = (id, sp) => ({ id, name: "Fig", sp, born: 0, outings: 0, notches: 2, bonded: false, care: 0, tends: 0, tendDay: null, grownTurn: null });
const walk7 = (seed, sp) => { const p = makePage({ console: "silent" });
  p.run(`newWorld(${seed}); S.turn = 5; S.tier = 2; S.known = [0, 1, 2]; S.mibis = [${JSON.stringify(mibi(1, sp))}]; S.carried = [1]; S.lead = 1; startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false;`); return p; };
const J = (p, src) => JSON.parse(p.run(`JSON.stringify(${src})`));
const RAMBLER = SPECIES.findIndex(s => s && s.ab === "sure");

test("a scree edge crosses over open ground on both sides of the seam; the scree's own tiles say the rambler words, and a rambler walks onto them", () => {
  let open = 0, shut = 0, gate = 0, walked = 0;
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]) {
    const p = walk7(seed, 0), r = walk7(seed, RAMBLER);   // a Loika: no rambler along; then the same land with one
    const edges = J(p, "(() => { const out = []; for (let i = 0; i < 2 * MW * MH; i++) if (G.soft.scree[i]) out.push(i); return out; })()");
    for (const i of edges.slice(0, 2)) {   // two edges a seed keep the run short
      const a = i >> 1, dir = i & 1 ? "down" : "right", b = dir === "down" ? a + MW : a + 1;
      const go = (q, x, y) => { q.run(`S.exp.start = ${a}; S.exp.pos = ${a}; S.exp.range = 4; enterPatch(); if (RT.view) endView(); S.exp.patch.x = ${x}; S.exp.patch.y = ${y}; FX.msg = ''; crossEdge(${JSON.stringify(dir)})`); };
      const info = J(p, `(() => { S.exp.start = ${a}; S.exp.pos = ${a}; S.exp.range = 4; enterPatch(); if (RT.view) endView(); const la = layout(String(${a})), lb = layout(String(${b}));
        const east = ${JSON.stringify(dir)} === 'right', len = east ? la.h : la.w, out = [];
        for (let k = 0; k < len; k++) { const ax = east ? la.w - 1 : k, ay = east ? k : la.h - 1, st = gridStep(la, ax, ay, ${JSON.stringify(dir)}, lb), own = la.tiles[ay * la.w + ax], far = lb.tiles[st.y * lb.w + st.x];
          out.push({ ax, ay, bx: st.x, by: st.y, stand: !T_BLOCK[own], scree: own === T.SCREE, ok: !st.rim && !T_BLOCK[far], gate: !st.rim && far === T.SCREE }); }
        return out; })()`);
      if (!info) continue;
      let tried = 0;
      for (const t of info) {
        if (t.gate && (t.stand || t.scree)) {   // the tile beyond is loose scree
          if (t.stand) { go(p, t.ax, t.ay); gate++;
            assert.equal(J(p, "S.exp.pos"), a, `seed ${seed} edge ${i}: the scree refuses a Loika`);
            assert.match(JSON.stringify(J(p, "FX.notes")), /Loose scree · needs a rambler/, `seed ${seed} edge ${i}: the rambler words`); }
          go(r, t.ax, t.ay); walked++;
          assert.deepEqual(J(r, "[S.exp.pos, S.exp.patch.x, S.exp.patch.y]"), [b, t.bx, t.by], `seed ${seed} edge ${i} tile ${t.ax},${t.ay}: a rambler steps onto the scree across the border, one straight tile`);
        } else if (t.ok && t.stand && tried < 3) {   // three open tiles an edge keep the run short
          go(p, t.ax, t.ay); open++; tried++;
          assert.equal(J(p, "S.exp.pos"), b, `seed ${seed} edge ${i} tile ${t.ax},${t.ay}: open ground both sides crosses`);
        } else shut++;
      }
    }
  }
  assert.ok(open >= 20 && gate >= 2 && walked >= 4, `crossed ${open}, scree tiles refused ${gate}, walked with a rambler ${walked}, refused ${shut}`);
});
