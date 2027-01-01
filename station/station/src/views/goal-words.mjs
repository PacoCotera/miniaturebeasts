// The goal's words (ruling 4; frame.json strings.goal): goalKey's facts as a line of words for Home's notice zone and the Cargo report's last row. Props name what, never where: `text` is the filled
// words with no icons, `icons` the materials a short step lacks (space-separated), `plain` the nameless sibling of a key with {name} ("" where it has none): the face measures text and icons against its room and draws `plain` when they pass it.
import * as S from "../state.mjs";
import { frameOf } from "../genome.mjs";
import { fill, capLine, restedWho } from "./words.mjs";
import { growIn } from "../age-words.mjs";

const speciesWord = (id) => (id && frameOf(id)?.species.name) || "";
const article = (w) => S.aAn(w).split(" ")[0];
// The room's status words, standing over every need and goal on every room's line: docked with an expedition still out (the Companion's
// line carries the rest; sv.expOut is the Companion's dock record), else what the last dock brought home when it was supplies only
// (`homeSaid`, kept until the next key press). null when neither holds.
export function statusWords(sv, docked, frame, homeSaid) {
  if (docked && sv?.expOut) return { text: aboardWords(sv, frame), icons: "", plain: "" };
  return homeSaid ? { text: homeSaid, icons: "", plain: "" } : null;
}
// Docked mid-expedition: the status line with what stays aboard (the Companion's hold, from its dock record): the foot's and the box's.
// null when no expedition is out; with nothing aboard the line is the short one.
export function aboardWords(sv, frame) {
  if (!sv?.expOut) return null;
  const pods = sv.aboardPods | 0, keeps = sv.aboardKeepsakes | 0;
  const things = [[pods, "pod"], [keeps, "keepsake"]].filter(([count]) => count > 0).map(([count, word]) => S.plural(count, word));
  if (sv.aboardSupplies) things.push(pods + keeps > 0 ? "supplies" : "the supplies");
  if (!things.length) return frame.strings.goal.expOut;
  const stay = things.length === 1 && pods + keeps === 1 ? "stays" : "stay";
  const list = things.length > 2 ? [things.slice(0, -1).join(", "), things.at(-1)] : things;
  return fill(frame.strings.goal.expOutAboard, { things: list.join(" and "), stay });
}
// The foot's cells for the goal (UI ruling 12-26). Docked mid-expedition with something aboard the line is "The expedition is still out ·
// <hold part>" and breaks at " · ": the middle keeps the first part and the right cell the hold part when the right cell has no words of
// its own (`need` empty); when it has, the middle shows only the hold part. A line with no hold part says its `plain` when the long one
// is wider than the middle cell. A hold part wider than its cell (`fits(cell, text)`, the face's measure)
// says the plate's own line instead (strings.goal.expHoldShort); the box keeps the full count. Returns { subject, need? }.
export function footCells(goal, need, fits, short) {
  const [head, hold] = goal.aim === "expOut" ? goal.text.split(" · ") : [goal.text];
  // no hold part: the nameless line when the long one does not fit (never a cut name)
  if (!hold) return { subject: goal.plain && !fits("subject", goal.text) ? goal.plain : goal.text };
  const cell = need ? "subject" : "need", said = fits(cell, hold) ? hold : short;
  return need ? { subject: said } : { subject: head, need: said };
}
// The empty room's nursery plate (no mibi yet): while a pod is on the shelf or growing, or a young waits in her capsule, it says what the foot's middle says (the goal's line); with no pod, null and the plate keeps its own words.
export function podPlateWords(st, sv, settings, docked, frame) {
  if (!frame || !(st.tray.length || st.bud || S.waitingYoung(st))) return null;
  const g = S.goalKey(st, sv, settings), w = g && goalWords(g, docked, frame);
  return w ? capLine(w.text) : null;
}
// goal: goalKey's result (not null); docked: whether the Companion is docked; frame: frame.json; onBench: the bench is the screen.
export function goalWords(goal, docked, frame, onBench = false) {
  const G = frame.strings.goal, st = goal.step, name = goal.names ? goal.names[0] : goal.name ?? st.name, vals = { name, species: speciesWord(goal.species ?? st.species), a: article(speciesWord(goal.species ?? st.species)), Art: S.art(speciesWord(goal.species ?? st.species), true), when: growIn(goal.leftMs ?? S.GROW_UP_MS) };
  const out = (text, plain = "", icons = "") => ({ text, icons, plain });
  // away, a goOut step reads the aim: what the Companion is out for
  const aimKey = goal.key === "pair" && goal.young ? "growUp" : goal.key;   // a lone young mibi: the same words as two young of a kind
  if (!docked && st.key === "goOut" && G.aim[aimKey]) {
    const nameless = { growUp: G.aim.growUpNoName, readChild: G.aim.readChildNoName }[goal.young ? "" : aimKey];
    return out(fill(G.aim[aimKey], vals), nameless ? fill(nameless, vals) : "");
  }
  if (st.key === "goOut" && goal.key === "growUp") {
    return out(fill(goal.walks <= 1 ? G.step.growUp.one : G.step.growUp.more, vals));
  }
  if (st.key === "short") return out(fill(G.step.short[st.from] ?? G.step.short.field, { icons: "" }).trim(), "", st.icons);
  if (st.key === "put") return out(fill(G.step.put, { species: speciesWord(st.species) }));   // the guide's step: Data into that kind's pod
  if (st.key === "read") return out(fill(G.step.read, vals), G.step.readNoName);
  if (st.key === "findPod" && !vals.species) return out(G.step.goOut);
  if (st.key === "findPod" && goal.key === "pair" && name && G.step.findPodPair) return out(fill(G.step.findPodPair, vals));   // the next goal with its reason (first-session scheme moment 19)
  if (st.key === "grow" && !(st.species ?? goal.species)) return out(G.step.growAny);   // no species known yet: "Grow a pod"
  if (st.key === "pairTime") {   // the receipt's word for who is rested
    const { many, who } = restedWho(st.names);
    // the nameless sibling: the count line, when the names do not fit
    const count = fill(G.step.pairTimeMany, { who: String(st.names.length) });
    return out(fill(many ? G.step.pairTimeMany : st.pairs > 1 ? G.step.pairTimeSome : G.step.pairTime, { who }), many ? "" : count);
  }
  if (st.key === "bud") return budWords(st, G.step.bud);
  if (st.key === "openBay" && st.crates === 1) return out(G.step.openBayOne);   // one crate: the signed one-crate words
  // the act's place: the Home key away from the bench, the Upgrade slot on it; the plain words when the foot has no room
  if (st.key === "fit") return out(onBench ? G.step.fitHere : G.step.fit, G.step.fitPlain);
  const t = G.step[st.key]; if (typeof t !== "string") return null;
  return out(fill(t, { ...vals, species: speciesWord(st.species ?? goal.species), a: article(speciesWord(st.species ?? goal.species)) }));
}
// The nearest thing first: the middle line names a pod ready to hatch (the goal's own ready line for the first ready capsule),
// else a portrait that has come, before any goal. null when neither holds.
export function nearestWords(st, settings, now, portrait, frame) {
  const slot = S.readyCapsule(st, settings, now);
  if (slot >= 0) {
    const bud = S.withCapsule(st, slot, () => st.bud), kind = S.speciesOf(bud), parents = bud.parents ?? [];
    const step = { key: "bud", ready: true, minutes: 0, species: st.knownIds.includes(kind) ? kind : null };
    const cross = bud.kind === "cross" && parents.length === 2;
    return budWords({ ...step, cross, parents: parents.map((each) => each.name) }, frame.strings.goal.step.bud);
  }
  return portrait ? { text: capLine(fill(frame.strings.needs.portrait.notice, { name: portrait })), icons: "", plain: "" } : null;
}
// The growing pod's line (note 9): the kind (or the two parents of a cross), what is happening and when it ends. `plain` is the nameless sibling.
export function budWords(st, B) {
  const state = st.ready ? "ready" : st.minutes < 1 ? "soon" : "growing", cap = (w) => (w ? w[0].toUpperCase() + w.slice(1) : w);
  const cross = st.cross && st.parents?.length === 2 && st.parents[0] && st.parents[1];
  const plain = fill(B[{ growing: "plain", soon: "plainSoon", ready: "plainReady" }[state]], { n: st.minutes });
  if (cross) { const key = { growing: "cross", soon: "crossSoon", ready: "crossReady" }[state]; return { text: fill(B[key], { name: cap(st.parents[0]), name2: cap(st.parents[1]), n: st.minutes }), icons: "", plain }; }
  const sp = speciesWord(st.species);
  if (!sp) return { text: plain, icons: "", plain: "" };
  return { text: fill(B[state], { Art: S.art(sp, true), species: cap(sp), n: st.minutes }), icons: "", plain };
}
// The Companion's line (note 10): only the steps the Companion acts on, away; every Station step gives null, and the Companion then shows no line and no band.
// goal: goalKey's result; frame: frame.json. Returns { text, icons } or null.
export function companionWords(goal, frame) {
  if (!goal) return null;
  const G = frame.strings.goal, st = goal.step, name = goal.names ? goal.names[0] : goal.name ?? st.name, vals = { name, species: speciesWord(goal.species ?? st.species), a: article(speciesWord(goal.species ?? st.species)), Art: S.art(speciesWord(goal.species ?? st.species), true), when: growIn(goal.leftMs ?? S.GROW_UP_MS).replace(" minutes", " min") }   // the Companion header is narrow: "in 30 min" [copy];
  if (st.key === "goOut") {
    const aimKey = goal.key === "pair" && goal.young ? "growUp" : goal.key;
    if (G.aim[aimKey]) {
      const nameless = { growUp: G.aim.growUpNoName, readChild: G.aim.readChildNoName, pair: G.aim.pairNoName }[aimKey];
      return { text: fill(!name && nameless ? nameless : G.aim[aimKey], vals), icons: "" };
    }
    if (goal.key === "growUp") { return { text: fill(goal.walks <= 1 ? G.step.growUp.one : G.step.growUp.more, vals), icons: "" }; }
    return null;
  }
  if (st.key === "findPod") { const sp = speciesWord(st.species ?? goal.species); if (sp && goal.key === "pair" && name && G.step.findPodPair) return { text: fill(G.step.findPodPair, { ...vals, species: sp, Art: S.art(sp, true) }), icons: "" }; return { text: sp ? fill(G.step.findPod, { ...vals, species: sp, a: article(sp) }) : G.companion.findPodAny, icons: "" }; }
  if (st.key === "short" && ["field", "fieldOrPod", "fieldAndBench"].includes(st.from)) {   // the Companion has no material icons at hand: the supplies by their player names
    const names = (st.icons || "").split(" ").map((i) => ({ "⚡": "Energy", "◆": "Data", "❀": "Essence" })[i]).filter(Boolean);
    return { text: fill(G.companion.shortWords, { words: names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names.at(-1) : names[0] ?? "" }).trim(), icons: "" };
  }
  return null;
}
// The pre-spend warning's words (frame.json strings.goalWarn): goalSpendWarn's { step, species | name, icons } for the notice zone; null when the spend warns of nothing.
export function warnWords(st, sv, settings, frame, price, act) {
  const w = S.goalSpendWarn(st, sv, settings, price, act); if (!w) return null;
  if (w.step === "grow" && !w.species) return null;   // GB1 C3: the species warnings name a known species only; with none, no warning and the right slot stays empty
  return fill(frame.strings.goalWarn[w.step], { species: speciesWord(w.species), name: w.name, name2: w.name2, left: w.left, need: w.need, icons: w.icons });
}
// The read the report suggests while the step is a wait: { chapter, glint, price }, from goalKey's meanwhile ({ pod, chapter, glint, cost }); the card draws the chapter's emblem and the price, never a sentence.
export function meanwhileOf(meanwhile) {
  if (!meanwhile) return null;
  return { chapter: meanwhile.chapter, glint: !!meanwhile.glint, price: String(meanwhile.cost) };
}
