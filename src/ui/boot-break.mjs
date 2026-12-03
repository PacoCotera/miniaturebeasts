// The detail line under a load failure: "<part> · <what failed> · build <sha>", wrapped at word boundaries into at most two lines that fit
// `max_w` (measured by `measure`, the page's own text width), the error text shortened from its middle (start and end kept, "…" between),
// and "build <sha>" always whole at the end. Pure: no DOM, unit-tested in boot-small.test.mjs.
const MAX_LINES = 2;
const SEP = '·';

// "build <sha>" from the page's build record { short }, or "build local" where the page has none.
export function build_tag(build) {
  return 'build ' + (build !== null && build.short !== '' ? build.short : 'local');
}

// `text` cut to at most `max` characters, the middle replaced by "…" (the start gets the extra character).
function middle_cut(text, max) {
  if (text.length <= max) return text;
  if (max <= 1) return max === 1 ? '…' : '';
  const keep = max - 1;
  const head = Math.ceil(keep / 2);
  const tail = keep - head;
  return text.slice(0, head) + '…' + text.slice(text.length - tail);
}

// Runs of white space become one space and the ends are trimmed.
function text_tidy(text) {
  let out = '';
  let word = '';
  for (const ch of text + ' ') {
    if (ch.trim() !== '') word += ch;
    else if (word !== '') {
      out += (out === '' ? '' : ' ') + word;
      word = '';
    }
  }
  return out;
}

// The words of the line: the part, the error text and the tag, each part set off by the separator. The tag is one word, so it never breaks.
function words_of(lead, why, tag) {
  const words = [];
  for (const part of [lead, why]) {
    const piece = text_tidy(part);
    if (piece === '') continue;
    if (words.length > 0) words.push(SEP);
    for (const word of piece.split(' ')) words.push(word);
  }
  if (words.length > 0) words.push(SEP);
  words.push(tag);
  return words;
}

// Greedy word wrap; a single word wider than the line still takes its own line.
function wrap(words, measure, max_w) {
  const lines = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const next = cur === '' ? words[i] : cur + ' ' + words[i];
    if (cur !== '' && measure(next) > max_w) {
      lines.push(cur);
      cur = words[i];
    } else cur = next;
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

function fits(lines, measure, max_w) {
  if (lines.length > MAX_LINES) return 0;
  for (const line of lines) if (measure(line) > max_w) return 0;
  return 1;
}

// The lines for `lead` (the part, e.g. "places"), `why` and the build tag. `why` is shortened from its middle, a character at a time, until
// the wrapped result fits; the tag is never cut, so when even an empty `why` does not fit the lines are returned as they are.
export function break_lines(lead, why, build, measure, max_w) {
  const tag = build_tag(build);
  const text = text_tidy(why);
  let lines = wrap(words_of(lead, text, tag), measure, max_w);
  for (let keep = text.length - 1; keep >= 0 && fits(lines, measure, max_w) === 0; keep--)
    lines = wrap(words_of(lead, middle_cut(text, keep), tag), measure, max_w);
  return lines;
}
