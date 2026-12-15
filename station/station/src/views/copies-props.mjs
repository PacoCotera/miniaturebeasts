// Copies of your realm (settings.json strings.copies): the words and the props of its three steps on the Settings screen:
// the row's line and detail, the list of copies beside the focused copy's facts, and one copy's bring-back across the stage.
// Pure: the entries are copies.mjs listCopies's.
//   m: { copies (entries, newest first), ui (UI.settings: { f, row0, pick }), now, docked }
//   here: the realm now as words ({ turn, regions, mibis, pods }).
import { fill, capLine } from "./words.mjs";

export const SLOTS = 10;   // the copies shown at once (settings.json regions.list.slots)
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad2 = (num) => String(num).padStart(2, "0");
const shortDay = (ms) => { const date = new Date(ms); return `${date.getDate()} ${MONTHS[date.getMonth()]}`; };
const clock = (ms) => { const date = new Date(ms); return pad2(date.getHours()) + ":" + pad2(date.getMinutes()); };
const sameDay = (one, two) => new Date(one).toDateString() === new Date(two).toDateString();
const mondayOf = (ms) => {
  const date = new Date(ms); date.setHours(12, 0, 0, 0); date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date.getTime();
};
const counted = (num, more = {}) => Object.fromEntries([["n", num], ...Object.entries(more)]);   // the values a plural word reads (words.mjs fill)
const STAMPED = new Set(["dock", "kept"]);

// The words of one copy: its line in the list, how it was, and the short name the bring-back's title uses.
export function copyWords(entry, now, words) {
  const when = entry.at, today = sameDay(when, now), time = clock(when), day = shortDay(when);
  const stamp = fill(today ? words.whenToday : words.whenDay, { day, time }), stamped = STAMPED.has(entry.kind);
  const dated = sameDay(when, now - 864e5) ? fill(words.yesterday, { day }) : day;
  const label = {
    dock: fill(words.dock, { when: stamp }), kept: fill(words.kept, { when: stamp }),
    week: fill(words.week, { day: shortDay(mondayOf(when)) }), day: dated,
  }[entry.kind];
  const how = stamped ? fill(today ? words.howToday : words.howDay, { day, time }) : fill(words.howOn, { day });
  return { label, how, short: stamped ? stamp : day, day };
}
const factsLine = (facts, spec) => {
  const units = spec.strings.units, count = (key, num) => fill(units[key], counted(num));
  return {
    turn: String(facts.turn), regions: count("regions", facts.regions), mibis: count("mibis", facts.mibis), pods: count("pods", facts.pods),
  };
};

// The row's line: the newest dock copy's time, else how many are kept.
export function copiesRow(model, spec) {
  const words = spec.strings.rows.copies, list = model.copies ?? [], dock = list.find((one) => one.kind === "dock");
  if (!list.length) return words.none;
  return dock ? fill(words.last, { time: clock(dock.at) }) : fill(words.count, counted(list.length));
}
// The row's detail: how they are kept, how many and the newest.
export function copiesDetail(model, spec, detail) {
  const words = spec.strings.detail.copies, list = model.copies ?? [];
  detail.title = words.title; detail.blocks.push({ kind: "para", text: words.para });
  if (!list.length) { detail.blocks.push({ kind: "facts", text: words.none }); return; }
  const newest = copyWords(list[0], model.now ?? Date.now(), spec.strings.copies);
  detail.blocks.push({ kind: "facts", text: fill(words.count, counted(list.length, { when: newest.short })) });
  detail.foot = words.foot;
}

// The list step: up to SLOTS copies from ui.row0, the focused one's facts beside the realm now.
export function copiesList(model, spec, here) {
  const words = spec.strings.copies, list = model.copies ?? [], now = model.now ?? Date.now();
  const row0 = Math.max(0, Math.min(model.ui?.row0 ?? 0, Math.max(0, list.length - SLOTS)));
  const shown = list.slice(row0, row0 + SLOTS), ids = shown.map((_, at) => "copy" + at);
  const cur = ids.includes(model.ui?.f) ? model.ui.f : ids[0];
  const entry = shown[ids.indexOf(cur)], how = copyWords(entry, now, words).how;
  const detail = { key: cur, title: capLine(fill(words.as, { how })), blocks: [], foot: words.listFoot };
  for (const text of words.facts) detail.blocks.push({ kind: "facts", text: fill(text, factsLine(entry.facts, spec)) });
  detail.blocks.push({ kind: "para", text: fill(words.now, here) });
  const rows = shown.map((one, at) => ({ id: ids[at], title: copyWords(one, now, words).label }));
  const shownList = { rows, up: row0 > 0 ? words.more : "", down: row0 + SLOTS < list.length ? words.more : "" };
  const targets = ids.map((id) => ({ id, group: id }));
  return {
    props: { state: "settings", regions: { list: shownList, detail }, focus: { cur, targets } },
    line: { ok: words.listOk, subject: words.title, back: words.back, need: "" }, requests: [], top: words.title, nav: { cur, row0 },
  };
}

// The bring-back step: what comes back against now, and the lines on the copy kept first.
// The hold is the frame's while the Companion is docked.
export function copiesBring(model, spec, here) {
  const words = spec.strings.copies, bring = words.bring, entry = (model.copies ?? []).find((one) => one.id === model.ui?.pick);
  if (!entry) return null;
  const spoken = copyWords(entry, model.now ?? Date.now(), words), then = factsLine(entry.facts, spec);
  const detail = { key: "bring", title: fill(bring.title, { short: spoken.short }), blocks: [
    { kind: "para", text: fill(bring.para, { how: spoken.how }) },
    { kind: "facts", text: fill(bring.then, then) }, { kind: "facts", text: fill(bring.now, here) },
    { kind: "para", text: bring.kept }, { kind: "para", text: bring.where },
  ], foot: model.docked ? bring.foot : bring.footAway };
  const targets = [{ id: "bring", group: "bring" }];
  return {
    props: { state: "settings", wide: true, regions: { detail }, focus: { cur: "bring", targets } },
    line: { ok: bring.ok, subject: detail.title, back: bring.back, need: "" },
    requests: [], top: detail.title, nav: { cur: "bring" }, hold: true,
  };
}
