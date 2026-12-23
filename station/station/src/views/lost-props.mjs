// Your Companion is lost (settings.json strings.lost): who is with the Companion, as the names the words use, and the step where a held ✓ tells the Station it is lost.
// Pure. The hold is the frame's, also while the Companion is lifted: that is when it is lost.
//   m: { st, sv, copies (entries of copies.mjs listCopies, newest first), ui, now }
import * as S from "../state.mjs";
import { fill } from "./words.mjs";

// One name; two joined by "and"; three or more: the first two and the rest counted.
export function namesOf(names, more) {
  if (names.length <= 2) return names.join(" and ");
  return fill(more, { names: names.slice(0, 2).join(", "), n: names.length - 2 });
}
const carriedNames = (m) => S.carriedIds(m.st, m.sv).map((id) => S.mibiById(m.st, id)?.name).filter(Boolean);

// The line under Your Companion: who is with it.
export function withLine(m, words) {
  const names = carriedNames(m);
  return names.length ? fill(words.with, { names: namesOf(names, words.more), n: names.length }) : words.withNone;
}

const pad2 = (num) => String(num).padStart(2, "0");
const sameDay = (one, two) => new Date(one).toDateString() === new Date(two).toDateString();
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// The last dock as words: "today at 04:28", or "on 21 Dec at 04:28".
function dockWhen(at, now, words) {
  const date = new Date(at), time = pad2(date.getHours()) + ":" + pad2(date.getMinutes());
  return sameDay(at, now) ? fill(words.whenToday, { time }) : fill(words.whenDay, { day: date.getDate() + " " + MONTHS[date.getMonth()], time });
}

export function lostBuild(m, spec) {
  const words = spec.strings.lost, names = carriedNames(m), now = m.now ?? Date.now();
  const dock = (m.copies ?? []).find((one) => one.kind === "dock");
  const blocks = [];
  if (names.length) blocks.push({ kind: "para", text: fill(words.home[names.length === 1 ? "one" : "many"], { names: namesOf(names, spec.strings.detail.companion.more) }) });
  else if (m.st.mibis.some((mibi) => !mibi.released)) blocks.push({ kind: "para", text: words.home.none });
  if (dock) blocks.push({ kind: "para", text: fill(words.safe, { when: dockWhen(dock.at, now, words) }) });
  blocks.push({ kind: "para", text: words.walk }, { kind: "para", text: words.turns });
  const detail = { key: "bring", title: words.title, blocks, foot: words.foot };
  return {
    props: { state: "settings", wide: true, regions: { detail }, focus: { cur: "bring", targets: [{ id: "bring", group: "bring" }] } },
    line: { ok: words.ok, subject: words.title, back: words.back, need: "" },
    requests: [], top: words.title, nav: { cur: "bring" }, hold: true, holdLifted: true,
  };
}
