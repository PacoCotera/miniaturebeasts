// Writes the elder's family mark master (ui/assets/masters/collection/mark-elder-16.png) from its rows
// (station/src/elder-mark.mjs), and prints its size and sha for ui/assets/masters/index.json and provenance.json.
//   node prototypes/station/tools/make-elder-mark.mjs
import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { encodePNG } from "../../ui/png.mjs";
import { elderMarkRgba } from "../src/elder-mark.mjs";

const file = fileURLToPath(new URL("../../ui/assets/masters/collection/mark-elder-16.png", import.meta.url));
const png = encodePNG(16, 16, elderMarkRgba());
writeFileSync(file, png);
console.log(JSON.stringify({ bytes: png.length, sha256: createHash("sha256").update(png).digest("hex") }));
