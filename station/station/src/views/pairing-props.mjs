// The pairing screen as props (station step 8-3; the accepted walk-4 picture 6 with the owner's 10:4x readout and kin line): the same `page` state the nursery uses. The stage is ONE picture (`pairing`, nursery-pictures.mjs)
// and the words over it are `page.scale.texts`, placed from pods.json regions.page.pair. Every number and sentence is the model's (pairing-model.mjs, from pairing.mjs and the engine); nothing is computed here.
//   ui.pair: { aId, bId } (the first pick, the second pick the pad changes), ui.from (where ← goes)
import { landWord } from "../land.mjs";
import * as S from "../state.mjs";
import * as N from "../nursery.mjs";
import { frameOf } from "../genome.mjs";
import { faceOf } from "./page-props.mjs";
import { coatOf, coatMaster, placedAt } from "../stands.mjs";
import { landView, looksOf } from "./land-props.mjs";
import { readout } from "../pairing-model.mjs";
import { fill } from "./words.mjs";
import { measureRole, wrapLines } from "../../../ui/specs/measure.mjs";

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16).padStart(8, "0"); };

// The plate under a name is drawn for two chips; the goal's one chip takes a line less.
const plateHeight = (copies, chips) => copies.plate.h - (2 - chips.length) * copies.pitch;

// The readout lists "both aims together" FIRST, then each trait (lead 13:38, bus 8e6908): a player reading it picks the pair by its weaker trait.
// The partners the pad walks (the mibi's own pairable ones: at home, not family), in the Cross room's order.
export const partnersOf = (st, sv, a, settings) => S.crossPartners(st, sv, a, settings).filter((p) => !p.away && !p.family).map((p) => p.id);

// What a pick or an example young stands as (station step 8-5): the game's signed per-coat stand (mibi-adult-S01-<tint>-<shade>[-lay-<marking>]-96x88), by its genome with every chapter shown (the screen is about what the
// coat would look like, read or not); a kind with no such stand shows its face disc (the id is then the face, `disc` true) and is listed in `noStand` for the report.
export function standOf(sp, mb, fr) {
  const looks = looksOf(fr, mb), id = coatMaster(`mibi-adult-${sp}-96x88`, sp, coatOf(sp, looks));
  return placedAt(id, 96, 88) ? { id, disc: false, looks } : { id: faceOf(sp, mb, fr), disc: true, looks };
}

// The line picture 6 keeps for "what it takes, and how long": the price in the top bar's own signs and numbers ("⚡ 1 ❀ 1", the engine's crossCost), then the pod's time. What he is short of,
// or the refusal of a press, takes the whole line's place and is said in the screen's words ("Needs 2 Energy more"). A free pairing shows the time alone.
const shortWords = (st, Sg, c) => S.cap(S.shortText(st, c.e, c.d, c.s).replace(/⚡ (\d+)/, (_, n) => fill(Sg.shortEnergy, { n })).replace(/❀ (\d+)/, (_, n) => fill(Sg.shortEssence, { n })));
function takesLine(st, settings, Sg, readout, refused, pods) {
  const c = S.crossCost(settings, pods), cost = [c.e ? "⚡ " + c.e : "", c.s ? "❀ " + c.s : ""].filter(Boolean).join(" ");
  const why = refused?.replace(/^Pair them · /, "") ?? (S.canPay(st, c.e, c.d, c.s) ? "" : S.shortText(st, c.e, c.d, c.s));
  if (why) return S.cap(why.replace(/⚡ (\d+)/, (_, n) => fill(Sg.shortEnergy, { n })).replace(/❀ (\d+)/, (_, n) => fill(Sg.shortEssence, { n })));
  return [cost, pods === 2 ? fill(Sg.twoEach, { when: readout.when }) : readout.pod].filter(Boolean).join(" · ");
}

// The kin line and the takes line, wrapped to the right column's width; the block grows upward from the last baseline.
function kinLines(readout, takes, zone, model, rest = "") {
  const line = zone.kinLine, inRole = (role) => measureRole(model.metrics, model.frameSpec, role);
  const lines = [rest, readout.kin, takes].filter(Boolean).flatMap((tx) => wrapLines(inRole(line.role), tx, line.w));
  return lines.map((tx, at) => ({ tx, base: line.baseline - (lines.length - 1 - at) * line.pitch }));
}

// The arrows that pick the other parent: a box each beside her picture with the glyph in it. A tap on a box, or on her picture and name, steps.
function arrowsOf(zone, shown, text) {
  const arrows = [], areas = [];
  if (!shown) return { arrows, areas };
  const stand = zone.stand, K = zone.arrow, top = stand.y + Math.round((stand.h - K.h) / 2);
  const prev = [stand.bx - K.gap - K.w, top, K.w, K.h], next = [stand.bx + stand.w + K.gap, top, K.w, K.h];
  [[prev, "◀", "prev"], [next, "▶", "next"]].forEach(([box, glyph, id]) => {
    arrows.push([...box, K.radius]); areas.push({ id, rect: box }); text(glyph, box[0], box[1] + K.baseline, K.role, "c", K.w);
  });
  const [, fy, , fh] = zone.frame.rect;
  areas.push({ id: "other", rect: [stand.bx, stand.y, stand.w, fy + fh - stand.y] });   // her picture and her name: one big target
  return { arrows, areas };
}

export function pairView(view, m, spec, req) {
  const { st, sv, settings, ui } = m, now = m.now || Date.now(), Z = spec.regions.page.pair, Sg = spec.strings.pairing, texts = [], x = ui.pair ?? {};
  const a = S.mibiById(st, x.aId); if (!a) return null;
  const partners = partnersOf(st, sv, a, settings), b = partners.includes(x.bId) ? S.mibiById(st, x.bId) : null;
  const R = readout(st, sv, spec, a, b, settings, now), text = (tx, X, base, role, align = "l", w) => { if (tx) texts.push({ text: tx, x: Math.round(X), ...(w ? { w } : {}), base: Math.round(base), role, align }); };
  const sp = S.speciesOf(a), fr = frameOf(sp), wide = spec.regions.page.wide, W = wide.rect[2], T = Z.stand, noStand = [];
  text(Sg.title, Z.title.x, Z.title.baseline, Z.title.role);
  const stands = [], names = [], plates = [], restLines = [], N = Z.name;
  const side = (mb, f, fx, pressable) => { if (!mb) return; const st1 = standOf(sp, mb, fr); if (st1.disc) noStand.push(mb.id);
    stands.push({ id: st1.id, disc: st1.disc, x: fx, y: T.y, w: T.w, h: T.h, tag: null });
    if (pressable) names.push([fx, N.baseline - N.up, N.w, N.h, N.radius]);
    text(S.cap(mb.name), fx, N.baseline, N.role, "c", N.w);   // the first parent's name is a plain label
    // station step 8-6 (AD 14:28): the copies lines sit below the pill, a line apart, on a dark plate of their own (the pale backdrop gave them no contrast); "resting · n min" is the plate's first line
    // round 2 (item 4): "resting · n min" no longer rides on this plate (three lines ran into the YOUNG THEY COULD HAVE line); it is said in the middle column, under the kin word, with the mibi's name
    const C = Z.copies, lines = f.chips;
    if (f.rest) restLines.push(`${S.cap(mb.name)} ${f.rest}`);
    if (lines.length && pressable) plates.push([fx, N.baseline - N.up + N.h + C.plate.dy, N.w, plateHeight(C, lines), C.plate.radius]);
    lines.forEach((tx, i) => text(tx, fx, C.baseline + i * C.pitch, C.role, "c", N.w)); };   // one line a trait, under the name
  side(a, R.a, T.ax, false);
  if (b) side(b, R.b, T.bx, true);
  const steps = !!b && partners.length > 1, { arrows, areas } = arrowsOf(Z, steps, text);
  text(Sg.plus, Z.plus.cx, Z.plus.baseline, Z.plus.role, "c", 40);
  if (!b && !partners.length) text(Sg.noPartner, Z.kin.cx - Z.kin.w / 2, Z.kin.baseline, Z.kin.role, "c", Z.kin.w);   // round 2: a pick with no one to pair with (a young not yet grown) says so on the page, which has no foot line
  restLines.forEach((tx, i) => text(tx, Z.kin.cx - Z.kin.w / 2, Z.kin.baseline + 20 + i * Z.copies.pitch, Z.kin.role, "c", Z.kin.w));
  // the four examples (standing, grown, the ones new to you tagged), and where the young can land: the tint and shade bars with the parents' marks, the marking cards with their new tags (green)
  let bars = [], cards = [];
  if (b) {
    const ex = S.exampleYoung(st, a, b), Y = Z.young, Ld = Z.land, B = Ld.bar;
    ex.forEach((q, i) => { const tg = N_know(q, st), s1 = standOf(sp, q, fr); if (s1.disc) noStand.push("example " + (i + 1));
      const [X0, Y0] = Y.at[i], tagBox = tg ? [X0 + Math.round((Y.w - Y.tag.w) / 2), Y0 + Y.tag.dy, Y.tag.w, Y.tag.h] : null;
      stands.push({ id: s1.id, disc: s1.disc, x: X0, y: Y0, w: Y.w, h: Y.h, tag: tagBox });
      if (tg) text(spec.strings.nursery.newToYou, tagBox[0], tagBox[1] + Y.tag.baseline, Y.tag.role, "c", Y.tag.w); });
    text(Sg.young, Y.head.x, Y.head.baseline, Y.head.role);
    text(Sg.land, Ld.head.x, Ld.head.baseline, Ld.head.role);
    const ends = (row) => text(Sg[row.label + "Ends"], B.endsX, row.cy + B.endsBase, B.endsRole);
    ({ bars, cards } = landView({ Ld, Sg, text, parents: [a, b], sp, land: R.land, markings: R.markings, ends, goalWord: R.goalWord }));
  }
  // the readout on the aim: the aim (two traits), each pick's copies sit by its face; the pair's chances per trait and both; then the kin and vigour line and the pod's time
  const A = Z.aim;
  if (R.aim.length) { text(R.heads[0], A.head.x, A.head.baseline, A.head.role); R.aim.forEach((w, i) => text(w, A.lines.x, A.lines.top + i * A.lines.pitch, A.lines.role)); }
  // the no-aim line sits 6 lp below the head: the refused state's four wrapped lines start at baseline 553, clear of it
  else text(R.noAim, A.head.x, A.head.baseline + A.noAim.dy, A.head.role);
  if (b && R.chances.length) { text(R.heads[1], A.chanceX, A.head.baseline, A.head.role); [R.both, ...R.chances].filter(Boolean).forEach((w, i) => text(w, A.chanceX, A.lines.top + i * A.lines.pitch, A.lines.role)); }
  const block = b ? S.pairBlock(st, sv, a, b, settings) : "", can = !!b && !block;
  // a refused ✓ says why on the line about what the pairing takes (the foot's ✓ word is the rooms' own line)
  // the Two pods button (s1b-pods-1): offered where Pair them is; chosen with ↓ or a tap, ↑ or ← → partner changes keep it
  const two = can && !!x.two, one = can ? S.crossCost(settings, 1) : null, dear = can ? S.crossCost(settings, 2) : null, short = can && !S.canPay(st, dear.e, dear.d, dear.s);
  const takes = can ? takesLine(st, settings, Sg, R, x.refused, two ? 2 : 1) : "", lines = b ? kinLines(R, takes, Z, m, two ? fill(Sg.twoRest, { n: S.restAfterPairing(st, a, b, 2, now, settings) }) : "") : [];
  const Tw = Z.two, twoRect = can ? [...Tw.rect, Tw.radius] : null;
  if (can) {   // left-aligned, so the run draws ❀ as the top bar's picture (a centred line is plain type); the word is centred by its measured width, the picture a fixed Tw.sign wide
    const word = short ? shortWords(st, Sg, dear) : fill(Sg.two, { n: dear.s - one.s }), bare = word.replace(/[⚡❀] ?/g, ""), signs = (word.match(/[⚡❀]/g) ?? []).length;
    const wide = measureRole(m.metrics, m.frameSpec, Tw.role)(bare) + signs * Tw.sign;
    text(word, Tw.rect[0] + Math.round((Tw.rect[2] - wide) / 2), Tw.rect[1] + Tw.baseline, Tw.role, "l");
  }
  if (can) areas.push({ id: "two", rect: Tw.rect });
  lines.forEach(({ tx, base }) => text(tx, Z.kinLine.x, base, Z.kinLine.role));
  if (R.done) text(R.done, Z.done.x, (lines[0]?.base ?? Z.kinLine.baseline) - Z.kinLine.pitch, Z.done.role);
  const frame = steps ? [...Z.frame.rect, Z.frame.radius] : null;
  const pic = { size: wide.rect.slice(2), left: Z.left, panel: Z.panel, stands, names, frame, arrows, plates, bars, cards, two: twoRect, twoRing: two };
  const stage = req({ kind: "pairing", id: `pairing:${hash(JSON.stringify(pic))}`, ...pic });
  view.page = { name: "", origin: "", tag: "", stage, wide: true, hints: { chapters: "", look: "" }, rail: { cells: [] }, scale: { texts } };
  view.line = { ok: can ? (two ? Sg.pairTwo : Sg.pairThem) : null, back: S.cap(a.name), subject: b && R.a.resting ? R.a.rest : "", need: block ? S.cap(landWord(st, block)) : x.refused ? S.cap(x.refused) : !b ? (partners.length ? "" : Sg.noPartner) : "" };
  view.targets = [{ id: "rail.0", group: "rail", index: 0 }]; view.cur = "rail.0"; view.resolve = {}; view.first = 0;
  view.areas = areas;
  view.pairing = { aId: a.id, bId: b?.id ?? null, partners, can, two, block, readout: R, W, noStand };
  return view;
}
// an example young is "new to you" when one of its words shows on none of your mibis of the kind
const N_know = (q, st) => N.knownWords(q, 4).some((w) => N.newToYou(st, q, w));
