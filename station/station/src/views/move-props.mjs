// Move your realm (settings.json strings.move, strings.detail.move): the props of its row's detail, of its list of three lines and of
// the recovery key's hold step. Pure: the host hands in what move.mjs knows (m.move: key, pending, saved).
import { fill, counted, capLine, dayWords } from "./words.mjs";
import { typedGrid } from "../key-check.mjs";

export const MOVE_LINES = ["out", "in", "key", "portraits"];   // the four lines; the ring ids are copy0 to copy3 (the copies list's look)

// What the recovery key's line says: ends {kid}, none yet, or (a key waits for its hold) not written down yet.
function keyWords(move, words) {
  if (move?.pending) return words.keyPending;
  return move?.key ? fill(words.keyHas, { kid: move.key.kid }) : words.keyNone;
}

// The row's detail on Settings: what it is, and the key's line.
export function moveDetail(model, spec, detail) {
  const words = spec.strings.detail.move;
  detail.title = words.title;
  detail.blocks.push({ kind: "para", text: words.para }, { kind: "para", text: keyWords(model.move, words) });
  detail.foot = words.foot;
}

function outLine(words, saved, docked) {
  const blocks = words.paras.map((text) => ({ kind: "para", text }));
  if (!docked) blocks.push({ kind: "label", text: words.need });   // the grey line only when the Companion is away
  if (saved) blocks.push({ kind: "facts", text: fill(words.saved, { name: saved }) });
  return { title: words.title, blocks, foot: words.foot, ok: words.ok };
}
function inLine(words) {
  return { title: words.title, blocks: [{ kind: "para", text: words.para }], foot: words.foot, ok: words.ok };
}
function keyLine(words, move) {
  const blocks = [{ kind: "facts", text: capLine(keyWords(move, words)) }];
  if (move?.key && !move?.pending) blocks.push({ kind: "para", text: words.para });
  const waits = !!move?.pending;
  return { title: words.title, blocks, foot: waits ? words.footPending : words.foot, ok: waits ? words.okPending : words.ok };
}

// Save my portraits: what the file holds, and how many portraits there are to put in it.
function portraitsLine(words, st) {
  const n = (st?.mibis ?? []).filter((one) => one.portrait?.state === "delivered").length;
  const facts = { kind: "facts", text: n ? fill(words.count, counted(n)) : words.none };
  return { title: words.title, blocks: [{ kind: "para", text: words.para }, facts], foot: words.foot, ok: words.ok };
}

// The four lines beside the focused line's detail.
export function moveList(model, spec) {
  const words = spec.strings.move, move = model.move, ids = MOVE_LINES.map((_, at) => "copy" + at);
  const cur = ids.includes(model.ui?.f) ? model.ui.f : ids[0], at = ids.indexOf(cur);
  const titles = [words.out.title, words.in.title, words.key.title, words.portraits.title];
  const rows = ids.map((id, line) => ({ id, title: titles[line] }));
  const lines = [outLine(words.out, move?.saved, model.docked), inLine(words.in), keyLine(words.key, move)];
  const one = [...lines, portraitsLine(words.portraits, model.st)][at];
  const detail = { key: cur, title: one.title, blocks: one.blocks, foot: one.foot };
  const focus = { cur, targets: ids.map((id) => ({ id, group: id })) };
  return {
    props: { state: "settings", regions: { list: { rows, up: "", down: "" }, detail }, focus },
    line: { ok: one.ok, subject: words.title, back: words.back, need: "" }, requests: [], top: words.title, nav: { cur },
  };
}

// The key's hold step: the words, the key in a fixed grid (MBRK on the first row only, the pairs two to a row in typing order, the last
// cell empty), the hold. The hold is the frame's while the Companion is docked.
export function moveKey(model, spec) {
  const words = spec.strings.move.key, step = words.step, lines = model.move?.pending?.lines;
  if (!lines) return null;
  const pairs = lines.map((one) => one.replace(/^MBRK /, "")), blocks = step.paras.map((text) => ({ kind: "para", text }));
  for (let at = 0; at < pairs.length; at += 2) {
    const cells = [at === 0 ? "MBRK" : "", pairs[at], ...(pairs[at + 1] ? [pairs[at + 1]] : [])];
    blocks.push({ kind: "keyrow", text: cells.join("\t") });
  }
  const detail = { key: "bring", title: words.title, blocks, foot: model.docked ? step.foot : step.footAway };
  return {
    props: { state: "settings", wide: true, regions: { detail }, focus: { cur: "bring", targets: [{ id: "bring", group: "bring" }] } },
    line: { ok: step.ok, subject: words.title, back: step.back, need: "" },
    requests: [], top: words.title, nav: { cur: "bring" }, hold: true,
  };
}

// The hold time as the step says it: "14:02".
const two = (num) => String(num).padStart(2, "0");
const timeWords = (ms) => { const at = new Date(ms); return two(at.getHours()) + ":" + two(at.getMinutes()); };

// Bringing a realm in: the file against now, what is kept first, and (only for a file this device does not know) the key's field,
// typed on the web page. The hold is the frame's while the Companion is docked. here: the realm now as words.
export function moveIn(model, spec, here) {
  const words = spec.strings.move.in.step, file = model.move?.incoming;
  if (!file) return null;
  const facts = file.facts, units = spec.strings.units, count = (key, num) => fill(units[key], counted(num));
  const then = {
    turn: String(facts.turn), regions: count("regions", facts.regions), mibis: count("mibis", facts.mibis), pods: count("pods", facts.pods),
  };
  const same = file.wid === model.st?.wid || file.wid === model.sv?.wid;
  const blocks = [
    { kind: "para", text: fill(words.from, { day: dayWords(file.slept), time: timeWords(file.slept) }) },
    { kind: "facts", text: fill(words.then, then) }, { kind: "facts", text: fill(words.now, here) },
    { kind: "para", text: same ? words.keptCopy : words.keptSleep },
  ];
  if (!file.known) {
    blocks.push({ kind: "label", text: words.keyLabel });
    const typed = model.ui?.typed ?? "", rows = typedGrid(typed), last = rows.length - 1;
    rows[last] += "|";
    blocks.push({ kind: "keyfield", text: rows.join("\n"), ...(Number.isInteger(model.ui?.mark) ? { mark: model.ui.mark } : {}) });
  }
  const foot = !model.docked ? (file.known ? words.footAway : words.footAwayKey) : file.known ? words.footKnown : words.foot;
  const detail = { key: "bring", title: words.title, blocks, foot };
  return {
    props: { state: "settings", wide: true, regions: { detail }, focus: { cur: "bring", targets: [{ id: "bring", group: "bring" }] } },
    line: { ok: words.ok, subject: words.title, back: words.back, need: "" },
    requests: [], top: words.title, nav: { cur: "bring" }, hold: true,
  };
}
