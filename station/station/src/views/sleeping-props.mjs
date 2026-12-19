// Sleeping realms (settings.json strings.sleeping): the props of its two steps on the Settings screen, the list of the realms
// asleep beside the focused
// one's facts, and one realm's wake across the stage. Pure: the entries are sleeping.mjs listSleeping's.
//   m: { sleeping (entries, newest first), ui (UI.settings: { f, row0, pick }), docked, now }
//   here: the realm now as words ({ turn, regions, mibis, pods }); dayWords(ms): "2 Nov 2026" (the Settings row's short form).
// A slot is the Settings row's own shape: the title line carries the day the realm began, the line under it the day it fell asleep.
import { fill, capLine } from "./words.mjs";

export const SLEEP_SLOTS = 6;   // the realms shown at once (settings.json regions.list.tall.slots)
const counted = (num) => Object.fromEntries([["n", num]]);   // the values a plural word reads (words.mjs fill)
const factsLine = (facts, spec) => {
  const units = spec.strings.units, count = (key, num) => fill(units[key], counted(num));
  return {
    turn: String(facts.turn), regions: count("regions", facts.regions), mibis: count("mibis", facts.mibis), pods: count("pods", facts.pods),
  };
};
// The title line is the day the realm began; a realm with no day to say (or a damaged one) says the day it fell asleep, or "Damaged".
const titleOf = (entry, words, dayWords) => {
  if (entry.damaged) return words.rowDamaged;
  return entry.began ? fill(words.row, { began: dayWords(entry.began) }) : fill(words.rowSub, { since: dayWords(entry.at) });
};
const rowOf = (entry, id, words, dayWords) => ({
  id, title: titleOf(entry, words, dayWords),
  sub: entry.damaged || entry.began ? fill(words.rowSub, { since: dayWords(entry.at) }) : "",
});

// The focused realm's detail: the day it fell asleep, its facts against now, or why it cannot be woken.
function detailOf(entry, cur, spec, here, dayWords) {
  const words = spec.strings.sleeping;
  const title = capLine(fill(words.as, { since: dayWords(entry.at) }));
  const detail = { key: cur, title, blocks: [], foot: entry.damaged ? "" : words.listFoot };
  if (entry.damaged) { detail.blocks.push({ kind: "notice", text: words.damaged[entry.damaged] }); return detail; }
  const values = { ...factsLine(entry.facts, spec), began: dayWords(entry.began) };
  for (const text of entry.began ? words.facts : words.factsNoDate) detail.blocks.push({ kind: "facts", text: fill(text, values) });
  detail.blocks.push({ kind: "para", text: fill(words.now, here) });
  return detail;
}

// The list step: up to SLEEP_SLOTS realms from ui.row0, the focused one's facts beside the realm now.
export function sleepingList(model, spec, here, dayWords) {
  const words = spec.strings.sleeping, list = model.sleeping ?? [];
  const row0 = Math.max(0, Math.min(model.ui?.row0 ?? 0, Math.max(0, list.length - SLEEP_SLOTS)));
  const shown = list.slice(row0, row0 + SLEEP_SLOTS), ids = shown.map((_, at) => "copy" + at);
  const cur = ids.includes(model.ui?.f) ? model.ui.f : ids[0];
  const entry = shown[ids.indexOf(cur)];
  const detail = detailOf(entry, cur, spec, here, dayWords);
  const rows = shown.map((one, at) => rowOf(one, ids[at], words, dayWords));
  const shownList = { rows, tall: true, up: row0 > 0 ? words.more : "", down: row0 + SLEEP_SLOTS < list.length ? words.more : "" };
  return {
    props: { state: "settings", regions: { list: shownList, detail }, focus: { cur, targets: ids.map((id) => ({ id, group: id })) } },
    line: { ok: entry.damaged ? null : words.listOk, subject: words.title, back: words.back, need: "" },
    requests: [], top: words.title, nav: { cur, row0 },
  };
}

// The wake step: what wakes against now, and the line on the realm that goes to sleep first. The hold is the frame's while the
// Companion is docked;
// a damaged realm has none.
export function sleepingBring(model, spec, here, dayWords) {
  const words = spec.strings.sleeping, bring = words.bring, entry = (model.sleeping ?? []).find((one) => one.id === model.ui?.pick);
  if (!entry || entry.damaged) return null;
  const detail = { key: "bring", title: bring.title, blocks: [
    { kind: "para", text: fill(bring.para, { day: dayWords(entry.saved) }) },
    { kind: "facts", text: fill(bring.then, factsLine(entry.facts, spec)) }, { kind: "facts", text: fill(bring.now, here) },
    { kind: "para", text: bring.kept },
  ], foot: model.docked ? bring.foot : bring.footAway };
  return {
    props: { state: "settings", wide: true, regions: { detail }, focus: { cur: "bring", targets: [{ id: "bring", group: "bring" }] } },
    line: { ok: bring.ok, subject: detail.title, back: bring.back, need: "" },
    requests: [], top: detail.title, nav: { cur: "bring" }, hold: true,
  };
}
