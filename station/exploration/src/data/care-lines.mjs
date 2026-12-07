// Care and the carried set: the words, the register of the care screens' assets, and the placeholder plates.
import { listWords } from "./text.mjs";
// The words: one table, the final strings of companion-screens.md "Care and the carried set" (the copywriter's). A function
// takes the mibi's name (or the mibi, or the names).
export const CARE_TEXT = {
  playLabel: names => names.length === 1 ? 'Play with ' + names[0] : 'Play together', playOnce: 'once a turn', playBond: 'a bond is for good', playDocked: 'docked · lift to play', playAfter: 'after the expedition',
  playMidExp: 'Play together when the expedition is over', playedTurn: 'again after the next expedition', playedRefused: 'You played this turn · again after the next expedition', playDockedRefused: 'Lift the Companion to play',
  playsLeft: (names, left) => listWords(names) + ' · play ' + (left === 1 ? 'once' : 'twice') + ' more to bond',
  played: names => listWords(names) + ' play together',
  bonded: n => n + ' is bonded with you',
  grownLeads: n => n + ' is grown · it leads the Probe now', grownCanLead: n => n + ' is grown · it can lead the Probe',
  clockGrownHome: n => n + ' is grown · at home',
  notch: (n, ab, k) => n + ' gains a skill notch' + (({ calm: ' · calms from farther', nose: ' · sniffs from farther', dig: ' · finds the burrow from farther' })[ab] || (ab === 'bank' ? (k > 1 ? ' · finds banks from farther' : ' · shows you earth banks') : ab === 'sure' ? (k > 1 ? ' · finds mud and scree from farther' : ' · shows you mud and scree') : '')),   // what got better, by kind (the copywriter finalises)
  takeLabel: n => 'Take ' + n, takeCtx: 'goes with you now', took: n => n + ' is with you',
  full: 'the Companion is full', fullRefused: n => n + ' stays home: the Companion is full · leave one at home first',
  leaveLabel: n => 'Leave ' + n + ' at home', leaveCtx: 'comes home now', left: n => n + ' stays home',
  visitLabel: n => 'Visit ' + n, visitCtx: 'with you', withYouThisExp: 'with you for this expedition',
  stLeads: 'with you · leads the Probe', stCanLead: 'with you · can lead the Probe', stTooYoung: 'with you · too young for the Probe',
  stHome: 'at home',
  noOneWith: 'no one with you', noOneGrown: 'no one grown yet',
  // the care screens (companion-screens.md: Mibis, the Lead card, the active mibi screen, the partner card)
  leadLabel: n => 'Let ' + n + ' lead', leads: n => n + ' leads the Probe', leadCtx: 'joins the Probe', onlyGrown: 'the only grown one', leadsThisExp: 'leads this expedition',
  partnerCap: 'Partner', noPartner: 'No partner', noOneWithT: 'No one with you', takeOne: 'dock to take one along',
  youngTime: 'young · grows up in time', leadsChip: 'leads',
  withYouCap: 'With you', atHomeCap: 'At home', othersHome: 'the others are at home',
  takeAlong: 'take mibis along', whenDocked: 'when docked',
  // a mibi of a species the Companion has no entry for: the copywriter's signed strings
  spOther: 'a Station species', abOther: 'no field ability yet',
  playedOther: (n, mem) => mem === 'mud' ? n + ' crosses the mud' : n + ' plays · ' + (mem ? 'it remembers the ' + mem : 'it hasn’t been out yet'),
  // the juvenile that rides in the Companion on an expedition: the copywriter's signed strings
  riderTime: 'grows up in time, riding along',
  riderSetOut: n => n + ' rides along until it’s grown', riderMenu: n => n + ' rides along',
  playedYoung: (n, mem) => CARE_TEXT.playedOther(n, mem), onceGrown: ' once grown',
};
// Assets the care screens name that have no master yet: registered here, and drawn only as a labelled placeholder (a flat
// plate at the asset's exact size, outlined, with its name where it fits), never as code-drawn art. A master replaces it by id.
// The signed entries (status 'signed') are the art desk's pieces, in the game. The stand-ins (status 'stand-in') are built code-drawn pieces that play until their masters land: the care moments, and
// generator 2's place pieces, each under its TERR name.
export const CARE_ASSETS = [
  { id: 'c-heart-24', what: 'the bond’s heart: the active mibi’s name row, and at 2× in the bond event (art/companion-48/care/c-heart-24.png; its plate until the file is in)', until: 'the pixel desk’s painted heart; the art director signs it in context', w: 24, h: 24, status: 'master' },
  { id: 'c-heart-16', what: 'the bond’s heart, small: roster rows, the Lead card, the expedition choice’s partner card (art/companion-48/care/c-heart-16.png; its plate until the file is in)', until: 'the pixel desk’s painted heart; the art director signs it in context', w: 16, h: 16, status: 'master' },
  { id: 'c-face-24', what: 'the mibi’s HUD ring face: the partner card’s faces, the notch row on Expedition ended (its ring is drawn as the partner’s marker)', until: 'the derived face from the Station', w: 24, h: 24, status: 'placeholder' },
  { id: 'c-token-48', what: 'the mibi’s 48 px field token: roster rows, the Walk on the active mibi screen', until: 'the derived token from the Station', w: 48, h: 48, status: 'placeholder' },
  { id: 'c-sprite-other-32', what: 'a mibi of a species the Companion has no art for: the field partner (1×), the partner card and the Lead card (2×), the active mibi stage (8×)', until: 'the species’ HiBit sprite from the art director (X6, one look)', w: 32, h: 32, status: 'placeholder' },
  { id: 'c-mini-other-12', what: 'the 12 px partner mini of such a mibi: the HUD and the field marker', until: 'the species’ HiBit mini from the art director', w: 12, h: 12, status: 'placeholder' },
  { id: 'c-moment-tend-S01-280x300', what: 'the Loika moment on the stage (Play together): the desk’s painted adult stand (art/moment/stand-S01-280x300.png), its foot on the token’s; the code effects play over it', until: 'signed by the art desk, 2026-11-09 (ad sweep, art-swap-signed)', w: 280, h: 300, status: 'signed' },
  { id: 'c-moment-tend-S02-280x300', what: 'the Untuva moment on the stage (Play together): the desk’s painted adult stand (art/moment/stand-S02-280x300.png), its foot on the token’s; the code effects play over it', until: 'signed by the art desk, 2026-11-09 (mb-2c call, art-swap-signed-2)', w: 280, h: 300, status: 'signed' },
  { id: 'c-moment-tend-S03-280x300', what: 'the Tuikis moment on the stage (Play together): the desk’s painted adult stand (art/moment/stand-S03-280x300.png), its foot on the token’s; the code effects play over it', until: 'signed by the art desk, 2026-11-09 (ad sweep, art-swap-signed)', w: 280, h: 300, status: 'signed' },
  { id: 'c-moment-walk-S01-280x300', what: 'the Loika walk moment on the stage: the same painted adult stand', until: 'signed by the art desk, 2026-11-09 (ad sweep, art-swap-signed)', w: 280, h: 300, status: 'signed' },
  { id: 'c-moment-walk-S02-280x300', what: 'the Untuva walk moment on the stage: the same painted adult stand', until: 'signed by the art desk, 2026-11-09 (mb-2c call, art-swap-signed-2)', w: 280, h: 300, status: 'signed' },
  { id: 'c-moment-walk-S03-280x300', what: 'the Tuikis walk moment on the stage: the same painted adult stand', until: 'signed by the art desk, 2026-11-09 (ad sweep, art-swap-signed)', w: 280, h: 300, status: 'signed' },
  { id: 'c-moment-young-S01-280x300', what: 'the Loika young moment on the stage (Play together): the desk’s painted young stand (art/moment/stand-S01j-280x300.png), its foot on the young token’s', until: 'signed by the art desk, 2026-11-09 (art-swap-signed-4)', w: 280, h: 300, status: 'signed' },
  { id: 'c-moment-young-S02-280x300', what: 'the Untuva young moment on the stage (Play together): the desk’s painted adult stand at the young scale, 0.737 (art/moment/stand-S02j-280x300.png), its foot on the young token’s', until: 'signed by the art desk, 2026-11-09 (art-swap-signed-4)', w: 280, h: 300, status: 'signed' },
  { id: 'c-moment-young-S03-280x300', what: 'the Tuikis young moment on the stage (Play together): the desk’s painted young stand (art/moment/stand-S03j-280x300.png), its foot on the young token’s', until: 'signed by the art desk, 2026-11-09 (art-swap-signed-4)', w: 280, h: 300, status: 'signed' },
  { id: 'LIP', what: 'the rim of the higher ground at a steep edge in a generator 2 place, by its 8-neighbour mask (lip/<47-blob index>)', until: 'the phase 6 atlas, meadow/lip (the built code-drawn 32 px piece stands in)', w: 32, h: 32, status: 'stand-in' },
  { id: 'FACE', what: 'the south face, two rows under the higher ground, with its foot, ends and inner corners (face/face3x2, face2x2, face1x2, corner-out-sw/-se, corner-in-w/-e)', until: 'the phase 6 atlas, meadow/face (the built code-drawn 32 px piece stands in)', w: 32, h: 32, status: 'stand-in' },
  { id: 'SIDE', what: 'the east or west side face, one column, with its ends; the side tail beside a south face’s outer end uses it too (face/side-e, face/side-w)', until: 'the phase 6 atlas, meadow/face (the built code-drawn 32 px piece stands in)', w: 32, h: 32, status: 'stand-in' },
  { id: 'SHADOW', what: 'the low ground under a north-facing rim, walkable (lip/shadow-n)', until: 'the phase 6 atlas, meadow/lip (the built code-drawn 32 px piece stands in)', w: 32, h: 32, status: 'stand-in' },
  { id: 'STAIR', what: 'the stair down a steep edge: south and north 2 wide, east and west 2×2 (stair/wide2x1, top2x1, side2x2-e, side2x2-w)', until: 'the phase 6 atlas, meadow/stair (the built code-drawn 32 px piece stands in)', w: 32, h: 32, status: 'stand-in' },
  { id: 'LANDING', what: 'the landing above a stair, on the higher ground (stair/landing)', until: 'the phase 6 atlas, meadow/stair (the built code-drawn 32 px piece stands in)', w: 32, h: 32, status: 'stand-in' },
  { id: 'FOOT', what: 'the foot below a stair, on the lower ground (stair/foot)', until: 'the phase 6 atlas, meadow/stair (the built code-drawn 32 px piece stands in)', w: 32, h: 32, status: 'stand-in' },
  { id: 'APRON_TOP', what: 'the tile inside a north-facing stair top (stair/apron-top)', until: 'the phase 6 atlas, meadow/stair (the built code-drawn 32 px piece stands in)', w: 32, h: 32, status: 'stand-in' },
  { id: 'c-creature-32', what: 'a creature in a 48 px place: today’s code-drawn 32 px sprite, 1:1, bottom-aligned and centred in its cell (feet on rows 44–45)', until: 'each species’ 48 × 48 frames', w: 32, h: 32, status: 'stand-in' },
  { id: 'c-pawn-32', what: 'the pawn in a 48 px place: today’s code-drawn 32 px sprite, 1:1, bottom-aligned and centred in its cell', until: 'the 48 px pawn', w: 32, h: 32, status: 'stand-in' },
  { id: 'c-trunk-32', what: 'a tree trunk in a 48 px place: the built code-drawn 32 px trunk, with its canopy over it', until: 'the meadow tree prop', w: 32, h: 32, status: 'stand-in' },
  { id: 'c-step-32', what: 'a stepping stone in a 48 px place: the built code-drawn 32 px stone on the water’s quarters', until: 'the ford pieces', w: 32, h: 32, status: 'stand-in' },
  { id: 'c-wade-32', what: 'a wade in a place (T.WADE): wet dark-brown mud with a pale sheen and a few water puddles, one piece flipped by the tile’s x and y parity, its north and south edges ragged so the river shows through (closed against land and other mud), the sheen and glints moving with the 2 frames (art/walk/wade-mud-f0, -f1: josehzz Mud&Water CC0, re-cut; 32 px at the fallback size keeps the signed brown cloud)', until: 'signed by the art desk, 2026-11-07 (mibi-art ce746450)', w: 32, h: 32, status: 'signed' },
  { id: 'c-scree-32', what: 'loose scree on a steep edge in a place (T.SCREE): stones heaped over the edge, wider downhill; the desk’s piece, apart from the Fells’ walkable scree ground', until: 'signed by the art desk, 2026-11-07 (mibi-art ce746450)', w: 32, h: 32, status: 'signed' },
  { id: 'c-bank-32', what: 'an earth bank in a place (T.BANK): its face, side and lip in earth, no rock hatching; dug footholds once Rupar has dug it; the desk’s piece', until: 'signed by the art desk, 2026-11-07 (mibi-art ce746450)', w: 32, h: 32, status: 'signed' },
  { id: 'c-map-soft-26', what: 'the map’s and the reach view’s wade (muddy water), scree edge (heaped stones), bank (earth face or lip), dug bank (footholds), their signs and pins, and Tuliko’s extra range ring (a gold lattice)', until: 'signed by the art desk, 2026-11-07 (mibi-art ce746450)', w: 26, h: 26, status: 'signed' },
  { id: 'c-canopy-88x76', what: 'a tree canopy over its trunk, in a place at 32 or 48 px', until: 'the meadow tree prop', w: 88, h: 76, status: 'stand-in' },
  { id: 'c-roof-104x22', what: 'the roof on an outcrop, 104 px wide on the 144 px outcrop of a 48 px place', until: 'the meadow outcrop piece', w: 104, h: 22, status: 'stand-in' },
  { id: 'c-open-night', what: 'the opening screen’s night mist under the land of a first-time player: one painted seamless 192 px tile (a only), two 900 ms frames and a still; four colours of its own', until: 'signed by the art desk, 2026-11-09 (mibi-art 668876d3e)', w: 192, h: 192, status: 'signed' },
  { id: 'c-open-pod-96', what: 'the opening screen’s pod where the partner would stand: 96 px (3× a 32 px master), foot at (48, 92) on the partner ring, two 1200 ms glow frames and a still', until: 'signed by the art desk, 2026-11-09 (mibi-art a23ee74f6)', w: 96, h: 96, status: 'signed' },
];
export const PLATE = { 'c-heart-24': ['red', ['heart', 'h']], 'c-heart-16': ['red', ['heart', 'h']], 'c-face-24': ['stone', ['face', 'f'], 'mini'], 'c-token-48': ['stone', ['token', 't'], 'sprite'],
  'c-sprite-other-32': ['stone', ['mibi', 'm']], 'c-mini-other-12': ['stone', ['m']] };   // each placeholder's plate colour and labels (longest first), and the mibi's own built art it carries ('mini' 12 px, 'sprite' 32 px)
