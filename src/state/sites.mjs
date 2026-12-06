// A site list: plain arrays, `id` the site's number before the walk filter (the reference's i; a draw's ties break on it).
// rules/sites.mjs fills it; store/creatures.mjs holds one for each place.
import { SITE_MAX } from '../data/creatures.mjs';

export function sites_new() {
  return {
    count: 0, kind: new Uint8Array(SITE_MAX), x: new Uint8Array(SITE_MAX), y: new Uint8Array(SITE_MAX), hollow: new Uint8Array(SITE_MAX),
    id: new Uint8Array(SITE_MAX)
  };
}
