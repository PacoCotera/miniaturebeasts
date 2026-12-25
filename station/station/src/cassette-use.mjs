// Using a cassette at the Station (cassettes-build-1b, owner 12-11 "yes, as
// drawn", found pods first). Rules only; the pages that show them are not built yet.
// A cassette waits in st.cassettes (state.mjs keepCassettes). Put in a
// pod it leaves the shelf and sits in pod.cassette (the kept row, whole);
//   taken out it returns, nothing spent. Growing the pod writes it (framework/cassette.mjs writeCassette) and spends CASSETTE_ESSENCE;
//   the cassette is then used up: its key joins st.cassettesUsed, so the next dock does not keep it again.
import * as S from "./state.mjs";
import { writeCassette, copySides } from "../../species/framework/cassette.mjs";

export const CASSETTE_ESSENCE = 2;   // a cassette's copy costs 2 Essence (README: Essence)
export const RARE_ESSENCE = 4;       // the far-reaching one costs 4 (the price sheet)
// What a kept cassette row costs to grow with: 2 Essence, 4 for the far-reaching one.
export const essenceOf = (held) => ((held?.cassette ?? held)?.reach === true ? RARE_ESSENCE : CASSETTE_ESSENCE);

const isFound = (pod) => !(Array.isArray(pod?.parents) && pod.parents.length === 2);

// The cassettes waiting on the shelf, in the order they came home.
export const shelfCassettes = (st) => (Array.isArray(st.cassettes) ? st.cassettes : []);

// A pod of your own pair, its two parents' ids in the cross's order, or null for a found pod (or an own pod with no two parents to lean to).
export function ownParents(pod) {
  if (isFound(pod)) return null;
  const { found, sides } = copySides(pod.genome ?? {});
  return !found && sides[0] !== sides[1] ? sides : null;
}
// The lean a cassette in an own pod starts with: toward the first parent (that parent's copy gives way). null for a found pod.
export const firstLean = (pod) => ownParents(pod)?.[0] ?? null;

// Why the pod cannot take the cassette now, or null: another kind,
// already holds one, not on the shelf, or a pod of his own pair that has no two parents to lean to.
export function takeRefusal(st, pod, row) {
  if (!pod || !st.tray.includes(pod)) return "not on the shelf";
  if (pod.cassette) return "one cassette to a pod";
  if (S.speciesOf(pod) !== row.cassette.species) return "another kind";
  if (!isFound(pod) && !ownParents(pod)) return "no two parents to lean to";
  return null;
}
// The pod a shelf row's page and its acts are for: the last of the row that
// holds a cassette, else the last pod (the row is grouped by origin, its pods alike).
export function podOfRow(st, row) {
  const pods = (row?.ids ?? []).map((id) => S.podById(st, id)).filter(Boolean);
  return pods.findLast((pod) => pod.cassette) ?? pods.at(-1) ?? null;
}
// Why the row (its page's pod) cannot take the cassette now, or null: the shelf's marks in hand.
export const rowRefusal = (st, row, cassetteRow) => takeRefusal(st, podOfRow(st, row), cassetteRow);
// The pods that can take it, for the shelf's marks on every row.
export const podsThatTake = (st, row) => st.tray.filter((pod) => !takeRefusal(st, pod, row));

// Puts the cassette (by key) in the pod: it leaves the shelf. Returns { ok } or { ok: false, why }.
export function putIn(st, pod, key) {
  const row = shelfCassettes(st).find((kept) => kept.key === key);
  if (!row) return { ok: false, why: "gone" };
  const why = takeRefusal(st, pod, row); if (why) return { ok: false, why };
  st.cassettes = st.cassettes.filter((kept) => kept !== row);
  pod.cassette = row;
  const lean = firstLean(pod); if (lean) pod.lean = lean;
  return { ok: true };
}
// One tap takes it out: back on the shelf, nothing spent, the lean forgotten.
export function takeOut(st, pod) {
  if (!pod?.cassette) return { ok: false, why: "empty" };
  st.cassettes.push(pod.cassette); delete pod.cassette; delete pod.lean;
  return { ok: true };
}

// What growing the pod costs in Essence: the cassette's, or nothing.
export const growEssence = (pod) => (pod?.cassette ? essenceOf(pod.cassette) : 0);

// Grows the pod. With a cassette in it: short of Essence refuses with { ok: false, why: "short" } and the cassette stays in the slot;
// else the copies are written at the moment the capsule closes, the
// Essence is spent, the cassette is used up and the capsule remembers whose it was
// (cap.cassette: { key, name, looks, at, rare? }, for the capsule's mark and the hatch). Without one, it is S.growPod unchanged.
// A pod of his own pair is written with the lean kept on it (pod.lean: the parent whose copy gives way).
export function growPod(st, pod, settings, now, want = null) {
  if (!pod?.cassette) return S.growPod(st, pod, settings, now, want);
  const row = pod.cassette;
  const price = essenceOf(row);
  if (!S.canPay(st, 0, 0, price)) return { ok: false, why: "short" };
  const written = writeCassette(S.frameFor(pod), { genome: pod.genome, state: "shelf" }, row.cassette, pod.lean ?? null);
  if (written.refused) return { ok: false, why: "refused", refused: written.refused };
  const before = pod.genome;
  const leaned = pod.lean; pod.genome = written.genome; delete pod.cassette; delete pod.lean;
  const result = S.growPod(st, pod, settings, now, want);
  if (!result.ok) { pod.genome = before; pod.cassette = row; if (leaned) pod.lean = leaned; return result; }
  st.s -= price;
  if (!Array.isArray(st.cassettesUsed)) st.cassettesUsed = [];
  st.cassettesUsed.push(row.key);
  // at: which of her two copies it wrote
  const rare = row.cassette.reach === true ? { rare: true } : {};
  const looks = Object.keys(row.cassette.looks), at = written.genome.origin.cassette.at;
  result.bud.cassette = { key: row.key, name: row.name, looks, at, ...rare };
  return result;
}
