// Small text helpers the lines share. Pure: strings in, strings out.

// The editor's separator between the parts of a line.
export const MID = ' · ';

// The first letter capitalised ("meadow" to "Meadow"); an empty text stays empty.
export function text_cap(text) {
  return text.length === 0 ? text : text[0].toUpperCase() + text.slice(1);
}
