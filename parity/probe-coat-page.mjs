// What the reference's own page says of the saddle on a fresh game of each seed: the candidates of its marked pick (markedCandidates, index.html
// f901589 :2269) and whether each id 0..1023 shows the saddle (WILD.shows, :7980), as a string of 1,024 digits. The page is the pin's play page
// (ref-play-tree.sh), driven as parity/ref-play-lib.mjs drives it. While the places of the cells it needs are not aboard the page answers "all
// Loikas" and keeps nothing (OWED_AT, :2250), so the answer is asked again until the page keeps one (MARKED.key set, OWED_AT empty) and only then
// are the saddles read: that is the answer a fresh game gives once its places are in. The answers go to parity/fixtures/coat-page.json, which
// tools/bake-coat.mjs turns into src/data/coat.mjs and tools/bake-coat.test.mjs holds it to. The file is written after each seed and a seed
// already in it is skipped, so a failed run is run again with the same command.
// usage: node parity/probe-coat-page.mjs <out.json> <seed> [<seed> ...]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { ref_open } from './ref-play-lib.mjs';

const [out, ...seeds] = process.argv.slice(2);
const IDS = 1024;
const KEPT_WITHIN_MS = 1800000;
const result = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {};
for (const seed of seeds) {
  if (result[seed]) continue;
  const ref = await ref_open(+seed);
  await ref.page.waitForFunction(() => {
    const m = window.__play.frames.companion.contentWindow.__mb;
    return m.WILD && m.WILD.ok && m.PL && m.PL.ready;
  }, null, { timeout: 90000 });
  // the page bakes its region's places itself (place-store.mjs packageMake); the answer is kept once the cells it asks are in
  const asked = Date.now();
  let kept = false;
  while (!kept && Date.now() - asked < KEPT_WITHIN_MS) {
    // OWED_AT is a binding of the page's module, out of reach: the places the check can ask are those of the wild Loikas' cells, so it is kept once all of them are aboard
    const now = await ref.mb((a, w) => { const m = w.__mb; const owed = m.S.cr.filter((q) => q.sp === 0 && !q.cv && !m.placeHave(String(q.c))).length; if (!owed) m.markedCandidates(); return { done: owed === 0, owed }; });
    kept = now.done;
    if (!kept) { console.log(seed, 'waiting, cells owed', now.owed, Math.round((Date.now() - asked) / 1000) + ' s'); await ref.page.waitForTimeout(30000); }
  }
  if (!kept) { console.log(seed, 'the page kept no answer in time'); await ref.close(); continue; }
  const answer = await ref.mb((ids, w) => {
    const m = w.__mb;
    const bits = [];
    for (let id = 0; id < ids; id++) bits.push(m.WILD.shows(m.S.seed, id) ? 1 : 0);
    return { cands: m.markedCandidates(), ncr: m.S.cr.length, bits: bits.join('') };
  }, IDS);
  result[seed] = { cands: answer.cands.sort((a, b) => a - b), ncr: answer.ncr, bits: answer.bits };
  await ref.close();
  writeFileSync(out, JSON.stringify(result));
  console.log(seed, 'candidates', answer.cands.length, 'saddles', answer.bits.split('1').length - 1);
}
