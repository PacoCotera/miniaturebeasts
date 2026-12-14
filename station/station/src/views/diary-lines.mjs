// Her diary's lines (land-diary-1): the words of each entry kept on the mibi (state.mjs diaryNote), made when shown, the way the accepted
// picture 4 words them. Her first line is always made from her own record, so a mibi from before has it too; the entries after it are
// the ones written since. Pure: the strings are spec strings.nursery.land.diary (ui/specs/station/pods.json).
import * as S from "../state.mjs";
import { HOME_PATCHES } from "../land.mjs";
import { chapterOf } from "../genome.mjs";
import { fill } from "./words.mjs";
import { yoursLine } from "../age-words.mjs";
import { gaveOf } from "../cassette-shelf.mjs";
import { cassetteLine } from "./hatchcard-props.mjs";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const nameOf = (st, id, was) => S.mibiById(st, id)?.name ?? was;
const nth = (diary, count) => diary.nth[count - 1] ?? fill(diary.nthMore, { count });

// The date of a line, short, in the unit her clock really has: the day and month this year, the month and year before ("14 Oct",
// "Oct 2025"); a save with no clock for it counts the turn.
const dateOf = (diary, at, turn, now) => (at > 0 ? yoursLine({ since: at }, now).date : fill(diary.turn, { number: (turn | 0) + 1 }));
// The same day as month and year, for the foot ("Sep 2025"); the turn when there is no clock.
function monthOf(diary, at, turn) {
  if (!(at > 0)) return fill(diary.turn, { number: (turn | 0) + 1 });
  const day = new Date(at);
  return MONTHS[day.getMonth()] + " " + day.getFullYear();
}

// Where she came from, from her own record: a pod of two of yours, or a pod found out there (the place when it is known).
function originOf(diary, mibi) {
  const of = mibi.from?.of;
  if (mibi.from?.how === "cross" && Array.isArray(of) && of.length === 2) return fill(diary.bred, { one: of[0], other: of[1] });
  const place = S.PLACE_WORD[mibi.from?.g];
  return place ? fill(diary.foundIn, { place }) : diary.found;
}

// The words of each kind of entry, from { st, mibi, entry, diary (the strings), words ({ watchHabits, hatch }), count (the young so
// far, this one included) }: the line, or "" when it cannot be worded now.
const WORDS = {
  hatched: ({ st, entry, diary }) => {
    if (!entry.land) return fill(diary.hatchedIn, { room: S.roomName(st, entry.room) });
    return entry.landName ? fill(diary.hatchedLandNamed, { land: entry.landName }) : diary.hatchedLand;
  },
  named: ({ entry, mibi, diary }) => fill(entry.again ? diary.renamed : diary.named, { Name: S.cap(entry.name ?? mibi.name) }),
  young: ({ st, entry, diary, count }) => {
    const partner = nameOf(st, entry.partner, entry.partnerName), name = S.cap(nameOf(st, entry.young, entry.youngName));
    return fill(partner ? diary.young : diary.youngAlone, { nth: nth(diary, count), Name: name, Partner: S.cap(partner) });
  },
  // old lines keep their words: the name is the one the land had when she was tucked away
  tucked: ({ entry, diary }) => (entry.landName ? fill(diary.tuckedNamed, { land: entry.landName }) : diary.tucked),
  back: ({ st, entry, diary }) => fill(diary.back, { room: S.roomName(st, entry.room) }),
  habit: ({ entry, diary, words }) => fill(diary.habit, { habit: words.watchHabits?.[entry.habit] ?? entry.habit }),
  filled: ({ mibi, entry, diary }) => {
    const frame = S.frameFor(mibi), chapter = frame && chapterOf(frame, entry.chapter);
    return chapter ? fill(diary.filled, { chapter: chapter.name }) : "";
  },
  // where she really is: a landmark, else a home ground by its own name (the entry keeps `mark`, `home`); an entry written before keeps
  // its words (grass on a home ground said "the grass" from PR 1089; older ones, the ground's)
  spot: ({ entry, diary }) => ((entry.mark ? diary.spotMark[entry.mark] : entry.home ? diary.spotHome[entry.patch]
    : entry.ground === "g" && HOME_PATCHES.includes(entry.patch) ? diary.spotGrass : diary.spot[entry.ground]) ?? ""),
  // an elder through the young who made the seventh generation
  elder: ({ st, entry, diary }) => fill(diary.elder, { Name: S.cap(nameOf(st, entry.through, entry.throughName)) }),
  ranges: ({ st, entry, diary }) => fill(diary.ranges, { Name: S.cap(nameOf(st, entry.with, entry.withName)) }),
  cassette: ({ mibi, words }) => (words.hatch?.cassette && gaveOf(mibi) ? cassetteLine(words.hatch, mibi) : ""),
};

// The diary's own line for a chapter that filled (the close view says it in her line's place: land-doings-2).
export const filledLine = (mibi, chapterId, diary) => WORDS.filled({ mibi, entry: { chapter: chapterId }, diary });

// Her diary as rows { date, month, text }, oldest first: her origin, then each entry in the order it was written (the cassette's line
// follows her hatching: it was grown into her then). `words`: { watchHabits (habitat.json strings), hatch (hatchcard.json strings) }.
export function diaryRows(st, mibi, diary, words, now = Date.now()) {
  const entries = [...(mibi.diary ?? [])], cassette = entries.findIndex((entry) => entry.kind === "cassette");
  const hatched = entries.findIndex((entry) => entry.kind === "hatched");
  if (cassette >= 0 && hatched >= 0 && cassette < hatched) entries.splice(hatched, 0, ...entries.splice(cassette, 1));
  const first = mibi.since;
  const rows = [{ date: dateOf(diary, first, mibi.born, now), month: monthOf(diary, first, mibi.born), text: originOf(diary, mibi) }];
  let count = 0;
  for (const entry of entries) {
    if (entry.kind === "young") count++;
    const text = WORDS[entry.kind]?.({ st, mibi, entry, diary, words, count }) ?? "";
    if (text) rows.push({ date: dateOf(diary, entry.at, entry.turn, now), month: monthOf(diary, entry.at, entry.turn), text });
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
// Returns { rows: [{ date, lines, down }], more }.
export function diaryWindow(rows, measure, list, first, height) {
  const shown = [];
  let y = 0, more = false;
  for (let at = first; at < rows.length; at++) {
    const lines = wrap(measure, rows[at].text, list.textW), fit = Math.floor((height - y) / list.lineH);
    if (fit < 1) { more = true; break; }
    shown.push({ date: rows[at].date, lines: lines.slice(0, fit), down: y });
    if (lines.length > fit) { more = true; break; }
    y += lines.length * list.lineH + list.gap;
  }
  return { rows: shown, more };
}

// How far the list can be dragged: the last first row that still fills the panel (the list cannot be dragged past it).
export function diaryMaxFirst(rows, measure, list, height) {
  const sized = rows.map((row) => wrap(measure, row.text, list.textW).length * list.lineH + list.gap);
  let used = 0, first = sized.length;
  while (first > 0 && used + sized[first - 1] - list.gap <= height) { used += sized[first - 1]; first--; }
  return Math.max(0, first);
}
