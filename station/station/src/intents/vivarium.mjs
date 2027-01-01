// The Vivarium's intents (vivarium.json keys): the ring is the face's (focus.graph) and the host keeps it in `h.ui.viv.f`; `focus` below is the ring landing on a target (a chip shows its room, the card follows the mibi under it).
// ✓ on a mibi opens its card's first live plate or a plate's act; ← goes to the opener. The rules are state.mjs's; the field as the props builder last drew it is views/vivarium-props.mjs vivariumBuild's `nav`.
import * as S from "../state.mjs";
import { openPanel } from "./panel.mjs";
import { openPage } from "./pods.mjs";
import { openPair } from "./pairing.mjs";
import { openNursery } from "./nursery.mjs";
import { openLand } from "./land.mjs";
import { landWord } from "../land.mjs";
import { PAIR_TIME } from "../genome.mjs";
import { fill } from "../views/words.mjs";
import { vivariumBuild, idOf, platesOf, pickHeld, youngWhen } from "../views/vivarium-props.mjs";
import { enterBar } from "./bar.mjs";
import { walk, wallEntry, firstLive, gridWalk } from "../views/wall-walk.mjs";
import { wallBuild } from "../views/wall-props.mjs";
import * as F from "../features.mjs";
import * as C from "../care.mjs";
import { openCare } from "./care.mjs";
import { watching } from "./frame.mjs";
import { callOf } from "../call.mjs";
import { upInEvening, upDone } from "../views/home-props.mjs";

export const newViv = () => ({ care: null, f: null, prev: null, view: "wall", page: 0, last: null, pin: null, sort: "room", filter: "all",
  pick: null, row0: 0, first: 0, nudge: null, move: null, moveFirst: 0, pair: null, fromWall: false, moveFrom: false, feat: null,
  call: null, who: null, cant: null, callSeq: 0, wading: [], warmed: null });
const viv = (h) => { const v = h.ui.viv; for (const [k, d] of Object.entries(newViv())) if (!(k in v)) v[k] = d; return v; };
const Sg = (h) => h.specs.vivarium.strings;
// the land's name stands where a line says your land
const sayText = (h, lines, vals = {}) => landWord(h.st, (Array.isArray(lines) ? lines : [lines]).map((l) => fill(l, vals)).join("\n"));
const say = (h, lines, vals = {}) => h.say(sayText(h, lines, vals));
// the field as the props builder sees it now
export const build = (h) => { const v = viv(h); if (h.vivBuild) return h.vivBuild();
  const m = { st: h.st, sv: h.sv, settings: h.settings, docked: S.docked(h.st), light: h.light ? h.light() : "day", focus: v.f,
    feat: v.feat, wading: v.wading, call: v.call, who: v.who, cant: v.cant, warmed: v.warmed, now: h.now ? h.now() : Date.now() };
  return v.view === "wall" ? wallBuild({ ...m, last: v.last ?? h.ui.hab.id, sort: v.sort, filter: v.filter, pick: v.pick, row0: v.row0, first: v.first, nudge: v.nudge, move: v.move, moveFirst: v.moveFirst, pair: v.pair }, h.specs.vivarium, h.specs.frame, h.specs.home, h.specs.pods)
    : vivariumBuild({ ...m, seen: h.ui.hab.id, last: v.last, view: "room", page: v.page }, h.specs.vivarium, h.specs.frame, h.specs.home, h.specs.pods); };
const motion = (h) => (h.motion ? h.motion() : true);
// show room i in the room view (the swap's dither from the room shown, host.mjs showRoom)
function toRoom(h, i) { const v = viv(h); if ((h.st.face?.room ?? 0) !== i) { v.pin = null; if (h.showRoom) h.showRoom(i); else h.st.face.room = i; } }

// ---- the ring lands (the face's `focus`) ----
export function focus(h, target) {
  const v = viv(h);
  if (v.f !== target) v.warmed = null;   // the ring leaves Warm her nest: its "Nest warmed" words go
  v.f = target; v.cant = null;
  const id = idOf(target); if (id != null) v.last = id;
  const sp = v.feat ? /^spot\.(\d)$/.exec(target) : null; if (sp) v.feat.spot = +sp[1];   // the ring on a spot: its panel says which
  // a finger on a rail row: the ring there shows its list, as the keys' ▲▼ do (wallStep)
  const rail = v.view === "wall" ? /^rail\.(\w+)$/.exec(target) : null;
  if (rail && rail[1] !== "add" && rail[1] !== v.filter) { v.filter = rail[1]; v.row0 = 0; v.last = null; }
}

function heldSay(h, p, m) {
  if (p.act === "warm") { viv(h).warmed = null; h.say(S.shortText(h.st, S.WARM_ENERGY, 0, 0)); return; }   // short of Energy: the need and the stock
  const H = Sg(h).msg.held, lines = H[p.plate];
  if (!lines) { if (p.why) h.say(p.why); return; }
  const young = m && p.plate === "young" ? youngWhen(h.st, m, h.settings) ?? "" : "";   // a young mibi's plate counts her own time
  const own = { name: m?.name ?? "", when: young };
  say(h, lines, p.by ?? own);   // a plate held by young partners names the one who grows up first (breedBlock)
}
// the ring after a mibi left the room view's field (tucked away, returned): the nearest mibi in the room, else its chip
function ringAfterLeaving(h) { const v = viv(h); v.f = null; const b = build(h), first = b.props.focus.targets.find((t) => idOf(t.id) != null && t.group !== "plate"); v.f = first ? first.id : "room." + String(h.st.face?.room ?? 0); }

// The empty room's one plate: the nursery, the ring on the capsule the room's line speaks of (a young who waits, a pod ready to hatch, else one growing),
// else on the pod that waits there (picture 14).
function toFirstPod(h) {
  const young = S.waitingYoung(h.st), ready = S.readyCapsule(h.st, h.settings, h.now()), cap = young?.capsule ?? (ready >= 0 ? ready : S.capsuleBuds(h.st)[0]);
  openNursery(h, { from: "home", pod: h.st.tray[0]?.id, ...(cap != null ? { cap } : {}) });
}

function plateDo(h, target, act = null, first = false) {
  const v = viv(h), st = h.st, b = build(h), card = b.nav.card, m = card != null ? S.mibiById(st, card) : null, Mg = Sg(h).msg;
  if (target === "plate.nursery") { toFirstPod(h); return; }
  if (!m) return;
  const list = platesOf(st, h.sv, m, h.settings, Sg(h), S.docked(st)), p = act ? list.find((x) => x.act === act) : list.find((x) => x.id === target); if (!p) return;
  if (p.held) { heldSay(h, p, m); return; }   // the house rule: ✓ on a held plate plays its message plate
  if (p.act === "breed" && S.rests(m)) {   // a rest is no hold (the row stays as it is): the first ✓ says what counts as an expedition; a ✓ while that box stands (UI.msgWas, core.mjs clearedBy) goes on to the read-only Pair them screen / partner pick
    const note = sayText(h, Sg(h).msg.held.resting, { places: PAIR_TIME.places });
    if (h.ui.msgWas !== note) { h.say(note); return; }
  }
  switch (p.act) {
    case "moveTo": {   // the room's Move to: the list's own room list; it ends back on the room
      if (v.view === "wall") return;
      v.view = "wall"; v.move = { id: m.id }; v.moveFirst = 0; v.moveFrom = true; v.f = null; return; }
    case "look": { h.ui.hab.id = m.id; v.last = m.id; v.f = null; openPage(h, m, null, "vivarium"); return; }   // Look: her new page; ← comes back here
    case "takeAlong": { const r = S.carryAdd(st, h.sv, m); if (r.ok) h.save(); return; }
    case "bringHome": { const r = S.carryHome(st, h.sv, m); if (r.ok) h.save(); return; }
    case "tuckAway": { const r = S.tuckAway(st, h.sv, m, h.now()); if (!r.ok) return; say(h, Mg.tucked, { name: m.name }); h.save(); ringAfterLeaving(h); return; }
    case "bringOut": { const fp = S.freePlace(st, h.settings, st.face?.room ?? 0); const r = fp ? S.bringOut(st, h.sv, m, fp.room, h.settings) : { ok: false }; if (!r.ok) return; say(h, Mg.back, { name: m.name }); h.save(); if (v.landReturn) { openLand(h, v.landReturn); return; } ringAfterLeaving(h); return; }   // from the land: back on the land, her gone
    case "breed": {   // the partner pick: the Wall in a mode, A's species only, the ring on the first partner in rank order
      if (v.view !== "wall") { openPair(h, m); return; }
      v.pair = { a: m.id }; v.pick = null; const nb = build(h), first = nb.nav.order[0]; v.f = first != null ? "cell." + first : null; if (first != null) v.last = +first; return; }
    case "warm": {   // Warm her nest: 10 Energy at once, no panel; the foot says the new time
      const done = S.warmNest(st, m, h.settings, h.now()); if (!done.ok) return;
      v.warmed = m.id; h.save();
      if (done.grown) { v.last = m.id; v.f = (v.view === "wall" ? "cell." : "resident.") + m.id; }   // no plate now: the ring goes to her
      return; }
    case "return": h.ui.hab.id = m.id; openPanel(h, "vivarium", "wildMibi"); return;
  }
}

// ---- the Wall (the inventory page's design §4): the key walk is wall-walk.mjs's, the host moves the ring, refilters, scrolls and nudges ----
const wallCtx = (h) => { const b = build(h), n = b.nav; return { b, n, ctx: { row0: n.row0, railAt: n.railAt, order: n.order.map(Number), cols: n.cols, rail: n.rail, lit: n.lit, sort: n.sort, last: n.card, plates: n.plates, picking: !!viv(h).pick, band: n.hasBand, pair: n.pair != null } }; };
const landOn = (v, to) => { if (v.f !== to) v.warmed = null; v.f = to; const id = idOf(to) ?? (/^cell\.(\d+)$/.exec(to ?? "") ? +/^cell\.(\d+)$/.exec(to)[1] : null); if (id != null) v.last = id; };
function wallStep(h, dir) {
  const v = viv(h), { b, ctx, n } = wallCtx(h); v.nudge = null;
  if (n.swap) {   // the swap grid: the residents of the full room, walked as a grid; nothing beyond is a nudge
    const cur = b.props.focus.cur, to = gridWalk(n.swap.ids.map((x) => "swap." + x), n.swap.cols, cur, dir);
    if (to == null) { v.nudge = dir; v.f = cur; return; }
    v.f = to; return;
  }
  if (n.moving) {   // the room list: ▲▼ walk the rows (the window follows), ◀▶ nudge
    const cur = b.props.focus.cur, i = n.moveRows.map((x) => "move." + x).indexOf(cur), j = dir === "up" ? i - 1 : dir === "down" ? i + 1 : i;
    if ((dir !== "up" && dir !== "down") || j < 0 || j >= n.moveRows.length) { v.nudge = dir; v.f = cur; return; }
    v.f = "move." + n.moveRows[j]; return;
  }
  const r = walk(ctx, b.props.focus.cur, dir);
  if (r.to == null && dir === "up" && enterBar(h, "vivarium", b.props.focus.cur)) return;   // ▲ at the top of the wall: onto the cog
  if (r.to == null) { v.nudge = dir; v.f = b.props.focus.cur; return; }   // nothing beyond: a nudge, no sound
  if (r.refilter != null) { v.filter = r.refilter === "all" ? "all" : r.refilter; v.row0 = 0; v.last = null; }
  landOn(v, r.to);
}
// Her card up on the wall: she is the one shown, the ring on the first live plate; on the Your land list the ring lands on Bring back
function cardOn(host, mibi, ctx = wallCtx(host).ctx) {
  const wall = viv(host); wall.last = mibi.id;
  const plates = wallCtx(host).n.plates, onList = wall.filter === "tucked" && S.inStore(mibi);
  const back = onList ? plates.find((plate) => plate.act === "bringOut" && !plate.held) : null;
  wall.f = back ? back.id : firstLive(ctx);
}
// ✓ on a mibi of the land: the Your land list with her card up (the same card a tap on the list opens)
export function openLandCard(host, id) { const mibi = S.mibiById(host.st, id); if (mibi) cardOn(host, mibi); }
function wallConfirm(h, target) {
  const v = viv(h), { b, ctx, n } = wallCtx(h), cur = target ?? b.props.focus.cur; v.nudge = null;
  if (n.swap) { const r = /^swap\.(\d+)$/.exec(cur ?? ""); if (r) swapConfirm(h, +r[1], b); return; }
  if (n.moving) { const row = /^move\.(.+)$/.exec(cur ?? ""); if (!row) return; moveConfirm(h, row[1], b); return; }
  if (n.pair != null) {   // the partner pick: ✓ on a partner is ✓ on See this pair (the footer's act): live, it opens the forecast; held, it plays the plate's message; the ring stays
    const c = /^cell\.(\d+)$/.exec(cur ?? ""); if (c) { v.last = +c[1]; const q = build(h).nav.plates[0]; if (q?.held) h.say(q.why); else if (q) openPair(h, S.mibiById(h.st, n.pair), +c[1]); return; }
    const p = n.plates.find((x) => x.id === cur); if (p?.held) h.say(p.why); else if (p) openPair(h, S.mibiById(h.st, n.pair), v.last); return; }
  const cell = /^cell\.(\d+)$/.exec(cur ?? "");
  if (cell) { const m = S.mibiById(h.st, +cell[1]); if (!m) return; if (v.pick) { const ids = v.pick.ids ?? []; const w = S.inStore(m) ? "tucked" : S.isCarried(h.st, h.sv, m) ? "onboard" : null; if (w) { heldSay(h, { plate: w }, m); return; } v.pick = { on: true, ids: ids.includes(m.id) ? ids.filter((x) => x !== m.id) : [...ids, m.id] }; return; } cardOn(h, m, ctx); return; }
  const rail = /^rail\.(.+)$/.exec(cur ?? "");
  if (rail) { if (rail[1] === "tucked") { openLand(h); return; } if (rail[1] === "add") { const row = b.props.regions.rail.rows.find((x) => x.id === "add"); if (!row) return; if (!row.live) { heldAdd(h, row); return; } openPanel(h, "vivarium", "addRoom"); return; } if (rail[1] !== v.filter) { v.filter = rail[1]; v.row0 = 0; v.last = null; }   // ✓ on a list that is not shown shows it first, then enters it
    const to = wallEntry(wallCtx(h).ctx); if (to) landOn(v, to); else v.nudge = "right"; return; }
  const sort = /^sort\.(\w+)$/.exec(cur ?? ""); if (sort) { v.sort = sort[1]; return; }
  if (cur === "pill") { v.pick = v.pick ? null : { on: true, ids: [] }; return; }
  if (cur === "band") { const m = S.mibiById(h.st, n.card); if (m && m.room != null && !S.inStore(m)) { v.view = "room"; v.fromWall = true; v.pin = m.id; h.showRoom ? h.showRoom(m.room) : (h.st.face.room = m.room); v.f = null; } return; }
  if (/^plate\./.test(cur ?? "")) { const p = n.plates.find((x) => x.id === cur); const m = S.mibiById(h.st, n.card); if (p?.act === "nursery") { toFirstPod(h); return; } if (!p || !m) return; if (p.held) { heldSay(h, p, m); return; } if (p.act === "moveTo") { v.moveFrom = false; v.move = v.pick?.ids?.length ? { ids: v.pick.ids.slice() } : { id: m.id }; v.moveFirst = 0; v.f = null; return; } if (p.act === "clearPicks") { v.pick = { on: true, ids: [] }; v.f = firstLive(ctx); return; } if (p.act === "tuckAway" && v.pick?.ids?.length) { tuckPicks(h); return; } plateDo(h, cur, p.act); }
}
// ✓ on a row of the room list: the free place takes the mibi at once and free (the card returns, the ring stays on it, the wall resorts); here and full say why; Add a room opens its panel and returns here
// Move to began on the room's card: it ends there, the room she went to shown with the ring on her (several moved: the nearest mibi)
const endMoveFrom = (host, mibiId = null) => {
  const state = viv(host); if (!state.moveFrom || state.move) return;
  state.moveFrom = false; state.view = "room"; ringAfterLeaving(host);
  const her = "resident." + mibiId;   // the mibi that moved: the ring follows her into the room she went to
  if (mibiId != null && build(host).props.focus.targets.some((t) => t.id === her)) { state.f = her; state.last = mibiId; }
};
function moveConfirm(h, id, b) {
  const v = viv(h), st = h.st, M = Sg(h).msg, m = S.mibiById(st, v.move.id ?? v.move.ids?.[0]); if (!m) { v.move = null; return; }
  const rows = b.props.regions.move.rows, row = rows.find((x) => x.id === id); if (!row) return;
  if (row.kind === "add") { if (!row.live) { heldAdd(h, row); return; } openPanel(h, "vivarium", "addRoom"); return; }
  const i = +id;
  if (row.state === "here") { say(h, M.moveHere, { name: m.name, Room: row.name }); return; }
  if (row.state === "full" || row.state === "tight") { v.move = { ...v.move, swap: { room: i, chosen: [] } }; v.f = null; return; }   // the swap grid: nothing moves until the last ✓
  if (v.move.ids?.length > 1) {   // several picked: every pick at home not there yet goes, in pick order, free and at once
    let k = 0; for (const pid of v.move.ids) { const q = S.mibiById(st, pid); if (q && q.room !== i && !S.inStore(q) && S.moveMibi(st, q, i, h.settings, h.now()).ok) k++; }
    say(h, M.movedMany, { n: k, Room: row.name }); v.move = null; v.pick = null; h.save(); const nb2 = build(h); v.f = nb2.nav.order.length ? "cell." + nb2.nav.order[0] : "rail." + nb2.nav.lit; if (nb2.nav.order.length) v.last = +nb2.nav.order[0]; endMoveFrom(h); return;
  }
  const r = S.moveMibi(st, m, i, h.settings, h.now()); if (!r.ok) return;
  say(h, M.movedTo, { name: m.name, Room: row.name }); v.move = null; v.last = m.id; h.save();
  afterMove(h, m, b); endMoveFrom(h, m.id);   // the ring stays on the mibi; in a room filter the moved one has left the wall and the ring goes to the next mibi in it
}
// ✓ on a resident of the swap grid: a held one says why; one mibi moving swaps at once ("Swap Orrin with Pip"); several picked choose the leavers one by one and the last choice moves them all, the chosen taking the places the picks vacate, in pick order
function swapConfirm(h, rid, b) {
  const v = viv(h), st = h.st, M = Sg(h).msg, sw = b.nav.swap, cell = b.props.regions.move.swap.cells.find((c) => +c.id === rid), r = S.mibiById(st, rid); if (!cell || !r) return;
  if (cell.held) { const lines = M.held[cell.held]; if (lines) say(h, lines, { name: r.name, Room: b.props.regions.move.swap.room }); else h.say(cell.why); return; }
  const ids = v.move.ids ?? [v.move.id], movers = ids.map((id) => S.mibiById(st, id)).filter(Boolean);
  if (ids.length === 1) {
    const m = movers[0], k = S.swapMibis(st, h.sv, m, r, h.now()); if (!k.ok) return;
    say(h, M.swapped, { name: m.name, name2: r.name }); v.move = null; v.last = m.id; h.save();
    S.seeRoom(st, m); afterMove(h, m, b); endMoveFrom(h, m.id); return;
  }
  const chosen = v.move.swap.chosen.slice(), at = chosen.indexOf(rid);
  if (at >= 0) { chosen.splice(at, 1); v.move.swap = { ...v.move.swap, chosen }; return; }   // ✓ again unchooses
  chosen.push(rid); v.move.swap = { ...v.move.swap, chosen };
  if (chosen.length < sw.k) return;
  const room = sw.room, out = movers.filter((q) => q.room !== room && !S.inStore(q)), free = S.ROOM - S.inRoom(st, room).length; let n = 0;
  chosen.forEach((cid, i) => { const q = out[free + i], c = S.mibiById(st, cid); if (q && c && S.swapMibis(st, h.sv, q, c, h.now()).ok) n++; });
  for (const q of out.slice(0, free)) if (S.moveMibi(st, q, room, h.settings, h.now()).ok) n++;
  say(h, M.movedMany, { n, Room: S.roomName(st, room) }); v.move = null; v.pick = null; h.save();
  const nb = build(h); v.f = nb.nav.order.length ? "cell." + nb.nav.order[0] : "rail." + nb.nav.lit; if (nb.nav.order.length) v.last = +nb.nav.order[0]; endMoveFrom(h);
}
// after a mibi changed room: the ring stays on it; in a room filter it has left the wall and the ring goes to the next mibi of the filter
function afterMove(h, m, before) {
  const v = viv(h), nb = build(h), shown = nb.nav.order.includes(m.id);
  if (shown) v.f = "cell." + m.id;
  else { const now = nb.nav.order.map(Number), was = before.nav.order.map(Number), at = was.indexOf(m.id), next = was.slice(at + 1).concat(was.slice(0, at)).find((x) => now.includes(x)); v.f = next != null ? "cell." + next : "rail." + nb.nav.lit; if (next != null) v.last = next; }
}
// Tuck away for the picks: each goes to your land; the picks end, the ring goes to the next mibi of the wall
function tuckPicks(h) {
  const v = viv(h), st = h.st, ids = v.pick.ids.slice(), M = Sg(h).msg; let n = 0;
  for (const id of ids) { const m = S.mibiById(st, id); if (m && S.tuckAway(st, h.sv, m, h.now()).ok) n++; }
  v.pick = null; say(h, M.tuckedMany, { n }); h.save(); const b = build(h); v.f = b.nav.order.length ? "cell." + b.nav.order[0] : "rail." + b.nav.lit; if (b.nav.order.length) v.last = +b.nav.order[0];
}
function heldAdd(h, row) {
  const M = Sg(h).msg; const st = h.st;
  if (row.held === "find") { h.say(M.addNeedsFind); return; }
  if (row.held === "short") { const p = +String(row.price).replace(/[^0-9]/g, "") || 0; say(h, M.addShort, { p, e: st.e }); }
}
// ---- Add a feature (features.json): ✓ on the shown room's own tab, which does nothing else, opens the spot choice and its one
// panel row; ✓ or a tap on a spot picks it, ✓ on the row builds, ← backs out ----
function openFeat(host) {
  const state = viv(host), shown = host.st.face?.room ?? 0, spots = F.spotsOf(host.st, shown);
  if (!spots.length) { host.say(F.SPEC.strings.noFit); return true; }   // Roots takes no feature: say why
  const closed = F.roomClosed(host.st, shown);
  if (closed) { host.say(F.SPEC.strings[closed]); return true; }
  const free = spots.findIndex((_, i) => F.spotFree(host.st, shown, i));
  if (free < 0) { host.say(F.SPEC.strings.taken); return true; }
  state.feat = { spot: free }; state.f = "spot." + free; return true;
}
// ✓ or a tap on a spot picks it, if it is free, and moves the ring to the row.
function pickSpot(host, shown, spot) {
  const state = viv(host);
  if (!F.spotFree(host.st, shown, spot)) { host.say(F.SPEC.strings.taken); return; }
  state.feat.spot = spot; state.f = "feat." + F.kindsOf(host.st, shown)[0];
}
// ✓ on the row builds the kind on the picked spot; short of Energy: the game's usual words, nothing taken.
function buildKind(host, shown, kind) {
  const state = viv(host), built = F.buildFeature(host.st, host.settings, { room: shown, spot: state.feat.spot, kind, now: host.now() });
  if (!built.ok) {
    const price = F.priceOf(host.st, host.settings, kind);
    const key = built.key === "full" || built.key === "once" ? built.key : "taken";
    host.say(built.key === "short" ? S.shortText(host.st, price, 0, 0) : F.SPEC.strings[key]);
    return;
  }
  state.feat = null; state.f = "room." + shown; host.save();
}
function featIntent(host, target, verb) {
  const state = viv(host), shown = host.st.face?.room ?? 0;
  if (verb === "back") { state.feat = null; state.f = "room." + shown; return; }
  if (verb !== "confirm") return;
  const spotHit = /^spot\.(\d)$/.exec(target ?? "");
  if (spotHit) { pickSpot(host, shown, +spotHit[1]); return; }
  const kindHit = /^feat\.(\w+)$/.exec(target ?? "");
  if (kindHit) buildKind(host, shown, kindHit[1]);
}
// The face says a mibi is doing a behaviour at a feature (on) or has finished (off), only while the room view shows her. While she does it
// the foot line says so; the first time a given mibi is seen doing it, her page gets its line, the message shows and 1 Data is paid.
// `doing` = { kind, idx } of the face's message.
// She has just used a feature: her kind's care moment, if the rules offer one (care.mjs). The ring is on her for `showMs`,
// then it fades; nothing is kept of it, and no word is said.
function offerCare(host, state, mibi, feat) {
  const now = host.now(), room = host.st.face?.room ?? 0, active = C.isOn(state.care, now) ? state.care : null;
  const rules = host.specs.vivarium?.rules?.rest, evening = !!rules && upInEvening({ st: host.st, sv: host.sv, settings: host.settings }, host.time(), rules, mibi);   // asked before the offer: it marks her as offered
  const moment = C.offer(host.st, mibi, { room, feat, active, now, settings: host.settings });
  if (!moment) return;
  if (evening) upDone(host.st);   // a moment by day does not
  state.care = moment; host.save();
  host.at(C.SPEC.showMs, () => { if (state.care === moment) state.care = null; });
}
// She is not in the room the face draws any more (it starts anew, or she left): out of the list and the call, no care moment.
function wadeGone(host, id) {
  const state = viv(host);
  state.wading = state.wading.filter((one) => one.id !== String(id));
  if (state.call && state.call.id === String(id)) state.call = null;
}
// She has finished at the feature: out of the list, and her kind's care moment if the rules offer one.
function wadeOff(host, state, mibi, rest) {
  const was = state.wading.find((one) => one.id === String(mibi.id));
  if (!was) return;
  state.wading = state.wading.filter((one) => one !== was);
  if (!rest) offerCare(host, state, mibi, was.kind);   // none at rest, no turn marked: her next doing with him awake offers it
}
// She begins her behaviour at a feature: in the list, the call answered, and the first time her page's line and 1 Data.
function wadeOn(host, state, mibi, doing, rest) {
  const kind = doing.kind ?? "pool", idx = doing.idx | 0, id = String(mibi.id);
  state.wading = [...state.wading.filter((one) => one.id !== id), { id, kind, idx }];
  if (state.call && state.call.id === id) state.call = null;   // she has arrived: the call is answered
  const seen = F.seeAtFeature(host.st, mibi, kind, idx, host.now());
  if (seen.ok) { if (!rest) host.say(seen.msg); host.save(); }   // in the rest view her page and the Data, no message plate
}
export function wade(host, id, on, doing = {}) {
  if (!on && doing.gone) { wadeGone(host, id); return; }
  const rest = !!host.ui.idle;   // the rest view tells the host too, for the ten minutes he is watching (frame.json idle.watchMs)
  if (!rest && host.ui.screen !== "vivarium") return;
  const state = viv(host), mibi = S.mibiById(host.st, +id);
  if (!mibi) return;
  if (!on) wadeOff(host, state, mibi, rest);
  else if (!rest || watching(host.ui, host.specs.frame, host.now())) wadeOn(host, state, mibi, doing, rest);
}
// The face says who would come to the feature under the ring ({ t: callwho, spot, id }: id "" when none has a way), or that the one called
// could not go ({ t: callfail }: no way open now). ✓ on the feature calls her over (call.mjs): the props carry { id, spot, seq, at }.
export function callSaid(host, said) {
  if (host.ui.screen !== "vivarium") return;
  const state = viv(host);
  if (said.t === "callfail") { const spot = state.call?.spot; state.call = null; state.cant = spot ?? null; return; }
  state.who = { spot: said.spot | 0, id: String(said.id ?? "") };
}
// While the care moment lasts, ✓ stays with her wherever the ring is in the room (her, another mibi, a feature); a first tap only rings.
function stayWith(host, target, first) {
  const moment = viv(host).care;
  if (!C.isOn(moment, host.now()) || moment.room !== (host.st.face?.room ?? 0)) return false;
  const here = idOf(target) != null || /^feature\.\d+$/.test(target ?? "");
  if (!here || (first && moment.id !== String(idOf(target)))) return false;
  const mibi = S.mibiById(host.st, +moment.id);
  if (!mibi) return false;
  openCare(host, mibi, moment);
  return true;
}
export function intent(h, target, verb, first = false) {
  const v = viv(h);
  if (v.feat && v.view !== "wall") { featIntent(h, target, verb); return; }
  if (v.view === "wall") {
    if (verb === "back") { v.nudge = null; if (v.move?.swap) { const room = v.move.swap.room; v.move = { ...v.move, swap: null }; v.f = "move." + room; return; }   // the swap grid: Back returns to the room list
      if (v.pair) { const a = v.pair.a; v.pair = null; v.last = a; const nb = build(h); v.f = nb.nav.plates.find((p) => p.act === "breed")?.id ?? null; return; }   // Cancel: the Wall, the card on Breed, A kept
      if (v.move) { const id = v.move.id ?? v.move.ids?.[0]; v.move = null; v.f = "plate.1"; v.last = id; if (v.moveFrom) { v.moveFrom = false; v.view = "room"; } return; } if (v.pick) { v.pick = null; return; } if (v.landReturn) { openLand(h, v.landReturn); return; } h.ui.home.f = "vivarium"; h.goto("home"); return; }   // opened from the land: ← returns there
    const k = /^step:(left|right|up|down)$/.exec(verb ?? ""); if (k) { wallStep(h, k[1]); return; }
    if (verb === "confirm") { wallConfirm(h, target); return; }
    return;
  }
  if (v.view === "room" && verb === "back") { if (v.fromWall) { v.view = "wall"; v.fromWall = false; v.f = null; } return; }   // the room is the top (station step 4): ← goes back only to the list it was opened from
  if (verb === "back") { h.goto("home"); return; }
  if (verb !== "confirm") return;
  // a first tap only rings the tab (and shows its room); the second, or ✓ with the ring there, adds
  const chip = /^room\.(\d)$/.exec(target ?? "");   // the ring on a chip shows nothing (foot: ✓ Open); ✓ or a tap shows that room
  if (chip && +chip[1] !== (h.st.face?.room ?? 0)) { toRoom(h, +chip[1]); return; }
  if (!first && target === `room.${h.st.face?.room ?? 0}` && openFeat(h)) return;
  if (target === "room.land") { openLand(h); return; }   // the Your land tab: the land view; ← comes back to the room, the ring on the tab (landBack holds the room as it was)
  if (target === "room.new") { if (S.roomPrice(h.st, h.settings) !== null) openPanel(h, "vivarium", "addRoom"); return; }   // the panel opens short of Energy too, its Add card dimmed
  if (/^plate\./.test(target ?? "")) { plateDo(h, target, null, first); return; }
  if (stayWith(h, target, first)) return;
  const ringed = /^feature\.(\d+)$/.exec(target ?? "");   // a first tap only rings the feature; ✓ (or the next tap) calls her over
  if (ringed) {
    const items = first ? [] : build(h).props.regions.room.features.items, call = callOf(h, v, +ringed[1], items);
    if (call) { v.call = call; v.callSeq = call.seq; }
    v.cant = null; return;
  }
  const m = S.mibiById(h.st, idOf(target)); if (m) { const held = pickHeld(h.st, h.sv, m, h.settings, Sg(h), S.docked(h.st)); if (held) heldSay(h, held, m); else { h.ui.hab.id = m.id; h.ui.hab.f = "resident"; v.last = m.id; openPage(h, m, null, "vivarium"); } }   // ✓ on a mibi in the room: look closer, her page (station step 2); ← comes back to the room with the ring on her. Take along, Tuck away, Breed and Return stay on the list's card (the green key)
}
// The Add the room card's act (panel.json addRoom): the rule spends ⚡ and adds the room, the room view shows the new room empty with the ring on its chip, and the plate says it is ready.
export function addRoomNow(h) {
  const r = S.addRoom(h.st, h.settings); if (!r.ok) return r;
  const v = viv(h);
  // in the Move to list with all picked fitting, the new room is the pick; else (a move left open, too many picked) it is added empty
  if (v.move && build(h).nav.moving && (v.move.ids?.length ?? 1) <= S.ROOM) { moveConfirm(h, String(r.room), build(h)); return r; }
  v.view = "room"; v.f = "room." + r.room; h.showRoom(r.room);
  h.say(fill(h.specs.panel.strings.addRoom.done, { Room: S.roomName(h.st, r.room) }));
  h.save(); return r;
}
// The Return card's act (panel.json wildMibi, opened from the card): the rule gives the mibi back to the wild, the plate says where, the ring goes to the nearest mibi of the room, else its chip
export function returnFromCard(h) {
  const st = h.st, m = S.mibiById(st, h.ui.hab.id); if (!m) return;
  const young = S.mibiStage(st, m, h.settings) === "juvenile", r = S.returnMibi(st, h.sv, m, h.settings); if (!r.ok) return;
  h.say(h.specs.habitat.strings.releasePlate[young ? "young" : "grown"].map((l) => fill(l, { name: m.name, place: S.PLACE_WORD[m.from?.g] || "wild" })).join("\n"));
  h.ui.hab.id = null; viv(h).last = null; ringAfterLeaving(h); h.save();
}
