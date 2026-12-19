// The Settings props (settings.json): pure selectors from the state, the Companion's facts and the focus to the props of the face's Settings words (screens/settings.c). Props name *what*, never *where*: the words
// of each row and of the detail the focused row shows, a dim flag and the focus targets by id; no rectangle, no measure, no layout rule. The output is plain JSON: { props (state, regions, focus), line (the bottom line, for the frame), requests (none) }.
//   m: { st, sv, settings, docked, companion: { name, since, keyed } | null, ui (UI.settings: { f, mode, row0, pick }), copies (the entries of copies.mjs listCopies, newest first), now }
//   Three steps share the screen (ui.mode): the rows (the default), the list of the realm's copies beside the focused copy's facts,
//   and one copy's bring-back across the stage (copies-props.mjs).
//   keyed: the Station trusts a key for the docked Companion (companions.mjs trustedPub). The checks that need the Caddy (its identity, the room for the copy) are the first plate's, not these.
import * as S from "../state.mjs";
import { fill, capLine } from "./words.mjs";
import { SLOTS, copiesRow, copiesDetail, copiesList, copiesBring } from "./copies-props.mjs";
import { SLEEP_SLOTS, sleepingList, sleepingBring } from "./sleeping-props.mjs";

export const TARGETS = ["realm", "copies", "companion", "sleeping", "rest", "sleep"];
export { SLOTS, SLEEP_SLOTS };
// The rows shown: Put this realm to sleep (the hand-made sleep, not built on the web page) only while the setting realmSleep is on.
export const rowsOf = (settings) => (settings?.realmSleep ? TARGETS : TARGETS.filter((id) => id !== "sleep"));
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dayWords = (ms) => { const d = new Date(typeof ms === "number" && ms > 0 ? ms : NaN); return Number.isFinite(d.getTime()) ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : ""; };

// Why the realm cannot be put to sleep now, from what the Station knows without asking the Caddy: null when nothing stops it. The order is the sleep's own (sleep.mjs preflight).
export function sleepBlock(m) {
  const { sv, docked, companion } = m;
  if (!docked) return "not docked";
  if (!companion || !companion.keyed) return "no key";
  if (!sv || sv.v !== S.SAVE_V || typeof sv.wid !== "string" || !Array.isArray(sv.regions)) return "no save";
  return null;
}

// The realm's counts as words: the regions the save holds, the mibis that are not released, the pods in the case and the rack, and the world turn as the top bar counts it (the bar says Turn n + 1).
export function realmFacts(m, spec) {
  const { st, sv } = m, U = spec.strings.units, n = (k, v) => fill(U[k], { n: v });
  const regions = Array.isArray(sv?.regions) ? sv.regions.length : 1, mibis = st.mibis.filter((x) => !x.released).length, pods = st.tray.length + st.waiting.length;
  return { began: dayWords(sv?.began), regions: n("regions", regions), mibis: n("mibis", mibis), pods: n("pods", pods), turn: String((st.turn ?? 0) + 1) };
}

// The rest row's detail: where the Station rests now (your land only while somebody lives there).
function restDetail(model, words) {
  const land = S.tuckedAway(model.st).length ? words.land : words.landNone, facts = model.settings?.restOn === "land" ? land : words.room;
  return { title: words.title, blocks: [{ kind: "para", text: words.para }, { kind: "facts", text: facts }], foot: words.foot };
}

// The detail of Put this realm to sleep: what sleeps, why it cannot now, the realm's facts and the two steps.
function sleepDetail(detail, Sg, facts, block) {
  const Z = Sg.detail.sleep; detail.title = Z.title;
  for (const p of Z.paras) detail.blocks.push({ kind: "para", text: p });
  if (block) detail.blocks.push({ kind: "notice", text: Sg.reasons[block] });
  detail.blocks.push({ kind: "label", text: Z.label });
  for (const t of facts.began ? Z.facts : Z.factsNoDate) detail.blocks.push({ kind: "facts", text: fill(t, facts) });
  detail.foot = Z.foot;
}


// The list and wake steps: the copies', or the sleeping realms' when ui.what says so; null when there is nothing to show (the rows then).
function stepBuild(m, spec, here) {
  const asleep = m.ui?.what === "sleeping", list = (asleep ? m.sleeping : m.copies) ?? [];
  if (m.ui?.mode === "list" && list.length) return asleep ? sleepingList(m, spec, here, dayWords) : copiesList(m, spec, here);
  if (m.ui?.mode !== "bring") return null;
  return asleep ? sleepingBring(m, spec, here, dayWords) : copiesBring(m, spec, here);
}
export function settingsBuild(m, spec) {
  return stepBuild(m, spec, realmFacts(m, spec)) || rowsBuild(m, spec);
}
// The companion row's detail.
function companionDetail(detail, words, companion, state) {
  detail.title = words.title;
  const since = companion ? dayWords(companion.since) || words.sinceNone : "";
  const text = companion ? capLine(fill(words.facts, { name: companion.name, state, since })) : words.factsNone;
  detail.blocks.push({ kind: "facts", text });
}
// The word the bottom line's ✓ carries on a row: change the rest, see the copies or the sleeping realms (when any), nothing else.
function okWord(cur, model, Sg) {
  if (cur === "rest") return Sg.change;
  if (cur === "copies") return (model.copies ?? []).length ? Sg.detail.copies.see : null;
  return cur === "sleeping" && (model.sleeping ?? []).length ? Sg.detail.sleeping.see : null;
}
// The line each row shows under its title.
function rowLines(model, spec, ctx) {
  const R = spec.strings.rows, { facts, block, companion, count, state } = ctx, onLand = model.settings?.restOn === "land";
  return {
    realm: { sub: facts.began ? fill(R.realm.sub, { began: facts.began }) : R.realm.subNoDate },
    copies: { sub: copiesRow(model, spec) },
    companion: { sub: companion ? fill(R.companion.sub, { name: companion.name, state }) : R.companion.subNone },
    sleeping: { sub: count ? fill(R.sleeping.count, { n: count }) : R.sleeping.none },
    rest: { sub: R.rest[onLand ? "land" : "room"] },
    sleep: { sub: block ? spec.strings.reasons[block] : R.sleep.sub, dim: !!block },
  };
}
// The realm row's detail: its facts, and the playtest note while the preset is on (said here and nowhere else).
function realmDetail(detail, model, words, facts) {
  detail.title = words.title;
  detail.blocks.push({ kind: "facts", text: capLine(fill(facts.began ? words.facts : words.factsNoDate, facts)) });
  if (model.settings?.playtest && words.playtest) detail.blocks.push({ kind: "notice", text: words.playtest });
}
// The focused row's detail.
function rowDetail(cur, model, spec, ctx) {
  const D = spec.strings.detail, { facts, block, companion, count, state } = ctx, detail = { key: cur, title: "", blocks: [], foot: "" };
  if (cur === "realm") realmDetail(detail, model, D.realm, facts);
  else if (cur === "companion") companionDetail(detail, D.companion, companion, state);
  else if (cur === "copies") copiesDetail(model, spec, detail);
  else if (cur === "sleeping") {
    detail.title = D.sleeping.title;
    detail.blocks.push({ kind: "facts", text: count ? fill(D.sleeping.count, { n: count }) : D.sleeping.none });
    if (count) detail.foot = D.sleeping.foot;
  }
  else if (cur === "rest") Object.assign(detail, restDetail(model, D.rest));
  else sleepDetail(detail, spec.strings, facts, block);
  return detail;
}
function rowsBuild(model, spec) {
  const Sg = spec.strings, state = model.docked ? Sg.state.docked : Sg.state.away;
  const count = (model.sleeping ?? []).length;
  const ctx = { facts: realmFacts(model, spec), block: sleepBlock(model), companion: model.companion, count, state };
  const shown = rowsOf(model.settings), cur = shown.includes(model.ui?.f) ? model.ui.f : spec.focus.initial, lines = rowLines(model, spec, ctx);
  const rows = Object.fromEntries(shown.map((id) => [id, lines[id]]));
  const targets = shown.map((id) => ({ id, group: id }));
  // ✓ on the rest row changes it; no frame notice (it names a pod, nothing of Settings)
  const line = { ok: okWord(cur, model, Sg), subject: Sg.rows[cur].title, back: Sg.back, need: "" };
  return { props: { state: "settings", regions: { ...rows, detail: rowDetail(cur, model, spec, ctx) }, focus: { cur, targets } }, line, requests: [] };
}

// What the host keeps of a built step: the ring and the list's window go back to the UI; a bring-back is a held ✓
// (the frame's hold ring) while the Companion is docked.
export function keepSettings(ui, body, isDocked, spec) {
  if (!body.nav) return null;
  ui.f = body.nav.cur;
  if (body.nav.row0 != null) ui.row0 = body.nav.row0;
  return body.hold && isDocked ? { ms: 0, cx: spec.regions.wide.holdCx } : null;
}
