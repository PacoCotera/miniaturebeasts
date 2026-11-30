// loop-fix-tallycut-1: words cut off at the edge on the tally (Case, End expedition) and on the ended-expedition card.
// The top bar's right words ("Dock the Companion") must fit beside "Expedition N ended"; the tally's seal line must wrap inside its panel, never end in "…".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { textW, clipText, wrapText } from "../src/render/font.mjs";
import { WORDS as WORDS_MOD } from "../src/data/words.mjs";

const PAGE = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const fnSource = (name) => { const m = PAGE.match(new RegExp("^function " + name + "\\(", "m")); let i = PAGE.indexOf("{", m.index), d = 0, q = null;
  for (; i < PAGE.length; i++) { const c = PAGE[i]; if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === "`") q = c; else if (c === "/" && PAGE[i + 1] === "/") i = PAGE.indexOf("\n", i); else if (c === "{") d++; else if (c === "}" && --d === 0) return PAGE.slice(m.index, i + 1); } };

// the status cluster of the ended card: radio, battery, the sun and "T3" take the right end; its left edge is where the words may reach
const RX = 364;
function topBar(title, right) {
  const said = [], noop = () => {};
  const ctx = vm.createContext({ SCR_W: 450, HUD_H: 24, C: new Proxy({}, { get: (o, k) => k }), R: noop, text: (str, x, y, col, s, al) => said.push({ str, x, y, al }), drawStatus: () => RX, textW, clipText });
  vm.runInContext(fnSource("drawTop") + ";drawTop(" + JSON.stringify(title) + "," + JSON.stringify(right) + ");", ctx);
  return said;
}
test("the ended card's top bar holds 'Dock the Companion' whole beside the title", () => {
  for (const n of [1, 9, 12]) {
    const said = topBar("Expedition " + n + " ended", ["Dock the Companion · your finds go home", "Dock the Companion"]);
    const r = said.find((q) => q.al === "right");
    assert.equal(r.str, "Dock the Companion", "expedition " + n + ": the right words are not cut");
    assert.ok(textW("Expedition " + n + " ended", 2) + 6 < RX - textW(r.str, 2), "the words clear the title");
  }
});
test("the tally's seal line wraps inside the panel, whole", () => {
  assert.ok(!/clipText\(sealPreview\(\)\[0\]/.test(PAGE), "the seal line is not clipped");
  for (const nm of ["Dunnock", "Dunnockwell the Brave"]) {
    const line = WORDS_MOD.pod.seal(nm, "supplies") + " · crate 1 of 3";
    const ls = wrapText(line, 350, 2);
    assert.ok(ls.length <= 2 && ls.every((l) => textW(l, 2) <= 350 && !l.includes("…")), nm + ": " + JSON.stringify(ls));
    assert.equal(ls.join(" "), line, "every word is kept");
  }
  assert.ok(/wrapText\(sealPreview\(\)\[0\]/.test(PAGE), "the tally draws it wrapped");
  assert.ok(/text\(String\(shown\[i\]\), x, 435, C\.soil, 3\); text\(lab, x \+ textW\(String\(shown\[i\]\), 3\) \+ 8, 443, C\.bark\)/.test(PAGE), "the counts row (numbers y 435, words y 443) sits 3 px up, clear of the seal lines");
  assert.ok(/text\(l, 50, 463 \+ i \* 16, C\.bark\)/.test(PAGE), "the two lines sit at y 463 / 479, clear of the panel's bottom rule");
});
