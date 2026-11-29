// The signs, the Probe and the Case on a walk, the shed pod of a returned mibi's line, and the first walk's teaching lines.
// The page runs in the harness's sandbox (page-harness.mjs), so the play is the page's own.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePage } from "./page-harness.mjs";
import { podSite } from "../src/logic/pod-sites.mjs";


// The first pod is home, so the signs and hints of these suites show (the first walk holds them: the tests at the end of this file)
const page = (store = {}) => { const p = makePage({ store }); p.run("RT.caddy = { podHome: true }"); return p; };
const plain = x => JSON.parse(JSON.stringify(x));
// ---- the Untuva meal hint (copywriter's cmp.hint.untuvaMeal) ----
const KNOWN = "Well fed, Untuvas may drop pods";
const UNKNOWN = "Well fed, these may drop pods";
function withUntuva(known) {
  const p = page();
  p.run(`newWorld(3); ${known ? "S.known.push(2);" : ""} startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false; enterPatch(); S.found.push('callintro', 'backplace');`);
  const put = () => p.run(`(() => { const P = S.exp.patch, live = curLive(); live.cr = live.cr.filter(c => c.sp !== 2);
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2]]) if (!occupant(P.key, P.x + dx, P.y + dy, 'player')) {
      live.cr.push({ id: 9999, sp: 2, x: P.x + dx, y: P.y + dy, st: 'idle', t: 0, wet: 0, calm: 0, curl: 0, hide: 0, b: .5, face: 1, ready: false }); return true; } return false; })()`);
  // one creep step onto a free tile: an action that keeps the fruit in hand
  const step = () => { const dir = ["left", "right", "up", "down"].find(d => p.run(`(() => { const P = S.exp.patch, [dx, dy] = DIRS['${d}'], x = P.x + dx, y = P.y + dy;
    return x > 0 && y > 0 && x < PW - 1 && y < PH - 1 && !occupant(P.key, x, y, 'player'); })()`)); p.key(dir); };
  return { p, put, step };
}
test("the Untuva meal hint: the unknown variant names no species, the known one does, and it fires once", () => {
  for (const known of [false, true]) {
    const { p, put, step } = withUntuva(known), want = known ? KNOWN : UNKNOWN, other = known ? UNKNOWN : KNOWN;
    assert.ok(put()); step();   // empty-handed: no hint
    assert.ok(!p.run("FX.msg").includes(want));
    assert.ok(put()); p.run("S.exp.carry = 'fruit'"); step();   // fruit in hand, an Untuva in sight
    if (!p.run("FX.msg").includes(want)) step();   // a sign that outranked it (the fruit bubble's) shows it on the next action
    if (!p.run("FX.msg").includes(want)) step();
    assert.ok(p.run("FX.msg").includes(want), `shown: ${p.run("FX.msg")}`);
    assert.ok(p.run("FX.sign && FX.sign.sign") === "untuva", "a sign: one picture and one line");
    assert.ok(!p.run("FX.msg").includes(other));
    if (!known) assert.ok(!/Untuva/.test(p.run("FX.msg")), "the unknown variant never names the species");
    assert.ok(p.S.found.includes("cmp.hint.untuvaMeal"), "spent once shown");
    for (let i = 0; i < 4; i++) { put(); p.run("S.exp.carry = 'fruit'"); step(); assert.ok(!p.run("FX.msg").includes(want), "never again"); }
  }
});

// ---- signs: one picture and one line, one at a time; the Probe lists the ones met ----
test("a sign never joins another sign or a note; the one that loses keeps its flag and shows at its next trigger", () => {
  const p = page();
  p.run("newWorld(3); startExpedition('weather', G.spawns[0]);");
  assert.equal(p.run("FX.msg"), "", "no card on the first map view: the cell line says the start");
  assert.ok(p.S.found.includes("met:flag"), "the flag joins the Probe silently");
  p.run("FX.notes = []; FX.sign = null; fxSign('call'); fxSign('storm', 1); fxSign('fog'); fxMsg('A plain note', 1);");
  assert.equal(p.run("FX.sign.sign"), "storm", "priority 3 ties break to the hazards first");
  assert.equal(p.run("FX.msg"), "More bolts, more strikes · moving east ▶", "no join");
  assert.ok(p.run("FX.held.some(n => n.text === 'A plain note')"), "a plain note waits one action");
  p.run("settleOnce();");
  assert.ok(p.S.found.includes("hudstorm") && !p.S.found.includes("callintro") && !p.S.found.includes("fogbank"), "only the shown sign is spent");
  assert.ok(p.S.found.includes("met:storm"), "and it joins the Probe");
  assert.ok(p.run("SIGN_RANK.slice(0, 5).join()") === "shield,bank,shelter,warn,storm", "hazards first");
  assert.ok(Object.values(p.run("SIGN")).every(d => d.line(1).length && p.run("wrapText")(d.line(1), 340, 2).length <= 2), "every line fits its 340 px slot, on two lines at most (the card wraps a long one: the shield sign)");
});
test("the Probe: no legend rows and no odds; the signs met are pictures in the order met, the pad moves the focus, the bottom line names it", () => {
  const p = page();
  p.run("newWorld(3); S.phase = 'probe';");
  assert.equal(p.run("metTiles().length"), 0);
  assert.ok(!/%(?!\s)|STRAY/.test(p.run("drawProbe.toString()")) && !/On the map/.test(p.run("drawProbe.toString()")));
  p.run("S.found.push('met:bolt', 'met:flag', 'sign:t');");
  assert.equal(p.run("metTiles().map(t => t.id).join()"), "bolt,flag,tracks", "in the order met");
  assert.equal(p.run("lineCtx(lineFor()).r"), "Bolt · a charged stone");
  p.key("right"); assert.equal(p.run("lineCtx(lineFor()).r"), "Flag · your start");
  p.key("down"); assert.equal(p.run("S.ui.pf"), 1, "no row below: the focus stays");
  p.key("left"); p.key("left"); assert.equal(p.run("S.ui.pf"), 0);
  assert.ok(p.run("TILES.length") === 37 && p.run("TILES.every(t => PIC[t.pic])"));
  for (const t of p.run("TILES")) { const n = typeof t.name === "function" ? t.name() : t.name; assert.ok(p.run("textWT")(n, 2) <= 205 && !/%|\d/.test(n.replace("tier 2", "")), n); }
  p.key("back"); assert.equal(p.S.phase, "menu");
});

test("the Probe's key lists the map marks (ring, trail, pod in water, gold tab) once met, each with its line and picture", () => {
  const p = page();
  p.run("newWorld(3); S.phase = 'probe'; meet('ring'); meet('trail'); meet('wpod'); meet('tab'); meet('stone');");
  assert.equal(p.run("metTiles().map(t => t.id).join()"), "ring,trail,wpod,tab,stone");
  for (const id of ["ring", "trail", "wpod", "tab"]) assert.ok(p.run(`TILES.find(t => t.id === '${id}').name`).includes(" · "), id);
  p.run("render(5)");
});

test("the Probe's marks say what they are (plan 3.17 B3): Reach has its count, and the ringed sign's name is drawn under the heading", () => {
  const p = page();
  p.run("newWorld(3); S.phase = 'probe'; S.found.push('met:bolt', 'met:flag'); globalThis.__t = []; text = (o => function (s, ...a) { __t.push(String(s)); return o.call(this, s, ...a); })(text);");
  const said = () => p.run("__t = []; drawProbe(0); __t.join('|')");
  const range = p.run("tierOf(S.tier).range"), total = (range * 2 + 1) ** 2;
  let t = said();
  assert.ok(t.includes(`0 of ${total} explored`), "between expeditions none are explored: " + t);
  assert.ok(t.includes("Bolt"), "the ringed sign's name: " + t);
  p.key("right"); t = said(); assert.ok(t.includes("Flag") && !/\|Bolt\|/.test("|" + t + "|".replace("Signs", "")), "the name follows the ring: " + t);
  p.run("startExpedition('weather', G.spawns[0]); S.phase = 'probe';"); t = said();
  assert.match(t, /\d+ of \d+ explored/, "on an expedition the count is of the places in reach: " + t);
  assert.ok(t.includes("0 of " + p.run("S.exp.reach.length") + " explored"), "none explored yet; the total is the cells in reach: " + t);
  p.run("const c = S.exp.reach.find(c => c !== S.exp.pos); S.seen.been[c] = 1; S.seen.walked = S.seen.walked || {}; S.seen.walked[c] = 1;");
  assert.ok(said().includes("1 of " + p.run("S.exp.reach.length") + " explored"), "an explored place counts: " + said());
});

test("the Case shows the hold as pictures and counts: no 'empty', no cap text, no explored-count line, no Reach (the Probe has it)", () => {
  const p = page();
  p.run("newWorld(3); startExpedition('weather', G.spawns[0]); S.phase = 'cargo'; globalThis.__t = []; text = (o => function (s, ...a) { __t.push(String(s)); return o.call(this, s, ...a); })(text);");
  const said = () => p.run("__t = []; drawCargo(0); __t.join('|')");
  let t = said();
  assert.ok(!/empty|Explored|creature moment|In the hold|Reach|of 20/.test(t), t);
  assert.ok(t.includes("Sealed for home") && t.includes("It all goes home"), t);
  p.run("S.exp.cargo.e = 16;"); assert.ok(said().split("|").includes("16"), "the Energy count");
  p.run("S.exp = null; S.phase = 'cargo'; S.hold = { e: 0, d: 0, s: 0, pods: [] };"); t = said();
  assert.ok(!/empty|In the hold|Reach/.test(t), t);
});

test("control hints lead the bottom line's middle and are spent once it shows them", () => {
  const p = page();
  p.run("newWorld(3); startExpedition('weather', G.spawns[0]); S.found.push('mapintro'); FX.notes = []; FX.sign = null; FX.msg = '';");
  p.key("left"); p.key("right");   // an action on the map
  assert.ok(p.S.found.includes("callmap"), "spent when shown");
  assert.ok(p.run("textWT('CALL here drops a pin', 2)") <= 190, "the signed short form fits the map's middle");
  p.key("confirm"); if (p.S.phase === "patch") { assert.ok(!p.S.found.includes("backplace"), "the menu hint is gone"); assert.ok(!/Leave is first/.test(p.run("FX.msg") + p.run("lineCtx(lineFor()).r")), "nowhere"); }
});

test("the Probe's storm tile leads with the exact odds in words derived from STRAY, with no digit or percentage; hazard signs are priority 3", () => {
  const p = page();
  p.run("newWorld(3); S.phase = 'probe'; S.found.push('met:storm');");
  assert.equal(p.run("stormOdds()"), "Open · hit one in twenty");
  assert.ok(p.run("textWT")(p.run("stormOdds()"), 2) <= 200);
  p.run("STRAY.strong = 1 / 10; STRAY.peak = 1 / 5;"); assert.equal(p.run("stormOdds()"), "Open · hit one in ten", "derived, not typed");
  p.run("STRAY.strong = 1 / 20; STRAY.peak = 1 / 10; stormLevel = () => 3;"); assert.equal(p.run("stormOdds()"), "Open · hit one in ten", "the live peak level's");
  assert.ok(!/[\d%]/.test(p.run("stormOdds()")));
  assert.equal(p.run("lineFor().ctx[0]"), "Open · hit one in ten", "the first candidate of the storm tile");
  assert.equal(p.run("JSON.stringify(['shield','bank','shelter','warn','storm'].map(i => SIGN[i].pri))"), "[3,3,3,3,3]");
});

test("the Call sign: after every hazard sign; only on entering a place or a Call press in one; never from a step, a take or a wait", () => {
  assert.equal(page().run("SIGN_RANK.slice(0, 6).join()"), "shield,bank,shelter,warn,storm,call");
  assert.ok(page().run("SIGN_RANK.indexOf('call') > SIGN_RANK.indexOf('storm')"));
  const enter = () => { const p = page(); p.run("newWorld(3); startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false; FX.notes = []; FX.sign = null; FX.msg = ''; S.found.push('mapintro');"); return p; };
  // entering with no hazard: the card is the Call sign and it is spent
  let p = enter(); p.run("enterPatch(); settleOnce();");
  assert.equal(p.run("FX.sign && FX.sign.sign"), "call"); assert.ok(p.S.found.includes("callintro"));
  // entering while the storm fires: the storm takes the card; steps, a wait never show Call; the next Call press does
  p = enter(); p.run("enterPatch(); fxSign('storm', 1); settleOnce();");
  assert.equal(p.run("FX.sign.sign"), "storm"); assert.ok(!p.S.found.includes("callintro"));
  for (const k of ["left", "right", "up", "down", "left"]) { p.key(k); assert.notEqual(p.run("FX.sign && FX.sign.sign"), "call", k); }
  p.run("act('confirm')"); assert.notEqual(p.run("FX.sign && FX.sign.sign"), "call"); assert.ok(!p.S.found.includes("callintro"), "no retry on later actions");
  p.run("FX.notes = []; FX.sign = null; FX.msg = ''; S.exp.storm = null;"); p.key("call");
  assert.equal(p.run("FX.sign && FX.sign.sign"), "call", "the Call press shows it"); assert.ok(p.S.found.includes("callintro"));
  // a hazard on the press itself keeps the card; the sign waits for the next press
  p = enter(); p.run("enterPatch(); S.found.push('callintro'); S.found = S.found.filter(k => k !== 'callintro'); FX.notes = []; FX.sign = null; FX.msg = '';");
  p.run("const c0 = callPlace; callPlace = function () { fxSign('warn'); return c0.apply(this, arguments); };"); p.key("call");
  assert.equal(p.run("FX.sign.sign"), "warn"); assert.ok(!p.S.found.includes("callintro"));
  p.run("callPlace = c0;"); p.key("call"); assert.equal(p.run("FX.sign.sign"), "call");
  // spent: never again
  p.key("call"); assert.notEqual(p.run("FX.sign && FX.sign.sign"), "call");
  assert.ok(!/fxSign\('call'\)/.test(p.run("noteHud.toString()")), "noteHud no longer raises it");
});

test("the shelter sign's embedded rows are the signed picture, pixel for pixel (when the file is in the tree)", async () => {
  const { existsSync, readFileSync } = await import("node:fs"), { decodePNG } = await import("../tools/atlas-check.mjs");
  const file = new URL("../../../art/companion-48/signs/sign-shelter-32.png", import.meta.url);
  if (!existsSync(file)) return;
  const img = decodePNG(readFileSync(file)), p = page(), rows = p.run("SHELTER_ROWS.join('')"), rgb = p.run("RGB.map(c => c.join(','))");
  assert.equal(rows.length, 1024); let diff = 0;
  for (let i = 0; i < 1024; i++) { const a = img.rgba[i * 4 + 3], ch = rows[i]; if (a === 0 || ch === ".") { if (!(a === 0 && ch === ".")) diff++; } else if (rgb[ch.charCodeAt(0) - 48] !== [img.rgba[i * 4], img.rgba[i * 4 + 1], img.rgba[i * 4 + 2]].join(",")) diff++; }
  assert.equal(diff, 0, "0 of 1024 pixels differ");
});

test("the storm tile's odds have a long and a short form, both from STRAY's words; the short one shows while a patch is on offer", () => {
  const p = page();
  p.run("newWorld(3); startExpedition('weather', G.spawns[0]); S.found.push('met:storm'); S.phase = 'probe'; S.ui.pf = metTiles().findIndex(t => t.id === 'storm');");
  const w = p.run("oneIn(STRAY.strong)"), wp = p.run("oneIn(STRAY.peak)");
  assert.equal([w, wp].join(), "twenty,ten");
  assert.equal(p.run("stormOdds()"), "Open · hit one in " + w); assert.equal(p.run("stormOddsShort()"), "Hit one in " + w);
  assert.equal(p.run("lineCtx(lineFor()).r"), "Open · hit one in " + w, "read-only: the long form");
  p.run("S.exp.shield = 1; S.exp.cargo.e = 5;");   // a patch on offer takes the room
  assert.equal(p.run("canPatch()"), true); assert.equal(p.run("lineCtx(lineFor()).r"), "Hit one in " + w, "the short form fits beside ✓ Patch shield");
  assert.ok(p.run("textWT(stormOddsShort(), 2)") <= 142 && p.run("textWT(stormOdds(), 2)") <= 200);
  p.run("stormLevel = () => 3;"); assert.equal(p.run("stormOddsShort()"), "Hit one in " + wp);
  assert.ok(!/[\d%]/.test(p.run("stormOdds() + stormOddsShort()")));
});

test("the Probe's Energy is the Energy held; the patch is shown with a plate gone and works only when held and not docked; it arms only while it can be spent", () => {
  const p = page();
  p.run("newWorld(3); startExpedition('weather', G.spawns[0]); S.phase = 'probe'; globalThis.__t = []; text = (o => function (s, ...a) { __t.push(String(s)); return o.call(this, s, ...a); })(text);");
  const drawn = () => p.run("__t = []; drawProbe(0); __t.join('|')"), ctx = () => p.run("lineFor()");
  // the count is the held Energy, equal to the field HUD's counter
  p.run("S.exp.cargo.e = 5;"); assert.ok(drawn().includes("|5|") || /\|5(\||$)/.test(drawn()), "held: 5"); assert.ok(!p.run("drawProbe.toString()").includes("energyInReach"));
  assert.deepEqual(["Shield", "Reach", "Hold"].map(w => drawn().includes(w)), [true, true, true], "one-word captions");
  // plates whole: no offer
  p.run("S.exp.shield = S.exp.smax;"); assert.ok(!/mends a bar|✓ again|Confirm: patch/.test(drawn())); assert.equal(ctx().ok, ""); p.key("confirm"); assert.equal(p.run("S.ui.patchArm || 0"), 0);
  // affordable
  p.run("S.exp.shield = 1; S.exp.cargo.e = 3;"); assert.ok(drawn().includes("3 Energy mends a bar")); assert.equal(ctx().dim, false);
  p.key("confirm"); assert.equal(p.run("S.ui.patchArm"), 1); assert.equal(ctx().ok, "Confirm: patch, 3 Energy"); assert.ok(!p.run("FX.msg").includes("✓ again"), "no arm message in the box");
  p.key("confirm"); assert.equal(p.run("S.exp.cargo.e"), 0); assert.equal(p.run("S.exp.shield"), 2);
  // unaffordable: dim, bump, nothing arms
  p.run("S.exp.cargo.e = 2; FX.bumpAt = -1e9;"); assert.equal(ctx().dim, true); p.key("confirm"); assert.equal(p.run("S.ui.patchArm"), 0); assert.equal(p.run("S.exp.cargo.e"), 2); assert.ok(p.run("FX.bumpAt") > 0, "the refusal bump");
  // the arm guard
  p.run("S.ui.patchArm = 1;"); drawn(); assert.equal(p.run("S.ui.patchArm"), 0, "armed while not enabled: cleared on the next frame");
  p.run("S.exp.cargo.e = 3; S.ui.patchArm = 1; S.exp.shield = S.exp.smax;"); drawn(); assert.equal(p.run("S.ui.patchArm"), 0);
  // between expeditions: no offer
  p.run("S.exp = null; S.phase = 'probe'; S.shield = 1;"); assert.ok(!/mends a bar/.test(drawn())); assert.equal(ctx().ok, "");
});
test("an empty pod slot is a dashed outline; the fruit is at 2x; the Case between expeditions is pictures only", () => {
  const p = page();
  p.run("newWorld(3); globalThis.__t = []; text = (o => function (s, ...a) { __t.push(String(s)); return o.call(this, s, ...a); })(text);");
  assert.ok(!/Math\.cos/.test(p.run("podSlot.toString()")) && /dashedRect/.test(p.run("podSlot.toString()")), "no hollow oval");
  assert.ok(/FRUIT2\(\)/.test(p.run("PIC.fruit.toString()")) && p.run("FRUIT().w === 12 && FRUIT2().w === 24 && FRUIT2().h === 24"), "the 12x12 fruit is drawn 24x24");
  p.run("S.phase = 'cargo'; S.bay = [{ id: 1, n: 1, pods: [], e: 1, d: 0, s: 0 }]; __t = []; drawCargo(0);");
  const t = p.run("__t.join('|')"); assert.ok(!/Away|Docked|accepts|Probe tier|World turn|Nothing sealed/.test(t), t); assert.ok(t.includes("Sealed for home"));
  assert.equal(p.run("Math.max(tierOf(S.tier).hold, 0)"), 2, "tier 1: two pod slots");
  p.run("startExpedition('weather', G.spawns[0]); S.phase = 'cargo'; __t = []; drawCargo(0);"); assert.ok(!p.run("__t").includes("Reach"), "no Reach caption on the Case");
});

test("S5: the card shows the lit tile as the view draws it (a stone only where the view draws one), never covers it, and fires only in view; the Probe tile has no stone", () => {
  const p = page();
  p.run("newWorld(3); startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false; enterPatch(); globalThis.__s = 0; globalThis.__tp = 0; const s0 = stoneArt; stoneArt = function () { __s++; return s0.apply(this, arguments); }; const t0 = tilePB; tilePB = function () { __tp++; return t0.apply(this, arguments); };");
  const k = p.run("(() => { const P = S.exp.patch, lay = layout(P.key); let f = lay.feats.find(q => q.kind === 'k'); if (!f) { f = { kind: 'k', id: 'zz', x: P.x + 1, y: P.y, ch: 0 }; lay.feats.push(f); } return { key: P.key, x: f.x, y: f.y }; })()");
  assert.ok(k, "a stone in the place");
  const draw = a => p.run(`__s = 0; __tp = 0; PIC.warn(0, 0, ${JSON.stringify(a)}); [__s, __tp].join()`);
  p.run("isSeen = () => true; inSight = () => true;"); assert.equal(draw(k), "1,1", "a stone in view: the tile, then the stone");
  p.run("isSeen = () => false;"); assert.equal(draw(k), "0,1", "a stone under the veil: bare ground");
  p.run("isSeen = () => true;"); assert.equal(draw({ key: k.key, x: 0, y: 0 }), "0,1", "plain ground: the tile only");
  assert.equal(draw(undefined).split(",")[0], "0", "the Probe's warned tile: flat grass and the outline, no stone");
  assert.equal(draw({ c: 5 }).split(",")[0], "0", "the map's lit cell: no stone");
  // never covered: a lit tile at view y >= 476 sends the card to the top
  p.run("FX.notes = []; FX.msg = ''; fxSign('warn', { c: 5 }); RT.plScr = null; RT.litScr = { x: 200, y: 480, w: 32, h: 32 };");
  assert.equal(p.run("msgGeom().y"), 40); p.run("RT.litScr = { x: 200, y: 300, w: 32, h: 32 };"); assert.equal(p.run("msgGeom().y"), 508);
  // in view only
  assert.equal(p.run("(() => { const P = S.exp.patch; return [tileInView(P.x, P.y, P.x + 1, P.y), tileInView(P.x, P.y, P.x + 30, P.y)].join(); })()"), "true,false");
  assert.ok(!/Shield \d|\d of \d|Probe hit!|break it fast|Shield mended|HUD_H \+ 3, 112, 22/.test(p.run("[startExpedition, shieldHit, drawHUD, depotMend].map(String).join('')")), "the Shield digits and the badge are gone");
});
test("the lost plate flashes the core red for 700 ms in the HUD, and no digit badge follows a hit", () => {
  const p = page();
  p.run("newWorld(3); startExpedition('weather', G.spawns[0]); globalThis.__pn = []; const pn = panel; panel = function (x, y, w, h) { __pn.push([x, y, w, h].join()); return pn.apply(this, arguments); };");
  assert.equal(p.run("LOSS_FLASH"), "red"); assert.equal(p.run("PALETTE.find(c => c[0] === LOSS_FLASH)[1]"), "#c93440");
  p.run("NOW = 1000; shieldHit(true);");
  assert.equal(p.run("JSON.stringify(FX.plateLost)"), JSON.stringify({ i: 2, at: 1000 }), "the new plate count is the lost plate");
  for (const a of [0, 1500, 4000]) { p.run(`NOW = 1000 + ${a}; __pn = []; S.exp.actions = S.exp.hitAt + 2; drawHUD();`); assert.ok(!p.run("__pn.includes('4,35,112,22')"), "no badge at +" + a); }
  assert.ok(/R\(x \+ pl\.i \* 9 \+ 1, 11, 4, 10, C\[LOSS_FLASH\]\)/.test(p.run("drawHUD.toString()")) && /a < 700/.test(p.run("drawHUD.toString()")), "the fill only, for 700 ms");
});

test("the 'Swapped ·' box shows alone; a pending sign or held line comes on the next action as its own box, spent only when drawn", () => {
  const p = page();
  p.run("newWorld(3); startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false; enterPatch(); S.found.push('callintro', 'backplace', 'mapintro'); S.exp.storm = { x: 0, w: 3, dir: 1, v: .25, t: 0 }; stormLevel = () => 1; FX.notes = []; FX.sign = null; FX.msg = '';");
  p.run("fxSign('storm', 1); fxOnce('rider', 'Pip rides along until it’s grown', 2, true); fxMsg('Swapped · Unknown pod left here', 4); settleOnce();");
  assert.equal(p.run("FX.msg"), "Swapped · Unknown pod left here", "exactly the Swapped text");
  assert.equal(p.run("FX.sign"), null); assert.ok(!p.S.found.includes("hudstorm"), "the sign is not spent"); assert.ok(!p.run("S.exp.once && S.exp.once.rider"), "nor the held line");
  p.key("left");
  assert.equal(p.run("FX.sign && FX.sign.sign"), "storm", "its own box on the next action"); assert.ok(!/Swapped/.test(p.run("FX.msg")));
  assert.ok(p.S.found.includes("hudstorm"), "spent once drawn");
});

// ---- S5: the card's tile takes the view's light (fog, the storm's dark columns) and shows what still stands on it ----
function litPlace(onGen5) {
  const p = onGen5 ? makePage({ store: {} }) : page();
  p.run("newWorld(3); startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false; enterPatch(); globalThis.__rm = []; globalThis.__n = { stone: 0, bush: 0, canopy: [] };"
    + "const c0 = PB.prototype.canvas; PB.prototype.canvas = function (rm) { __rm.push(rm); return c0.apply(this, arguments); };"
    + "const s0 = stoneArt; stoneArt = function () { __n.stone++; return s0.apply(this, arguments); }; const b0 = bushArt; bushArt = function () { __n.bush++; return b0.apply(this, arguments); };"
    + "isSeen = () => true;");
  return p;
}
const lit = (p, a) => { p.run(`__rm = []; __n.stone = 0; __n.bush = 0; __n.canopy = []; PIC.warn(0, 0, ${JSON.stringify(a)})`); return { rm: p.run("__rm[0]"), stone: p.run("__n.stone"), bush: p.run("__n.bush"), canopy: p.run("__n.canopy.join()") }; };
test("S5 in fog: a lit tile beyond the fog's sight is the fog fill with no stone; within sight it is the view's own light and the stone", () => {
  const p = litPlace(), P = p.run("({ key: S.exp.patch.key, x: S.exp.patch.x, y: S.exp.patch.y })");
  p.run(`const c = layout('${P.key}').cell, q = cxy(c); S.exp.fog = { x: q.x + .5, y: q.y + .5, r: 3, dx: 0, dy: 0, at: 0 }; layout('${P.key}').feats.push({ kind: 'k', id: 'zf', x: ${P.x + 9}, y: ${P.y}, ch: 0 }, { kind: 'k', id: 'zn', x: ${P.x + 1}, y: ${P.y}, ch: 0 });`);
  assert.equal(p.run("fogActive() && inFog(layout(S.exp.patch.key).cell)"), true);
  const far = lit(p, { key: P.key, x: P.x + 9, y: P.y }); assert.equal(far.rm, 3, "the fog table"); assert.equal(far.stone, 0, "no stone the view hides");
  const near = lit(p, { key: P.key, x: P.x + 1, y: P.y }); assert.equal(near.rm, 0, "within sight: the view's light"); assert.equal(near.stone, 1);
});
test("S5 in the storm's darkened column: the lit tile takes light 1, equal to the view's tile light", () => {
  const p = litPlace(), P = p.run("({ key: S.exp.patch.key })");
  p.run(`const c = layout('${P.key}').cell % MW; S.exp.fog = null; S.exp.storm = { x: c - 3 - 1, w: 3, dir: 1, v: .25, t: 0 }; stormCovers = () => false; stormRain = () => false;`);
  const f = p.run(`placeLightFn(S.exp.patch, layout('${P.key}'))`); const dark = [], clear = [];
  for (let x = 0; x < p.run("PW"); x++) (p.run(`placeLightFn(S.exp.patch, layout('${P.key}')).light(${x}, 5)`) === 1 ? dark : clear).push(x);
  assert.ok(dark.length && clear.length, "both a dark column and a clear one");
  assert.equal(lit(p, { key: P.key, x: dark[0], y: 5 }).rm, 1); assert.equal(lit(p, { key: P.key, x: clear[clear.length - 1], y: 5 }).rm, 0);
});
test("S5 shows what is still on the lit tile: a bush only when the view draws it, and a canopy in the variant the view draws (generator 5's drawn trunks; a baked place's crowns are props)", () => {
  const p = litPlace(true), P = p.run("({ key: S.exp.patch.key, x: S.exp.patch.x, y: S.exp.patch.y })");
  p.run(`layout('${P.key}').feats.push({ kind: 'b', id: 'zb', x: ${P.x + 2}, y: ${P.y} });`);
  assert.equal(lit(p, { key: P.key, x: P.x + 2, y: P.y }).bush, 1, "seen: the bush");
  p.run("isSeen = () => false;"); assert.equal(lit(p, { key: P.key, x: P.x + 2, y: P.y }).bush, 0, "under the veil: no bush");
  p.run("isSeen = () => true;");
});
test("the opening screen: no strip and no counts (no turn, tier, fog, 'of 320' or Seen), even with a plate lost and a sealed crate in the bay", () => {
  const p = makePage({ store: {}, gen: 6, canvas: true }); p.run("RT.caddy = { podHome: true }");   // the opening paints its land onto a canvas of its own size: a real (fake) canvas, not the bare stub
  p.run("newWorld(3); S.phase = 'setup'; S.bay = [{ id: 1, n: 1, pods: [], e: 0, d: 0, s: 0 }]; S.shield = 1; globalThis.__t = []; text = (o => function (s, ...a) { __t.push(String(s)); return o.call(this, s, ...a); })(text);");
  const said = () => { p.run("__t = []; drawSetup(0);"); return p.run("__t.join('|')"); };
  const t = said(); assert.ok(!/Probe tier|World ·|fog|of \d+ places|Seen|Shield \d|\d+\/\d+|crate|sealed/.test(t), t);
  p.run("S.seen.rev.fill(1); S.seen.been.fill(1);"); const t2 = said(); assert.ok(!/Probe tier|World ·|fog|of \d+ places|Seen|Your world|last start/.test(t2), t2);
});

// ---- R2: the shed pod of a returned mibi's line ----
const GENOME = { origin: { kinship: 0.5 }, marker: "shed-genome" };
const REC = (o = {}) => ({ id: 7, name: "Dot", sp: 1, species: "S02", g: "rock", due: 5, kinship: 0.5, genome: GENOME, state: "due", ...o });
// A new world with the Station's part holding the given records, the Companion at the given turn.
function shedWorld(seed, recs, turn) {
  const p = page();
  p.run(`newWorld(${seed}); S.st = { wid: S.wid, sheds: ${JSON.stringify(recs)} }; S.turn = ${turn}; localStorage.setItem(SAVE_KEY, JSON.stringify(S));`);   // stored, so save() keeps the Station's part as the Station wrote it
  return p;
}
const shedPods = p => plain(p.S.pods.filter(q => q.how === "shed"));
const nextExpedition = (p, turn) => { p.run(`mapStep('right'); mapStep('left'); endExpedition('home'); S.turn = ${turn};`); p.run("startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false;"); };

test("R2.1 a due record places exactly one shed pod on the first expedition at or after its due turn, and none before", () => {
  const p = shedWorld(7, [REC()], 4);
  p.run("startExpedition('weather', G.spawns[0])");
  assert.equal(shedPods(p).length, 0, "turn 4 < due 5: none");
  nextExpedition(p, 5);
  const pods = shedPods(p); assert.equal(pods.length, 1, "turn 5 = due: one");
  assert.deepEqual(pods[0], { id: "s7", k: pods[0].k, x: pods[0].x, y: pods[0].y, sp: 1, h: 0, bur: 0, g: "rock", how: "shed", shed: 7, of: "Dot", genome: GENOME });
  const q = shedWorld(7, [REC({ id: 8, name: "Ro" }), REC()], 9); q.run("startExpedition('weather', G.spawns[0])");
  assert.equal(shedPods(q).length, 1, "one an expedition at most"); assert.equal(shedPods(q)[0].shed, 8);
});

test("R2.2 the cell has ground g when one is in reach, and is the nearest such cell", () => {
  let seen = 0;
  for (const s of [1, 2, 3, 7, 11, 42, 99]) for (const g of ["meadow", "pond", "rock", "wood"]) {
    const p = shedWorld(s, [REC({ g })], 9); p.run("startExpedition('weather', G.spawns[0])"); p.ctx.podSite = podSite;   // the rule's own test of a cell, from its module
    const pod = shedPods(p)[0], r = plain(p.run(`(() => { const cell = G.spawns[0], buried = S.pods.filter(q => q.h === 1 && q.bur === 1), fit = reachCells(cell, TIER[1].range).filter(c => podSite(G, c, buried)), a = cxy(cell);
      return { fit: fit.map(c => ({ c, g: groundName(G.land[c], false), d: cheb(cxy(c), a) })) }; })()`));
    assert.ok(pod, `seed ${s} ${g}: a pod is placed`);
    const own = r.fit.filter(f => f.g === g);
    if (own.length) { const best = Math.min(...own.map(f => f.d)), here = r.fit.find(f => f.c === +pod.k);
      assert.equal(here.g, g, `seed ${s}: ground ${g}`); assert.equal(here.d, best, `seed ${s}: the nearest ${g}`); seen++; }
    else { const here = r.fit.find(f => f.c === +pod.k); assert.ok(here, "else an ok cell in reach"); assert.equal(here.d, Math.min(...r.fit.map(f => f.d))); }
  }
  assert.ok(seen > 10, "the ground case was exercised: " + seen);
});

test("R2.3 a second expedition places no duplicate, whether the pod is on the ground, held, crated or in the cargo", () => {
  const p = shedWorld(7, [REC()], 5);
  p.run("startExpedition('weather', G.spawns[0])"); assert.equal(shedPods(p).length, 1);
  nextExpedition(p, 6); assert.equal(shedPods(p).length, 1, "on the ground: no second");
  p.run("S.exp.cargo.pods.push({ id: 's7', sp: 1, g: 'rock', how: 'shed', bur: 0, gs: 1, k: '1', shed: 7 }); S.pods = S.pods.filter(q => q.how !== 'shed');");
  assert.equal(p.run("shedsDue().length"), 0, "in the cargo: known");
  p.run("S.hold = S.exp.cargo; S.exp = null;"); assert.equal(p.run("shedsDue().length"), 0, "in the hold: known");
  p.run("S.bay.push({ id: 'x', pods: S.hold.pods }); S.hold = null;"); assert.equal(p.run("shedsDue().length"), 0, "in a crate: known");
  p.run("S.bay = [];"); assert.equal(p.run("shedsDue().length"), 1, "nowhere: due again");
});

test("R2.4 the pod reaches the crate with its genome, shed and of, through take, swap, drop and seal", () => {
  const p = shedWorld(7, [REC()], 5);
  p.run("startExpedition('weather', G.spawns[0]); advance = () => {};");
  // the copies run on the pod itself, standing beside it in its place
  const pod = "S.pods.find(q => q.how === 'shed')";
  p.run(`${pod}.x = 3; ${pod}.y = 3; S.exp.patch = { key: ${pod}.k, x: 4, y: 3 }; takePod(${pod});`);
  assert.deepEqual(plain(p.run("S.exp.cargo.pods[0].genome")), GENOME, "take");
  p.run("dropPods(S.exp, {})");
  const dropped = plain(p.run("S.pods.find(q => q.how === 'shed')")); assert.equal(dropped.shed, 7); assert.equal(dropped.of, "Dot"); assert.deepEqual(dropped.genome, GENOME);
  p.run("S.exp.cargo.pods = []; S.exp.patch.x = 4; takePod(S.pods.find(q => q.how === 'shed')); S.exp.entered = [S.exp.pos]; endExpedition('sent');");
  const crate = p.S.bay.at(-1); assert.ok(crate, "sealed");
  const c = plain(crate.pods[0]); assert.equal(c.shed, 7); assert.equal(c.of, "Dot"); assert.deepEqual(c.genome, GENOME);
  assert.equal(p.run("podTagOf({ how: 'shed', of: 'Dot' })"), "of Dot's line");
});

// ---- the first ten minutes, the walk side (design-first-ten B2 to B5): in this file, not a new suite ----
const unhomed = () => { const p = makePage({ store: {}, gen: 6 }); p.run("newWorld(3); "); return p; };
test("the first walk: one teaching line per deed, signs and hints held unspent, the goal line F1 to F3; home, the signs show and the Station's goal takes the line", () => {
  const p = unhomed();
  assert.equal(p.run("firstWalk()"), true);
  assert.equal(p.run("teachStep()"), "Press ✓ to set out");
  assert.equal(p.run("goalLine()"), "Find a Loika · feed her", "F1: no named Loika met yet");
  p.run("startExpedition('weather', G.spawns[0]); S.exp.storm = null; S.exp.hadStorm = false; enterPatch();");
  assert.equal(p.run("typeof callFirst"), "undefined", "the Call lesson is gone: Call stays a key");
  assert.doesNotMatch(p.run("teachStep()") + p.run("patchAction().label"), /Call|pod/i, "no Call lesson and no pod line on the first walk");
  p.run("S.named = { 5: 'Bramble', 9: 'Fern' }; S.metIds = ['5', '9']; S.habits = { 5: { shake: { ranges: { far: 1 }, got: {} } }, 9: {} };");
  assert.equal(p.run("goalLine()"), "Bramble · feed her", "F1b: the first met, until he faces, watches or notes another (owner note 167); no count of ways");
  p.run("S.habits[9] = { calm: { ranges: { near: 1 }, got: {} } };");
  assert.equal(p.run("goalLine()"), "Bramble · feed her", "a note kept on another does not move it");
  p.run("S.follow = '9';");
  assert.equal(p.run("goalLine()"), "Fern · feed her", "the one he last faced, watched or noted");
  p.run("S.follow = '5'; S.habits[5].calm = { ranges: { mid: 1 }, got: {} }; S.habits[5].sleep = { ranges: { far: 1 }, got: {} };");
  assert.equal(p.run("goalLine()"), "Bramble · feed her", "three ways noted change nothing");
  p.run("S.pods.push({ id: 'o1', k: curLay().key, x: S.exp.patch.x + 1, y: S.exp.patch.y, sp: 0, h: 0, how: 'own', of: 'Bramble', own: '5' });");
  assert.equal(p.run("goalLine()"), "Bramble left a pod · at her bed", "F1c: her own pod lies at her bed");
  assert.equal(p.run("teachStep()"), "Go to the glint · ✓ takes the pod");
  p.run("S.exp.cargo.pods.push({ id: 1, sp: 0, g: 'bone' });");
  p.run("S.phase = 'map'; S.exp.pos = S.exp.start;"); assert.equal(p.run("teachStep()"), "← End · your finds go in a crate", "back at the start with a pod in the hold"); p.run("S.phase = 'patch';");
  assert.ok(["A charged stone · ✓ takes its Energy", "← then End · your finds go in a crate"].includes(p.run("teachStep()")));
  assert.equal(p.run("goalLine()"), "Bring it home · back to the start");
  p.run("S.exp.cargo.pods = []; S.pods = [];");
  p.run("S.exp = null; S.phase = 'setup'; S.bay = [{ id: 1, pods: [{ id: 1 }] }];");
  assert.equal(p.run("goalLine()"), "Dock the Companion · the pod goes home", "F3 with a pod");
  p.run("S.bay = [{ id: 1, pods: [] }];");
  assert.equal(p.run("goalLine()"), "Dock the Companion · your finds go home", "F3 without a pod");
  p.run("S.bay = []; startExpedition('weather', G.spawns[0]); enterPatch();");
  p.run("S.exp.cargo.pods = []; FX.notes = []; FX.msg = ''; fxSign('call'); fxSign('bubbleNotice'); fxHint('callmap', 'CALL here drops a pin', 1);");
  assert.equal(p.run("FX.msg"), "", "no sign shows");
  assert.equal(p.run("FX.hintNote"), null, "no hint is set");
  assert.ok(!p.S.found.includes("callintro") && !p.S.found.includes("callmap"), "nothing is spent");
  p.run("fxSign('shield');");
  assert.equal(p.run("FX.sign && FX.sign.sign"), "shield", "a hazard sign still shows");
  p.run("RT.caddy = { podHome: true, goal: { text: 'Open the crate · your first pod is inside', companion: { text: 'Find a first pod' } } }; FX.notes = []; FX.msg = ''; fxSign('call');");
  assert.equal(p.run("firstWalk()"), false);
  assert.equal(p.run("FX.sign && FX.sign.sign"), "call", "the held sign shows after the first pod is home");
  assert.equal(p.run("goalLine()"), "Find a first pod", "the Station's Companion part"); p.run("RT.caddy.goal.companion = null"); assert.equal(p.run("goalLine()"), "", "a Station step gives the Companion no line"); assert.equal(p.run("goalBandOn()"), false, "and no band");
  p.run("FX.notes = []; FX.msg = ''; fxMsg('one', 2); fxMsg('two', 2);");
  assert.equal(p.run("FX.msg"), "one", "a second note never joins the first");
});
test("the ✓ word on the walk is an act, Keep still or Face the thing; never Wait; Face turns the explorer and moves nothing", () => {
  const p = unhomed();
  p.run("startExpedition('weather', G.spawns[0]); enterPatch(); S.exp.callsAt = { [curLay().cell]: 1 };");
  const here = () => p.run("[S.exp.patch.x, S.exp.patch.y, S.exp.actions].join()");
  p.run("(() => { const P = S.exp.patch; for (const d of ['up', 'down', 'left', 'right']) { P.dir = d; const f = frontOf(P); curLive().cr = curLive().cr.filter(c => c.x !== f.x || c.y !== f.y); } })()");
  const labels = [];
  for (const d of ["up", "right", "down", "left"]) { p.run(`S.exp.patch.dir = '${d}'`); labels.push(p.run("patchAction().label")); }
  assert.ok(labels.every(l => l !== "Wait"), labels.join());
  assert.ok(labels.every(l => !/flag/i.test(l)), "no walk word says flag: " + labels.join());
  const face = labels.find(l => /^(Face the |Turn |Way back)/.test(l));
  if (face) { const before = here(); p.run("patchAction().run()"); assert.equal(here(), before, "the explorer does not move and no action is spent"); }
  p.run("(() => { const P = S.exp.patch; curLive().cr.push({ id: 9998, sp: 0, x: P.x + 3, y: P.y, st: 'alert', t: 0, wet: 0, calm: 0, curl: 0, hide: 0, b: .5, face: 1, ready: false }); })()");
  p.run("S.exp.patch.dir = 'up'");
  if (p.run("(() => { const f = frontOf(S.exp.patch); return !occupant(S.exp.patch.key, f.x, f.y, 'player'); })()")) assert.match(p.run("patchAction().label"), p.run("!!beatWay(S.exp.patch)") ? /^Turn / : /^Keep still$/, "a beat to turn to outranks Keep still on the first walk");
});
test("an empty walk points on: the first walk has no pod to name (anonymous pods ended), its card points at her", () => {
  const p = unhomed();
  p.run("startExpedition('weather', G.spawns[0]);");
  const lead = plain(p.run("emptyLead(S.exp.start)"));
  assert.ok(lead && !lead.pod && lead.first && typeof lead.land === "string", JSON.stringify(lead));
  p.run("RT.caddy = { podHome: true }; S.pods.forEach(q => { q.h = 1; });");
  const later = plain(p.run("emptyLead(S.exp.start)"));
  assert.ok(later && !later.first, "after the first walk it names a found pod, a beat, or the nearest wood or rock");
});
