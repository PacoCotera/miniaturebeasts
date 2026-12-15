// The Home props: pure selectors from the state, the focus and the presentation to the props of the face's Home words (screens/home_frame.c). Props name *what*, never *where*: strings, states, counts, flags and the
// focus targets by id; no rectangle, no measure, no layout rule (the words place everything from home.json). The output is plain JSON: { props (state, regions, focus), requests (none: Home draws no host picture), needs (the needs that hold, in
// their order), targets }. The living window's shared selectors (livingOf, restOf, lightOf,the figure and picture ids) are Idle's and the Vivarium's whole, and stay here.
import * as S from "../state.mjs";
import { frameOf, genomeDigest, restLowOf } from "../genome.mjs";
import { movingIds, playable, movingFigure } from "../moving.mjs";
import { standLook, placedAt, coatOf, coatMaster, COAT_TRAITS } from "../stands.mjs";
import { asset as assetOf, manifest } from "../../../ui/assets.mjs";
import { ownLooks } from "../looks.mjs";
import { layeredStand, standPictureId, standFigure, standVariant, curlFactor, curlPicture, curlOfStand, viewFigureHeight, viewFactor, factorPlace, factorPicture, inkBox } from "../layered-stand.mjs";
import { keyToken } from "../looks.mjs";
import { sceneFactor, sittingKindScale, SCENE_OF_VIEW } from "../scale.mjs";
import { goalWords, statusWords } from "./goal-words.mjs";
import { lightOf } from "../light-curve.mjs";
export { lightOf };   // the light of a moment (the day-cycle curve), where the views and the host look for it
import { readyCrates, bayState } from "../sitting.mjs";
import { roomRegion, roomData, shownRoom, bedOf } from "./room-props.mjs";
import { layers, relitPod, podArea, bgOf } from "./capsule-props.mjs";
import { fill, count, plural, capLine } from "./words.mjs";
import { doesAt } from "../features.mjs";
import * as C from "../care.mjs";
import { req as reqOf, ph as phOf, slotAt } from "./requests.mjs";

// The Library module's region and the request that makes its specimen (build spec 4.2) come from the specimen painter (views/specimen-props.mjs), which the host registers here: the painter stays out of what the intents import
// (they are DOM-free and run as a Node program, intents.test.mjs), and a build with none registered shows the Library's placeholder.
let library = () => ({ region: {}, request: null });
export const setLibrary = (fn) => { library = fn; };
// The species Home's Library module is for (specimen-props.mjs specimenSpecies, the starter's while nothing is found), which the host registers beside the painter; null with none registered: where ✓ on the Library bezel puts the Library's ring
let speciesOfLibrary = () => null;
export const setLibrarySpecies = (fn) => { speciesOfLibrary = fn; };
export const librarySpecies = (st, settings) => speciesOfLibrary(st, settings);

export const hash = (n) => (Math.imul(n + 1, 2654435761) >>> 0) % 65521;
// A mibi's picture id carries its stage (a juvenile takes the art director's stand-in at its size when one is placed): mibi:<genome digest>:<juvenile|adult|elder>:<w>x<h>
export const mibiPictureId = (digest, stage, [w, h], light = "day") => `mibi:${digest}:${stage}:${w}x${h}${light === "day" ? "" : ":" + light}`;   // fix 7: a graded resident names its light (dawn, dusk, night); at day the id is the master's own, unchanged
// An adult or elder without its signed stand takes its species' juvenile stand, 1:1 in its own size (stands.mjs, Composed states, rule 5): the picture is named by the stage and size it is drawn at.
export const lookOf = (st, mb, size, settings) => standLook(S.speciesOf(mb), S.mibiStage(st, mb, settings), size);
// the picture's id and the stage and size it is drawn at, for every caller that names a mibi's picture (the views' requests and the host's swap dither); the light is the scene's (fix 7), the grade's source the master drawn
// A species with a layered stand at the place (layered-stand.mjs) draws each mibi as itself: the picture is the stand's variant for the mibi's drawn looks (looks.mjs drawnLooks), named by that variant, so two mibis with the same looks
// are one picture and a child that is read later is a new one; the request carries the looks. Every other stand is the species' own, named by the genome's digest, as before.
// A pose (layered-stand.mjs poseFor) is the pose's name, or poseFor's { pose, owed } itself; the anchor by default. A pose that is not the anchor is part of the stand's variant, so of the id.
const poseName = (pose) => (typeof pose === "string" ? pose : pose?.pose ?? "anchor");
// the coat a mibi is drawn in (stands.mjs coatOf), or null for the painted coat; the kinds with no coat trait never read the looks
const coatFor = (sp, mb) => (COAT_TRAITS[sp] ? coatOf(sp, ownLooks(frameOf(sp), mb)) : null);
export const mibiPictureOf = (st, mb, size, settings, light = "day", view = "default", pose = "anchor", k = 1) => {
  const sp = S.speciesOf(mb), grown = mb.stage ?? S.mibiStage(st, mb, settings), stand = layeredStand(sp, grown, size, view, poseName(pose));
  if (stand) { const looks = ownLooks(frameOf(sp), mb); return { id: standPictureId(stand, looks, light), stage: grown, size: [...stand.size], looks }; }
  const sf = sceneFit(sp, grown, size, view, poseName(pose), coatFor(sp, mb)); if (sf) return { id: sf.id + (light === "day" ? "" : ":" + light), stage: sf.stage, size: sf.size, factor: sf.f, master: sf.master };
  const pf = poseFit(sp, grown, size, poseName(pose), k, coatFor(sp, mb)); if (pf) return { id: pf.id + (light === "day" ? "" : ":" + light), stage: pf.stage, size: [...size], factor: pf.f, master: pf.master };
  const fac = factorOf(sp, grown, size, view, coatFor(sp, mb)); if (fac) return { id: fac.id + (light === "day" ? "" : ":" + light), stage: fac.stage, size: [...size], factor: fac.f, master: fac.master };
  const { stage, size: drawn } = lookOf(st, mb, size, settings);
  const want = coatFor(sp, mb), base = `mibi-${stage === "juvenile" ? "juvenile" : "adult"}-${sp}-${drawn[0]}x${drawn[1]}`, coat = want && coatMaster(base, sp, want) !== base ? want : null;   // a coat is named only where its master is placed
  return { id: mibiPictureId(genomeDigest(mb.genome) + (coat ? "~" + coat : ""), stage, drawn, light), stage, size: drawn, ...(coat ? { coat } : {}) };
};
// A species with no layered stand in a factor view (the mibi collection's: vivarium, vivariumHouse, vivariumCard; stand-sizes.json `factor`): its stage's signed 304 x 312 stand reduced once by the view's factor, bottom-centred
// in the factor's place (96 x 99, 48 x 50, 144 x 148), never upscaled, never fitted per mibi: { id, stage, f, master }, or null (not a factor view at its place, or no 304 master placed). An elder takes the adult's.
// A pose picture of a kind with no layered stand (release 21c): the pose master (304 x 312: sleep-curled, puff, sniff, dig, glow) fitted into the place, bottom-centred, by the one factor that fits and never up; { id, stage, f, master } or null
// `k` (release 21e, the Sitting's kind scale): the factor every picture of the kind is drawn at in the Sitting (sittingKindScale), 1 elsewhere; below 1 the stand's own master is placed the same way, so the kind keeps one scale
function poseFit(sp, stage, size, pose, k = 1, coat = null) {
  const anchor = !pose || pose === "anchor"; if (anchor && k === 1) return null;
  const ms = stage === "juvenile" ? "juvenile" : "adult", master = coatMaster(anchor ? `mibi-${ms}-${sp}-304x312` : `mibi-${ms}-${sp}-${pose}-304x312`, sp, coat); if (!placedAt(master, 304, 312)) return null;
  const f = Math.min(1, size[0] / 304, size[1] / 312) * k;
  return { id: `mibi:${sp}~${keyToken(`pose|${master}|${size[0]}x${size[1]}${k === 1 ? "" : `|k${k}`}`)}:${ms}:${size[0]}x${size[1]}`, stage: ms, f, master };
}
// The Sitting's one scale per kind (art desk 2026-11-06 19:52): every picture of a kind is drawn at its stand's factor (1 in Habitat, the same 304 x 312 cut), never fitted to the window per pose; the figure's box (the ink of the
// master, shadow and drops included) is at most `cap` [0.55, 0.65] of the window's width and height, and when any pose of the kind (either stage) would pass it the whole kind is drawn smaller by the one factor that fits the widest/tallest.
export { sittingKindScale };   // the cap now lives with the scale table (scale.mjs, release 21h2: R21-SCALE)
// A mibi in a scene (the Habitat, the Sitting, Home, Idle, the Vivarium's rooms): the kind's 304 x 312 coat picture of the pose (the stand in the coat when the pose has none) reduced by the kind's one scale for the scene (scale.mjs), feet
// on the ground line, in the place's box (or the smallest that holds it): { id, stage, f, master, size } or null (not a scene view, or no picture placed)
function sceneFit(sp, stage, size, view, pose, coat = null) {
  const scene = SCENE_OF_VIEW[view]; if (!scene) return null;
  const ms = stage === "juvenile" ? "juvenile" : "adult", f = sceneFactor(sp, ms, scene); if (!f) return null;
  const anchor = !pose || pose === "anchor", of = (name) => coatMaster(name ? `mibi-${ms}-${sp}-${name}-304x312` : `mibi-${ms}-${sp}-304x312`, sp, coat);
  let master = of(anchor ? "" : pose); if (!placedAt(master, 304, 312)) master = of(""); if (!placedAt(master, 304, 312)) return null;   // a pose with no picture shows the stand in the coat
  const sz = [Math.max(size[0], Math.ceil(304 * f - 1e-9)), Math.max(size[1], Math.ceil(312 * f - 1e-9))];
  return { id: `mibi:${sp}~${keyToken(`scene|${master}|${scene}|${f}|${sz.join("x")}`)}:${ms}:${sz[0]}x${sz[1]}`, stage: ms, f, master, size: sz };
}
function factorOf(sp, stage, size, view, coat = null) {
  const f = viewFactor(view), fp = factorPlace(view); if (!f || !fp || fp[0] !== size[0] || fp[1] !== size[1]) return null;
  const ls = standLook(sp, stage === "elder" ? "adult" : stage, [304, 312]); if (ls.step === 3 || ls.size.join("x") !== "304x312") return null;   // an adult with no stand of its own is its species' juvenile stand (stands.mjs, rule 5)
  const ms = ls.stage === "juvenile" ? "juvenile" : "adult", master = coatMaster(`mibi-${ms}-${sp}-304x312`, sp, coat);
  return { id: `mibi:${sp}~${keyToken(`factor|${master}|${f}`)}:${ms}:${size[0]}x${size[1]}`, stage: ms, f, master };
}
// A picture of a mibi in a state the collection's views mark on the figure itself (the collection v2 design §5, §6): `dark` (a traveller: its colours darkened x 0.55), `cold` (tucked away: its palette with `sage` mixed in at 12 %,
// precomputed), `outline` (coming out: its 1 px `fog` silhouette, the figure's outline only). The id is the base picture's with its token taken again with the variant, so it stays in its family; { id, request } (the request makes it from the base).
export function mibiVariantReq(req, base, variant) {
  const m = /^(mibi:S\d{2}~)([0-9a-f]{8})(:.*)$/.exec(base.id), id = m ? m[1] + keyToken(`${m[2]}|${variant}`) + m[3] : base.id.replace(/^mibi:/, `mibi:${variant}-`);   // a picture of no stand (the rig's): its id marked with the variant
  return req({ kind: "mibiv", id, variant, base });
}
// A standing mibi's figure, [dx, dy, W, H]: the drawn bbox of its composed figure in its picture, or null when the picture is not a layered stand
export const figureOf = (st, mb, size, settings, view = "default", pose = "anchor", k = 1) => {
  const sp = S.speciesOf(mb), grown = mb.stage ?? S.mibiStage(st, mb, settings), stand = layeredStand(sp, grown, size, view, poseName(pose));
  if (!stand) { const sf = sceneFit(sp, grown, size, view, poseName(pose), coatFor(sp, mb)); if (sf) return factorPicture(assetOf(sf.master), sf.f, sf.size, sf.id).figure;
    const fac = poseFit(sp, grown, size, poseName(pose), k, coatFor(sp, mb)) ?? factorOf(sp, grown, size, view, coatFor(sp, mb)); return fac ? factorPicture(assetOf(fac.master), fac.f, size, fac.id).figure : null; }   // a factor view's reduced master: the ink of the same reduction
  return standFigure(stand, ownLooks(frameOf(sp), mb));
};
// A sleeper's curl at the stand's scale (the owner's full-size ruling), with its own shadow: { id, figure, request }, or null when no curl master is placed. A species with a layered stand composes its `curl` pose in the mibi's own looks at the
// stand's scale; every other species reduces its 304 curl master by the factor its standing picture gets, look.size[0] / 304 × viewH / slot[1] (0.168 adult, 0.122 juvenile). `nap` is the nap pose's ink box, no longer read here.
export function curlOfMibi(st, mb, nap, slot, settings, light, view) {
  if (SCENE_OF_VIEW[view]) {   // release 21h2 (R21-SCALE, N): the sleeper is the kind's asleep picture (the 304 coat curl, the young's own) at the kind's factor for the scene, like every pose; the old tiny sleeper sprites are retired
    const p = mibiPictureOf(st, mb, slot, settings, light, view, "curl"); if (!p.factor) return null;
    let request = null; mibiReq((q) => { request = q; return q.id; }, st, mb, slot, settings, light, view, "curl");
    return { id: p.id, figure: figureOf(st, mb, slot, settings, view, "curl"), request };
  }
  const look = lookOf(st, mb, viewFactor(view) ? [304, 312] : slot, settings); if (look.step === 3) return null;   // a factor view reduces the 304 cut: its stand is the 304's
  const sp = S.speciesOf(mb), ms = look.stage === "juvenile" ? "juvenile" : "adult", master = coatMaster(`mibi-${ms}-${sp}-curl-304x312`, sp, coatFor(sp, mb)), vh = viewFigureHeight(look.stage, view); if (!vh && !viewFactor(view)) return null;
  const lay = layeredStand(sp, look.stage, [304, 312], view, "curl"), looks = lay && ownLooks(frameOf(sp), mb);
  const src = lay ? curlOfStand(lay, looks) : assetOf(master); if (!src) return null;
  const f = lay ? 1 : viewFactor(view) ?? look.size[0] / 304 * vh / slot[1], tag = lay ? standVariant(lay, looks).key : master;   // a factor view: the curl master at the view's factor, as its stand
  const pic = curlPicture(src, sp, look.stage, f, view, `${tag}|${look.stage}`); if (!pic.figure) return null;
  const day = `mibi:${sp}~${keyToken(`curl|${tag}|${view}|${f}`)}:${ms}:${pic.w}x${pic.h}`;
  return { id: day + (light === "day" ? "" : ":" + light), figure: pic.figure, request: { kind: "curl", id: day + (light === "day" ? "" : ":" + light), day, master, species: sp, stage: look.stage, view, factor: f, ...(lay ? { looks } : {}), ...(light === "day" ? {} : { light }) } };
}
// The request carries the pose only when it is not the anchor, and `owed` (poseFor's "habit key <habit>") when the pose given has one: a scene showing it is refused as a golden (main.mjs snapshot)
export const mibiReq = (req, st, mb, size, settings, light = "day", view = "default", pose = "anchor", k = 1) => { const p = mibiPictureOf(st, mb, size, settings, light, view, pose, k), name = poseName(pose), owed = typeof pose === "string" ? null : pose?.owed; return req({ kind: "mibi", id: p.id, mibi: mb.id, stage: p.stage, species: S.speciesOf(mb), size: p.size, ...(p.looks ? { looks: p.looks, view } : {}), ...(p.coat ? { coat: p.coat } : {}), ...(p.factor ? { factor: p.factor, master: p.master } : {}), ...(light === "day" ? {} : { light }), ...(name !== "anchor" ? { pose: name } : {}), ...(owed ? { owed } : {}) }); };
// The request object itself (not only its id), for a variant made from it (mibiVariantReq)
export const mibiRequest = (st, mb, size, settings, light = "day", view = "default") => { let r = null; mibiReq((q) => { r = q; return q.id; }, st, mb, size, settings, light, view); return r; };
// The traveller's tile (home.json away, 64 x 64): the kind's own 48 x 48 stand, placed 1:1 (release 21d; the 144 x 152 stand was clipped to its feet in the tile)
const AWAY_PLACE = [48, 48];
const WORD_STAGE =(spec, st) => spec.strings.stages[st] ?? st;

// m: { st, sv, settings, docked, ui: { meet }, focus: id | null, spec home.json, frame frame.json }; the need is state.mjs's needKey, the words are home.json's
// The notice and the action of a need, from strings.needs. A count is spelled to the picture's most; above it the count is dropped.
export function wordsOf(need, spec) {
  if (!need) return { notice: "", action: null };
  const N = spec.strings.needs[need.key]; if (!N) return { notice: "", action: null };   // a key home.json has no words for
  const word = need.n != null && need.n >= 1 && need.n <= need.max ? count(need.n) : "";
  let notice = need.n === 1 && N.noticeOne ? N.noticeOne : N.notice;
  const vals = { count: word, name: need.name, a: need.a, species: need.species, first: need.nameA, second: need.nameB };
  if (need.short && N.short) notice = N.short;
  notice = fill(notice, vals).replace(/\s{2,}/g, " ").trim();
  if (need.short) notice += " " + need.short;
  const shortAction = need.short && N.shortAction ? fill(N.shortAction, vals) + " " + need.short : null;   // pair: the cross is short, so the ✓ word says what is missing (the ✓ still goes to Cross)
  return { notice, action: shortAction ?? fill(N.actions ? N.actions[need.ring === "room.new" ? "add" : "make"] : N.action, vals) };   // full: Add a room or Make room by where its ✓ goes (state.needKey's ring)
}

// The living window's people, shared by Home's glass, Idle's painting and (later) the Vivarium's whole: the residents at home (a seed each, the face steps the walk), the carried set asleep on the bed when docked, and the bed's state and its picture by the light (the Companion's mark is not drawn: the bed's `mark` is always ""). R: the spec's regions (resident sizes, bed rect and sleepers); req/ph: the view's request makers.

// The rest (the game designer's R1): awake or asleep by the Station time, a pure function over the whole household. Each sleep group settles and wakes across a window (rules.windowS) that opens at its light change, one
// resident at a time in the window's order (settle: elder, juvenile, adult; wake: juvenile, adult, elder; inside a stage by seed, then id): member k of n flips at window start + ⌊k·W/n⌋ + (seed mod max(1, ⌊W/(2n)⌋)) s.
// Groups: nocturnal (rules.nocturnal, every stage), early (every elder and rules.early.species, every stage), diurnal (the rest). The diurnal 06:00 wake window holds the diurnal and early groups together.
// here: [{ id, seed, species, stage }]; time: seconds of the day; rules: vivarium.json rules.rest. Returns { <id>: "awake" | "asleep" }.
const secOf = (hhmm) => { const [h, mm] = hhmm.split(":").map(Number); return h * 3600 + mm * 60; };
// The sleep group of a resident (R4b: shownOf reads it too): nocturnal (rules.nocturnal, every stage), early (every elder and rules.early.species), diurnal (the rest).
export const groupOf = (r, rules) => (rules.nocturnal.includes(r.species) ? "nocturnal" : rules.early.stages.includes(r.stage) || rules.early.species.includes(r.species) ? "early" : "diurnal");
export function restOf(here, time, rules) {
  const W = rules.windowS, out = {}, groupOf_ = (r) => groupOf(r, rules);
  const flips = {};   // id -> { settle, wake } in seconds of the day
  const rank = (dir, start, members) => {
    const order = rules.order[dir], n = members.length, slot = Math.max(1, Math.floor(W / (2 * n)));
    members.slice().sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage) || a.seed - b.seed || String(a.id).localeCompare(String(b.id)))
      .forEach((r, k) => { (flips[r.id] ??= {})[dir] = (start + Math.floor(k * W / n) + (r.seed % slot)) % 86400; });
  };
  for (const dir of ["settle", "wake"]) {
    const byStart = new Map(); for (const r of here) { const t = secOf(rules[dir][groupOf_(r)]); if (!byStart.has(t)) byStart.set(t, []); byStart.get(t).push(r); }
    for (const [t, members] of byStart) rank(dir, t, members);
  }
  for (const r of here) { const { settle, wake } = flips[r.id], t = ((time % 86400) + 86400) % 86400; out[r.id] = (settle <= wake ? t >= settle && t < wake : t >= settle || t < wake) ? "asleep" : "awake"; }   // asleep from the settle flip to the wake flip, wrapping midnight
  return out;
}
// The rhythm band of a moment (pure; no clock): { max, sun, loop }. max: the travelling ceiling (vivarium.json rules.day); sun: the sun rest ({ max, stages }) or null; loop: the number of the day loop the time is in, or -1 on the real clock.
// The real clock's bands are by time of day; inside the day loop the light's mood names the band (cloud, full sun), so a retuned loop moves them with it; a loop band without max keeps the real band's ceiling at that time. No rules.day: max null, no sun.
export function bandOf(time, curve, rules) {
  const D = rules?.day; if (!D) return { max: null, sun: null, loop: -1 };
  const t = ((time % 86400) + 86400) % 86400, real = D.real.reduce((m, [at, max]) => (secOf(at) <= t ? max : m), D.real[0][1]);
  const L = lightOf(t, curve), band = (L.mood && D.loop?.[L.mood]) || {}, C = curve.loop, from = secOf(C.from), to = secOf(C.to), ts = Math.floor(t / 60 / curve.step) * curve.step * 60, inLoop = ts >= from && ts <= to;   // lightOf takes the time at the curve's step
  return { max: band.max ?? real, sun: band.sun ?? null, loop: inLoop ? Math.min(Math.floor((ts - from) / (C.minutes * 60)), Math.round((to - from) / (C.minutes * 60)) - 1) : -1 };
}
// ---- R4b: who is shown and who rests (the game designer's the R4b rest rules; vivarium.json rules.show) ----
// Is a resident's sleep group in its night at `time` (seconds of the day; rules: vivarium.json rules): from rules.rest.settle[group] to wake[group], wrapping midnight (the group's phase, not the mibi's own flip, so the ranking does not churn across the 30 minute window).
export function nightOf(r, time, rules) {
  const R = rules.rest, g = groupOf(r, R), a = secOf(R.settle[g]), b = secOf(R.wake[g]), t = ((time % 86400) + 86400) % 86400;
  return a <= b ? t >= a && t < b : t >= a || t < b;
}
// Is a mibi fresh: its roomSince (ms) is set and `now` (ms) is before the first settle time of its group at least show.freshMinS after roomSince. dayStart is local midnight today in ms (now less the seconds of the day); a clock or a time not given: not fresh.
export function freshOf(r, roomSince, now, time, rules) {
  if (!(roomSince > 0) || now == null || time == null) return false;
  const day = 86400000, settle = secOf(rules.rest.settle[groupOf(r, rules.rest)]) * 1000, d0 = now - time * 1000 + settle, base = roomSince + rules.show.freshMinS * 1000;
  return now < d0 + Math.ceil((base - d0) / day) * day;
}
// The residents that rest, in rest order (pure). here: [{ id, stage, born, night, fresh, roomSince }]; ui: { focus, meet } mibi ids or null; rules: vivarium.json rules; max: the most shown.
// Pinned first, in pin order (the focused mibi, ui.meet, then the fresh by roomSince descending and id), up to max; every other resident ranks by its night first, then stage in rest order, then born ascending, then id (restOf's compare); the first (n - max) of that order rest.
export function restersOf(here, ui, rules, max = rules.show.max) {
  const n = here.length, show = rules.show; if (n <= max) return [];
  const byId = new Map(here.map((r) => [String(r.id), r])), pinned = [], add = (id) => { id = id == null ? null : String(id); if (id != null && byId.has(id) && !pinned.includes(id) && pinned.length < max) pinned.push(id); };
  for (const k of show.pin) {
    if (k === "focus") add(ui.focus); else if (k === "meet") add(ui.meet);
    else if (k === "fresh") here.filter((r) => r.fresh).sort((a, b) => b.roomSince - a.roomSince || String(a.id).localeCompare(String(b.id))).forEach((r) => add(r.id));
  }
  const order = (r) => show.rest.indexOf(r.stage);
  return here.filter((r) => !pinned.includes(String(r.id)))
    .sort((a, b) => (b.night ? 1 : 0) - (a.night ? 1 : 0) || order(a) - order(b) || (a.born ?? 0) - (b.born ?? 0) || String(a.id).localeCompare(String(b.id)))
    .slice(0, n - max).map((r) => String(r.id));
}
// { <id>: true | false }: false for each rester.
export function shownOf(here, ui, rules, max = rules.show.max) {
  const rest = new Set(restersOf(here, ui, rules, max)), out = {};
  for (const r of here) out[String(r.id)] = !rest.has(String(r.id));
  return out;
}

// A resident's moving set: { set, walk, shadow } when its species and stage have one and it may play (every cell a placed master, or the developer's "Motion sets (stand-ins)", or the face tests); else "" (a still, main's walk)
export function movingProp(mb, stage, req, m, parts = ["walk", "shadow"]) {
  const sp = S.speciesOf(mb), I = movingIds(sp, stage, mb.look ?? "species", m.light ?? "day"); if (!I || !(m.motionSets || playable(sp, stage))) return "";   // named by the mibi's look (the layer bake): `species` until the bake slot gives mibis a look
  const out = { set: sp }; for (const k of parts) out[k] = req({ kind: "moving", id: I[k] }); return out;
}

// m: { st, sv, settings, light, view, time, now (ms), restRules, rules (vivarium.json rules: rules.show gives the cap), ui: { focus, meet } mibi ids, arrived (the travellers that came home since the walk began), motionSets, noBed, room }. R: the spec's regions; max: Home's own cap (home.json regions.resident.max) when lower than rules.show.max.
// A mibi in the carried set is never drawn in a room (R4b, docked or away): `here` leaves it out, its place stays reserved in the room (state.inRoom) and its tile in the rail says where it is. Resters (shownOf) stay in `residents` with shown false and where they rest
// (restAt: bed, curl or out): the face finishes their trip first. The bed is the resters' alone: a rester that has a curl takes a place on it in rest order (Roots only), and its sleeper is listed in bed.sleepers (rester, shown false) beside its entry in residents.
// A resident in her care pose, held where she is: the picture, her figure, and when the ring starts and ends.
function careProp(room, mb, size, pic) {
  const { st, settings } = room, pose = C.kindOf(mb).pose, figure = figureOf(st, mb, size, settings, room.view ?? "home", pose);
  return { picture: pic(mb, size, pose), ring: C.SPEC.ring.icon, ringDx: C.ringDx(mb, "room"), ringDy: C.ringDy(mb, "room"),
    ...(figure ? { figure } : {}), start: room.care.start, until: room.care.until };
}
export function livingOf(m, R, req, ph, L) {
  const { st, sv, settings } = m, room = m.room ?? st.face?.room ?? 0, hasBed = !m.noBed && !!roomData(room).bed, here = S.homeMibis(st, sv).filter((mb) => mb.room === room);
  const stageOf = (mb) => S.mibiStage(st, mb, settings);
  const sizeOf = (mb) => R.resident[stageOf(mb) === "juvenile" ? "juvenile" : "adult"];
  const pic = (mb, size, pose = "anchor") => mibiReq(req, st, mb, size, settings, m.light, m.view ?? "home", pose);
  // A species with a layered stand draws a moving resident as that stand translated along its path, with no walk cycle, until its atlases carry the layers at world size: it keeps its own coat and marks, at the stand's size
  const standOf = (mb) => layeredStand(S.speciesOf(mb), stageOf(mb), sizeOf(mb), m.view ?? "home");
  const atlasOK = !viewFactor(m.view ?? "home");   // a factor view (the mibi collection's room view, 96/304): the moving sets' atlases are cut at the world size, so every mibi there walks as its stand translated (vivarium.json notes.scale)
  const person = (mb, extra = {}) => {
    const nap = !!extra.nap, kept = nap && !!extra.noCurl; delete extra.nap; delete extra.noCurl;   // kept: a moving nap set draws its own atlas at the old nap size
    const curl = nap && !kept ? curlOfMibi(st, mb, R.bed.sleepers.ink.max, sizeOf(mb), settings, m.light ?? "day", m.view ?? "home") : null;   // a sleeper takes the world-size curl when its nap master is placed
    const standing = nap && !kept && !curl, size = nap && !standing ? R.bed.sleepers.ink.max : sizeOf(mb);   // with no nap picture at all it sleeps as its standing figure, never at the old size
    const look = lookOf(st, mb, size, settings), figure = curl ? curl.figure : nap && !standing ? null : figureOf(st, mb, size, settings, m.view ?? "home");
    return { id: String(mb.id), name: mb.name, stage: look.stage, picture: curl ? req(curl.request) : pic(mb, size), ...(figure ? { figure } : {}), waiting: false, ...extra };
  };
  const rules = m.rules ?? null, rest = m.time != null && m.restRules ? restOf(here.map((mb) => ({ id: String(mb.id), seed: hash(mb.id), species: S.speciesOf(mb), stage: stageOf(mb) })), m.time, m.restRules) : null;   // the residents at home; never one out
  // who is shown (R4b): at most rules.show.max, Home's own cap when lower; the focused mibi and the one met are always among them, then the fresh
  const max = rules ? Math.min(rules.show.max, R.resident.max ?? rules.show.max) : Infinity, ui = { focus: m.ui?.focus ?? null, meet: m.ui?.meet ?? null };
  const rec = rules && m.time != null ? here.map((mb) => { const r = { id: String(mb.id), species: S.speciesOf(mb), stage: stageOf(mb) }; return { id: r.id, stage: r.stage, born: mb.born ?? 0, night: nightOf(r, m.time, rules), fresh: freshOf(r, mb.roomSince, m.now, m.time, rules), roomSince: mb.roomSince ?? null }; }) : [];
  const resters = rules && m.time != null ? restersOf(rec, ui, rules, max) : [], rested = new Set(resters);
  const arrived = new Set((m.arrived ?? []).map(String));
  const residents = here.map((mb) => { const p = person(mb, { seed: hash(mb.id) }), mv = standOf(mb) || !atlasOK ? "" : movingProp(mb, stageOf(mb), req, m); if (mv) { p.moving = mv; const mf = movingFigure(mv.walk); if (mf) p.figure = mf; else delete p.figure; } /* a moving resident's figure is its atlas's (measured once), not its stand's */ if (rest) p.rest = rest[String(mb.id)];
    if (p.rest === "asleep" && !mv) { const c = curlOfMibi(st, mb, R.bed.sleepers.ink.max, sizeOf(mb), settings, m.light ?? "day", m.view ?? "home"); if (c) { p.curl = req(c.request); p.curlFigure = c.figure; } }   // a sleeping resident with a curl draws it in place, its foot on its feet line; on waking it cuts back to its stand
    // a mibi with behaviours at the done features of this room may go and do them (the face's walk; features.json)
    if (m.care && m.care.id === p.id && C.hasCare(mb)) p.care = careProp(m, mb, sizeOf(mb), pic);   // the care moment: her kind's pose
    if (m.view === "vivarium") {   // a mibi of lower vigour rests more in the room view (vivarium.json rules.walk.restMore)
      const does = doesAt(st, mb, room, m.now), low = restLowOf(mb); if (does.length) p.does = does; if (low > 0) p.restLow = low; }
    if (rules) p.shown = !rested.has(p.id);
    if (arrived.has(p.id)) p.enter = "edge";   // a traveller home since the walk began: it walks in from the room's rest edge (rooms.json rest.edge)
    return p; });
  // where each rester rests, in rest order: the bed first (Roots; a place for each, up to sleepers.max), else its own way: a curl (hash(id) mod 100 < show.curl.pct[stage], at most show.curl.max a room) or out. A mibi with no curl picture (a still's nap master, a moving set's nap) always goes out.
  const sleepers = [], curlMax = rules ? rules.show.curl.max : 0; let curled = 0;
  for (const id of resters) {
    const mb = here.find((q) => String(q.id) === id), p = residents.find((q) => q.id === id), mv = standOf(mb) || !atlasOK ? "" : movingProp(mb, stageOf(mb), req, m, ["nap"]);
    const curl = mv ? null : curlOfMibi(st, mb, R.bed.sleepers.ink.max, sizeOf(mb), settings, m.light ?? "day", m.view ?? "home"), has = !!mv || !!curl;   // a curl master is enough: the painted masters (release 21c) are not layered stands
    if (!has) { p.restAt = "out"; continue; }
    if (hasBed && sleepers.length < R.bed.sleepers.max) { const q = person(mb, { seed: hash(mb.id), nap: true, noCurl: !!mv, rester: true, shown: false }); if (mv) q.moving = mv; sleepers.push(q); p.restAt = "bed"; continue; }
    if (hash(mb.id) % 100 < rules.show.curl.pct[p.stage] && curled < curlMax) { curled++; p.restAt = "curl"; if (curl) { p.curl = req(curl.request); p.curlFigure = curl.figure; } }
    else p.restAt = "out";
  }
  // the rhythm bands (rules.day): the travelling ceiling for the face, and in full sun a nap in place for at most sun.max residents. The sun rest is an override here, never in restOf: sleep stays on the real clock (the wall and the close view never call a sun-rester asleep).
  const band = rules?.day && L?.curve && m.time != null ? bandOf(m.time, L.curve, rules) : null;
  if (band?.sun && band.sun.max > 0) {
    const awake = () => residents.filter((p) => p.shown !== false && p.rest !== "asleep").length, pct = rules.show.curl.pct;
    const cands = residents.filter((p) => p.shown !== false && p.rest === "awake" && rest?.[p.id] === "awake" && band.sun.stages.includes(p.stage) && p.id !== String(ui.focus) && p.id !== String(ui.meet) && hash(+p.id) % 100 < pct[p.stage]
      && (p.moving ? !!movingProp(here.find((q) => String(q.id) === p.id), p.stage, req, m, ["nap"]) : !!curlOfMibi(st, here.find((q) => String(q.id) === p.id), R.bed.sleepers.ink.max, sizeOf(here.find((q) => String(q.id) === p.id)), settings, m.light ?? "day", m.view ?? "home")));
    cands.sort((a, b) => hash(+a.id * 8 + band.loop) - hash(+b.id * 8 + band.loop) || a.id.localeCompare(b.id));
    for (const p of cands.slice(0, band.sun.max)) {
      if (awake() < 2) break;
      p.rest = "asleep";
      if (!p.moving) { const c = curlOfMibi(st, here.find((q) => String(q.id) === p.id), R.bed.sleepers.ink.max, sizeOf(here.find((q) => String(q.id) === p.id)), settings, m.light ?? "day", m.view ?? "home"); p.curl = req(c.request); p.curlFigure = c.figure; }
    }
  }
  const bed = !hasBed ? null : {   // the bed is the room's: Roots has one, the other rooms none (the rooms design); the nappers' alone
    state: sleepers.length ? "resting" : "empty",
    picture: bedOf(req, room, m.light),   // the bed of the light, in every state
    sleepers,
  };
  return { residents, sleepers, bed, resters, ...(band?.max != null ? { travel: { max: band.max } } : {}) };
}

// ---- Home: the top bar's words, the line, the two windows and the four stations ----
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// The bar's date and clock from the device's: date { y, m (0 to 11), d }, seconds of the day. "Sat 17 Oct" and "09:41".
export const dateWords = ({ y, m, d }) => `${DAYS[new Date(Date.UTC(y, m, d)).getUTCDay()]} ${d} ${MONTHS[m]}`;
export const clockWords = (secs) => { const h = Math.floor(secs / 3600) % 24, mm = Math.floor(secs / 60) % 60; return String(h).padStart(2, "0") + ":" + String(mm).padStart(2, "0"); };

// The needs that hold, in the order of home.json strings.line.order (the facts of state.needKey's, one each; a soft need is not a need: the goal takes the line). portrait: a sitting crate is ready.
export function homeNeeds(st, sv, settings, ui = {}, now = Date.now()) {
  const out = [], cs = S.bayCrates(st, sv), art = (w) => S.aAn(w).split(" ")[0];
  if (S.docked(st) && cs.length) out.push({ key: "crates", n: cs.length, max: 3, act: "cargo" });
  if (S.budReady(st, settings)) out.push({ key: "budReady", act: "incubator" });
  const drying = S.dryingNext(st); if (drying.length) out.push({ key: "drying", n: drying.length, max: 6, act: "pods" });
  if (readyCrates(st, settings, now).length) out.push({ key: "portrait", act: "cargo" });
  const meet = ui.meet != null ? S.mibiById(st, ui.meet) : null; if (meet) out.push({ key: "meet", name: meet.name, act: "meet" });
  const cn = S.crossNeed(st, sv, settings); if (cn) out.push({ key: "pair", nameA: cn.a.name, nameB: cn.b.name, id: cn.a.id, short: cn.short, act: "cross" });   // two adults at home could cross: above new pods and a pod that can be incubated
  const unseen = st.tray.filter((p) => !p.idd && !p.seen); if (unseen.length) out.push({ key: "newPods", n: unseen.length, max: 6, act: "pods" });
  const glint = st.tray.filter((p) => S.podGlints(st, p)); if (glint.length) out.push({ key: "glints", n: glint.length, max: 6, act: "pods" });
  if (st.waiting.length) out.push({ key: "waitingPods", n: st.waiting.length, max: 6, act: "pods" });
  const grow = couldIncubate(st, settings); if (grow) out.push({ key: "couldGrow", species: S.spName(grow), a: art(S.spName(grow)), act: "pods" });
  return out;
}
// The pod that could be incubated now (read, the price in hand), or null: needKey's couldGrow with no short.
function couldIncubate(st, settings) {
  const grown = st.tray.filter((p) => p.idd && p.read.length && !st.bud); if (!grown.length) return null;
  const c = S.growCost(st, {}, settings); return S.canPay(st, c.e, 0, c.s) ? grown[0] : null;
}

// The Vivarium window's people (build spec section 3): the residents at home that walk, at most five shown (rules.show.max, and what fits at 1x: home.json regions.resident.max; the mibi being met, ui.meet, always among them, then the fresh, then by who rests
// last: views/home-props.mjs shownOf), in bay order; the rest stay in the props with shown false and the face walks them out; the picture of the light; the one event tag (ui.meet: born or grown up); the first mibi out on a trip in the away frame, its stand's figure at its world size.
function glassOf(m, spec, frame, housed, requests) {
  const { st, sv, settings } = m, R = spec.regions, light = m.light ?? "day", docked = !!m.docked, req = reqOf(requests);
  const ph = phOf(req, "its master (station-layouts.md, The Vivarium: the whole)");
  const meet = m.ui?.meet != null ? String(m.ui.meet) : null, room = shownRoom(st, m.ui?.meet ?? null), lw = livingOf({ st, sv, settings, docked, light, view: "home", noBed: true, room, time: m.time, now: m.now, restRules: m.restRules, rules: m.rules, ui: { meet }, arrived: m.arrived, motionSets: m.motionSets }, { resident: m.ui?.narrow && spec.narrow?.regions?.resident?.max != null ? { ...R.resident, max: spec.narrow.regions.resident.max } : R.resident, bed: { sleepers: { ink: { max: R.resident.asleep.ink } } } }, req, ph, frame.light);   // the upright phone's window (home.json narrow) holds fewer
  const bayOf = new Map(housed.map((mb) => [String(mb.id), mb.bay]));
  const residents = lw.residents.slice().sort((a, b) => bayOf.get(a.id) - bayOf.get(b.id));
  const region = roomRegion(req, room, light, { st, now: m.now }), glass = { picture: region.base };
  if (meet != null && residents.some((p) => p.id === meet)) glass.tag = meet;
  const out = housed.slice().sort((a, b) => a.bay - b.bay).find((mb) => S.isAway(st, sv, mb));
  if (out) { const size = AWAY_PLACE, p = mibiPictureOf(st, out, size, settings, light, "home"), fig = figureOf(st, out, size, settings, "home"); glass.away = { picture: mibiReq(req, st, out, size, settings, light, "home"), figure: fig ?? [0, 0, ...p.size] }; }
  return { glass, residents, room: region, travel: lw.travel };
}

// m: { st, sv, settings, docked, ui, focus: id | null, time (seconds of the day), date { y, m, d }, now (ms), place, spec home.json, frame frame.json }
export function homeBuild(m, spec, frame) {
  const { st, sv, settings } = m, now = m.now ?? Date.now(), Sg = spec.strings, T = Sg.stations, docked = !!m.docked;
  const needs = homeNeeds(st, sv, settings, m.ui ?? {}, now), requests = [];
  // the stations: the lines and the lamp
  const req = reqOf(requests), slot = (master, size) => slotAt(req, master, [0, 0, ...size], "its master (build spec section 9)");
  const pods = (() => {
    const n = st.tray.length, seen = new Set(st.tray.filter((q) => q.idd || st.knownIds.includes(S.speciesOf(q))).map((q) => S.speciesOf(q))), k = seen.size;
    const amber = st.tray.some((p) => !p.idd && !p.seen) || st.tray.some((p) => S.podGlints(st, p));
    const podSize = spec.regions.rackPod.size;   // the case's six slots: a pod in a slot is its layered rack pod (a species not yet known shows the unknown pod); a glint on a pod that has one
    const wells = Array.from({ length: 6 }, (_, i) => { const q = st.tray[i]; if (!q) return { pod: "", glint: "" }; const sp = q.idd || st.knownIds.includes(S.speciesOf(q)) ? S.speciesOf(q) : null;
      return { pod: req({ kind: "rackpod", id: `rackpod:${sp ?? "unknown"}`, species: sp, size: podSize }), glint: q.idd && S.podGlints(st, q) ? req({ kind: "star", id: "star:12" }) : "" }; });
    return { line1: n ? fill(T.pods.count, { n }) : T.pods.empty, line2: n && k >= 2 ? fill(T.pods.kinds, { k }) : "", lamp: amber ? "needsYou" : "off", slots: Math.min(n, 6), wells };
  })();
  const incubator = (() => {
    const bud = st.bud, ready = S.budReady(st, settings), state = !bud ? "empty" : ready ? "ready" : "growing", name = bud ? S.spName(bud) : "", I = T.incubator, grow = !bud && couldIncubate(st, settings);
    const left = state === "growing" ? S.budMinutesLeft(st, settings, now) : 0;   // the same minutes as the goal line, in the place it points to (note 9)
    return { state, line1: state === "empty" ? I.empty : state === "growing" ? fill(I.growing, { Species: name }) : I.ready, line2: state === "empty" ? (grow ? I.canIncubate : "") : state === "growing" ? (left < 1 ? I.readyUnderMinute : fill(I.readyIn, { n: left })) : fill(I.species, { a: S.aAn(name).split(" ")[0], Species: name }), lamp: ready ? "needsYou" : "off", capsule: capsuleOf(req, spec.regions.incubator.capsule, state, bud, ready ? 1 : S.budProgress(st, settings, now)) };
  })();
  const companion = (() => {
    const c = S.carriedIds(st, sv), id = c.includes(sv?.lead) ? sv.lead : c[0] ?? null, mb = id == null ? null : S.mibiById(st, id), C = T.companion, P = spec.regions.companion.plates, pr = docked ? S.probeNow(st, sv) : null;
    const plates = pr ? { count: Math.min(pr.smax, P.max), whole: Math.min(pr.shield, pr.smax, P.max), wholePicture: slot(P.pictures.whole, P.size), lostPicture: slot(P.pictures.lost, P.size) } : null;   // docked only: the Probe's plates, whole then lost
    return { state: docked ? "docked" : "away", line1: mb ? fill(docked ? C.docked : C.away, { name: mb.name }) : docked ? C.dockedNoName : C.awayNoName, line2: "", lamp: "off", ...(mb ? { name: mb.name } : {}), picture: slot(`companion-upright-${docked ? "docked" : "away"}-28x46`, spec.regions.companion.picture), ...(plates ? { plates } : {}) };
  })();
  const bay = (() => {
    const cs = S.bayCrates(st), bs = bayState(st, sv, settings, now), B = T.bay, trips = new Set(cs.map((c) => c.turn)).size;   // bayState: the walk crates while docked and the portrait crates that are ready; amber when anything waits
    const waiting = cs.length > 0 || bs.sitting > 0, rc0 = readyCrates(st, settings, now)[0], pname = rc0 ? S.mibiById(st, rc0.mibiId)?.name ?? "" : "";
    return { state: waiting ? "waiting" : "clear", berths: bs.sitting ? 4 : 3, crates: Math.min(cs.length, 3), pictures: { shut: slot("berth-shut-26x24", [26, 24]), crate: slot("berth-crate-26x24", [26, 24]), portrait: slot("berth-portrait-18x24", [18, 24]) }, line1: cs.length ? fill(plural(cs.length, B.waitingOne, B.waiting), { n: cs.length }) : bs.sitting ? B.portrait : B.clear, line2: cs.length ? (trips <= 1 ? B.lastTrip : fill(B.trips, { n: trips })) : bs.sitting ? (pname ? fill(B.portraitName, { name: pname }) : B.portraitNoName) : "", lamp: bs.amber ? "needsYou" : "off" };
  })();
  // the windows: the Vivarium's readout (each part only when non-zero; "all on a trip" when nobody is home)
  const housed = S.housed(st), onTrip = housed.filter((mb) => S.isAway(st, sv, mb)).length, atHome = housed.length - onTrip, R = Sg.readout;
  const living = glassOf(m, spec, frame, housed, requests);
  const drawnN = living.residents.filter((p) => p.shown !== false || p.restAt === "curl").length;   // release 22 (D3): the words count the figures the window draws; when fewer are drawn than are at home they say "k of n"
  const readout = !housed.length ? "" : atHome === 0 ? R.allTrip : [atHome ? (drawnN < atHome ? fill(R.homeSome, { k: drawnN, n: atHome }) : fill(R.home, { n: atHome })) : "", onTrip ? fill(R.trip, { m: onTrip }) : ""].filter(Boolean).join(R.sep);
  // the focus: the six targets and the Settings knob last, the ring on `cur` or nowhere
  const lib = library(st, settings, spec); if (lib.request) { requests.push(lib.request); requests.push({ kind: "star", id: "star:12" }); }   // the Library's specimen (build spec 4.2) and the glint on a bead found since it was last opened
  const targets = ["vivarium", "library", "pods", "incubator", "companion", "bay", "settings"].map((id) => ({ id, group: id }));
  const cur = m.focus && targets.some((t) => t.id === m.focus) ? m.focus : "room";
  const line = lineOf(m, spec, frame, { cur, needs, docked, companion });
  const regions = { bar: { place: m.place ?? "", date: m.date ? dateWords(m.date) : "", clock: m.time != null ? clockWords(m.time) : "" }, line, vivarium: { readout }, library: lib.region, glass: living.glass, room: living.room, residents: living.residents, ...(living.travel ? { travel: living.travel } : {}), pods, incubator, companion, bay };
  return { props: { state: "home", regions, focus: { cur, targets } }, requests, needs, targets };
}

// ---- the line (home.json strings.line) ----
// At rest: the needs (at most two: the first by its action with the ✓ cap, the second by its notice), else the goal. On a target: its verb, and its subject if it has one. The Companion away has no verb: it says it is on a trip.
// Each zone of the line is a line of its own and takes its capital (capLine): the action, the notice, the goal, the note and the verb.
function lineOf(m, spec, frame, v) {
  const out = v.cur === "room" ? statusWords(m.sv, v.docked, frame, m.ui?.homeSaid) : null;   // docked mid-expedition, or supplies just home: said above every need and goal
  const line = out ? { goal: out } : lineWords(m, spec, frame, v);
  if (line.needs) line.needs = line.needs.map(capLine);
  if (line.goal) line.goal = { ...line.goal, text: capLine(line.goal.text), plain: capLine(line.goal.plain) };
  for (const k of ["note", "verb"]) if (typeof line[k] === "string") line[k] = capLine(line[k]);
  return line;
}
function lineWords(m, spec, frame, v) {
  const Sg = spec.strings, { cur } = v;
  if (cur === "room") {
    const W = { strings: { needs: Sg.line.needs } };   // Home's own table: each need's action (the first) and notice (the second), the counts spelled
    // the pair need (two names) is the line's first need and alone: as the second it could pass the zone's width with long names, so it waits until it leads
    const needs = v.needs.filter((nd, i) => nd.key !== "pair" || i === 0), lead = needs[0]?.key === "pair" ? needs.slice(0, 1) : needs.slice(0, spec.regions.line.needs);
    if (lead.length) return { needs: lead.map((nd, i) => { const w = wordsOf(nd, W); return i === 0 ? w.action : w.notice; }) };
    const goal = S.goalKey(m.st, m.sv, m.settings), g = goal && goalWords(goal, !!m.docked, frame);
    return g ? { goal: g } : {};
  }
  if (cur === "companion" && !v.docked) return { note: Sg.notes.companionAway };
  return { verb: Sg.actions[cur] };
}

// The Incubator station's capsule (build spec section 4.3 and 11.4): the painted capsule at 56 x 86, its layers by the state (the interior and the shell always; the bud's relit pod inside while growing or ready; the glass while growing; the door
// open while it is not growing; the bar lit to the bud's progress, from its first pixel, the whole bar when ready). The places are home.json regions.incubator.capsule.
function capsuleOf(req, C, state, bud, progress) {
  const L = layers(req, C.size, ["interior-day", "shell", "door-open", "bar-lit", "glass-closed"]), area = podArea(C.podHeight), out = { interior: L["interior-day"], shell: L.shell, door: L["door-open"], bar: L["bar-lit"], glass: L["glass-closed"], barPx: state === "empty" ? 0 : Math.max(1, Math.floor(C.bar.max * progress)) };
  if (bud) Object.assign(out, { pod: relitPod(req, { species: bud.species, variant: "pod", light: "day", h: C.podHeight, area, bg: bgOf({ id: L["interior-day"], at: [0, 0] }, C.foot, area.anchor) }), podSize: area.size, podAnchor: area.anchor });
  return out;
}
