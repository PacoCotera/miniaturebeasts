// What her page shows for the older page's acts (ui-older-page-out-2): the two buttons' words, her care moment's props and the foot line by where the ring stands. Words and rules are the older page's (habitat.json, sitting.json, care.json).
import * as C from "../care.mjs";
import * as S from "../state.mjs";
import { fill } from "./words.mjs";
import { mibiReq, figureOf } from "./home-props.mjs";
import { modulesOf } from "./habitat-props.mjs";
import { statusWords } from "./goal-words.mjs";
import { slot as slotOf } from "./requests.mjs";
import HABITAT from "../../../ui/specs/station/habitat.json" with { type: "json" };
import SITTING from "../../../ui/specs/station/sitting.json" with { type: "json" };

// The care moment on her page: her care pose where her picture stands, the ring over her head, the care words where the chapters stand.
export function careProps(m, mibi, kind, Cr, req) {
  const words = C.wordsOf(mibi), step = C.stepOf(m.care.fill), kept = m.care.done ? C.pageSample(mibi) : null, size = Cr.figure.rect.slice(2), figure = figureOf(m.st, mibi, size, m.settings, "habitat", kind.pose);
  return { on: true, title: words.title, stay: words.stay, letGo: words.letGo, up: kept ? kept.line : words.up, glyph: kept ? kept.glyph : "", ring: kept ? "" : C.SPEC.ring.fill[step], ringDx: C.ringDx(mibi, "close"),
    picture: mibiReq(req, m.st, mibi, size, m.settings, m.light, "habitat", kind.pose), ...(figure ? { figure } : {}) };
}
// Greet's heart over the still (events.moment.heart): the picture's id.
export const heartOf = (req) => slotOf(req, "the Greet heart (events.moment.heart.asset): the art desk's fx-greet-heart-16x16")(HABITAT.events.moment.heart.asset, [16, 16]);
// ✓ on Portrait: the sitting held (and why), her crate's door, the first look, or the plain word. While the minute of
// watching her runs the held "no pose seen yet" gives its place to the countdown (the minute counts wherever the ring is).
function portraitLine(m, mibi, Sg, named, watching) {
  const Sh = HABITAT.strings;
  const mods = modulesOf(m, mibi, Sh, SITTING), held = mods.rows.portrait;
  const line = held ? { ok: Sg.footPortray, dim: true, subject: held.subject === Sh.noPose && watching ? watching : held.subject }
    : mods.open ? { ok: Sh.seePortrait, subject: fill(Sh.portraitCameLine, named) }
    : mods.look ? { ok: SITTING.strings.lookPortrait, subject: Sh.portrayed }
    : { ok: Sg.footPortray, subject: mods.pst === "held" ? Sh.sittingWaits : "" };
  return line;
}
// The foot of her chapter: ✓ Watch her (a trait about what she does, not pinned yet), ✓ Lens (free, or "uses a tuft"
// past the chapter's first), or the held row and why it is held (care.json).
export const lensLine = (mibi, ch, sc, Sg) => ({
  ok: sc.watch ? Sg.watchHer : sc.lens && !sc.held ? C.lensWord(mibi, ch, sc.trait, Sg.hintLens) : null,
  back: S.cap(mibi.name), subject: sc.held ? C.SPEC.strings.lensHeld : "", need: "",
});
// The foot line while her care moment is on: the hold word (none once done) and the care context.
export function careLine(m, mibi, back) { const words = C.wordsOf(mibi); return { ok: m.care.done ? "" : words.holdLine, subject: words.context, back, need: "" }; }
// The middle of the foot after a Greet: her answer, then (a Greet that counted) the note on her page.
const greetWords = (greet, Sh, named) =>
  (greet ? greet.note || fill(greet.asleep ? Sh.greetedAsleep : Sh.greeted, named) : "");
// The foot line: ✓'s word and the middle by the ring (picture: Greet; Portrait; Rename), held while she is carried, as the older page held them.
export function footLine(m, mibi, ring, { carried, Sg, back, watching = "", noted = "" }) {
  const Sh = HABITAT.strings, named = { name: S.cap(mibi.name) }, travel = Sh.travellerContext[m.docked ? "docked" : "away"], hold = carried ? { dim: true } : {}, base = { back, need: "" };
  const greeted = greetWords(m.greet, Sh, named);
  if (ring === "pic") return { ok: fill(Sg.footGreet, named), ...hold, subject: carried ? travel : greeted || noted || watching, ...base };
  if (ring === "btn.rename") return { ok: Sg.footRename, ...hold, subject: carried ? travel : "", ...base };
  return { ...portraitLine(m, mibi, Sg, named, watching), ...base };
}
// The two buttons under the last chapter row (pods.json regions.page.wide.buttons): { id, x, y, w, h, ring }; none while her care moment is on.
export function buttonsOf(Wd, cells, ring, bare) {
  const Rw = Wd.rows, btn = Wd.buttons, half = Math.floor((Rw.w - btn.gap) / 2);
  const end = cells.length ? cells[cells.length - 1].y + rowFit(Wd, cells.length).rowH : Rw.top;
  return bare ? [] : ["portrait", "rename"].map((id, n) => ({ id, x: Rw.x + n * (half + btn.gap), y: end + btn.gap, w: n ? Rw.w - half - btn.gap : half, h: btn.h, ring: ring === "btn." + id }));
}
// Where the chapter rows stand: from `rows.top`, under what she can spend. A kind with more chapters than fit there keeps that top
// and closes the rows up (the gap to `rows.minGap`, then each row's height) so the buttons end above the foot. The face does the same sum.
export function rowFit(Wd, count) {
  const Rw = Wd.rows, room = Wd.rect[3] - 11 - (Wd.buttons.gap + Wd.buttons.h) - Rw.top;
  if (count * Rw.h + (count - 1) * Rw.gap <= room) return { top: Rw.top, rowH: Rw.h, gap: Rw.gap };
  return { top: Rw.top, rowH: Math.floor((room - (count - 1) * Rw.minGap) / count), gap: Rw.minGap };
}
// Her page's chapter rows for the stage picture (pods.json regions.page.wide.rows); none while her care moment is on.
export const rowsOf = (Rw, cells, bare, rowH = Rw.h) => ({
  x: Rw.x, w: Rw.w, h: rowH, radius: Rw.radius, fill: Rw.fill, ring: Rw.ring, ringX: Rw.ringX, frame: Rw.frame,
  cells: bare ? [] : cells.map((c) => ({ chapter: c.id, y: c.y, petals: c.petals, hand: c.hand })) });
// A sleeper's page: the whole picture is in the light now on, as the room draws it: the room's near painting of that light (a step
// of the day is mixed from the two paintings, room-steps.mjs) and her curled picture graded to the same light (light-grade.mjs).
// Both are requested here and drawn into the stage picture by its own code, her curl in her awake figure's place and size.
export function sleeperScene(model, req, mibi) {
  const light = model.light, near = slotOf(req, "the page's scene in the light now on");
  const scene = near(`vivarium-near-${light}-544x408`, [544, 408]);
  // the 304 x 312 cut at its own size (no scene scale): drawn at the awake figure's factor, the kind keeps its proportion of curl to stand
  const curl = mibiReq(req, model.st, mibi, [304, 312], model.settings, light, "default", "curl");
  return { scene, curl, key: `${scene}|${curl}` };
}
// Her page's props: her name and where she is from, the stage picture, her chapters, the two buttons (dim while she is carried), and the heart (Greet) or the care moment on her picture.
export function pageBody(model, spec, req, mibi, rail) {
  const { carried, careK, cells, buttons, stage, onHand, origin, Wd, naming } = rail, Sg = spec.strings.read;
  // Rename's panel covers the right column from y 48: her name and the tag above it stay off while it is open
  const head = naming ? { name: "", tag: "" } : { name: S.cap(mibi.name), tag: Sg.board };
  const page = { ...head, origin, stage, wide: true, ...C.sampleProp(C.pageSample(mibi)), hand: onHand,
    rail: { cells: careK ? [] : cells.map((cell) => ({ id: cell.id, name: cell.name, sub: cell.sub, hand: cell.hand })) },
    buttons: careK ? [] : buttons.map((btn) => ({ id: btn.id, text: Sg[btn.id === "portrait" ? "buttonPortrait" : "buttonRename"], dim: carried })) };
  if (careK) Object.assign(page, { sample: "", sampleGlyph: "", care: careProps(model, mibi, careK, Wd.care, req) });   // her care moment on her page (care.json)
  else if (model.greet && !model.greet.note && !carried) page.heart = heartOf(req);
  return page;
}
// The middle of the foot while the minute of watching her runs (ring on her picture, she awake, a pose or the day's pay to come).
const watchingWords = (model, mibi, rail) => {
  const off = rail.sleep || rail.carried || rail.careK || !S.watchPays(model.st, mibi);
  const left = off ? null : S.watchLeftMs(model.st, mibi, model.settings);
  return left == null ? "" : fill(HABITAT.strings.watching, { seconds: Math.max(1, Math.ceil(left / 1000)) });
};
// While an expedition is out the foot's middle says so (host.mjs goalNow) wherever her page leaves it empty:
// her portrait on its way or come stands in that place first. "" when no expedition is out, she is carried, or her portrait is neither.
function portraitNews(model, mibi) {
  if (!statusWords(model.sv, model.docked, model.frameSpec, null)) return "";
  const mods = modulesOf(model, mibi, HABITAT.strings, SITTING);
  if (mods.out) return "";
  if (mods.open) return fill(HABITAT.strings.portraitCameLine, { name: S.cap(mibi.name) });
  return mods.pst === "painting" ? mods.rows.portrait?.subject ?? "" : "";
}
// Her page's foot line: ✓'s word at the left, what the pad does in the middle (with the pad's sign), ← and its place at the right
export function pageLine(model, spec, mibi, rail) {
  const line = ownLine(model, spec, mibi, rail);
  return rail.careK || line.subject ? line : { ...line, subject: portraitNews(model, mibi) };
}
function ownLine(model, spec, mibi, rail) {
  const Sg = spec.strings.read, home = model.frameSpec.strings.answer.rooms.habitat;
  const back = rail.watch ? rail.cells[rail.hand]?.name ?? home : home;   // after ✓ Watch her, ← opens the chapter he came from
  if (rail.careK) return careLine(model, mibi, back);
  // a chapter's name may be wider than the way back's slot: backWide gives it the wide room (frame.json back.wide)
  if (rail.ring !== "rail") {
    const noted = model.noted?.id === mibi.id ? model.noted.text : "";
    const line = footLine(model, mibi, rail.ring, { carried: rail.carried, Sg, back, watching: watchingWords(model, mibi, rail), noted });
    return rail.watch ? { ...line, backWide: true } : line;
  }
  return { ok: rail.ch ? Sg.pageHintLook : null, back, subject: C.footNote(C.pageSample(mibi), rail.ch, ""), need: "" };
}
// A finger on the lens in her chapter is its key (✓); on a chapter's ring on her picture it is that chapter's row
export const lensArea = ({ cx, cy, d: diameter }) => {
  const half = Math.max(Math.round(diameter / 2), 24);
  return { id: "lens", rect: [cx - half, cy - half, 2 * half, 2 * half] };
};
export const ringAreas = (spots, chs) => spots.map((spot) => ({
  id: "rail." + chs.findIndex((chapter) => chapter.id === spot.chapter), rect: [spot.at[0] - 24, spot.at[1] - 24, 48, 48]
}));
