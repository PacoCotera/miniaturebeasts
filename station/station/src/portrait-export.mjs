// "Save my portraits": one file (a zip, pictures stored as they are) with, for each delivered portrait, its scene, her outline in it and her stand, each named by the portrait's digest:
//   <digest>-scene.png (528×392), <digest>-mask.png (528×392, white where she stands), <digest>-stand.png (304×312, transparent around her).
// Pure bytes: no DOM, so Node runs it as it is (CompressionStream makes the PNG's zlib stream).
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const join = (parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const be32 = (n) => new Uint8Array([n >>> 24, n >>> 16, n >>> 8, n].map((b) => b & 255));
const text = (s) => new TextEncoder().encode(s);

async function zlibOf(raw) {
  const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
const chunk = (type, data) => { const body = join([text(type), data]); return join([be32(data.length), body, be32(crc32(body))]); };
// RGBA bytes (w*h*4) to a PNG file, 8 bits a channel.
export async function pngOf(w, h, rgba) {
  const raw = new Uint8Array((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) raw.set(new Uint8Array(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4), y * (w * 4 + 1) + 1);
  const head = join([be32(w), be32(h), new Uint8Array([8, 6, 0, 0, 0])]);
  return join([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", await zlibOf(raw)), chunk("IEND", new Uint8Array(0))]);
}

// A zip of stored files: [{ name, bytes }].
export function zipOf(files) {
  const local = [], central = []; let at = 0;
  for (const { name, bytes } of files) {
    const n = text(name), crc = crc32(bytes), le = (v, len) => Uint8Array.from({ length: len }, (_, i) => (v >>> (8 * i)) & 255);
    const head = join([le(0x04034b50, 4), le(20, 2), le(0x0800, 2), le(0, 2), le(0, 2), le(0x21, 2), le(crc, 4), le(bytes.length, 4), le(bytes.length, 4), le(n.length, 2), le(0, 2), n]);
    local.push(head, bytes);
    central.push(join([le(0x02014b50, 4), le(20, 2), le(20, 2), le(0x0800, 2), le(0, 2), le(0, 2), le(0x21, 2), le(crc, 4), le(bytes.length, 4), le(bytes.length, 4), le(n.length, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(at, 4), n]));
    at += head.length + bytes.length;
  }
  const dir = join(central);
  return join([...local, dir, Uint8Array.from([0x50, 0x4b, 0x05, 0x06, 0, 0, 0, 0, files.length & 255, files.length >> 8, files.length & 255, files.length >> 8, ...Array.from({ length: 4 }, (_, i) => (dir.length >>> (8 * i)) & 255), ...Array.from({ length: 4 }, (_, i) => (at >>> (8 * i)) & 255), 0, 0])]);
}

const pad2 = (num) => String(num).padStart(2, "0");
export function portraitsName(ms) {
  const day = new Date(ms);
  return `miniature-beasts-portraits-${day.getFullYear()}-${pad2(day.getMonth() + 1)}-${pad2(day.getDate())}.zip`;
}
// pieces: portrait-scene.mjs portraitPieces. The file's bytes, or null when there is none.
export async function portraitsFile(pieces) {
  if (!pieces.length) return null;
  const files = [];
  for (const { digest, scene, mask, stand } of pieces) {
    for (const [kind, pic] of [["scene", scene], ["mask", mask], ["stand", stand]]) files.push({ name: `${digest}-${kind}.png`, bytes: await pngOf(pic.width, pic.height, pic.rgba) });
  }
  return zipOf(files);
}
