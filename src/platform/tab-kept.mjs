// The tab last in view, kept so a reload opens on it (the reference's play/src/shell.mjs TAB_KEY, "mb-play-tab", renamed like the
// Station's keys). The value is the page's own, not the save's: the reference keeps it beside the page's other page-local values
// and the rewrite does the same (HOME_KEY in main-page.mjs). Page chrome: not C-shaped, never ported.
import { platform_store_get, platform_store_set } from './browser.mjs';

const TAB_KEY = 'mbrw-play-tab';

// The tab the page opens on: the kept one, 'companion' where none is kept, the value is not a tab, or the Station is not on this server.
export function tab_kept(station_present) {
  const kept = platform_store_get(TAB_KEY);
  return kept === 'station' && station_present ? 'station' : 'companion';
}

export function tab_keep(name) {
  platform_store_set(TAB_KEY, name);
}
