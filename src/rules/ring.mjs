// The partner's ring: with a grown Tuliko along at set-out, the Probe's square is one place wider (3 at the first Probe, 5 at the second).
// It is set at set-out with the range and saved with it (exp_range), so nothing is saved for it. The partner is always a grown one
// (rules/partner.mjs partner_pick); a young one gives nothing, and her vigour takes nothing off: a ring is whole or not there.
import { SP_TULIKO } from '../data/species.mjs';
import { TIER_RANGE } from '../data/fit.mjs';

// 1 when the one who walks with him adds a ring to the range.
export function ring_extra(game) {
  return game.partner >= 0 && game.dock.mibi_sp[game.partner] === SP_TULIKO ? 1 : 0;
}

// The range of a set-out with the Probe's tier, with the partner as she is now.
export function ring_range(game, tier) {
  return TIER_RANGE[tier] + ring_extra(game);
}

// Did the expedition under way set out with the ring? Its range says so: it is past the tier's own.
export function ring_held(game, tier) {
  return game.range > TIER_RANGE[tier] ? 1 : 0;
}
