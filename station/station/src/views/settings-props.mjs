// The Settings props (settings.json): pure selectors from the state, the Companion's facts and the focus to the props of the face's Settings words (screens/settings.c). Props name *what*, never *where*: the words
// of each row and of the detail the focused row shows, a dim flag and the focus targets by id; no rectangle, no measure, no layout rule. The output is plain JSON: { props (state, regions, focus), line (the bottom line, for the frame), requests (none) }.
//   m: { st, sv, settings, docked, companion: { name, since, keyed } | null, ui (UI.settings: { f, mode, row0, pick }), copies (the entries of copies.mjs listCopies, newest first), now }
//   Five steps share the screen (ui.mode): the rows (the default), the list of the realm's copies beside the focused copy's facts, one
//   copy's bring-back across the stage (copies-props.mjs), and Move your realm's three lines and the recovery key's hold step (move-
//   props.mjs).
//   The rows are seven with the developer setting and six fit: ui.win is the first shown; the props name the window (regions.row0, window).
//   keyed: the Station trusts a key for the docked Companion (companions.mjs trustedPub). The checks that need the Caddy (its identity, the room for the copy) are the first plate's, not these.
import * as S from "../state.mjs";
import { fill, capLine, dayWords } from "./words.mjs";
import { SLOTS, copiesRow, copiesDetail, copiesList, copiesBring } from "./copies-props.mjs";
import { SLEEP_SLOTS, sleepingList, sleepingBring } from "./sleeping-props.mjs";
import { withLine, lostBuild } from "./lost-props.mjs";
import { takeoverBuild } from "./takeover-props.mjs";
import { moveDetail, moveList, moveKey, moveIn } from "./move-props.mjs";

export const TARGETS = ["realm", "copies", "move", "companion", "sleeping", "rest", "sleep"];
export const ROW_SLOTS = 6;   // the rows that fit (settings.json regions.row: 64 px on a 76 px pitch from y 72)
export { SLOTS, SLEEP_SLOTS };
// The rows shown: Put this realm to sleep (the hand-made sleep, not built on the web page) only while the setting realmSleep is on.
export const rowsOf = (settings) => (settings?.realmSleep ? TARGETS : TARGETS.filter((id) => id !== "sleep"));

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
  const mode = m.ui?.mode;
  if (mode === "move") return moveList(m, spec);
  if (mode === "key") return moveKey(m, spec);
  if (mode === "lost") return lostBuild(m, spec);
  if (mode === "takeover" && m.takeover) return takeoverBuild(m, spec);
  if (mode === "in") return moveIn(m, spec, realmFacts(m, spec)) || rowsBuild(m, spec);
  return stepBuild(m, spec, realmFacts(m, spec)) || rowsBuild(m, spec);
}
// The companion row's detail.
function companionDetail(detail, words, ctx, model, turns) {
  const { companion, state } = ctx;
  detail.title = words.title;
  const since = companion ? dayWords(companion.since) || words.sinceNone : "";
  const text = companion ? capLine(fill(words.facts, { name: companion.name, state, since })) : words.factsNone;
  detail.blocks.push({ kind: "facts", text });
  if (!companion) return;
  detail.blocks.push({ kind: "facts", text: withLine(model, words) });
  // said lost: how it comes back; docked: where it is (✓ is for a lifted one)
  detail.foot = model.st.lost ? turns : S.docked(model.st) ? words.footDocked : words.foot;
}
// The word the bottom line's ✓ carries on a row: change the rest, choose on Move your realm, see the copies or the sleeping realms (when any).
function okWord(cur, model, Sg) {
  const words = {
    rest: Sg.change, move: Sg.detail.move.ok,
    companion: model.companion && !model.docked && !model.st.lost ? Sg.rows.companion.ok : null,   // lost: lifted, and not said yet
    copies: (model.copies ?? []).length ? Sg.detail.copies.see : null,
    sleeping: (model.sleeping ?? []).length ? Sg.detail.sleeping.see : null,
  };
  return words[cur] ?? null;
}
// The line each row shows under its title.
function rowLines(model, spec, ctx) {
  const R = spec.strings.rows, { facts, block, companion, count, state } = ctx, onLand = model.settings?.restOn === "land";
  return {
    realm: { sub: facts.began ? fill(R.realm.sub, { began: facts.began }) : R.realm.subNoDate },
    copies: { sub: copiesRow(model, spec) },
    move: { sub: R.move.sub },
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
  const D = spec.strings.detail, { facts, block, count } = ctx, detail = { key: cur, title: "", blocks: [], foot: "" };
  if (cur === "realm") realmDetail(detail, model, D.realm, facts);
  else if (cur === "companion") companionDetail(detail, D.companion, ctx, model, spec.strings.lost.turns);
  else if (cur === "copies") copiesDetail(model, spec, detail);
  else if (cur === "move") moveDetail(model, spec, detail);
  else if (cur === "sleeping") {
    detail.title = D.sleeping.title;
    detail.blocks.push({ kind: "facts", text: count ? fill(D.sleeping.count, { n: count }) : D.sleeping.none });
    if (count) detail.foot = D.sleeping.foot;
  }
  else if (cur === "rest") Object.assign(detail, restDetail(model, D.rest));
  else sleepDetail(detail, spec.strings, facts, block);
  return detail;
}
// The window of the rows: the first of the ROW_SLOTS shown, the ring always inside it; the rows shown, each with its "more" word where
// the window has gone past some rows.
function rowWindow(shown, cur, first, lines, more) {
  const at = shown.indexOf(cur), most = Math.max(0, shown.length - ROW_SLOTS);
  let win = Math.max(0, Math.min(first ?? 0, most));
  if (at < win) win = at;
  else if (at >= win + ROW_SLOTS) win = at - ROW_SLOTS + 1;
  const seen = shown.slice(win, win + ROW_SLOTS), rows = Object.fromEntries(seen.map((id) => [id, { ...lines[id] }]));
  if (shown.length <= ROW_SLOTS) return { win, seen, rows, extra: {} };
  if (win > 0) rows[seen[0]].more = more;
  if (win < most) rows[seen[seen.length - 1]].more = more;
  return { win, seen, rows, extra: { row0: win, window: { up: win > 0 ? more : "", down: win < most ? more : "" } } };
}
function rowsBuild(model, spec) {
  const Sg = spec.strings, state = model.st.lost ? Sg.state.lost : model.docked ? Sg.state.docked : Sg.state.away;
  const count = (model.sleeping ?? []).length;
  const ctx = { facts: realmFacts(model, spec), block: sleepBlock(model), companion: model.companion, count, state };
  const shown = rowsOf(model.settings), cur = shown.includes(model.ui?.f) ? model.ui.f : spec.focus.initial, lines = rowLines(model, spec, ctx);
  const { win, seen, rows, extra } = rowWindow(shown, cur, model.ui?.win, lines, Sg.copies.more);
  const targets = seen.map((id) => ({ id, group: id }));
  // ✓ on the rest row changes it; no frame notice (it names a pod, nothing of Settings)
  const word = model.ui?.ret?.word;   // the screen the cog opened Settings from: its name is the way back, in the wider slot
  const line = { ok: okWord(cur, model, Sg), subject: Sg.rows[cur].title, back: word || Sg.back, backWide: !!word, need: "" };
  const regions = { ...rows, ...extra, detail: rowDetail(cur, model, spec, ctx) };
  return { props: { state: "settings", regions, focus: { cur, targets } }, line, requests: [], nav: { cur, win } };
}

// What the host keeps of a built step: the ring and the list's window go back to the UI; a bring-back is a held ✓
// (the frame's hold ring) while the Companion is docked.
export function keepSettings(ui, body, isDocked, spec) {
  if (!body.nav) return null;
  ui.f = body.nav.cur;
  if (body.nav.row0 != null) ui.row0 = body.nav.row0;
  if (body.nav.win != null) ui.win = body.nav.win;
  // after a refusal the frame stops sending the hold for one build: a full ring stays full until it does (anim/hold.c)
  if (ui.rearm > 0) { ui.rearm--; return null; }
  return body.hold && (isDocked || body.holdLifted) ? { ms: 0, cx: spec.regions.wide.holdCx } : null;
}
