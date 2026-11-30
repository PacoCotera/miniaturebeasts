// loop-fix-explored-2 (loop-playthrough-5 break 5, design's ruling bus 90848b): words only. The map's band says "part explored" for a place he has
// walked in but not yet past EXPLORED_SHARE, "explored" past it as before; the "Explored N of M in reach" count stays the 60% count; the end tally says
// "places walked", not "places". No mechanic moves: EXPLORED_SHARE stays .6. Runs in the unit run (no Chromium): the words and the page's reads of them.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WORDS } from "../src/data/words.mjs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("the band's words: part explored for a place walked in, explored past the share", () => {
  assert.equal(WORDS.band.part, "part explored");
  assert.equal(WORDS.explored, "explored");
  const fn = html.slice(html.indexOf("function bandCell()"), html.indexOf("// What can still be taken in a place"));
  assert.match(fn, /walkedCell\(c\)\) \{[^]*WORDS\.explored/, "past the share it still reads explored");
  assert.match(fn, /return name \+ ' · ' \+ B\.part;/, "been in, not past the share: part explored");
  assert.doesNotMatch(fn, /B\.unexplored/, "'not explored yet' is no longer said of a place he has walked in");
});

test("the reach count stays the 60% count", () => {
  assert.match(html, /const EXPLORED_SHARE = \.6;/);
  assert.equal(WORDS.reachLine(1, 23), "Walked 1 of 23 in reach");   // loop-fix-menucount-1: the menu counts places walked, as the tally does
  assert.match(html, /WORDS\.reachLine\(S\.exp \? \(S\.exp\.entered \|\| \[\]\)\.length : 0/);
});

test("the end tally counts places walked", () => {
  assert.match(html, /r\.places \+ \(r\.places === 1 \? ' place walked' : ' places walked'\)/);
  assert.doesNotMatch(html, /\? ' place' : ' places'\)/);
});
