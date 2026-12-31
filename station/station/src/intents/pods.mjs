// Pods' intents: the rule call behind each ✓ and ← of the Pods screen. The nursery, what the pods hold and the pairing screen have their own files; this one routes to them and holds her page (a hatched mibi's chapters). The pad's moves are the
// face's (the focus graph, run in C, over the host's selectors); the keys that reach the host are the intents: ✓ (confirm) on a focused target, ← (back), and the steps (step:left, step:right, step:up, step:down).
//   h.ui.pods: { view: nursery | pod | holds | land | pair | room (her page), page, pageBack, from, at: rail | board | copies | scale, partner, lane, trait, ring, ringBack (where ▶ from her picture returns), focus }
//   watch: her picture was reached by ✓ Watch her, so ← returns to the chapter
import * as S from "../state.mjs";
import { frameOf } from "../genome.mjs";
import { pagePod, sealedShut } from "../page.mjs";
import { youngOf } from "../copies-young.mjs";
import * as N from "../nursery.mjs";
import { gridChapters } from "../copies-grid.mjs";
import { shelfRowsBy } from "../goal-rows.mjs";
import { openNursery, nurseryIntent, podIntent, cassetteIntent } from "./nursery.mjs";
import { pairIntent, pairVerb } from "./pairing.mjs";
import { landIntent } from "./land.mjs";
import { companionSound } from "../companion-sound.mjs";
import { openHolds, closeHolds, backToHolds, holdsIntent } from "./holds.mjs";
import { greet, portrait, rename } from "./page-acts.mjs";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pods = (h) => h.ui.pods;

// The views the blue key leaves for the shelf: a cassette's page (the ring on its row), what the pods hold (the ring where it was).
const CLOSE_VIEW = { cassette: (host) => cassetteIntent(host, "", "back"), holds: closeHolds };
// The blue key: on her page it opens her board and shuts it again; on a pod's page it returns to the shelf; in the nursery it opens what the pods hold; anywhere else it opens the nursery.
export function researchKey(h) {
  const p = pods(h), here = h.ui.screen === "pods";
  if (here && p.page != null && p.view === "room") return p.at === "board" ? closeBoard(h) : openBoard(h);
  if (here && p.view === "pod") { const k = shelfRowsBy(h.st, p.order ?? "newest", N.shownKeys(p)).findIndex((r) => r.key === p.podKey); p.view = "nursery"; p.ring = k >= 0 ? { z: "shelf", i: k } : undefined; return; }   // back to the shelf, the ring on its row
  const close = here ? CLOSE_VIEW[p.view] : null;
  if (close) return close(h);
  if (here && p.view === "nursery") return p.only ? backToHolds(h) : openHolds(h);   // on the shelf "Show the pods" left, the key returns to the board
  return openNursery(h, {});
}

// ---- ✓ and ← ----
// each view of the Pods screen that has its own keys (a page of a mibi, p.page, is read below)
const OWN = {
  pair: (h, target, verb) => pairIntent(h, target, pairVerb(target, verb)), holds: holdsIntent, land: landIntent, nursery: nurseryIntent,
  pod: podIntent, cassette: cassetteIntent
};
export function intent(h, target, verb) {
  const own = pods(h).page == null ? OWN[pods(h).view] : null;
  return (own ?? readIntent)(h, target, verb);
}
// The ring moved: the face's focus graph says where; the host keeps it.
export function focus(h, target) { pods(h).focus.set(target); }

// ---- her page (page.mjs): a hatched mibi, the rail on the chapter asked for (the first when none) ----
export function openPage(h, m, lane = null, back = "habitat") {
  const p = pods(h), q = S.mibiById(h.st, m.id); if (!q) return;
  p.view = "room"; p.from = "page"; p.page = q.id; p.pageBack = back === "vivarium" ? { ...h.ui.viv } : null;
  p.at = "rail"; p.watch = false; p.trait = 0; p.ring = lane == null ? "pic" : "rail"; p.ringBack = "rail"; p.focus.set("rail"); p.lane = clamp(lane ?? 0, 0, Math.max(0, frameOf(S.speciesOf(q)).chapters.length - 1));
  h.ui.hab.greet = null;
  if (S.grewUnseen(h.st, q, h.settings)) { q.grewSeen = true; h.save(); }   // grown and her page open: the grew-up line is done
  h.goto("pods");
}
// Back to her page from the sitting (or anywhere that left it standing), the ring on `ring` (Portrait after the sitting).
export function returnToPage(h, id, ring = "pic") {
  const p = pods(h); if (p.page == null || String(p.page) !== String(id)) { h.goto("vivarium"); return; }
  p.at = "rail"; p.ring = ring; h.goto("pods");
}
// Her board (station-match-7, the accepted walk-5-glance): every trait of her kind in one small row, by chapter, on one screen (views/page-props.mjs boardScreen). The blue key on her page opens it; ← and the blue key return to her page, the ring on the rail
export function openBoard(h) {
  const p = pods(h); if (p.page == null) return;
  p.at = "board"; p.focus.set("trait");
  if (h.ui.hab.care) h.ui.hab.care.heldSince = null;   // a let-go on the board is not seen there: opening it ends the hold
}
function closeBoard(h) { const p = pods(h); p.at = "rail"; p.focus.set("rail"); }
function leavePage(h) {   // ← from her page: the Vivarium where she was picked (view, room and pick kept) when Look opened it; her care moment ends here
  const p = pods(h), id = p.page, back = p.pageBack; p.page = null; p.pageBack = null; p.view = "nursery"; p.at = "rail"; p.ring = "rail"; p.from = "home"; h.ui.hab.id = id; h.ui.hab.care = null; h.ui.hab.greet = null;
  h.goto("vivarium");
  if (back) Object.assign(h.ui.viv, back, { f: null }); else h.ui.viv.last = id;
}
// Her board: ← returns to her page; a finger on a chapter's name opens it as ✓ on her page does (a shut one: nothing)
// Her Both copies view, a level under her board (views/page-props.mjs copiesScreen): ← returns to the board;
// left and right (or a finger on an arrow) walk her pairings, shown only from two;
// up and down (or a finger on a row) walk the ring over the trait grid
const stepOf = (target, verb) => {
  if (verb === "step:right" || target === "partner.next") return 1;
  return verb === "step:left" || target === "partner.prev" ? -1 : 0;
};
function walkRing(state, mibi, verb) {   // the ring walks the trait rows, clamped to the first and the last
  const rows = mibi ? frameOf(S.speciesOf(mibi)).chapters.reduce((total, chapter) => total + chapter.traits.length, 0) : 1;
  state.row = clamp((state.row ?? 0) + (verb === "step:down" ? 1 : -1), 0, Math.max(0, rows - 1));
}
function openRingedTrait(host, mibi) {   // ✓ on the ringed row: that chapter's trait, opened as ✓ on her page opens it (same lens rules)
  const state = pods(host), chapters = frameOf(S.speciesOf(mibi)).chapters;
  let left = state.row ?? 0;
  for (const chapter of gridChapters(chapters)) {
    if (left >= chapter.traits.length) { left -= chapter.traits.length; continue; }
    state.lane = chapters.indexOf(chapter); state.at = "rail";
    readIntent(host, "rail." + state.lane, "confirm");
    if (state.at === "scale") state.trait = left; else { state.at = "copies"; state.focus.set("copies"); }
    return;
  }
}
const rowOf = (target) => (target?.startsWith("row.") ? +target.slice(4) : null);
const isArrow = (target) => !!target?.startsWith("partner.");
function walkPairings(host, mibi, target, verb) {   // left and right (or a finger on an arrow) walk her pairings, shown only from two
  const state = pods(host), pairings = mibi ? youngOf(host.st, mibi).length : 0;
  if (pairings > 1) state.partner = clamp((state.partner ?? 0) + stepOf(target, verb), 0, pairings - 1);
}
function copiesIntent(host, target, verb) {
  const state = pods(host), mibi = S.mibiById(host.st, state.page);
  if (verb === "back") { state.at = "board"; state.partner = 0; state.row = 0; return state.focus.set("trait"); }
  const row = rowOf(target);
  if (row !== null && row !== (state.row ?? 0)) { state.row = row; return; }   // a finger on a row puts the ring there
  if (verb === "step:up" || verb === "step:down") return walkRing(state, mibi, verb);
  // ✓, or a finger on the ringed row: that trait on her page
  if (mibi && verb === "confirm" && !isArrow(target)) return openRingedTrait(host, mibi);
  walkPairings(host, mibi, target, verb);
}
function boardIntent(h, target, verb, n) {
  const p = pods(h);
  if (verb === "back") return closeBoard(h);
  if (verb === "confirm" && (target === "copies" || target === "trait")) {   // ✓ on the board (its foot word) or a finger on the pill
    p.at = "copies"; p.partner = 0; p.row = 0; return p.focus.set("copies");
  }
  if (verb !== "confirm" || !target?.startsWith("chapter.")) return;
  p.lane = clamp(+target.slice(8), 0, n - 1); p.at = "rail";
  readIntent(h, "rail." + p.lane, "confirm");
  if (p.at === "rail") p.at = "board";
}
// The ring on her picture or a button: ← leaves, ✓ is Greet, Portray or Rename, ▼ ▶ from her picture go back to the row or button left (`ringBack`), ▲ from a button to the last chapter, ◀ from Portrait to her picture, ◀ ▶ between the two buttons
const toPic = (p) => { if (p.ring !== "pic") p.ringBack = p.ring ?? "rail"; p.ring = "pic"; };
const BTN_ACT = { pic: greet, "btn.portrait": portrait, "btn.rename": rename };
const BTN_STEP = { pic: { "step:down": "back", "step:right": "back" }, "btn.portrait": { "step:up": "last", "step:left": "pic", "step:right": "btn.rename" }, "btn.rename": { "step:up": "last", "step:left": "btn.portrait" } };
function buttonsIntent(host, pod, ring, verb, ctx) {
  if (verb === "back") return backFromPic(host, pod);
  if (verb === "confirm") return BTN_ACT[ring](host, ctx.mibi);
  pod.watch = false;
  const to = BTN_STEP[ring]?.[verb];
  if (to === "pic") toPic(pod);
  else if (to === "back") pod.ring = pod.ringBack ?? "rail";
  else if (to) { pod.ring = to === "last" ? "rail" : to; if (to === "last") pod.lane = ctx.last; }
}
// ✓ "Watch her" on a trait not pinned yet: the ring goes to her picture, where ✓ is the Greet; ← returns to that chapter and trait.
const watchHer = (pod) => { pod.at = "rail"; toPic(pod); pod.watch = true; };
function backFromPic(host, pod) {
  if (!pod.watch) return leavePage(host);
  pod.watch = false; pod.at = "scale"; pod.ring = "rail"; pod.focus.set("rail");
}
// Her chapter (views/page-props.mjs scaleScreen): ◂▸ move along the chapter's traits, ✓ points the lens at the one in hand (free, once: what she carries there shows), ← goes back to her page
function scaleIntent(host, pod, ch, target, verb) {
  const n = ch.traits.length;
  if (verb === "back") { pod.at = "rail"; pod.focus.set("rail"); return; }
  if (verb === "step:left" || verb === "step:right") { pod.trait = clamp((pod.trait ?? 0) + (verb === "step:right" ? 1 : -1), 0, n - 1); return; }
  if (verb === "confirm") lensTrait(host, pod, ch, target);
}
// ✓ on her chapter: a finger on a trait button picks it (once its lens has been used), else the lens points at the one in hand
function lensTrait(host, pod, ch, target) {
  const n = ch.traits.length, tr = ch.traits[clamp(pod.trait ?? 0, 0, n - 1)], mibi = S.mibiById(host.st, pod.page);
  if (target?.startsWith("trait.")) { if (!S.pageLensed(mibi, tr)) pod.trait = clamp(+target.slice(6), 0, n - 1); return; }
  if (S.toWatch(mibi, tr) && !S.isCarried(host.st, host.sv, mibi)) return watchHer(pod);   // carried: the chapter's foot is as on main
  if (S.pageLens(host.st, mibi, ch.id, tr.id).ok) { companionSound("proof"); host.save(); }
}
function readIntent(h, target, verb) {
  const p = pods(h), st = h.st, q = pagePod(st, p.page);
  // a finger on a chapter mark: the lane goes there first (the face's touch areas, views/page-props.mjs)
  if (verb === "confirm" && target?.startsWith("rail.") && (p.at ?? "rail") === "rail") p.lane = +target.slice(5);
  if (verb === "confirm" && target === "tag" && (p.at ?? "rail") === "rail") return openBoard(h);   // a finger on the "All of her" pill: the blue key
  if (!q) { if (verb === "back") leavePage(h); return; }
  const chs = frameOf(S.speciesOf(q)).chapters, k = clamp(p.lane ?? 0, 0, chs.length - 1), ch = chs[k], sealed = sealedShut(ch, h.settings) && !q.read.includes(ch.id), isRead = q.read.includes(ch.id);
  const at = p.at ?? "rail";
  if (at === "copies") return copiesIntent(h, target, verb);
  if (at === "board") return boardIntent(h, target, verb, chs.length);
  if (at === "scale") return scaleIntent(h, p, ch, target, verb);
  // her picture and the two buttons (ui-older-page-out-2): the ring walks picture, chapters, buttons; ✓ on them is Greet, Portray, Rename
  if (verb === "confirm" && (target?.startsWith("rail.") || target?.startsWith("btn."))) p.watch = false;
  if (verb === "confirm" && target?.startsWith("rail.")) p.ring = "rail";
  if (verb === "confirm" && target === "pic") toPic(p);
  else if (verb === "confirm" && target?.startsWith("btn.")) p.ring = target;
  const ring = p.ring ?? "rail", mibi = S.mibiById(st, p.page);
  if (ring === "pic" && h.ui.hab.care) { if (verb === "back") return leavePage(h); return; }   // her care moment: ✓ on her does nothing, staying with her (a hold) is its act (intents/care.mjs); ← returns to the room
  if (ring !== "rail") return buttonsIntent(h, p, ring, verb, { mibi, last: chs.length - 1 });
  // the rail
  if (verb === "back") return leavePage(h);
  if (verb === "step:left") return toPic(p);   // ◀ from a chapter row: her picture (she is drawn on the left); ▶ has nothing to its right
  if (verb === "step:up" || verb === "step:down") {   // the frame moves one chapter, no wrap; at an end the ring goes to her picture or the buttons
    const d = verb === "step:down" ? 1 : -1, n = k + d;
    if (n < 0) { toPic(p); return; }   // ▲ from the first chapter: her picture
    if (n >= chs.length) { p.ring = "btn.portrait"; return; }   // ▼ from the last chapter: the buttons
    p.lane = n; p.trait = 0; return;   // the part, the right frame and the foot cut to the new chapter on the same frame
  }
  if (verb !== "confirm" || sealed) return;   // a sealed lane gives no ✓: nothing happens
  // ✓ opens the chapter (the scale, on the first trait). The first look at a chapter about her body is free; a chapter about what she does is filled by watching her (a sighting), never by a ✓, and opens to see its stretches
  if (!isRead && !S.isDoingChapter(ch)) { if (!S.pageLook(h.st, S.mibiById(h.st, p.page), ch.id).ok) return; h.save(); }
  p.at = "scale"; p.trait = 0; p.focus.set("rail");
}
