// The nursery's model (station step 5; the accepted walk-4 pictures 9a, 9b and 10): the shelf in rows by origin, the capsules and their three states. Pure functions of the save; no drawing, no words
// (the view puts the words from pods.json strings.nursery). Rules that change the save (Grow it, the hatch) are state.mjs's growPod and openBud.
//   A row is an ORIGIN, not a pod: pods of the same parents, or left by the same wild one, cannot be told apart before they hatch, so they stand together with one line of what is known and a count.
//   Found pods: one wild one = a kind at a place, brought by one crate (kind, place, crate). A pod of your own pair (p.parents, the two mibis' ids; made at step 8) is the pair. A shed pod is the returned one's line.
import * as S from "./state.mjs";
import { frameOf, traitState } from "./genome.mjs";
import { shapeOf, scalePlace, scaleAt, scaleEnds } from "./trait-shapes.mjs";
import { END, lookIsNew, endIsTaken, nameFirst } from "./new-to-you.mjs";

// The row keys the shelf is limited to: "Show the pods" on the board, or the pods that just came home (ui.pods.arrival); else all.
export const shownKeys = (ui) => ui.only?.keys ?? ui.arrival?.keys ?? null;

export const ORDERS = ["newest", "parents"];   // the pad changes the order; the rows that bring something new always come first

export { END };
// The origin of a pod, the one key its row is made by.
export function originKey(p) {
  if (Array.isArray(p.parents) && p.parents.length === 2) return "pair:" + p.parents.map((q) => q?.id ?? q).sort().join("+");
  if (p.shed != null) return "line:" + (p.of ?? p.shed);
  return "wild:" + S.speciesOf(p) + ":" + (p.g ?? "") + ":" + (p.n ?? 0) + (p.nm ? ":" + p.nm : "");   // a pod sealed from a named night-pod Loika stands in her own row, under her name
}
// What a found pod's row knows is the wild one the Companion saw: copy 0 of the pod's pair
// (framework/cassette.mjs copySides: a found pod's copy 0 is the wild one's, copy 1 the unmet mate's),
// the same in every pod of the row and not moved by what a cassette writes into one of them
// (cassettes-hatch-1 (c): the row's words come from the row's origin, not from whichever pod is first).
const knownGenome = (genome) => ({
  ...genome, loci: Object.fromEntries(Object.entries(genome.loci).map(([id, cs]) => [id, Array.isArray(cs) && cs.length > 1 ? [cs[0], cs[0]] : cs]))
});
// What is known of the parent, as the two kinds of look the pod can say: { word, trait, kind } for a set's look the parent shows, or a scale's end it stands near. Roughly (the Companion saw it from afar);
// greybox: read from the pod's own record until the Companion records what it saw (a [named gap] for the field, listed in the report). At most two, body traits first, in the kind's order.
export function knownWords(p, max = 2) {
  const fr = frameOf(S.speciesOf(p)), own = p.genome && knownGenome(p.genome); if (!fr || !own) return [];
  const out = [];
  for (const ch of fr.chapters) for (const t of ch.traits) {
    if (t.nature === "doing" || out.length >= max * 4) continue;
    if (shapeOf(fr, t) === "scale") { const pl = scalePlace(fr, t, own), e = scaleEnds(t).ends; if (pl && (pl.shows <= 0.3 || pl.shows >= 0.7) && e[0]) out.push({ word: pl.shows <= 0.3 ? e[0] : e[1], trait: t.id, kind: "scale", at: pl.shows <= 0.3 ? 0 : 1 }); }
    else { const s = traitState(fr, t, own); if (s && s.shows) out.push({ word: s.shows, trait: t.id, kind: "set" }); }
  }
  return pickWords(out, max);
}
// Two words: one of each kind first (a scale and a set read better than two scales), then the rest in order.
const pickWords = (list, max) => {
  const sc = list.filter((w) => w.kind === "scale"), se = list.filter((w) => w.kind === "set");
  return [sc[0], se[0], sc[1], se[1]].filter(Boolean).slice(0, max);
};
// A new look by name, one naming for the shelf row and the board's strip: a scale's end names its trait
// ("short leg length"), a set's look stands alone ("copper").
export const lookName = (isScale, word, traitName) => (isScale ? `${word} ${traitName.toLowerCase()}` : word);
// Whether none of your living mibis of the kind shows a word (a gold "new to you").
export function newToYou(st, p, w) {
  const species = S.speciesOf(p), fr = frameOf(species), t = fr?.chapters.flatMap((c) => c.traits).find((x) => x.id === w.trait); if (!t) return false;
  return w.kind === "set" ? lookIsNew(st, species, fr, t, w.word) : !endIsTaken(st, species, fr, t, w.at);
}
// The two parents a pod of your own pair kept, each with its genome and kind (a returned parent changes nothing; a pod from before
// the snapshots uses the parents living by id); null with no two to read.
export function keptParents(st, pod) {
  const ps = (pod.parents ?? []).map((q) => (q?.genome ? { ...q, species: S.speciesOf(pod) } : S.mibiById(st, q?.id ?? q)));
  return ps.length === 2 && ps.every((m) => m?.genome) ? ps : null;
}
// A pod of your own pair says what its parents say: the pairing screen's green, the forecast over the two parents the pod kept.
// Never the pod's own genome. -> state.landAllOf's { blends, sets }, or null with no two parents to read.
export function greenOf(st, pod) {
  const ps = keptParents(st, pod); if (!ps) return null;
  try {
    return S.landAllOf(st, ps[0], ps[1], Number.isFinite(pod.kinship) ? pod.kinship : S.kinshipOf(st, ps[0], ps[1]));
  } catch { return null; }
}
// A scale's ends the green could reach that none of the mine stands near.
function scaleNews(st, species, fr, trait, land) {
  const blend = land.blends[trait.id]; if (!blend) return [];
  const span = blend.range.map((val) => scaleAt(fr, trait, val)), lo = Math.min(...span), hi = Math.max(...span);
  const ends = scaleEnds(trait).ends, out = [];
  const reach = (at) => (at === 0 ? lo <= END : hi >= 1 - END);
  for (const at of [0, 1]) {
    if (reach(at) && !endIsTaken(st, species, fr, trait, at)) {
      out.push({ word: ends[at] ?? "", trait: trait.id, kind: "scale", at, isNew: true });
    }
  }
  return out;
}
// A set's looks the green could bring that none of the mine shows.
function setNews(st, species, fr, trait, land) {
  return (land.sets[trait.id] ?? []).filter((look) => lookIsNew(st, species, fr, trait, String(look))).map((look) => ({ word: look, trait: trait.id, kind: "set", isNew: true }));
}
const traitNews = (st, species, fr, trait, land) => {
  if (trait.nature === "doing") return [];
  return shapeOf(fr, trait) === "scale" ? scaleNews(st, species, fr, trait, land) : setNews(st, species, fr, trait, land);
};
// What a green could bring that none of your living mibis of the kind shows: a scale's end (the first or last END of the catalogue) or a set's look, in the kind's order, as the same word kinds knownWords gives.
// The one list behind the shelf row's words, its "new to you", the board's gold and its strip.
export function newInGreen(st, species, land) {
  const fr = frameOf(species); if (!fr || !land) return [];
  return fr.chapters.filter((ch) => !ch.sealed).flatMap((ch) => ch.traits.flatMap((trait) => traitNews(st, species, fr, trait, land)));
}
// The shelf: rows, the new ones first, then the order the pad chose. A row: { key, kind: wild | pair | line, species, place,
// count, ids, words: [{ word, trait, kind, isNew }], land (a pair's green, or null), kept (a pair's two parents as the pod kept
// them, or null), news (every look the row could bring that is new to you), parents: [{ id, name }], isNew, newest, title }
export function shelfRows(st, order = "newest", only = null) {   // only: the row keys "Show the pods" on the board keeps (station step 9-1); null shows every row
  const by = new Map();
  st.tray.forEach((p, i) => {
    const key = originKey(p); let r = by.get(key);
    if (!r) by.set(key, r = { key, kind: key.split(":")[0], species: S.speciesOf(p), place: p.g ?? "", count: 0, ids: [], newest: -1, of: p.of ?? null, nm: p.nm ?? null, parents: [], pod: p });
    r.count++; r.ids.push(p.id); r.newest = i;
  });
  const rows = [...by.values()].map((r) => {
    const pair = r.kind === "pair", land = pair ? greenOf(st, r.pod) : null;
    // a pair's words are its green's; a found row's, what the Companion saw
    const all = pair ? newInGreen(st, r.species, land) : knownWords(r.pod).map((w) => ({ ...w, isNew: newToYou(st, r.pod, w) }));
    const words = pair ? pickWords(all, 2) : all;
    const parents = r.kind === "pair" ? r.pod.parents.map((q) => { const m = S.mibiById(st, q?.id ?? q); return { id: q?.id ?? q, name: m?.name ?? q?.name ?? "" }; }) : [];
    const kind = S.cap(S.spName(r.pod));
    const title = r.kind === "pair" ? parents.map((q) => S.cap(q.name)).join(" + ") : r.kind === "line" ? "Of " + S.cap(r.of ?? "a returned mibi") + "'s line" : r.nm ? S.cap(r.nm) + "'s pod" : kind + " · " + (S.PLACE_WORD[r.place] ?? "the wild");
    return {
      key: r.key, kind: r.kind, nm: r.nm, species: r.species, place: r.place, count: r.count, ids: r.ids, newest: r.newest,
      words, land, kept: pair ? keptParents(st, r.pod) : null, news: nameFirst(all.filter((w) => w.isNew)), parents, isNew: words.some((w) => w.isNew), title, sample: r.pod.id,
    };
  });
  const by2 = order === "parents" ? (a, b) => a.title.localeCompare(b.title) || b.newest - a.newest : (a, b) => b.newest - a.newest;
  return rows.filter((r) => !only || only.includes(r.key)).sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || by2(a, b));
}
// One capsule: { i, state: free | growing | ready | young, species, progress (0..1), left (minutes), mibi (id of a young waiting) }. Growing shows the same whether the Companion is here or away: it runs on the real clock.
export function capsuleOf(st, i, settings = S.DEFAULT_SETTINGS, now = Date.now()) {
  const c = st.caps[i];
  if (!c) return { i, state: "free", species: null, progress: 0, left: 0 };
  if (c.young) return { i, state: "young", species: null, progress: 1, left: 0, mibi: c.young };
  return S.withCapsule(
    st, i,
    () => {
      const ready = S.budReady(st, settings, now);
      return {
        i, state: ready ? "ready" : "growing", species: c.species, progress: ready ? 1 : S.budProgress(st, settings, now),
        left: ready ? 0 : S.budMinutesLeft(st, settings, now), cassette: c.cassette ?? null
      };
    }
  );
}
export const capsulesOf = (st, settings, now) => st.caps.map((_, i) => capsuleOf(st, i, settings, now));
// How many pods wait on the shelf, how many capsules grow, how many are ready; and whether every capsule holds a waiting young (the nursery says so in one line).
export function summary(st, settings, now) {
  const cs = capsulesOf(st, settings, now);
  return { pods: st.tray.length, growing: cs.filter((c) => c.state === "growing").length, ready: cs.filter((c) => c.state === "ready").length, free: cs.filter((c) => c.state === "free").length, young: cs.filter((c) => c.state === "young").length, allYoung: cs.every((c) => c.state === "young") };
}
// The soonest a growing capsule is ready, in minutes (the idle line and the nursery's words), or null.
export const soonest = (st, settings, now) => { const g = capsulesOf(st, settings, now).filter((c) => c.state === "growing"); return g.length ? Math.min(...g.map((c) => c.left)) : null; };
export const readyCount = (st, settings, now) => capsulesOf(st, settings, now).filter((c) => c.state === "ready").length;
