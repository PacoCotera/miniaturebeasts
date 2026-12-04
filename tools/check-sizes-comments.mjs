// Reads the comments of a source text for the comment rows of check-sizes.mjs: the rot a rename or a wrap leaves behind, and the build
// history that does not belong in a comment. All of it is heuristic, so the rows are floors that only go down, never a hard zero.
// A comment block is one own-line comment or several own-line `//` comments on adjacent lines (a wrapped sentence is one comment);
// a trailing comment or a `/* */` comment is a block of its own.
// (n3i) stale letters: a comment names `a` in backticks (one letter) and the function it sits above or inside binds no `a`.
// (n3ii) wrap stumps: an own-line comment of five words or fewer, directly after a comment line that does not end in `.`, `:`, `;`
// or `)`, and directly before a line of code: the tail the wrap to 140 columns left on its own line.
// (n4) history words: a job id, a step tag, "not yet", "a later step or job" or "kept for", in a block that also says job, step, port,
// later, landed or queue ("not yet warm" in a block about the game is the game's word and does not count).
import { units_of, bindings_of } from './src-parse.mjs';

const SENTENCE_END = /[.:;)]$/;
const STUMP_WORDS = 5;
const CONTEXT = /\b(?:jobs?|steps?|port(?:ed|ing)?|later|landed|queued?)\b/i;
const HISTORY = {
  history_not_yet: /\bnot yet\b/i,
  history_step_tags: /\bsteps? \d+[a-z]?\b/i,
  history_job_names: /\brewrite-[a-z0-9]+(?:-[a-z0-9]+)*-\d+\b/,
  history_kept_for: /\bkept for\b/i,
  history_later_step: /\ba later (?:step|job)\b/i,
};
export const HISTORY_KEYS = Object.keys(HISTORY);

const is_own_line = (parsed, comment) => parsed.lines[comment.loc.start.line - 1].slice(0, comment.loc.start.column).trim() === '';

// The blocks as { first, last, text, own_line }, lines 1-based.
export function comment_blocks(parsed) {
  const blocks = [];
  for (const comment of parsed.comments) {
    const own_line = is_own_line(parsed, comment);
    const before = blocks[blocks.length - 1];
    const wrapped = own_line && comment.type === 'Line' && before && before.own_line && before.line_comment
      && before.last === comment.loc.start.line - 1;
    if (wrapped) {
      before.last = comment.loc.end.line;
      before.text += '\n' + comment.value;
    } else blocks.push({ first: comment.loc.start.line, last: comment.loc.end.line, text: comment.value, own_line,
      line_comment: comment.type === 'Line', start: comment.start, end: comment.end });
  }
  return blocks;
}

// The outermost function a block sits inside, or the one that starts on the line right after it.
function function_of(units, block) {
  return units.find((unit) => unit.line <= block.first && unit.end >= block.last)
    || units.find((unit) => unit.line === block.last + 1);
}

// The lines of the comments that name a one-letter binding (in backticks) their function does not bind.
export function stale_letters(parsed) {
  const units = units_of(parsed);
  const out = [];
  for (const block of comment_blocks(parsed)) {
    const named = [...block.text.matchAll(/`([A-Za-z])`/g)].map((match) => match[1]);
    if (named.length === 0) continue;
    const unit = function_of(units, block);
    if (!unit) continue;
    const bound = new Set(bindings_of({ ast: unit.node }).map((binding) => binding.name));
    if (unit.node.id) bound.add(unit.node.id.name);
    if (named.some((letter) => !bound.has(letter))) out.push(block.first);
  }
  return out;
}

// The lines of the wrap stumps.
export function wrap_stumps(parsed) {
  const out = [];
  const own_line_comments = parsed.comments.filter((comment) => comment.type === 'Line' && is_own_line(parsed, comment));
  own_line_comments.forEach((comment, at) => {
    const line = comment.loc.start.line;
    const before = own_line_comments[at - 1];
    if (!before || before.loc.start.line !== line - 1 || SENTENCE_END.test(before.value.trim())) return;
    if (comment.value.trim().split(/\s+/).length > STUMP_WORDS || !parsed.code[line + 1]) return;
    out.push(line);
  });
  return out;
}

// The lines of the history words: { history_not_yet: [line, ...], ... }.
export function history_words(parsed) {
  const out = Object.fromEntries(HISTORY_KEYS.map((key) => [key, []]));
  for (const block of comment_blocks(parsed)) {
    if (!CONTEXT.test(block.text)) continue;
    for (const key of HISTORY_KEYS) if (HISTORY[key].test(block.text)) out[key].push(block.first);
  }
  return out;
}
