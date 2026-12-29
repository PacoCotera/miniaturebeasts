// The portraits' sources on this device (Habitat's Portrait picture slot): a derived 40×30 picture by the digest of the source (the first 16 hex digits of the SHA-256 of the 528×392 RGBA: what changes the pixels). The source is derived at
// once; a refused derivation keeps nothing and is returned as an error for the developer. Not in the save (no pixels there): after a reload the slot is empty until a source arrives, and the paper window shows.
// The 528×392 opening itself is kept, in memory only, for the last OPENINGS_KEPT digests injected (least recently used goes first): the Sitting's portrait state shows it 1:1 and is offered only while it is kept.  A portrait not kept is made again from the save when it is asked for (portrait-scene.mjs keepScenes).
import { derivePortrait } from "./derive.mjs";
import { dropAsset } from "../../ui/assets.mjs";

export const OPENINGS_KEPT = 2;
const SOURCES = new Map(), OPENINGS = new Map();
export const portraitSource = (digest) => SOURCES.get(digest) ?? null;
// portraitOpening(digest): the kept 528×392 opening, { w, h, rgba() } (opaque RGBA), or null when it is not kept. Reading it makes it the most recently used.
export function portraitOpening(digest) {
  const o = OPENINGS.get(digest); if (!o) return null;
  OPENINGS.delete(digest); OPENINGS.set(digest, o); return o;
}
export function injectPortraitSource(digest, rgba, w = 528, h = 392) {
  const d = derivePortrait(rgba, w, h); if (d.error) return d;
  SOURCES.set(digest, d);
  const px = new Uint8ClampedArray(rgba); OPENINGS.delete(digest); OPENINGS.set(digest, { w, h, rgba: () => px });
  while (OPENINGS.size > OPENINGS_KEPT) { const old = OPENINGS.keys().next().value; OPENINGS.delete(old); dropAsset(`portrait:${old.slice(0, 16)}:528x392`); }   // the page's picture cache lets it go too: only the kept openings hold their pixels
  return { ok: true, digest };
}
export const dropPortraitSources = () => { for (const d of OPENINGS.keys()) dropAsset(`portrait:${d.slice(0, 16)}:528x392`); SOURCES.clear(); OPENINGS.clear(); };
export async function digestOf(rgba) { const h = new Uint8Array(await crypto.subtle.digest("SHA-256", rgba)); return [...h.slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join(""); }

// The painted picture of a portrait when the release carries one: baked/portraits/<digest>.png, 528×392 (the digest is that of the
// scene it was painted from). Opaque RGBA; null when there is none, it does not load or it is another size: the scene then stays.
const PAINTED = new URL("../../../baked/portraits/", import.meta.url).href;
export async function paintedOpening(digest) {
  try {
    const res = await fetch(PAINTED + digest + ".png", { signal: AbortSignal.timeout(3000) }); if (!res.ok) return null;
    const bmp = await createImageBitmap(await res.blob());
    if (bmp.width !== 528 || bmp.height !== 392) return null;
    const cx = new OffscreenCanvas(528, 392).getContext("2d"); cx.drawImage(bmp, 0, 0);
    const px = cx.getImageData(0, 0, 528, 392).data; for (let at = 3; at < px.length; at += 4) px[at] = 255;
    return px;
  } catch { return null; }
}
