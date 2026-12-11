// Using a cassette at the Station (cassettes-build-1b, owner 12-11 "yes, as
// drawn", found pods first). Rules only; the pages that show them are not built yet.
// A cassette waits in st.cassettes (state.mjs keepCassettes). Put in a
// pod it leaves the shelf and sits in pod.cassette (the kept row, whole);
//   taken out it returns, nothing spent. Growing the pod writes it (framework/cassette.mjs writeCassette) and spends CASSETTE_ESSENCE;
//   the cassette is then used up: its key joins st.cassettesUsed, so the next dock does not keep it again.
import * as S from "./state.mjs";
import { writeCassette } from "../../species/framework/cassette.mjs";

export const CASSETTE_ESSENCE = 2;   // a cassette's copy costs 2 Essence (README: Essence)

const isFound = (pod) => !(Array.isArray(pod?.parents) && pod.parents.length === 2);

// The cassettes waiting on the shelf, in the order they came home.
export const shelfCassettes = (st) => (Array.isArray(st.cassettes) ? st.cassettes : []);

// Why the pod cannot take the cassette now, or null: another kind,
// already holds one, not on the shelf, or (this step) a pod of his own pair.
export function takeRefusal(st, pod, row) {
  if (!pod || !st.tray.includes(pod)) return "not on the shelf";
  if (pod.cassette) return "one cassette to a pod";
  if (S.speciesOf(pod) !== row.cassette.species) return "another kind";
  if (!isFound(pod)) return "a pod of his own pair waits for the lean (step 2)";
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
  return { ok: true };
}
// One tap takes it out: back on the shelf, nothing spent.
export function takeOut(st, pod) {
  if (!pod?.cassette) return { ok: false, why: "empty" };
  st.cassettes.push(pod.cassette); delete pod.cassette;
  return { ok: true };
}

// What growing the pod costs in Essence: the cassette's, or nothing.
export const growEssence = (pod) => (pod?.cassette ? CASSETTE_ESSENCE : 0);

// Grows the pod. With a cassette in it: short of Essence refuses with { ok: false, why: "short" } and the cassette stays in the slot;
// else the copies are written at the moment the capsule closes, the
// Essence is spent, the cassette is used up and the capsule remembers whose it was
// (cap.cassette: { key, name, looks, at }, for the capsule's mark and the hatch). Without one, it is S.growPod unchanged.
export function growPod(st, pod, settings, now) {
  if (!pod?.cassette) return S.growPod(st, pod, settings, now);
  const row = pod.cassette;
  if (!S.canPay(st, 0, 0, CASSETTE_ESSENCE)) return { ok: false, why: "short" };
  const written = writeCassette(S.frameFor(pod), { genome: pod.genome, state: "shelf" }, row.cassette);
  if (written.refused) return { ok: false, why: "refused", refused: written.refused };
  const before = pod.genome;
  pod.genome = written.genome; delete pod.cassette;
  const result = S.growPod(st, pod, settings, now);
  if (!result.ok) { pod.genome = before; pod.cassette = row; return result; }
  st.s -= CASSETTE_ESSENCE;
  if (!Array.isArray(st.cassettesUsed)) st.cassettesUsed = [];
  st.cassettesUsed.push(row.key);
  // at: which of her two copies it wrote
  result.bud.cassette = { key: row.key, name: row.name, looks: Object.keys(row.cassette.looks), at: written.genome.origin.cassette.at };
  return result;
}
