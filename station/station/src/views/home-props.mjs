// The Home props: pure selectors from the state, the focus and the presentation to the props of the face's Home words (screens/home_frame.c). Props name *what*, never *where*: strings, states, counts, flags and the
// focus targets by id; no rectangle, no measure, no layout rule (the words place everything from home.json). The output is plain JSON: { props (state, regions, focus), requests (none: Home draws no host picture), needs (the needs that hold, in
// their order), targets }. The living window's shared selectors (livingOf, restOf, lightOf,the figure and picture ids) are Idle's and the Vivarium's whole, and stay here.
import * as S from "../state.mjs";
import { frameOf, genomeDigest, restLowOf } from "../genome.mjs";
import { movingIds, playable, movingFigure } from "../moving.mjs";
import { standLook, placedAt, coatOf, coatMaster, youngMarkedReduced, COAT_TRAITS, coatFacesLeft } from "../stands.mjs";
import { asset as assetOf } from "../../../ui/assets.mjs";
import { ownLooks } from "../looks.mjs";
import { layeredStand, standPictureId, standFigure, standVariant, curlPicture, curlOfStand, viewFigureHeight, viewFactor, factorPlace, factorPicture } from "../layered-stand.mjs";
import { keyToken } from "../looks.mjs";
import { sceneFactor, sittingKindScale, SCENE_OF_VIEW } from "../scale.mjs";
import { lightOf } from "../light-curve.mjs";
export { lightOf };   // the light of a moment (the day-cycle curve), where the views and the host look for it
import { roomData, bedOf } from "./room-props.mjs";
import { layers } from "./capsule-props.mjs";
import { doesAt } from "../features.mjs";
import * as C from "../care.mjs";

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
  const pf = poseFit(sp, grown, size, poseName(pose), k, coatFor(sp, mb), !!pose?.stand);
  if (pf) return { id: pf.id + (light === "day" ? "" : ":" + light), stage: pf.stage, size: [...size], factor: pf.f, master: pf.master };
  const fac = factorOf(sp, grown, size, view, coatFor(sp, mb)); if (fac) return { id: fac.id + (light === "day" ? "" : ":" + light), stage: fac.stage, size: [...size], factor: fac.f, master: fac.master };
  const { stage, size: drawn } = lookOf(st, mb, size, settings);
  const want = coatFor(sp, mb), base = `mibi-${stage === "juvenile" ? "juvenile" : "adult"}-${sp}-${drawn[0]}x${drawn[1]}`, coat = want && (coatMaster(base, sp, want) !== base || (stage === "juvenile" && youngMarkedReduced(sp, want, drawn[0], drawn[1]))) ? want : null;   // a coat is named only where its master is placed
  return { id: mibiPictureId(genomeDigest(mb.genome) + (coat ? "~" + coat : ""), stage, drawn, light), stage, size: drawn, ...(coat ? { coat } : {}) };
};
// A species with no layered stand in a factor view (the mibi collection's: vivarium, vivariumHouse, vivariumCard; stand-sizes.json `factor`): its stage's signed 304 x 312 stand reduced once by the view's factor, bottom-centred
// in the factor's place (96 x 99, 48 x 50, 144 x 148), never upscaled, never fitted per mibi: { id, stage, f, master }, or null (not a factor view at its place, or no 304 master placed). An elder takes the adult's.
// A pose picture of a kind with no layered stand (release 21c): the pose master (304 x 312: sleep-curled, puff, sniff, dig, glow) fitted into the place, bottom-centred, by the one factor that fits and never up; { id, stage, f, master } or null
// `k` (release 21e, the Sitting's kind scale): the factor every picture of the kind is drawn at in the Sitting (sittingKindScale), 1 elsewhere; below 1 the stand's own master is placed the same way, so the kind keeps one scale
// `stand`: the Sitting's stand card: the stand master in her coat, fitted like a pose picture (another anchor at k 1 is not one).
function poseFit(sp, stage, size, pose, k = 1, coat = null, stand = false) {
  const anchor = !pose || pose === "anchor"; if (anchor && k === 1 && !stand) return null;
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
export const mibiReq = (req, st, mb, size, settings, light = "day", view = "default", pose = "anchor",
  k = 1) => { const p = mibiPictureOf(st, mb, size, settings, light, view, pose, k), name = poseName(pose),
  owed = typeof pose === "string" ? null : pose?.owed; return req({ kind: "mibi", id: p.id, mibi: mb.id, stage: p.stage,
  species: S.speciesOf(mb), size: p.size, ...(p.looks ? { looks: p.looks, view } : {}), ...(p.coat ? { coat: p.coat } : {}),
  ...(p.factor ? { factor: p.factor, master: p.master } : {}), ...(light === "day" ? {} : { light }),
  ...(name !== "anchor" ? { pose: name } : {}), ...(owed ? { owed } : {}) }); };
// The request object itself (not only its id), for a variant made from it (mibiVariantReq)
export const mibiRequest = (st, mb, size, settings, light = "day", view = "default") => { let r = null; mibiReq((q) => { r = q; return q.id; }, st, mb, size, settings, light, view); return r; };
// A still goes the way she faces (home.c): her picture turned over for the other way; facesLeft: her coat's picture is painted facing left.
const stillTurn = (req, base, left) => ({ pictureM: mibiVariantReq(req, base, "mirror"), ...(left ? { facesLeft: true } : {}) });
// The living window's people, shared by Home's glass, Idle's painting and (later) the Vivarium's whole: the
// residents at home (a seed each, the face steps the walk), the carried set asleep on the bed when docked, and
// the bed's state and its picture by the light (the Companion's mark is not drawn: the bed's `mark` is always
// ""). R: the spec's regions (resident sizes, bed rect and sleepers); req/ph: the view's request makers.

// The rest (the game designer's R1): awake or asleep by the Station time, a pure function over the whole household. Each sleep group settles and wakes across a window (rules.windowS) that opens at its light change, one
// resident at a time in the window's order (settle: elder, juvenile, adult; wake: juvenile, adult, elder; inside a stage by seed, then id): member k of n flips at window start + ⌊k·W/n⌋ + (seed mod max(1, ⌊W/(2n)⌋)) s.
// Groups: nocturnal (rules.nocturnal, every stage), early (every elder and rules.early.species, every stage), diurnal (the rest). The diurnal 06:00 wake window holds the diurnal and early groups together.
// here: [{ id, seed, species, stage }]; time: seconds of the day; rules: vivarium.json rules.rest. Returns { <id>: "awake" | "asleep" }.
const secOf = (hhmm) => { const [h, mm] = hhmm.split(":").map(Number); return h * 3600 + mm * 60; };
// The sleep group of a resident (R4b: shownOf reads it too): nocturnal (rules.nocturnal, every stage), early (every elder and rules.early.species), diurnal (the rest).
export const groupOf = (r, rules) => (rules.nocturnal.includes(r.species) ? "nocturnal" : rules.early.stages.includes(r.stage) || rules.early.species.includes(r.species) ? "early" : "diurnal");
// One grown mibi stays up in the evening. Who: of the grown mibis at home that are not of the nocturnal group (they are awake at night anyway) and can still be offered a moment this turn, the one whose last care moment
// is longest ago (care.lastTurn, never = -1 first, then the lower id); a kind with a care moment is picked before one without. She is up until she has been offered her moment in the evening (finished or let pass):
// then `st.upTrip` keeps the number of the last ended expedition, and nobody is up until another expedition has ended (a higher number). An older save has no `upTrip`: nobody has had the evening's moment yet.
// `on` (the id of a moment that is on now) keeps her up while it lasts. Returns her id or null; restOf takes it as its last argument and keeps her awake.
export const lastTrip = S.lastTripNum;
const waitsForWalk = (st) => Number.isInteger(st.upTrip) && st.upTrip === lastTrip(st);
function pickUp(st, grown) {
  const open = grown.filter((mb) => C.lastTurn(mb) !== (st.turn | 0)), withCare = open.filter(C.hasCare), pick = (withCare.length ? withCare : open).slice().sort((one, two) => C.lastTurn(one) - C.lastTurn(two) || one.id - two.id)[0];
  return pick ? String(pick.id) : null;
}
export function upOf({ st, sv, settings }, time, rules, on = null) {
  if (time == null || !rules) return null;
  const grown = S.homeMibis(st, sv).filter((mb) => S.mibiStage(st, mb, settings) !== "juvenile" && !rules.nocturnal.includes(S.speciesOf(mb)));
  if (on != null && grown.some((mb) => String(mb.id) === String(on))) return String(on);
  return waitsForWalk(st) ? null : pickUp(st, grown);
}
const recordsOf = (ctx, list) => list.map((mb) => ({ id: String(mb.id), seed: hash(mb.id), species: S.speciesOf(mb), stage: S.mibiStage(ctx.st, mb, ctx.settings) }));
// restOf over a list of the household's mibis (the one place that builds its records): the rule above applied.
// A newcomer: a juvenile who left her capsule while her sleep group was in its night (st.newcomers, written by leaveCapsule: { id, at, trip }).
// She is awake in her room for the rest of that night only: until her group's morning, or until an expedition has ended and docked since (a higher number than `trip`). She is not the one upOf picks.
const newcomerAwake = (ctx, mb, rules, now) => {
  const hit = (ctx.st.newcomers || []).find((row) => String(row.id) === String(mb.id)); if (!hit || hit.trip !== lastTrip(ctx.st) || S.mibiStage(ctx.st, mb, ctx.settings) !== "juvenile") return false;
  const day = new Date(hit.at), at = day.getHours() * 3600 + day.getMinutes() * 60 + day.getSeconds(), group = groupOf({ species: S.speciesOf(mb), stage: "juvenile" }, rules);
  if (!nightOf({ species: S.speciesOf(mb), stage: "juvenile" }, at, { rest: rules })) return false;   // hatched by day: nothing changes
  return now >= hit.at && now < hit.at + (((secOf(rules.wake[group]) - at) % 86400 + 86400) % 86400) * 1000;
};
export function restHere(ctx, time, rules, list, on = null) {
  const up = ctx.view === "idle" ? null : upOf(ctx, time, rules, on);   // the bed (Idle) has nobody up: every sleeper naps
  const out = restOf(recordsOf(ctx, list), time, rules, up), now = Date.now();
  if (ctx.view !== "idle") for (const mb of list) if (newcomerAwake(ctx, mb, rules, now)) out[String(mb.id)] = "awake";   // the bed (Idle) has nobody up: a young one hatched tonight naps there too
  // The only one at home waits up, whatever her stage and the hour, while the player is there (the bed: she naps).
  const home = S.homeMibis(ctx.st, ctx.sv), lone = home.length === 1 ? String(home[0].id) : null;
  if (ctx.view !== "idle" && lone != null && out[lone] !== undefined) out[lone] = "awake";
  return out;
}
// Who is up now only because of the evening's rules, in whichever room: { id, round } (round: the newcomer, not the grown one), or null.
// The room's foot says it; the grown one first.
export function upNow(ctx, time, rules, on = null) {
  const list = S.homeMibis(ctx.st, ctx.sv), plain = restOf(recordsOf(ctx, list), time, rules), now = Date.now();
  const up = upOf(ctx, time, rules, on);
  if (up != null && plain[up] === "asleep") return { id: up, round: false };
  const kid = list.find((mb) => plain[String(mb.id)] === "asleep" && newcomerAwake(ctx, mb, rules, now));
  return kid ? { id: String(kid.id), round: true } : null;
}
// Is she the one who is up in the evening right now (up only because of the rule: without it she would be asleep)? Asked just before her moment is offered.
export const upInEvening = (ctx, time, rules, mibi) => upOf(ctx, time, rules) === String(mibi.id) && restOf(recordsOf(ctx, S.homeMibis(ctx.st, ctx.sv)), time, rules)[String(mibi.id)] === "asleep";
// She was offered her moment in the evening: nobody is up until another expedition has ended.
export const upDone = (st) => { st.upTrip = lastTrip(st); };
// ctx: { st, sv, settings }
export function restOf(here, time, rules, up = null) {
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
  if (up != null && out[up] !== undefined) out[up] = "awake";   // the one who stays up in the evening (upOf)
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

// m: { st, sv, settings, light, view, time, now (ms), restRules, rules (vivarium.json rules: rules.show gives the cap),
// ui: { focus, meet } mibi ids, arrived (the travellers that came home since the walk began), motionSets, noBed, room
// }. R: the spec's regions; max: Home's own cap (home.json regions.resident.max) when lower than rules.show.max.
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
  const rules = m.rules ?? null, rest = m.time != null && m.restRules ? restHere(m, m.time, m.restRules, here, m.care?.id ?? null) : null;   // the residents at home; never one out
  // who is shown (R4b): at most rules.show.max, Home's own cap when lower; the focused mibi and the one met are always among them, then the fresh
  const max = rules ? Math.min(rules.show.max, R.resident.max ?? rules.show.max) : Infinity, ui = { focus: m.ui?.focus ?? null, meet: m.ui?.meet ?? null };
  const rec = rules && m.time != null ? here.map((mb) => { const r = { id: String(mb.id), species: S.speciesOf(mb), stage: stageOf(mb) }; return { id: r.id, stage: r.stage, born: mb.born ?? 0, night: nightOf(r, m.time, rules), fresh: freshOf(r, mb.roomSince, m.now, m.time, rules), roomSince: mb.roomSince ?? null }; }) : [];
  const resters = rules && m.time != null ? restersOf(rec, ui, rules, max) : [], rested = new Set(resters);
  const arrived = new Set((m.arrived ?? []).map(String));
  const residents = here.map((mb) => { const p = person(mb, { seed: hash(mb.id) }), mv = standOf(mb) || !atlasOK ? "" : movingProp(mb, stageOf(mb), req, m); if (mv) { p.moving = mv; const mf = movingFigure(mv.walk); if (mf) p.figure = mf; else delete p.figure; } /* a moving resident's figure is its atlas's (measured once), not its stand's */ if (rest) p.rest = rest[String(mb.id)]; if (!mv) Object.assign(p, stillTurn(req, mibiRequest(st, mb, sizeOf(mb), settings, m.light, m.view ?? "home"), coatFacesLeft(S.speciesOf(mb), coatFor(S.speciesOf(mb), mb))));
    if (p.rest === "asleep" && !mv) { const c = curlOfMibi(st, mb, R.bed.sleepers.ink.max, sizeOf(mb), settings, m.light ?? "day", m.view ?? "home"); if (c) { p.curl = req(c.request); p.curlFigure = c.figure; } }   // a sleeping resident with a curl draws it in place, its foot on its feet line; on waking it cuts back to its stand
    // a mibi with behaviours at the done features of this room may go and do them (the face's walk; features.json)
    if (m.care && m.care.id === p.id && C.hasCare(mb)) p.care = careProp(m, mb, sizeOf(mb), pic);   // the care moment: her kind's pose
    if (m.view === "vivarium" || m.view === "idle") { const does = doesAt(st, mb, room, m.now); if (does.length) p.does = does;
      const low = m.view === "vivarium" ? restLowOf(mb) : 0; if (low > 0) p.restLow = low; }   // restMore: the room view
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
