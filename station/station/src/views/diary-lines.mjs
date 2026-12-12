// Her diary's lines (land-diary-1): the words of each entry kept on the mibi (state.mjs diaryNote), made when shown, the way walk.md
// picture 4 words them. Her first line is always made from her own record, so a mibi from before has it too; the entries after it are
// the ones written since. Pure: the strings are spec strings.nursery.land.diary (ui/specs/station/pods.json).
import * as S from "../state.mjs";
import { frameFor } from "../state.mjs";
import { chapterOf } from "../genome.mjs";
import { fill } from "./words.mjs";
import { yoursLine } from "../age-words.mjs";
import { gaveOf } from "../cassette-shelf.mjs";
import { cassetteLine } from "./hatchcard-props.mjs";

const nameOf = (st, id, was) => S.mibiById(st, id)?.name ?? was;
const nth = (D, n) => D.nth[n - 1] ?? fill(D.nthMore, { n });

// The date of a line, short, in the unit her clock really has: the day and month this year, the month and year before ("14 Oct", "Oct 2025");
// a save with no clock for it counts the turn.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function dateOf(D, at, turn, now) {
  return at > 0 ? yoursLine({ since: at }, now).date : fill(D.turn, { n: (turn | 0) + 1 });
}
// The same day as month and year, for the foot ("Sep 2025"); the turn when there is no clock.
const monthOf = (D, at, turn) => (at > 0 ? MONTHS[new Date(at).getMonth()] + " " + new Date(at).getFullYear() : fill(D.turn, { n: (turn | 0) + 1 }));

// Where she came from, from her own record: a pod of two of yours, or a pod found out there (the place when it is known).
function originOf(D, m) {
  const of = m.from?.of;
  if (m.from?.how === "cross" && Array.isArray(of) && of.length === 2) return fill(D.bred, { a: of[0], b: of[1] });
  const place = S.PLACE_WORD[m.from?.g];
  return place ? fill(D.foundIn, { place }) : D.found;
}

// One entry as a line of words, or "" when it cannot be worded now.
function lineOf(st, m, e, D, words, count) {
  switch (e.k) {
    case "hatched": return e.land ? D.hatchedLand : fill(D.hatchedIn, { room: S.roomName(st, e.room) });
    case "named": return fill(e.again ? D.renamed : D.named, { Name: S.cap(e.n ?? m.name) });
    case "young": {
      const partner = nameOf(st, e.w, e.wn), name = S.cap(nameOf(st, e.y, e.yn));
      return fill(partner ? D.young : D.youngAlone, { nth: nth(D, count), Name: name, Partner: S.cap(partner) });
    }
    case "tucked": return D.tucked;
    case "back": return fill(D.back, { room: S.roomName(st, e.room) });
    case "habit": return fill(D.habit, { habit: words.watchHabits?.[e.h] ?? e.h });
    case "filled": { const fr = frameFor(m), ch = fr && chapterOf(fr, e.c); return ch ? fill(D.filled, { chapter: ch.name }) : ""; }
    case "cassette": return words.hatch?.cassette && gaveOf(m) ? cassetteLine(words.hatch, m) : "";
    default: return "";
  }
}

// Her diary as rows { date, text }, oldest first: her origin, then each entry in the order it was written (the cassette's line follows
// her hatching: it was grown into her then). `words`: { watchHabits (habitat.json strings), hatch (hatchcard.json strings) }.
export function diaryRows(st, m, D, words, now = Date.now()) {
  const entries = [...(m.diary ?? [])], at = entries.findIndex((e) => e.k === "cassette"), hatched = entries.findIndex((e) => e.k === "hatched");
  if (at >= 0 && hatched >= 0 && at < hatched) entries.splice(hatched, 0, ...entries.splice(at, 1));
  const first = { date: dateOf(D, m.since, m.born, now), month: monthOf(D, m.since, m.born), text: originOf(D, m) }, rows = [first];
  let young = 0;
  for (const e of entries) {
    const text = lineOf(st, m, e, D, words, e.k === "young" ? ++young : 0);
    if (text) rows.push({ date: dateOf(D, e.at, e.t, now), month: monthOf(D, e.at, e.t), text });
  }
  return rows;
}

// A line of words cut into lines no wider than `room` by `measure` (text => px), at spaces; a word wider than the room stands alone.
export function wrap(measure, text, room) {
  const out = [];
  let line = "";
  for (const word of String(text).split(" ")) {
    const next = line ? line + " " + word : word;
    if (line && measure(next) > room) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  return out;
}

// The list as it stands in the panel: each row's lines wrapped, then rows from `first` on, each at its y (px from the list's top), while
// they fit in `height` px; the row the bottom edge cuts keeps the lines that fit and the list says `more` follow.
// Returns { rows: [{ date, lines, y }], more, first }.
export function diaryWindow(rows, measure, tag, first, height) {
  const shown = []; let y = 0, more = false;
  for (let at = first; at < rows.length; at++) {
    const lines = wrap(measure, rows[at].text, tag.textW), fit = Math.floor((height - y) / tag.lineH);
    if (fit < 1) { more = true; break; }
    shown.push({ date: rows[at].date, lines: lines.slice(0, fit), y });
    if (lines.length > fit) { more = true; break; }
    y += lines.length * tag.lineH + tag.gap;
  }
  return { rows: shown, more, first };
}

// How far the list can be dragged: the last first row that still fills the panel (the list cannot be dragged past it).
export function diaryMaxFirst(rows, measure, tag, height) {
  const sized = rows.map((row) => wrap(measure, row.text, tag.textW).length * tag.lineH + tag.gap);
  let used = 0, first = sized.length;
  while (first > 0 && used + sized[first - 1] - tag.gap <= height) { used += sized[first - 1]; first--; }
  return Math.max(0, first);
}
