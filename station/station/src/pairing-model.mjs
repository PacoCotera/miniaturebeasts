// The pairing screen's model (station step 8-2; walk-4 picture 6 and the owner's 10:4x additions): everything the screen says about two picks, as plain data and the words from pods.json strings.pairing.
// No drawing and no rules of its own: the copies and chances are pairing.mjs's, the rest, vigour and pod time the engine's (state.mjs restOf, vigour.mjs). The aim is kept on the save (st.aim, per kind) the
// first time a household has one, so it does not move when a young hatches that carries it. Until wild-marking-draw-1 ships the live wild draw hides no marking: `aimOf` then returns null and the screen says
// the line has no aim yet; a save whose mibis carry off copies (the rounds' draw) gets the aim.
import * as S from "./state.mjs";
import { frameOf, traitState, wornLooks } from "./genome.mjs";
import { LOCI, copyValue, resolveCopies } from "../../species/framework/catalogue.mjs";
import * as P from "./pairing.mjs";
import { lookIsNew } from "./new-to-you.mjs";
import { podMinutes, vigourOfF } from "../../species/framework/vigour.mjs";
import { fill } from "./views/words.mjs";
import { chanceWords } from "./chance-words.mjs";
import { pairingGoal, goalChips, goalReading } from "./goal-pairing.mjs";
import { shareWhere } from "./goal-block.mjs";

const LAYOUT = "appearance.marking-layout";
const living = (st, kind) => st.mibis.filter((m) => !m.released && S.speciesOf(m) === kind && m.genome);

// The aim of a kind's household: kept once made. A saved aim that a mibi now holds twice on both traits stays (that is progress, not a new aim).
export function aimOf(st, kind) {
  const fr = frameOf(kind); if (!fr) return null;
  st.aim ??= {};
  // a record holding only the goal (goal.mjs) has no aim yet
  if (!st.aim[kind]?.traits) { const a = P.makeAim(fr, living(st, kind)); if (a) st.aim[kind] = { ...a, pin: st.aim[kind]?.pin ?? null }; }
  return st.aim[kind]?.traits ? st.aim[kind] : null;
}
// The aim's looks as the player reads them (station step 8-5): the marking's own name (saddle, bands...) and the eyes' word (the look the aimed step falls in), taken from a household mibi that carries the copy,
// its two copies set to the aim: the engine's own reading (traitState), never a name of our own. "" when no mibi carries it.
const traitOfLocus = (fr, lid) => fr.chapters.flatMap((c) => c.traits).find((t) => t.loci?.includes(lid));
export function aimLooks(st, kind, aim) {
  const fr = frameOf(kind), out = { marking: "", eyes: "" }; if (!fr || !aim) return out;
  const hold = living(st, kind), shows = (m, lid, c) => { const t = traitOfLocus(fr, lid); return t ? traitState(fr, t, { ...m.genome, loci: { ...m.genome.loci, [lid]: [c, c] } })?.shows ?? "" : ""; };
  const mm = hold.find((m) => (m.genome.loci[P.MARKING] ?? []).includes("on")); if (mm) out.marking = String(shows(mm, P.MARKING, "on"));
  const locus = LOCI.get(P.EYES), em = hold.find((m) => (m.genome.loci[P.EYES] ?? []).some((c) => Math.abs(copyValue(locus, c) - aim.traits[1].step) < 1e-7));
  if (em) out.eyes = String(shows(em, P.EYES, em.genome.loci[P.EYES].find((c) => Math.abs(copyValue(locus, c) - aim.traits[1].step) < 1e-7)));
  return out;
}
// The markings a pair's young can wear, in the kind's order: the look the engine itself reads (traitState) on each young this pair can have, over the copies each parent can pass at the
// marking's switch and layout. No rule of ours for which layout shows: a young whose layout is hidden under the other parent's shows what the engine says.
// The copies a young can get at one locus: every copy of one parent with every copy of the other; [null] when a parent has none, so the young keeps the first parent's own.
const copyPairs = (a, b, id) => {
  const ca = new Set(a.genome.loci[id] ?? []), cb = new Set(b.genome.loci[id] ?? []);
  return ca.size && cb.size ? [...ca].flatMap((x) => [...cb].map((y) => [x, y])) : [null];
};
// The looks of one young: the first parent's genome with the chosen copies at the switch and the layout; a look the engine reads as two layouts at once counts for each (wornLooks).
const youngLooks = (fr, t, a, sw, lay) => {
  const loci = { ...a.genome.loci, ...(sw ? { [P.MARKING]: sw } : {}), ...(lay ? { [LAYOUT]: lay } : {}) };
  return wornLooks(fr, t, { ...a.genome, loci }).map((look) => look || "plain");
};
const inKindOrder = (t, looks) => {
  const order = (w) => { const i = t.looks.indexOf(w); return i < 0 ? t.looks.length : i; };
  return [...looks].sort((x, y) => order(x) - order(y));
};
export function markingsOf(st, a, b) {
  const fr = frameOf(S.speciesOf(a)), t = fr && traitOfLocus(fr, P.MARKING); if (!t) return [];
  const layouts = copyPairs(a, b, LAYOUT), seen = new Set();
  for (const sw of copyPairs(a, b, P.MARKING)) for (const lay of layouts) for (const look of youngLooks(fr, t, a, sw, lay)) seen.add(look);
  return inKindOrder(t, seen);
}
// The markings a pair's young can wear, each marked new when none of your mibis of the kind wears it
// (the pairing screen's cards and a pod's page).
export function markingChoices(st, first, second) {
  const kind = S.speciesOf(first), fr = frameOf(kind), tm = fr && traitOfLocus(fr, P.MARKING);
  return markingsOf(st, first, second).map((w) => ({ word: w, isNew: !!tm && lookIsNew(st, kind, fr, tm, w) }));
}
// What a young of the pair SHOWS, as the engine reads it (the numbers the chance lines print: what the player then sees in the nursery, not what a young holds on both copies):
// the marking's share is the young that wear the named marking (switch and layout, wornLooks), or any marking when `look` is ""; the eyes' share is the young whose two copies average to the aimed step
// (unequal copies included); both together is their product (the two loci are crossed on their own). Holding both copies, for proving, is P.chances.
export function showChances(fr, aim, a, b, look) {
  const tm = traitOfLocus(fr, P.MARKING), locus = LOCI.get(P.EYES), step = aim.traits[1].step;
  const marking = shareWhere(fr, tm, a, b, (loci) => { const worn = wornLooks(fr, tm, { ...a.genome, loci }).map(String); return look ? worn.includes(look) : worn.some((w) => w && w !== "plain"); });
  const pairs = copyPairs(a, b, P.EYES).map((p) => p ?? a.genome.loci[P.EYES]);
  const eyes = pairs.filter((p) => Math.abs(resolveCopies(locus, p) - step) < 1e-6).length / pairs.length;
  return { each: [marking, eyes], both: marking * eyes };
}
const traitWords = (Sg, aim, t, i, looks) => (i === 0 ? fill(Sg.aimMarking, { look: looks?.marking || t.look }) : looks?.eyes ? fill(Sg.aimEyesLook, { look: looks.eyes }) : fill(Sg.aimEyes, { i: t.idx + 1, n: t.of }));
const whenWords = (Sg, n) => (n >= 60 ? "an hour" : n <= 1 ? "a minute" : n + " minutes");
const vigourName = (Sg, v) => { const w = P.vigourWord(v); return w === "full" ? Sg.vigourFull : w === "lower" ? Sg.vigourLower : Sg.vigourLowest; };

// One chip a trait of the aim: "marking 1 of 2", "eyes 2 of 2".
const aimChips = (Sg, aim, m) => P.countsOf(aim, m).map((n, i) => `${i ? "eyes" : "marking"} ${fill(Sg.copies, { n })}`);
// The chips of a mibi: the goal's one while he has one, else the aim's two, none when the household has neither.
const chipsOf = (Sg, goal, aim) => (m) => (goal ? goalChips(Sg, goal, m) : aim ? aimChips(Sg, aim, m) : []);

// What one face says: its chips and its rest.
export function faceOf(st, Sg, chips, m, other, now) {
  const left = S.restMinutesLeft(st, m, other, now);
  return { id: m.id, name: m.name, chips: chips(m), rest: left > 0 ? fill(Sg.restingFor, { n: left }) : "", resting: left > 0, left };
}

// The screen's readout for the picks a and b (b may be null: the first pick).
export function readout(st, sv, spec, a, b, settings, now = Date.now()) {
  const Sg = spec.strings.pairing, kind = S.speciesOf(a), aim = aimOf(st, kind);
  const looks = aim ? aimLooks(st, kind, aim) : null, goal = pairingGoal(st, kind), chips = chipsOf(Sg, goal, aim);
  const out = { aim: aim ? aim.traits.map((t, i) => traitWords(Sg, aim, t, i, looks)) : [], looks, noAim: !aim ? Sg.noAim : "", a: faceOf(st, Sg, chips, a, b, now), b: b ? faceOf(st, Sg, chips, b, a, now) : null, chances: [], both: "", kin: "", pod: "", done: "", lens: Sg.lensWaits, heads: [Sg.aimHead, Sg.chanceHead], goalWord: goal ? String(goal.look) : null };
  if (goal) Object.assign(out, goalReading(spec, goal, a, b), { noAim: "" });
  if (!b) return out;
  const k = S.kinshipOf(st, a, b), kl = P.kinLine(k), base = S.budMinutes(st, 0, settings), mins = podMinutes(base, kl.vigour);
  out.kin = kl.kinship > 0 ? fill(Sg.kinSome, { kin: S.kinshipWord(kl.kinship), vigour: vigourName(Sg, kl.vigour), minutes: mins, base }) : Sg.kinNone;
  out.when = whenWords(Sg, mins); out.pod = fill(Sg.growsIn, { when: out.when });
  if (aim && !goal) {
    // item 3 (AD 15:03): the odds name the marking only when the pair can give it (its card has no dashed rim); a look only another mibi of the household carries is "a marking"
    const can = new Set(markingsOf(st, a, b)), named = looks?.marking || "", any = showChances(frameOf(kind), aim, a, b, "");
    const pairLooks = looks && !can.has(named) && any.each[0] > 0 ? { ...looks, marking: "" } : looks;
    const c = showChances(frameOf(kind), aim, a, b, pairLooks?.marking || "");
    out.chances = aim.traits.map((t, i) => fill(Sg.chanceLine, { trait: i === 0 && pairLooks && !pairLooks.marking ? Sg.aimMarkingAny : traitWords(Sg, aim, t, i, pairLooks), chance: chanceWords(Sg, c.each[i]) }));
    out.both = fill(Sg.chanceLine, { trait: Sg.chanceBoth, chance: chanceWords(Sg, c.both) });
    out.raw = c;
  }
  out.vigour = kl.vigour; out.minutes = mins;
  // where the young can land (station step 8-5): the coat's two ranges with the parents' marks, and the markings a young can wear, each marked new when none of your mibis of the kind wears it
  out.land = S.landOf(st, a, b);
  out.markings = markingChoices(st, a, b);
  const d = aim && !goal ? P.done(aim, living(st, kind), (x, y) => !S.pairBlock(st, sv, x, y, settings)) : null;
  out.done = d ? Sg.done : "";
  return out;
}

export { vigourOfF };
