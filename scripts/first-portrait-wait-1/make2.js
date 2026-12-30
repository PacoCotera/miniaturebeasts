// Made save: two young Loika (Tita, Nina), each grown from a made pod and placed; each has done the calm habit and walked to the wood; one held sitting (devGrantSitting). Nothing else edited.
const Gm = await import(root + "genome.mjs"), T = await import(root + "sitting.mjs");
const st = W.ST, now = Date.now();
const species = Gm.frameIds().find((i) => Gm.frameOf(i).species.name === "Loika"), fr = Gm.frameOf(species);
const out = [];
for (const [k, gs] of [[1, 20261230], [2, 20261231]]) {
  const pod = { id: "made-" + k, sp: Gm.speciesIndex(species), species, g: "meadow", how: "ground", gs, k: null, n: 0, idd: 0, newSp: 0, read: [], fresh: 1, homeTurn: st.turn | 0, genome: Gm.podGenome(fr, gs) };
  st.tray.push(pod);
  const g = S.growPod(st, pod, G.G.settings, now - (k === 1 ? 6 * 60000 : 3 * 3600000), 0);
  const o = S.openBud(st, G.G.sv, G.G.settings, now);
  if (!o.mibi) return { k, o: JSON.stringify(o).slice(0, 200), g: JSON.stringify(g).slice(0,200) };
  S.placeYoung(st, o.mibi.id, 0, G.G.settings, now);
  T.recordHabit(st, o.mibi, "calm"); T.recordWalk(st, o.mibi, "wood");
  out.push(o.mibi.name);
}
T.devGrantSitting(st, now);
G.save();
return { names: out, sitting: st.sitting && st.sitting.source, mibis: st.mibis.length, crateN: st.crateN | 0 };
