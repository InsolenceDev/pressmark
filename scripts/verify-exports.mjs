import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import jsQR from 'jsqr';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

function scan(ctx, x, y, width, height) {
  const pixels = ctx.getImageData(x, y, width, height);
  return jsQR(pixels.data, width, height, { inversionAttempts: 'dontInvert' })?.data;
}

// Decode the actual file, including its chosen ink, caption and icon.
export async function checkDownload(page, format, payload, kind = 'label', item = 1) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#' + format).click(),
  ]);
  assert.equal(file.suggestedFilename(), `pressmark-${kind}-${item}.${format}`);
  const image = await loadImage(await readFile(await file.path()));
  const { width, height } = image;
  if (format === 'png' && kind === 'label') assert.deepEqual([width, height], [1680, 960]);
  if (kind === 'code') assert.equal(width, height);
  const ctx = createCanvas(width, height).getContext('2d');
  ctx.drawImage(image, 0, 0);
  assert.equal(scan(ctx, 0, 0, width, height), payload, `Could not read ${file.suggestedFilename()}`);
}

// Check the browser's print result independently of the app's SVG generation.
// Read each cell separately so that copies count and order matters.
export async function checkPrint(page, paper, expected, printBackground = true) {
  const bytes = await page.pdf({ preferCSSPageSize: true, printBackground });
  const task = getDocument({ data: new Uint8Array(bytes) });
  try {
    const pdf = await task.promise;
    assert.equal(pdf.numPages, Math.ceil(expected.length / 10));
    const [width, height] = paper === 'A4' ? [210, 297] : [215.9, 279.4];
    const scale = 2;
    const mm = scale * 72 / 25.4;
    for (let i = 0; i < pdf.numPages; i++) {
      const sheet = await pdf.getPage(i + 1);
      const viewport = sheet.getViewport({ scale });
      // Chromium rounds paper dimensions to printer resolution.
      assert.ok(Math.abs(viewport.width / mm - width) < 0.6, paper + ' width');
      assert.ok(Math.abs(viewport.height / mm - height) < 0.6, paper + ' height');
      const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
      const ctx = canvas.getContext('2d');
      await sheet.render({ canvasContext: ctx, viewport }).promise;
      // Two 84 × 48 mm labels per row, 4 mm gutters. The 44 mm code
      // starts 39 mm from the left edge and 2 mm from the top of each label.
      for (let slot = 0; slot < 10; slot++) {
        const x = (viewport.width - 172 * mm) / 2 + (slot % 2 * 88 + 39) * mm;
        const y = (viewport.height - 256 * mm) / 2 + (Math.floor(slot / 2) * 52 + 2) * mm;
        const edge = Math.round(44 * mm);
        const value = scan(ctx, Math.round(x), Math.round(y), edge, edge);
        assert.equal(value, expected[i * 10 + slot], `${paper} page ${i + 1}, slot ${slot + 1}`);
      }
      sheet.cleanup();
    }
    console.log(`${paper}: decoded ${expected.length} labels across ${pdf.numPages} sheets`);
  } finally {
    await task.destroy();
  }
}
