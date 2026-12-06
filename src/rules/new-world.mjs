// The menu's New world takes two ✓ (the reference's nwArm): the first only arms it and the note says what changes, the second, with no
// other key between, starts it. Any other key, or ✓ on another row, disarms it.
export const NW_IDLE = 0;
export const NW_ARMED = 1;

// The state after a key on the menu: armed stays armed only for ✓ on the New world row.
export function new_world_after(armed, confirm, on_row) {
  return armed === NW_ARMED && confirm === 1 && on_row === 1 ? NW_ARMED : NW_IDLE;
}

// ✓ on the New world row: 1 when this ✓ starts the new world (it was armed), 0 when it only arms it.
export function new_world_go(armed) {
  return armed === NW_ARMED ? 1 : 0;
}
