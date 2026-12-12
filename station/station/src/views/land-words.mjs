// A line of words in a box starting at `left`, `base` pixels down, as the face takes a text: centred, or `align` "l" at the left.
export const wordsAt = (text, left, width, base, role, align = "c") => ({ text, x: left, w: width, base, role, align });
