// Art's signed steps for the light, laid on the light's tables as they are made.
// Art's signed steps are flat lists of (number, the number it takes). One way to lay a list on a 256-number table, wherever the table is
// made (the light pack, the weather art, the veils): the table is changed in place.
export function steps_set(table, steps) {
  for (let i = 0; i < steps.length; i += 2) table[steps[i]] = steps[i + 1];
}

// Art's signed steps of 2026-12-23 on those tables, as read: the water's five numbers (122 shallows, 112 deep, 108 deep rim, 134 and 144
// the glints) in the afternoon, at dusk and at night, and the leaf ground's number (174) in the afternoon. The water's answers out of his
// sight, set on the veil once it is made (render/light.mjs): none in the afternoon.
// dark: the reed's dark green (103, in the reed pictures only) takes the bush's dark answer at the edge of sight (pixel desk 12-24).
export const LIGHT_STEPS = {
  dark: [103, 91],
  afternoon: [122, 122, 108, 108, 134, 134, 144, 144, 174, 178],
  dusk: [122, 108, 112, 25, 108, 249, 134, 188, 144, 218],
  night: [122, 158, 112, 249, 108, 250, 134, 151, 144, 188],
};
export const SEA_OUT_DUSK = [122, 25, 112, 250, 108, 249, 134, 108, 144, 191];
export const SEA_OUT_NIGHT = [122, 250, 112, 48, 108, 48, 134, 158, 144, 151];
