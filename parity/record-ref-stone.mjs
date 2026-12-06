// Records a stone replay on the reference: a charged stone of a place, and the pawn pressing toward it from each of its four sides (the owner's bug "you can walk over charged stones").
// Each stone of the place (feat kind 'k') is given a storm charge (fs(key, id).ch), then for each side whose tile is open ground the pawn is put there, faces away from nothing, and presses toward the stone through the
// page's own act(); the replay keeps the tile and the reason after the press. Creatures and pods are taken out; the stones, bushes and slabs stay.
// usage: node parity/record-ref-stone.mjs <seed> <cell> <out.json>
import { writeFileSync } from 'node:fs';
import { makePage, DIR_NAME } from './ref-plain.mjs';

const seed = Number(process.argv[2] || 1);
const cell = Number(process.argv[3] || 196);
const out = process.argv[4] || `parity/replays/stone-s${seed}-c${cell}-charged.json`;
const DX = [0, 0, -1, 1];
const DY = [-1, 1, 0, 0];

const page = makePage({ console: 'silent' });
page.run(`newWorld(${seed}); startExpedition('weather', ${cell}); S.exp.storm = null; S.exp.hadStorm = false; enterPatch(); S.exp.fog = null; S.exp.storm = null; S.pods.length = 0; curLive().cr.length = 0; S.cr.length = 0; indexCreatures(); if (RT.view) endView();`);
const key = page.run('S.exp.patch.key');
const stones = JSON.parse(page.run(`JSON.stringify(curLay().feats.filter(f => f.kind === 'k').map(f => { const p = featPos(S.exp.patch.key, f); return { id: f.id, x: p.x, y: p.y }; }))`));
const steps = [];
for (const st of stones) {
  page.run(`fs(S.exp.patch.key, ${JSON.stringify(st.id)}).ch = 2;`);   // a storm charge: the stone is charged
  for (let side = 0; side < 4; side++) {   // side 0: the pawn stands above the stone and presses down; the press is the way from the pawn to the stone
    const press = [1, 0, 3, 2][side];   // from above: down; from below: up; from the left: right; from the right: left
    const fx = st.x - DX[press];
    const fy = st.y - DY[press];
    const free = page.run(`(() => { const o = occupant(S.exp.patch.key, ${fx}, ${fy}, 'player'); return !o && ${fx} >= 0 && ${fy} >= 0 && ${fx} < curLay().w && ${fy} < curLay().h; })()`);
    if (free !== true && free !== 'true') continue;
    page.run(`S.exp.patch.x = ${fx}; S.exp.patch.y = ${fy};`);
    page.key(DIR_NAME[press]);
    const after = JSON.parse(page.run('JSON.stringify({ x: S.exp.patch.x, y: S.exp.patch.y, why: STEP_WHY, msg: (typeof FX !== "undefined" && FX.msg) ? FX.msg : null })'));
    steps.push({ stone: [st.x, st.y], id: st.id, from: [fx, fy], key: DIR_NAME[press], x: after.x, y: after.y, why: after.why });
  }
}
const tally = {};
for (const s of steps) tally[s.why] = (tally[s.why] || 0) + 1;
const doc = { about: 'a replay recorded on the reference game (commit f901589fb): the pawn presses toward a charged stone from each open side, through its own act()', seed, cell, place: key, charge: 2, presses: steps.length, tally, steps };
writeFileSync(out, JSON.stringify(doc));
console.log(JSON.stringify({ out, stones: stones.length, presses: steps.length, tally }));
