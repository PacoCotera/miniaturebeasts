// Your Companion is lost (settings.json strings.lost): who is with it, and the step where a held ✓ tells the Station.
// Pure. The hold is the frame's, also while lifted: that is when it is lost.
//   model: { st, sv, copies (entries of copies.mjs listCopies, newest first), ui, now }
import * as S from "../state.mjs";
import { fill, counted } from "./words.mjs";

// One name; two joined by "and"; three or more: the first two and the rest counted.
export function namesOf(names, more) {
  if (names.length <= 2) return names.join(" and ");
  return fill(more, { ...counted(names.length - 2), names: names.slice(0, 2).join(", ") });
}
const carriedNames = (model) => S.carriedIds(model.st, model.sv).map((id) => S.mibiById(model.st, id)?.name).filter(Boolean);

// The line under Your Companion: who is with it.
export function withLine(model, words) {
  const names = carriedNames(model);
  return names.length ? fill(words.with, { ...counted(names.length), names: namesOf(names, words.more) }) : words.withNone;
}

// Who comes home: "Tita comes home now, to her own place.", several, "Your mibis are all home already.", or nothing when there
// are no mibis at all in this realm.
export function homeBlock(model, spec) {
  const words = spec.strings.lost, names = carriedNames(model), which = names.length === 1 ? "one" : "many";
  if (names.length) return { kind: "para", text: fill(words.home[which], { names: namesOf(names, spec.strings.detail.companion.more) }) };
  return model.st.mibis.some((mibi) => !mibi.released) ? { kind: "para", text: words.home.none } : null;
}

const pad2 = (num) => String(num).padStart(2, "0");
const sameDay = (one, two) => new Date(one).toDateString() === new Date(two).toDateString();
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// The last dock as words: "today at 04:28", or "on 21 Dec at 04:28".
export function dockWhen(at, now, words) {
  const date = new Date(at), time = pad2(date.getHours()) + ":" + pad2(date.getMinutes());
  const day = date.getDate() + " " + MONTHS[date.getMonth()];
  return sameDay(at, now) ? fill(words.whenToday, { time }) : fill(words.whenDay, { day, time });
}

export function lostBuild(model, spec) {
  const words = spec.strings.lost, now = model.now ?? Date.now();
  const dock = (model.copies ?? []).find((one) => one.kind === "dock");
  const blocks = [homeBlock(model, spec)].filter(Boolean);
  if (dock) blocks.push({ kind: "para", text: fill(words.safe, { when: dockWhen(dock.at, now, words) }) });
  blocks.push({ kind: "para", text: words.walk }, { kind: "para", text: words.turns });
  const detail = { key: "bring", title: words.title, blocks, foot: words.foot };
  return {
    props: { state: "settings", wide: true, regions: { detail }, focus: { cur: "bring", targets: [{ id: "bring", group: "bring" }] } },
    line: { ok: words.ok, subject: words.title, back: words.back, need: "" },
    requests: [], top: spec.strings.title, nav: { cur: "bring" }, hold: true, holdLifted: true,
  };
}
