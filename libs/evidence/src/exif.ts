/**
 * Strip JPEG APP1 (EXIF) metadata from a JPEG buffer.
 *
 * Sprint 7 scope: JPEG APP1 removal only.
 * HEIC, RAW, video EXIF, and embedded GPS tracks are deferred to Sprint 8.
 *
 * JPEG structure:
 *   SOI marker     FF D8
 *   APP1 segment   FF E1 <len_hi> <len_lo> <data>  ← EXIF lives here
 *   other segments
 *   EOI marker     FF D9
 *
 * We remove all APP1 segments (some files have more than one).
 */
export function stripExifBasic(jpeg: Buffer): Buffer {
  if (!isJpeg(jpeg)) return jpeg;

  const segments: Buffer[] = [];
  let offset = 2; // skip SOI (FF D8)

  while (offset < jpeg.length - 1) {
    if (jpeg[offset] !== 0xff) break;

    const marker = jpeg[offset + 1];

    // EOI — end of image
    if (marker === 0xd9) {
      segments.push(jpeg.subarray(offset, offset + 2));
      break;
    }

    // Markers without a length field (SOI, EOI, RST0-RST7)
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) {
      segments.push(jpeg.subarray(offset, offset + 2));
      offset += 2;
      continue;
    }

    if (offset + 3 >= jpeg.length) break;

    const segmentLength = jpeg.readUInt16BE(offset + 2);

    if (marker === 0xe1) {
      // APP1 — skip it (this is where EXIF lives)
      offset += 2 + segmentLength;
      continue;
    }

    segments.push(jpeg.subarray(offset, offset + 2 + segmentLength));
    offset += 2 + segmentLength;
  }

  // Prepend SOI
  return Buffer.concat([Buffer.from([0xff, 0xd8]), ...segments]);
}

function isJpeg(buf: Buffer): boolean {
  return buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xd8;
}
