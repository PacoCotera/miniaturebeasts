// Her diary as the panel beside her in the close view (the accepted picture of her diary): the panel's plates, its head with how long
// she has been with you, the rows from the top of the list (ui.diary.first), the last row in view dimmer when more follow, and the
// foot's words. The rows come from views/diary-lines.mjs; the layout is the spec's regions.page.land.close.diary.
import * as S from "../state.mjs";
import { fill } from "./words.mjs";
import { yoursLine } from "../age-words.mjs";
import { measureRole } from "../../../ui/specs/measure.mjs";
import { diaryRows, diaryWindow, diaryMaxFirst } from "./diary-lines.mjs";
import { wordsAt } from "./land-words.mjs";

// One line of words at the left of its box.
const saying = (text, left, across, base, role) => ({ ...wordsAt(text, left, across, base, role), align: "l" });

// The width of words in a role, in px: the face's own metrics when the host has them, else seven px a letter.
const measureFor = (model, role) => (model.metrics && model.frameSpec ? measureRole(model.metrics, model.frameSpec, role) : (text) => text.length * 7);

// The panel's plates, drawn over the right part of the stage: the panel, its edge and the rule under the head.
const platesOf = ({ panel, rule }) => [
  { rect: panel.rect, colour: panel.colour, alpha: panel.alpha },
  { rect: [panel.edge.x, panel.rect[1], 1, panel.rect[3]], colour: panel.edge.colour, alpha: 255 },
  { rect: [rule.x, rule.y, rule.w, 1], colour: rule.colour, alpha: 255 },
];

// The foot's middle: the month and year of her first line to the last, or the one when they are the same.
function spanOf(diary, rows) {
  const from = rows[0].month, to = rows.at(-1).month;
  return from === to ? from : fill(diary.foot, { from, to });
}


// Where one row's words stand: the date in the left column, each line of the text in the right.
function rowTexts(list, row, dim) {
  const role = dim ? list.fadeRole : list.role, top = list.top + row.down + list.base;
  const out = [saying(row.date, list.dateX, list.dateW, top, dim ? list.fadeRole : list.dateRole)];
  row.lines.forEach((line, at) => out.push(saying(line, list.textX, list.textW, top + at * list.lineH, role)));
  return out;
}

// Her diary: { panel (the picture's plates), max (the last first row that still fills the panel), line (the foot's ✓ and middle) }; the
// words go to `texts`. `Sg` is the land's strings.
export function diaryPanel(model, zone, Sg, mibi, texts) {
  const diary = Sg.diary, tag = zone.close.diary, list = tag.list, now = model.now ?? Date.now(), since = yoursLine(mibi, now);
  const rows = diaryRows(model.st, mibi, diary, model.diaryWords ?? {}, now), measure = measureFor(model, list.role);
  const room = list.bottom - list.top, max = diaryMaxFirst(rows, measure, list, room);
  const view = diaryWindow(rows, measure, list, Math.min(model.ui.diary.first | 0, max), room);
  const head = (text, at) => texts.push(saying(text, at.x, tag.rule.w, at.baseline, at.role));
  head(fill(diary.head, { Name: S.cap(mibi.name) }), tag.head);
  if (since) head(fill(diary.with, { span: since.span ?? Sg.today }), tag.with);
  view.rows.forEach((row, at) => texts.push(...rowTexts(list, row, view.more && at === view.rows.length - 1)));
  return { panel: platesOf(tag), max, line: { ok: diary.close, subject: spanOf(diary, rows), need: "" } };
}
