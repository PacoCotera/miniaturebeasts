// The Library's pictures that a newer one supersedes (pictures.mjs droppedPictures), in Node: Level 3's lineagefar and lineagemini, and Level 2's page (a board or an opened chapter, asked again for each place of the ring):
// a newer one of its kind drops the older from the face; the same id twice drops nothing.
//   node --test prototypes/station/tests/library-warm.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { setFrames, frameOf } = await import("../src/genome.mjs");
const P = await import("../src/pictures.mjs");

const here = path.dirname(fileURLToPath(import.meta.url)), framesDir = path.resolve(here, "../../species/frames/language");
setFrames(readdirSync(framesDir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(framesDir, f), "utf8"))));
const env = { frameOf };

test("a newer lineagefar or lineagemini drops the older of its kind; the same id twice drops nothing", () => {
  for (const kind of ["lineagefar", "lineagemini"]) {
    const mk = (id) => ({ kind, id, size: [8, 8], input: {} }); P.droppedPictures();
    P.registerPictures([mk(`${kind}-a`)], env); assert.deepEqual(P.droppedPictures(), [], "the first drops nothing");
    P.registerPictures([mk(`${kind}-a`)], env); assert.deepEqual(P.droppedPictures(), [], "the same id twice drops nothing");
    P.registerPictures([mk(`${kind}-b`)], env); assert.deepEqual(P.droppedPictures(), [`${kind}-a`], "the older goes");
  }
});

test("Level 2's page: the picture two back goes, whatever its kind; her own board's pictures are never dropped", () => {
  const mk = (kind, id, page) => ({ kind, id, size: [8, 8], species: "S01", ...(page ? { page: true } : {}) }); P.droppedPictures();
  P.registerPictures([mk("pageboard", "pageboard:S01:a", true)], env); assert.deepEqual(P.droppedPictures(), []);
  P.registerPictures([mk("pageboard", "pageboard:S01:a", true)], env); assert.deepEqual(P.droppedPictures(), [], "the same id twice drops nothing");
  P.registerPictures([mk("pagescale", "pagescale:S01:b", true)], env); assert.deepEqual(P.droppedPictures(), [], "the one before stays while the new one is shown");
  P.registerPictures([mk("pageboard", "pageboard:S01:c", true)], env); assert.deepEqual(P.droppedPictures(), ["pageboard:S01:a"], "the one two back goes");
  P.registerPictures([mk("pageboard", "pageboard:S01:d")], env); assert.deepEqual(P.droppedPictures(), [], "a board of her own page is not Level 2's");
});
