import test from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';

import { makeJob, parseEntries } from '../dist/src/job.js';
import { makeSymbol } from '../dist/src/qr.js';
import { codeSvg, fitCaption, labelBody, labelSvg, sheetSvg } from '../dist/src/artwork.js';

const batch = text => parseEntries({ batch: text, isBatch: true, caption: 'Map' });
const single = (text, caption = '') => parseEntries({ single: text, isBatch: false, caption });

test('batch input preserves payload whitespace and distinguishes missing and empty captions', () => {
  assert.deepEqual(batch(' first \t North \r\n\r\nsecond\rthird\t'), [
    { value: ' first ', caption: 'North' },
    { value: 'second', caption: 'Map' },
    { value: 'third', caption: '' },
  ]);
  assert.equal(single('two\nlines\there')[0].value, 'two\nlines\there');
});

test('batch validation reports the original line number, including blank rows', () => {
  assert.throws(() => batch('\nA\n\nB\tC\tD'), /Line 4: .*one tab/);
  assert.throws(() => batch('A\n\tMissing'), /Line 2: .*before the tab/);
  assert.throws(() => batch(' \r\n\t'), /Enter one/);
  assert.throws(() => batch('x\n'.repeat(101)), /100 lines/);
});

test('content limit counts UTF-8 bytes, caption limit counts code points', () => {
  assert.equal(single('🍊'.repeat(90), '🎨'.repeat(40)).length, 1);
  assert.throws(() => single('🍊'.repeat(90) + 'a'), /360 bytes/);
  assert.throws(() => single('a', '🎨'.repeat(41)), /40 characters/);
  assert.throws(() => single('a', 'bad\u0007caption'), /control characters/);
});

test('copies stay together across page boundaries and stop at 100 labels', () => {
  const entries = batch('a\nb');
  const { labels, pages } = makeJob(entries, 6);
  assert.equal(pages, 2);
  assert.equal(labels.map(l => l.value).join(''), 'aaaaaabbbbbb');
  assert.equal(makeJob(entries, 50).pages, 10);
  for (const n of [0, 1.5, 51, NaN]) assert.throws(() => makeJob(entries, n), /1 to 50/);
});

// Rasterize the emitted SVG run commands, independently of the encoder's
// matrix. A shifted row, missing run or damaged border must fail this check.
function rasterize({ size, path }) {
  const scale = 5;
  const width = size * scale;
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
  const commands = [...path.matchAll(/M(\d+),(\d+)h(\d+)v1h-\3z/g)];
  assert.equal(commands.map(m => m[0]).join(''), path);
  for (const [, sx, sy, length] of commands) {
    const x = Number(sx);
    const y = Number(sy);
    const end = x + Number(length);
    assert.ok(x >= 4 && y >= 4 && end <= size - 4 && y < size - 4);
    for (let row = y * scale; row < (y + 1) * scale; row++) {
      for (let col = x * scale; col < end * scale; col++) {
        const offset = (row * width + col) * 4;
        pixels.fill(0, offset, offset + 3);
      }
    }
  }
  return jsQR(pixels, width, width);
}

for (const [name, value] of [
  ['URL', 'https://example.com/field-guide'],
  ['numeric', '000123456789'],
  ['Unicode', 'Café ☕\nPressmark 🎨'],
  ['360 bytes', 'a'.repeat(360)],
]) {
  test('jsQR reads the original ' + name + ' from the exported path', () => {
    const result = rasterize(makeSymbol(value));
    assert.ok(result, 'QR decode failed');
    assert.equal(result.data, value);
  });
}

const measure = text => Array.from(text).length * 60;

test('captions fit the plate without cutting words mid-grapheme', () => {
  const caption = 'e\u0301'.repeat(20);
  const { size, lines } = fitCaption(caption, measure, 226);
  assert.equal(lines.join(''), caption);
  assert.ok(lines.length * size <= 226);
  for (const line of lines) {
    assert.match(line, /^(e\u0301)+$/);
    assert.ok(measure(line) * size / 100 <= 300);
  }
});

test('full label and standalone code use millimetres and escape caption markup', () => {
  const symbol = makeSymbol('Map');
  const body = labelBody(symbol, { caption: 'A&B <C>', icon: 'Bloom', ink: 'Cobalt' }, measure);
  assert.match(body, /A&amp;B/);
  assert.match(body, /&lt;C&gt;/);
  assert.match(labelSvg(body), /width="84mm" height="48mm"/);
  assert.match(codeSvg(symbol, 'Cobalt'), /width="44mm" height="44mm"/);
  assert.ok(body.includes(symbol.path));
});

for (const [paper, width, height] of [['A4', 210, 297], ['Letter', 215.9, 279.4]]) {
  test(paper + ' centers ten labels with 4 mm gutters and optional crop marks', () => {
    const bodies = Array(10).fill('<rect/>');
    const sheet = sheetSvg(bodies, paper, true);
    assert.ok(sheet.includes('width="' + width + 'mm" height="' + height + 'mm"'));
    const groups = [...sheet.matchAll(/translate\(([\d.]+) ([\d.]+)\)/g)];
    assert.equal(groups.length, 10);
    groups.forEach(([, x, y], i) => {
      assert.equal(Number(x), (width - 172) / 2 + (i % 2) * 88);
      assert.equal(Number(y), (height - 256) / 2 + Math.floor(i / 2) * 52);
    });
    assert.equal(sheet.match(/stroke-width="0.14"/g).length, 10);
    assert.doesNotMatch(sheetSvg(bodies, paper, false), /<path/);
    assert.throws(() => sheetSvg([...bodies, ''], paper, false), /1 to 10/);
  });
}
