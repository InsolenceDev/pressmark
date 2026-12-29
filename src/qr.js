/*
 * Adapted from Project Nayuki's QR Code generator input demo (TypeScript).
 * Copyright (c) Project Nayuki. MIT license, reproduced in THIRD_PARTY.md.
 * https://www.nayuki.io/page/qr-code-generator-library
 */
import { qrcodegen } from '../vendor/qrcodegen.js';

export const BORDER = 4;

export function encode(value) {
  const segments = qrcodegen.QrSegment.makeSegments(value);
  return qrcodegen.QrCode.encodeSegments(segments, qrcodegen.QrCode.Ecc.MEDIUM);
}

// Each run has whole-module edges. Adjacent black cells share a path instead of
// producing tiny gaps when PDF viewers anti-alias their boundaries separately.
export function* darkRuns(qr) {
  for (let y = 0; y < qr.size; y++) {
    let x = 0;
    while (x < qr.size) {
      if (!qr.getModule(x, y)) {
        x++;
        continue;
      }
      const start = x;
      do { x++; } while (x < qr.size && qr.getModule(x, y));
      yield [start + BORDER, y + BORDER, x - start];
    }
  }
}

export function makeSymbol(value) {
  const qr = encode(value);
  const size = qr.size + 2 * BORDER;
  const path = Array.from(darkRuns(qr), ([x, y, w]) => `M${x},${y}h${w}v1h-${w}z`).join('');
  return { size, path };
}
