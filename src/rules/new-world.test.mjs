import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NW_IDLE, NW_ARMED, new_world_after, new_world_go } from './new-world.mjs';

test('the first ✓ arms and the second starts', () => {
  assert.equal(new_world_go(NW_IDLE), 0);
  assert.equal(new_world_go(NW_ARMED), 1);
});

test('only ✓ on the New world row keeps it armed', () => {
  assert.equal(new_world_after(NW_ARMED, 1, 1), NW_ARMED);
  assert.equal(new_world_after(NW_ARMED, 0, 1), NW_IDLE);
  assert.equal(new_world_after(NW_ARMED, 1, 0), NW_IDLE);
  assert.equal(new_world_after(NW_IDLE, 1, 1), NW_IDLE);
});
