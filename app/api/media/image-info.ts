// Reads an image's pixel size from its first bytes, without decoding it. JPEGs whose
// EXIF orientation turns them on their side report the size they display at.
export type ImageSize = { width: number; height: number };

const ascii = (b: Uint8Array, start: number, end: number) => String.fromCharCode(...b.subarray(start, end));
const be16 = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1];
const be32 = (b: Uint8Array, i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const le16 = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8);
const le24 = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
const le32 = (b: Uint8Array, i: number) => (le24(b, i) | (b[i + 3] << 24)) >>> 0;

const valid = (size: ImageSize) => (size.width > 0 && size.height > 0 ? size : null);

/** EXIF orientation (1–8) from an APP1 segment's bytes after "Exif\0\0", or 1. */
function exifOrientation(b: Uint8Array, start: number, end: number) {
  if (end - start < 8) return 1;
  const little = ascii(b, start, start + 2) === "II";
  const r16 = (i: number) => (little ? le16(b, i) : be16(b, i));
  const r32 = (i: number) => (little ? le32(b, i) : be32(b, i));
  const ifd = start + r32(start + 4);
  if (ifd + 2 > end) return 1;
  const count = r16(ifd);
  for (let n = 0; n < count; n++) {
    const entry = ifd + 2 + n * 12;
    if (entry + 12 > end) break;
    if (r16(entry) === 0x0112) return r16(entry + 8);
  }
  return 1;
}

function jpegSize(b: Uint8Array): ImageSize | null {
  let i = 2;
  let orientation = 1;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    if (marker === 0xff) { i++; continue; }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
    const length = be16(b, i + 2);
    if (marker === 0xe1 && ascii(b, i + 4, i + 10) === "Exif\0\0") {
      orientation = exifOrientation(b, i + 10, Math.min(b.length, i + 2 + length));
    }
    const sof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (sof && i + 9 <= b.length) {
      const height = be16(b, i + 5);
      const width = be16(b, i + 7);
      return valid(orientation >= 5 && orientation <= 8 ? { width: height, height: width } : { width, height });
    }
    i += 2 + length;
  }
  return null;
}

function webpSize(b: Uint8Array): ImageSize | null {
  const chunk = ascii(b, 12, 16);
  if (chunk === "VP8 " && b.length >= 30) return valid({ width: le16(b, 26) & 0x3fff, height: le16(b, 28) & 0x3fff });
  if (chunk === "VP8L" && b.length >= 25 && b[20] === 0x2f) {
    const bits = le32(b, 21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (chunk === "VP8X" && b.length >= 30) return { width: le24(b, 24) + 1, height: le24(b, 27) + 1 };
  return null;
}

function avifSize(b: Uint8Array): ImageSize | null {
  const limit = Math.min(b.length - 15, 1 << 16);
  for (let i = 4; i < limit; i++) {
    if (b[i] === 0x69 && ascii(b, i, i + 4) === "ispe") return valid({ width: be32(b, i + 8), height: be32(b, i + 12) });
  }
  return null;
}

export function imageSize(b: Uint8Array): ImageSize | null {
  if (b.length < 10) return null;
  if (b[0] === 0x89 && ascii(b, 1, 4) === "PNG" && b.length >= 24) return valid({ width: be32(b, 16), height: be32(b, 20) });
  if (ascii(b, 0, 3) === "GIF") return valid({ width: le16(b, 6), height: le16(b, 8) });
  if (b[0] === 0xff && b[1] === 0xd8) return jpegSize(b);
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return webpSize(b);
  if (ascii(b, 4, 8) === "ftyp") return avifSize(b);
  return null;
}
