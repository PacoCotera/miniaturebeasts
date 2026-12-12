// A line of words in a box starting at `left`, `base` pixels down, centred, as the face takes a text.
export const wordsAt = (text, left, width, base, role) => ({ text, x: left, w: width, base, role, align: "c" });
