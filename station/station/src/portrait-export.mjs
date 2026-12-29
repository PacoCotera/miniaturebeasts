// "Save my portraits": one zip file (pictures stored as they are) with, for each delivered portrait, named by its digest:
//   <digest>-scene.png (528×392), <digest>-mask.png (528×392, white where she stands), <digest>-stand.png (304×312, clear around her).
// Pure bytes: no DOM, so Node runs it as it is (CompressionStream makes the PNG's zlib stream).
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let crc = index;
  for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function join(parts) {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}
const text = (word) => new TextEncoder().encode(word);
const big = (value) => Uint8Array.from([value >>> 24, value >>> 16, value >>> 8, value].map((byte) => byte & 255));
const little = (value, size) => Uint8Array.from({ length: size }, (_, at) => (value >>> (8 * at)) & 255);

async function zlibOf(raw) {
  const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
function chunk(type, data) {
  const body = join([text(type), data]);
  return join([big(data.length), body, big(crc32(body))]);
}
// RGBA bytes (width*height*4) to a PNG file, 8 bits a channel.
export async function pngOf(width, height, rgba) {
  const raw = new Uint8Array((width * 4 + 1) * height);
  for (let row = 0; row < height; row++) {
    raw.set(new Uint8Array(rgba.buffer, rgba.byteOffset + row * width * 4, width * 4), row * (width * 4 + 1) + 1);
  }
  const head = join([big(width), big(height), Uint8Array.from([8, 6, 0, 0, 0])]);
  const signature = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return join([signature, chunk("IHDR", head), chunk("IDAT", await zlibOf(raw)), chunk("IEND", new Uint8Array(0))]);
}

// A zip of stored files: [{ name, bytes }].
export function zipOf(files) {
  const local = [], central = [];
  let offset = 0;
  for (const { name, bytes } of files) {
    const label = text(name), crc = crc32(bytes), size = bytes.length;
    const shared = [little(0x0800, 2), little(0, 2), little(0, 2), little(0x21, 2), little(crc, 4), little(size, 4), little(size, 4)];
    const head = join([little(0x04034b50, 4), little(20, 2), ...shared, little(label.length, 2), little(0, 2), label]);
    local.push(head, bytes);
    central.push(join([
      little(0x02014b50, 4), little(20, 2), little(20, 2), ...shared, little(label.length, 2), little(0, 8),
      little(0, 4), little(offset, 4), label,
    ]));
    offset += head.length + size;
  }
  const directory = join(central), count = little(files.length, 2);
  const end = join([little(0x06054b50, 4), little(0, 4), count, count, little(directory.length, 4), little(offset, 4), little(0, 2)]);
  return join([...local, directory, end]);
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
    for (const [kind, picture] of [["scene", scene], ["mask", mask], ["stand", stand]]) {
      files.push({ name: `${digest}-${kind}.png`, bytes: await pngOf(picture.width, picture.height, picture.rgba) });
    }
  }
  return zipOf(files);
}
