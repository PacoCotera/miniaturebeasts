// Art's signed steps are flat lists of (number, the number it takes). One way to lay a list on a 256-number table, wherever the table
// is made (the light pack, the weather art, the veil's tables): the table is changed in place.
export function steps_set(table, steps) {
  for (let i = 0; i < steps.length; i += 2) table[steps[i]] = steps[i + 1];
}
