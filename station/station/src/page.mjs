// Her page (station-walk-4 pictures 3 and 4; build step 2a): a hatched mibi on the reading screen. One screen draws a pod and a mibi alike (views/reading-props.mjs, reading-pictures.mjs): the mibi stands in the
// chamber, the rail below holds every chapter of her kind, the chapter in hand is drawn in step 1's shapes. The subject is a view of the mibi that looks like a read pod (`pagePod`); nothing of hers is copied.
//   ui.pods.page  the mibi's id while her page is open, else null
import * as S from "./state.mjs";
import { coatFacesLeft } from "./stands.mjs";

// A chapter that is shut: sealed, and the settings do not open sealed chapters.
export const sealedShut = (ch, settings) => !!ch.sealed && !settings.sealedOpen;
export const PAGE_PREFIX = "mibi:";
export const isPageId = (id) => typeof id === "string" && id.startsWith(PAGE_PREFIX);
// The mibi as the reading screen takes a pod: identified, every field the screen reads kept by reference. Its id is the page's picture key ("mibi:<id>"), never a pod's.
export function pagePod(st, mibiId) {
  const m = S.mibiById(st, mibiId); if (!m || m.released) return null;
  return { ...m, id: PAGE_PREFIX + m.id, mibi: m.id, idd: true, first: [], page: true, read: S.pageRead(m) };   // what her page shows as read is her page's own state (state.mjs pageOf), not the game's read-at-birth
}

// Places on her body, per kind (data, Loika first; a kind with no entry has no place, and the page marks nothing): the chapter that has a place, and where on her body it is as a fraction of the body's box
// (x from the left, y from the top). A mark is interface drawn by code (a ring), never art; a place's own picture would be an [art] slot.
export const PLACES = {
  S01: { face: { at: [0.7, 0.38], name: "head" }, coat: { at: [0.46, 0.6], name: "flank" }, "legs-tail": { at: [0.5, 0.86], name: "legs" } },
};
// Her page's marks on the stage picture, in lp of the phone window (530 x 600; the accepted walk-3-page, station-walk-2 pages/walk-3-page.html): per kind, per chapter, where its chip stands (`at`) and the leader
// line from the chip to the part of her body it reads (`line`: x1, y1 at the chip, x2, y2 on the body). The body stands at left 52, top 78, 384 px wide. A chapter with no entry has no chip.
export const PAGE_BODY_BOX = { x: 52, y: 78, w: 384 };
export const PAGE_SPOTS = {
  S01: { shape: { at: [394, 72], line: [382, 82, 326, 128] }, face: { at: [476, 224], line: [462, 232, 412, 258] }, coat: { at: [72, 222], line: [98, 250, 140, 282] }, "legs-tail": { at: [48, 388], line: [62, 392, 104, 408] } },
};
// The seven kinds after the Loika: the part of her stand each chapter reads, in pixels of the 304 x 312 stand (x, y): the shape's
// signature feature, the face just under the near eye (never on it), the coat on the flank (a clean stretch of the coat crops),
// the hind legs. The chips stand where the Loika's do; the leader runs from each chip to the point, where the chapter's ring stands.
const CHIPS = {
  shape: { at: [394, 72], from: [-12, 10] }, face: { at: [476, 224], from: [-14, 8] },
  coat: { at: [72, 222], from: [26, 28] }, "legs-tail": { at: [48, 388], from: [14, 4] },
};
// a kind whose signature feature stands at the far side (the Tuikis' tail bulb, the Azkon's tail curl) has the shape's chip
// on that side, so its leader does not cross her face, and the coat's chip below it: the standard coat chip (72, 222) sits on that feature
const FAR_SHAPE = { shape: { at: [66, 62], from: [10, 12] }, coat: { at: [36, 306], from: [26, 18] } };
const scale = PAGE_BODY_BOX.w / 304;
const spotsAt = (points, own = {}) => Object.fromEntries(Object.entries(CHIPS).map(([chapter, standard]) => {
  const chip = own[chapter] ?? standard, [px, py] = points[chapter];
  const x = Math.round(PAGE_BODY_BOX.x + px * scale), y = Math.round(PAGE_BODY_BOX.y + py * scale);
  return [chapter, { at: chip.at, line: [chip.at[0] + chip.from[0], chip.at[1] + chip.from[1], x, y] }];
}));
Object.assign(PAGE_SPOTS, {
  S02: spotsAt({ shape: [215, 55], face: [227, 155], coat: [105, 185], "legs-tail": [60, 245] }),
  S03: spotsAt({ shape: [45, 100], face: [180, 122], coat: [145, 205], "legs-tail": [120, 262] }, FAR_SHAPE),
  S07: spotsAt({ shape: [35, 100], face: [215, 128], coat: [90, 170], "legs-tail": [65, 262] }, FAR_SHAPE),
  S08: spotsAt({ shape: [95, 100], face: [222, 188], coat: [122, 177], "legs-tail": [140, 270] }),
  S12: spotsAt({ shape: [215, 95], face: [227, 171], coat: [125, 200], "legs-tail": [135, 268] }),
  S17: spotsAt({ shape: [215, 50], face: [165, 185], coat: [110, 235], "legs-tail": [140, 292] }),
  S20: spotsAt({ shape: [200, 60], face: [205, 175], coat: [120, 175], "legs-tail": [125, 262] }),
});
// A Loika whose picture faces left (coatFacesLeft) takes the mirror of every mark; the mirror of her Face chip (476) falls past
// the picture's left edge. So her Face has its own place, in the right-facing equivalent (markSpots mirrors it):
// the chip inside the picture, the line on her cheek fur.
// A right-facing Loika's Face chip (476) stands at the picture's right edge, its ring and glow cut: the chip comes in to the same 450.
const FACE_FACING_LEFT = { S01: { at: [450, 224], line: [436, 232, 382, 267] } };
const FACE_FACING_RIGHT = { S01: { at: [450, 224], line: [436, 232, 412, 258] } };
export const pageSpotsOf = (species, left = false) => Object.entries(PAGE_SPOTS[species] ?? {})
  .map(([chapter, s]) => ({ chapter, ...s, ...(chapter === "face" ? (left ? FACE_FACING_LEFT : FACE_FACING_RIGHT)[species] : null) }));
// Her chapter's close up (station-match-5; the accepted walk-4-scale): where the ring stands on her body, as a fraction of her body's picture (x from the left, y from the top). The Coat's is the accepted picture's own (where her
// dark coat meets her cream); the Face's is her near eye (as the Tepor's, whose page has no leader): the Face traits are mostly the eye; the others are the end of each chapter's leader on her page (PAGE_SPOTS), a kind with none puts it in the middle.
// loika-page-coat-1: the Loika's coat is on her back, where the saddle lies (was [0.533, 0.612], the neck and chest, off the saddle).
// The Azkon's, Wickle's and Tuliko's Face is their near eye, from art (bus 2c6da96617), good to about 0.015.
// stand(x, y): a point of her 304 x 312 stand picture as a fraction of it (read off the signed stand picture)
const stand = (x, y) => [x / 304, y / 312];
// The Rupar's and the Untuva's Face is the near eye. The Wickle's Coat is her chest fur, away from the rim of her body, and her Shape is
// the plume's curl. A Legs & tail ring stands above the picture's foot (the ring is 110 of its 539 lp, so a stand point below
// y 262 is cut by the foot).
const CLOSE_OWN = {
  S01: { coat: [0.30, 0.52], face: [0.589, 0.435] }, S02: { face: stand(193, 172), "legs-tail": stand(85, 228) },
  S03: { face: stand(202, 97) }, S05: { face: [0.634, 0.30] },
  S07: { face: [0.727, 0.337], "legs-tail": stand(134, 272) },   // the Azkon's: her near front leg, lit
  S08: { face: stand(227, 169), "legs-tail": stand(148, 262) }, S12: { face: stand(203, 182) },
  S17: { face: [0.530, 0.497], coat: stand(150, 225), shape: stand(168, 50), "legs-tail": stand(160, 258) },
  S20: { face: [0.689, 0.450], "legs-tail": stand(182, 258) },
};
// Her page's trait that is not its chapter's part (her chapter's lens only; the Loika's chapters keep their places): the head, the torso,
// the tail, the plume's curl and the gap between her eyes, where the chapter's ring would stand on another part.
const PAGE_TRAIT = {
  // the plain crown's middle (the signed larger crown's is REACH_SHAPE's)
  S01: { "signature-size": [0.565, 0.10], "signature-count": [0.565, 0.10] },
  S03: {
    head: stand(232, 72), "eye-spacing": stand(238, 91), "torso-girth": stand(185, 200),
    "signature-size": stand(43, 108), "signature-curl": stand(43, 108),
    "tail-length": stand(60, 175), "tail-girth": stand(60, 175),
  },
  S07: {
    head: stand(235, 108), "eye-spacing": stand(247, 103), "torso-girth": stand(150, 190),
    "signature-size": stand(40, 100), "signature-curl": stand(40, 100),
    "tail-length": stand(40, 140), "tail-girth": stand(40, 140),
  },
  S12: {
    head: stand(210, 145), "eye-spacing": stand(232, 177), "torso-girth": stand(150, 215),
    "signature-size": stand(205, 55), "signature-curl": stand(205, 55),
  },
  S02: { head: stand(200, 118), "torso-girth": stand(140, 215), "eye-spacing": stand(232, 168) },
  S08: {
    head: stand(200, 130), "eye-spacing": stand(247, 168), "torso-girth": stand(125, 195),
    "tail-length": stand(34, 214), "tail-girth": stand(34, 214),
  },
  S17: {
    head: stand(160, 125), "torso-girth": stand(150, 225), "signature-curl": stand(168, 50), "eye-spacing": stand(182, 160),
    "tail-length": stand(120, 252), "tail-girth": stand(120, 252),
  },
  S20: {
    head: stand(210, 108), "torso-girth": stand(190, 205), "eye-spacing": stand(244, 140),
    "tail-length": stand(45, 203), "tail-girth": stand(45, 203),
  },
};
// A trait whose place is not its chapter's: the Library's page for a kind rings the trait in hand,
// so the Shape chapter's Head sits on the head and not on the crown its other traits share.
// The Rupar's Signature size looks at its row of back plates, from nearer: two or three whole plates fit (the zoom is in px)
const RUPAR_LEG = stand(148, 281);   // the Rupar's legs: the ring on her near front leg (ochre foot), its foot and the ground in the disc
const TULIKO_LEG = stand(165, 258);   // the Tuliko's legs: the ring on her near hind leg (leg through the disc), not the belly between the legs
const CLOSE_TRAIT = {
  S01: { head: PLACES.S01.face.at }, S17: { "signature-curl": stand(168, 50) },
  S08: { "signature-size": [0.355, 0.295], "leg-length": RUPAR_LEG, "leg-girth": RUPAR_LEG },
  S20: { "leg-length": TULIKO_LEG, "leg-girth": TULIKO_LEG },
};
const LENS_ZOOM = { S08: { "signature-size": 390 } };
// Her page's close-up is 800 px wide by default (the disc shows 42 px of her stand), the ring 110 across. A trait whose part is
// wider than that (the gap between the eyes, the head, her side) has its own place lens: `zoom` the picture's width in px, never
// under her page picture's 470 (a lens that makes her smaller is a porthole with a tiny second animal in it); `ring` the ring's
// width, grown until it spans the part. A lens disc is never brighter or darker than the picture it magnifies (pixel desk).
// A trait with no entry keeps the default of all three; the Loika has none.
const place = (zoom, ring) => ({ zoom, ring });
const PAGE_LENS = {
  S02: {
    head: place(470, 170), "torso-girth": place(470, 240), "eye-spacing": place(470, 150),
    "tail-length": place(470, 170), "tail-girth": place(470, 170),
  },
  S08: {
    head: place(470, 170), "torso-girth": place(470, 240), "eye-spacing": place(470, 145),
    "tail-length": place(470, 170), "tail-girth": place(470, 170),
  },
  S17: {
    head: place(470, 170), "torso-girth": place(470, 240), "eye-spacing": place(470, 150),
    "leg-length": place(470, 150), "leg-girth": place(470, 150),
    "signature-size": place(470, 150), "signature-curl": place(470, 150),
  },
  S20: {
    head: place(470, 170), "torso-girth": place(470, 240), "eye-spacing": place(470, 150),
    "leg-length": place(470, 150), "leg-girth": place(470, 150),
    "tail-length": place(470, 170), "tail-girth": place(470, 170),
  },
  S03: {
    head: place(470, 190), "torso-girth": place(470, 250), "eye-spacing": place(470, 170),
    "signature-size": place(470, 130), "signature-curl": place(470, 130),
    "tail-length": place(470, 170), "tail-girth": place(470, 170),
  },
  S07: {
    head: place(470, 170), "torso-girth": place(470, 250), "eye-spacing": place(470, 140),
    "signature-size": place(470, 150), "signature-curl": place(470, 150),
    "tail-length": place(470, 170), "tail-girth": place(470, 170),
  },
  S12: {
    head: place(470, 170), "torso-girth": place(470, 240), "eye-spacing": place(470, 170),
    "signature-size": place(470, 170), "signature-curl": place(470, 170),
  },
};
// The Tuikis's saddle, shaded, bands and patches stands share one pose; her plain and spotted stands (no lay part, lay-plain,
// lay-spots, or no coat) have another, her near eye at stand 173,94.
const NEAR_POSE_LAYS = ["lay-saddle", "lay-gradient", "lay-bands", "lay-patches"];
const plainPose = (species, coat) => species === "S03" && !NEAR_POSE_LAYS.includes(coat?.split("+")[1]);
const PLAIN_PLACE = { S03: { "eye-spacing": place(470, 200) } };
// A young with both copies far (her coat ends "+reach") wears the signed larger picture: the part is bigger and stands elsewhere, so
// the page's close-up of it has its own place and ring, sized from her own part (the Tuikis's bulb: plain 65 stand px, rare 90).
const REACH_PAGE = { S03: { "signature-size": stand(62, 76), "signature-curl": stand(62, 76) } };
const REACH_RING = { S03: { "signature-size": place(470, 170), "signature-curl": place(470, 170) } };
const wearsReach = (coat) => !!coat?.endsWith("+reach");
// the legs: the near front leg's lower edge against the lit ground (its outline shows in light)
const PLAIN_POSE = {
  S03: { face: stand(173, 94), "eye-spacing": stand(226, 92), "leg-length": stand(170, 274), "leg-girth": stand(170, 274) },
};
// the same near front leg in the saddle, shaded, bands and patches stands (their own pose)
const NEAR_POSE = {
  S03: { "leg-length": stand(170, 274), "leg-girth": stand(170, 274) },
};
export const pageLensOf = (species, traitId, dflt, coat = null) => {
  const own = (plainPose(species, coat) && PLAIN_PLACE[species]?.[traitId]) || (wearsReach(coat) && REACH_RING[species]?.[traitId])
    || PAGE_LENS[species]?.[traitId] || {};
  return { d: own.ring ?? dflt.d, zoomW: own.zoom ?? dflt.zoomW };
};
// The Library's picture is cut at the waist where a Legs & tail ring stands: it does not hold the tail or its tip. Those tabs show the
// picture with no ring, never a ring on a part that is not the trait (a per-trait place of the kind, CLOSE_TRAIT, keeps its ring).
const LIBRARY_TAIL = ["signature-curl", "tail-length", "tail-girth"];
// The Wickle's Library picture shows no legs: her Leg length and Leg girth tabs show it with no ring too.
const LIBRARY_NO_LEGS = { S17: ["leg-length", "leg-girth"] };
export const libraryHolds = (species, chapterId, traitId) =>
  !LIBRARY_NO_LEGS[species]?.includes(traitId)
  && (chapterId !== "legs-tail" || !LIBRARY_TAIL.includes(traitId) || !!CLOSE_TRAIT[species]?.[traitId]);
export const lensZoomOf = (species, traitId, dflt) => LENS_ZOOM[species]?.[traitId] ?? dflt;
// A stand with its own crown has its own place: the signed larger crown (stands.mjs, coat "...+reach") carries the ring on its middle leaf.
// Each marking's picture has its own pose, so the place is set per lay picture ("plain" for none). The places are written for the picture
// that faces right; a coat picture that faces left (stands.mjs coatFacesLeft) takes the mirror of x in closeOf,
// so its entry is the right-facing equivalent of where the leaf stands.
const REACH_SHAPE = {
  plain: [0.59, 0.18], "lay-spots": [0.61, 0.16], "lay-saddle": [0.60, 0.17],
  "lay-patches": [0.59, 0.18], "lay-gradient": [0.59, 0.18], "lay-bands": [0.565, 0.18],
};
const CLOSE_REACH = { S01: { shape: REACH_SHAPE } };
const reachPlace = (species, chapterId, coat) => {
  const parts = coat?.endsWith("+reach") ? coat.split("+") : null;
  return parts ? CLOSE_REACH[species]?.[chapterId]?.[parts.length > 2 ? parts[1] : "plain"] : null;
};
export const pageCloseOf = (species, chapterId, traitId, coat) => closeOf(species, chapterId, traitId, coat, true);
export function closeOf(species, chapterId, traitId = null, coat = null, onPage = false) {
  const [x, y] = closeAt(species, chapterId, traitId, coat, onPage); return coatFacesLeft(species, coat) ? [1 - x, y] : [x, y];
}
function poseAt(species, chapterId, traitId, coat, onPage) {
  const plain = plainPose(species, coat), at = (plain ? PLAIN_POSE : NEAR_POSE)[species];
  return (onPage && at?.[traitId]) || (plain && chapterId === "face" ? at.face : null);
}
function closeAt(species, chapterId, traitId, coat, onPage) {
  const reach = reachPlace(species, chapterId, coat); if (reach) return reach;
  const reachOnPage = onPage && wearsReach(coat) && REACH_PAGE[species]?.[traitId]; if (reachOnPage) return reachOnPage;
  const pose = poseAt(species, chapterId, traitId, coat, onPage); if (pose) return pose;
  const own = (onPage ? PAGE_TRAIT : CLOSE_TRAIT)[species]?.[traitId] ?? CLOSE_OWN[species]?.[chapterId]; if (own) return own;
  const s = PAGE_SPOTS[species]?.[chapterId]; return s ? [(s.line[2] - PAGE_BODY_BOX.x) / PAGE_BODY_BOX.w, (s.line[3] - PAGE_BODY_BOX.y) / ((PAGE_BODY_BOX.w * 312) / 304)] : [0.5, 0.5];
}
export const bodyPlaceOf =(species, chapterId) => PLACES[species]?.[chapterId] ?? null;
export const placesOf = (species) => Object.entries(PLACES[species] ?? {}).map(([chapter, p]) => ({ chapter, ...p }));
