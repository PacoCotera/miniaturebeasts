// The one PNG reader of this repository: a file to { width, height, data }, data the RGBA bytes (Uint8ClampedArray). Gray, gray and alpha,
// RGB and RGBA at 8 bits, and indexed at 1, 2, 4 or 8 bits with its tRNS alpha; not interlaced.
// Origin: the old game's own reader, repository miniaturebeasts, commit f901589fbd52b3c181288b4ac6e1eef909d53dc7, path
// prototypes/ui/png.mjs (sha256 91dc9745e6f9ccdb3e11626f628d9e81c4e068c5271a4ec6054c568330889476). Ours. It decodes by the same steps there
// (the chunks, the scanlines unfiltered, the pixels expanded to RGBA); the encoder, the browser's inflate, the premultiply round trip of a
// canvas and the top-level await are left out, as nothing here writes a PNG or runs in a page.
import { inflateSync } from 'node:zlib';

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const INDEXED = 3;

const u32 = (bytes, at) => ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;

// The chunks of a PNG file as { kind, data }, up to its IEND.
function png_chunks(bytes) {
  if (bytes.length < 8 || SIGNATURE.some((value, i) => bytes[i] !== value)) throw new Error('not a PNG');
  const chunks = [];
  for (let at = 8; at < bytes.length;) {
    const length = u32(bytes, at);
    const kind = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    chunks.push({ kind, data: bytes.subarray(at + 8, at + 8 + length) });
    if (kind === 'IEND') break;
    at += 12 + length;
  }
  return chunks;
}

// The header, the palette and transparency, and the image data joined (still deflated) of a PNG file.
function png_parse(bytes) {
  const chunks = png_chunks(bytes);
  const data_of = (kind) => chunks.find((chunk) => chunk.kind === kind)?.data;
  const header = data_of('IHDR');
  const png = { width: u32(header, 0), height: u32(header, 4), depth: header[8], type: header[9] };
  Object.assign(png, { plte: data_of('PLTE'), trns: data_of('tRNS') });
  if (header[12]) throw new Error('only non-interlaced PNG');
  const palette_ok = [1, 2, 4, 8].includes(png.depth) && png.plte !== undefined;
  if (png.type === INDEXED ? !palette_ok : png.depth !== 8) {
    throw new Error(png.type === INDEXED ? 'an indexed PNG needs its palette at 1, 2, 4 or 8 bits' : 'only 8-bit PNG');
  }
  if (!CHANNELS[png.type]) throw new Error('PNG colour type ' + png.type);
  const idat = chunks.filter((chunk) => chunk.kind === 'IDAT').map((chunk) => chunk.data);
  return { ...png, channels: CHANNELS[png.type], z: Buffer.concat(idat) };
}

// What a filtered byte adds to: the byte `left` of it, the one `up`, and the one up and left (filter 4, Paeth, takes the nearest).
function filter_base(filter, left, up, corner) {
  if (filter === 1) return left;
  if (filter === 2) return up;
  if (filter === 3) return (left + up) >> 1;
  if (filter !== 4) return 0;
  const guess = left + up - corner;
  const near_left = Math.abs(guess - left);
  const near_up = Math.abs(guess - up);
  const near_corner = Math.abs(guess - corner);
  return near_left <= near_up && near_left <= near_corner ? left : near_up <= near_corner ? up : corner;
}

// The inflated scanlines of a parsed PNG with their filters taken off: `stride` bytes a row.
function scanlines_unfilter({ height, depth, channels }, stride, raw) {
  const step = Math.max(1, (channels * depth) >> 3);
  const rows = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const from = y * (stride + 1) + 1;
    const at = y * stride;
    for (let i = 0; i < stride; i++) {
      const left = i >= step ? rows[at + i - step] : 0;
      const up = y > 0 ? rows[at - stride + i] : 0;
      const corner = y > 0 && i >= step ? rows[at - stride + i - step] : 0;
      rows[at + i] = (raw[from + i] + filter_base(filter, left, up, corner)) & 255;
    }
  }
  return rows;
}

// An indexed picture's rows (`depth` bits a pixel) to RGBA through its palette and its tRNS alpha.
function indexed_rgba({ width, height, depth, plte, trns }, stride, rows) {
  const data = new Uint8ClampedArray(width * height * 4);
  const mask = (1 << depth) - 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const bit = x * depth;
      const index = (rows[y * stride + (bit >> 3)] >> (8 - depth - (bit & 7))) & mask;
      const out = (y * width + x) * 4;
      data.set(plte.subarray(index * 3, index * 3 + 3), out);
      data[out + 3] = trns && index < trns.length ? trns[index] : 255;
    }
  }
  return data;
}

// A picture of 1 to 4 channels a pixel (gray, gray and alpha, RGB, RGBA) to RGBA.
function channels_rgba({ width, height, channels }, rows) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const from = i * channels;
    const out = i * 4;
    const gray = channels <= 2;
    data[out] = rows[from];
    data[out + 1] = gray ? rows[from] : rows[from + 1];
    data[out + 2] = gray ? rows[from] : rows[from + 2];
    data[out + 3] = channels === 2 ? rows[from + 1] : channels === 4 ? rows[from + 3] : 255;
  }
  return data;
}

// A PNG file's bytes to { width, height, data: Uint8ClampedArray RGBA }.
export function png_decode(bytes) {
  const png = png_parse(bytes);
  const stride = png.type === INDEXED ? Math.ceil((png.width * png.depth) / 8) : png.width * png.channels;
  const rows = scanlines_unfilter(png, stride, inflateSync(png.z));
  const data = png.type === INDEXED ? indexed_rgba(png, stride, rows) : channels_rgba(png, rows);
  return { width: png.width, height: png.height, data };
}
