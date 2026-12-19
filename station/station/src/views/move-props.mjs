// Move your realm (settings.json strings.move, strings.detail.move): the props of its row's detail, of its list of three lines and of
// the recovery key's hold step. Pure: the host hands in what move.mjs knows (m.move: key, pending, saved).
import { fill, capLine } from "./words.mjs";

export const MOVE_LINES = ["out", "in", "key"];   // the list's three lines; the ring ids are copy0 to copy2 (the copies list's look)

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

function outLine(words, saved) {
  const blocks = words.paras.map((text) => ({ kind: "para", text }));
  blocks.push({ kind: "label", text: words.need });
  if (saved) blocks.push({ kind: "facts", text: fill(words.saved, { name: saved }) });
  return { title: words.title, blocks, foot: words.foot, ok: words.ok };
}
function inLine(words) {
  return { title: words.title, blocks: [{ kind: "para", text: words.para }], foot: words.foot, ok: null };
}
function keyLine(words, move) {
  const blocks = [{ kind: "facts", text: capLine(keyWords(move, words)) }];
  if (move?.key && !move?.pending) blocks.push({ kind: "para", text: words.para });
  const waits = !!move?.pending;
  return { title: words.title, blocks, foot: waits ? words.footPending : words.foot, ok: waits ? words.okPending : words.ok };
}

// The three lines beside the focused line's detail.
export function moveList(model, spec) {
  const words = spec.strings.move, move = model.move, ids = MOVE_LINES.map((_, at) => "copy" + at);
  const cur = ids.includes(model.ui?.f) ? model.ui.f : ids[0], at = ids.indexOf(cur);
  const titles = [words.out.title, words.in.title, words.key.title];
  const rows = ids.map((id, line) => ({ id, title: titles[line], ...(line === 1 ? { dim: true } : {}) }));
  const one = [outLine(words.out, move?.saved), inLine(words.in), keyLine(words.key, move)][at];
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
