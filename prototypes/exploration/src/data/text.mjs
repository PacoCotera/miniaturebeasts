// Small words for the player's lines: a count as a word, a capital first letter, and a list of names read out.
export const NUM_WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const numWord = n => NUM_WORD[n] || String(n);
export const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
export function listWords(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
