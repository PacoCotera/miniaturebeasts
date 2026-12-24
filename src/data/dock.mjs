// Constants of the dock, the exchange of two small fixed records with the Station: the limits, the reasons a request is refused, the
// kinds of request, and the numbers the Station's messages use. Plain numbers only, so each line has a C twin (#define or enum). Not
// here, to be used and not added a second time: BAY and WEV_MAX (data/cargo.mjs), POD_MAX and SAMPLE_MAX (data/hold.mjs), MIBI_MAX,
// KNOWN_MAX and CARRY_MAX (data/save-limits.mjs). The code families (ACT_, EV_, CHECK_, MSG_) are data/codes.mjs's alone.

export const DOCK_VER = 1;            // the version of the two records
export const TRIP_MAX = 8;            // trips not yet handed to the Station (the Station keeps the last 40 itself)
export const REQ_MAX = 8;             // the Station's carry requests in one reading
export const RET_MAX = 8;             // pods the Station returns in one reading
export const PEND_MAX = 64;           // pods returned and waiting for their first visit to the place (an old save holds up to 28)
export const REFUSED_MAX = 3;         // the last refusals kept, so the Station can say "stayed home"
// One byte of a mibi's help (state/dock.mjs mibi_vigour): her vigour in percent in the low seven bits, 0 none (counts as full), and
// MIBI_ELDER_BIT when the Station says she is an elder.
export const MIBI_VIGOUR_MASK = 127;
export const MIBI_ELDER_BIT = 128;
export const NAME_MAX = 24;           // letters of a mibi's name (a name is stored with one more, the end)

// Why the Companion refused a request to take a mibi along (the order the Station's words use).
export const REFUSE_FULL = 0;
export const REFUSE_CARRIED = 1;
export const REFUSE_RELEASED = 2;
export const REFUSE_UNKNOWN = 3;

// A carry request of the Station: take a mibi along, or leave it at home.
export const REQ_ADD = 0;
export const REQ_HOME = 1;

// What a care row says when the rewrite keeps no such fact yet: the Station merges care by "the larger" and
// "or", so these change nothing there.
export const CARE_NO_GROWN = -1;      // grown_turn: never
export const CARE_NO_MEM = 255;       // mem: no ground remembered

// The Probe's tiers (the reference's TIER): the Shield's plates a tier has. Index 0 is no tier.
export const TIER_MAX = 2;
export const TIER_SHIELD = [0, 3, 4];

// What the freeze says (the first of a dock gives the reason, the later ones are short), and the block on setting out.
export const DOCK_SAY_FIRST = 0;
export const DOCK_SAY_AGAIN = 1;
export const DOCK_SAY_START = 2;
export const DOCK_SAY_BROKEN = 3;   // the next expedition is refused while the Probe is broken
