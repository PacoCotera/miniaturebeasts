// The Options panel's mute (the reference's `mute` option), kept under the rewrite's own storage key. The checkbox says "Mute sound";
// ticked is 1.
import { platform_store_get, platform_store_set } from './browser.mjs';

// input: the checkbox; key: where the choice is kept; on_change(muted) is told now and at each change.
export function platform_mute_bind(input, key, on_change) {
  if (!input) return;
  input.checked = platform_store_get(key) === '1';
  on_change(input.checked ? 1 : 0);
  input.addEventListener('change', () => {
    platform_store_set(key, input.checked ? '1' : '0');
    on_change(input.checked ? 1 : 0);
  });
}
