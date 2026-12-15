// The Settings props (settings.json): pure selectors from the state, the Companion's facts and the focus to the props of the face's Settings words (screens/settings.c). Props name *what*, never *where*: the words
// of each row and of the detail the focused row shows, a dim flag and the focus targets by id; no rectangle, no measure, no layout rule. The output is plain JSON: { props (state, regions, focus), line (the bottom line, for the frame), requests (none) }.
//   m: { st, sv, settings, docked, companion: { name, since, keyed } | null, ui (UI.settings: { f, mode, row0, pick }), copies (the entries of copies.mjs listCopies, newest first), now }
//   Three steps share the screen (ui.mode): the rows (the default), the list of the realm's copies beside the focused copy's facts, and one copy's bring-back across the stage.
//   keyed: the Station trusts a key for the docked Companion (companions.mjs trustedPub). The checks that need the Caddy (its identity, the room for the copy) are the first plate's, not these.
import * as S from "../state.mjs";
import { fill, capLine } from "./words.mjs";

// The key of the Station's index of the sleeping realms it keeps a copy of (sleep.mjs INDEX_KEY, held equal by the test; nothing here imports the sequence).
export const SLEEP_INDEX_KEY = "mbrw-sleep-index";
export const TARGETS = ["realm", "copies", "companion", "sleeping", "rest", "sleep"];
export const SLOTS = 10;   // the copies shown at once (settings.json regions.list.slots)
// The rows shown: the unfinished realm sleep's two (Sleeping realms, Put this realm to sleep) only while the setting realmSleep is on.
const SLEEPING = ["sleeping", "sleep"];
export const rowsOf = (settings) => (settings?.realmSleep ? TARGETS : TARGETS.filter((id) => !SLEEPING.includes(id)));
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortDay = (ms) => { const d = new Date(ms); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const clock = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const mondayOf = (ms) => { const d = new Date(ms); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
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


// ---- Copies of your realm ----
// The words of one copy (an entry of copies.mjs listCopies): its line in the list, how it was, and the short name the bring-back's title uses.
export function copyWords(e, now, C) {
  const t = e.at, today = sameDay(t, now), time = clock(t), day = shortDay(t);
  const when = today ? fill(C.whenToday, { time }) : fill(C.whenDay, { day, time });
  const yesterday = sameDay(t, now - 864e5);
  const label = e.kind === "dock" ? fill(C.dock, { when }) : e.kind === "kept" ? fill(C.kept, { when })
    : e.kind === "week" ? fill(C.week, { day: shortDay(mondayOf(t)) }) : yesterday ? fill(C.yesterday, { day }) : day;
  const stamped = e.kind === "dock" || e.kind === "kept";
  const how = stamped ? fill(today ? C.howToday : C.howDay, { day, time }) : fill(C.howOn, { day });
  return { label, how, short: stamped ? when : day, day, time };
}
const factsLine = (f, spec) => { const U = spec.strings.units, n = (k, v) => fill(U[k], { n: v }); return { turn: String(f.turn), regions: n("regions", f.regions), mibis: n("mibis", f.mibis), pods: n("pods", f.pods) }; };
// Settings' own words for the copies row: the newest dock copy for the row's line, the count and the newest for its detail.
function copiesRow(m, spec) {
  const R = spec.strings.rows.copies, list = m.copies ?? [], dock = list.find((e) => e.kind === "dock");
  if (!list.length) return R.none;
  return dock ? fill(R.last, { time: clock(dock.at) }) : fill(R.count, { n: list.length });
}
function copiesDetail(m, spec, detail) {
  const D = spec.strings.detail.copies, list = m.copies ?? [], now = m.now ?? Date.now();
  detail.title = D.title; detail.blocks.push({ kind: "para", text: D.para });
  if (!list.length) { detail.blocks.push({ kind: "facts", text: D.none }); return; }
  const newest = list[0], w = copyWords(newest, now, spec.strings.copies);
  detail.blocks.push({ kind: "facts", text: fill(D.count, { n: list.length, when: newest.kind === "dock" || newest.kind === "kept" ? w.short : w.day }) }); detail.foot = D.foot;
}
// The list step: up to SLOTS copies from ui.row0, the focused one's facts beside the realm now.
function copiesList(m, spec) {
  const C = spec.strings.copies, list = m.copies ?? [], now = m.now ?? Date.now(), row0 = Math.max(0, Math.min(m.ui?.row0 ?? 0, Math.max(0, list.length - SLOTS)));
  const shown = list.slice(row0, row0 + SLOTS), ids = shown.map((_, i) => "copy" + i), cur = ids.includes(m.ui?.f) ? m.ui.f : ids[0];
  const e = shown[ids.indexOf(cur)], w = copyWords(e, now, C), f = factsLine(e.facts, spec);
  const rf = realmFacts(m, spec);
  const detail = { key: cur, title: capLine(fill(C.as, { how: w.how })), blocks: [], foot: C.listFoot };
  for (const t of C.facts) detail.blocks.push({ kind: "facts", text: fill(t, f) });
  detail.blocks.push({ kind: "para", text: fill(C.now, { turn: rf.turn, regions: rf.regions, mibis: rf.mibis, pods: rf.pods }) });
  const label = (x) => copyWords(x, now, C).label;
  return {
    props: { state: "settings", regions: { list: { rows: shown.map((x, i) => ({ id: ids[i], title: label(x) })), up: row0 > 0 ? C.more : "", down: row0 + SLOTS < list.length ? C.more : "" }, detail }, focus: { cur, targets: ids.map((id) => ({ id, group: id })) } },
    line: { ok: C.listOk, subject: C.title, back: C.back, need: "" }, requests: [], top: C.title, nav: { row0, cur, shown: shown.length, id: e.id },
  };
}
// The bring-back step: what comes back against now, and the two lines on the copy kept first. The hold is the frame's (host: holdNow) while the Companion is docked.
function copiesBring(m, spec) {
  const C = spec.strings.copies, B = C.bring, now = m.now ?? Date.now(), e = (m.copies ?? []).find((x) => x.id === m.ui?.pick);
  if (!e) return null;
  const w = copyWords(e, now, C), then = factsLine(e.facts, spec), rf = realmFacts(m, spec);
  const detail = { key: "bring", title: fill(B.title, { short: w.short }), blocks: [
    { kind: "para", text: fill(B.para, { how: w.how }) },
    { kind: "facts", text: fill(B.then, then) },
    { kind: "facts", text: fill(B.now, rf) },
    { kind: "para", text: B.kept },
    { kind: "para", text: B.where },
  ], foot: m.docked ? B.foot : B.footAway };
  return {
    props: { state: "settings", wide: true, regions: { detail }, focus: { cur: "bring", targets: [{ id: "bring", group: "bring" }] } },
    line: { ok: B.ok, subject: detail.title, back: B.back, need: "" }, requests: [], top: detail.title, nav: { id: e.id },
  };
}

export function settingsBuild(m, spec) {
  const mode = m.ui?.mode;
  if (mode === "list" && (m.copies ?? []).length) return copiesList(m, spec);
  if (mode === "bring") { const b = copiesBring(m, spec); if (b) return b; }
  return rowsBuild(m, spec);
}
function rowsBuild(m, spec) {
  const Sg = spec.strings, R = Sg.rows, D = Sg.detail, f = realmFacts(m, spec), block = sleepBlock(m), c = m.companion, count = m.sleeping ?? 0, onLand = m.settings?.restOn === "land";
  const state = m.docked ? Sg.state.docked : Sg.state.away;
  const shown = rowsOf(m.settings), cur = shown.includes(m.ui?.f) ? m.ui.f : spec.focus.initial;
  const all = {
    realm: { sub: f.began ? fill(R.realm.sub, { began: f.began }) : R.realm.subNoDate },
    copies: { sub: copiesRow(m, spec) },
    companion: { sub: c ? fill(R.companion.sub, { name: c.name, state }) : R.companion.subNone },
    sleeping: { sub: count ? fill(R.sleeping.count, { n: count }) : R.sleeping.none },
    rest: { sub: R.rest[onLand ? "land" : "room"] },
    sleep: { sub: block ? Sg.reasons[block] : R.sleep.sub, dim: !!block },
  };
  const rows = Object.fromEntries(shown.map((id) => [id, all[id]]));
  const detail = { key: cur, title: "", blocks: [], foot: "" };
  if (cur === "realm") { detail.title = D.realm.title; detail.blocks.push({ kind: "facts", text: capLine(fill(f.began ? D.realm.facts : D.realm.factsNoDate, f)) }); if (m.settings?.playtest && D.realm.playtest) detail.blocks.push({ kind: "notice", text: D.realm.playtest }); }   // the playtest preset is on (?playtest): said here and nowhere else
  else if (cur === "companion") {
    detail.title = D.companion.title;
    detail.blocks.push({ kind: "facts", text: c ? capLine(fill(D.companion.facts, { name: c.name, state, since: dayWords(c.since) || D.companion.sinceNone })) : D.companion.factsNone });
  } else if (cur === "copies") copiesDetail(m, spec, detail);
  else if (cur === "sleeping") { detail.title = D.sleeping.title; detail.blocks.push({ kind: "facts", text: count ? fill(D.sleeping.count, { n: count }) : D.sleeping.none }); }
  else if (cur === "rest") Object.assign(detail, restDetail(m, D.rest));
  else sleepDetail(detail, Sg, f, block);
  const targets = shown.map((id) => ({ id, group: id }));
  // ✓ on the rest row changes it; no frame notice (it names a pod, nothing of Settings)
  const line = { ok: cur === "rest" ? Sg.change : cur === "copies" && (m.copies ?? []).length ? D.copies.see : null, subject: R[cur].title, back: Sg.back, need: "" };
  return { props: { state: "settings", regions: { ...rows, detail }, focus: { cur, targets } }, line, requests: [] };
}
