import { PAPERS, PER_SHEET } from './job.js';

export const inks = {
  Cobalt: '#2448cd',
  Graphite: '#242631',
  Pine: '#006b52',
  Mulberry: '#902670',
  Vermilion: '#bd301c',
  Violet: '#5835ab',
};

// A 100 × 100 drawing area shared by the editor and the printed artwork.
export const icons = {
  Bloom: Array.from({ length: 10 }, (_, i) =>
    `<ellipse cx="50" cy="25" rx="10" ry="24" transform="rotate(${i * 36} 50 50)"/>`
  ).join(''),
  Globe: '<g fill="none" stroke="currentColor" stroke-width="6"><circle cx="50" cy="50" r="45"/><ellipse cx="50" cy="50" rx="19" ry="45"/><path d="M8 35H92 M8 65H92"/></g>',
  Arrow: '<path d="M14 68 58 24H21V6H92V77H74V40L30 84Z"/>',
  Heart: '<path d="M50 92 11 53C-18 22 26-14 50 19 74-14 118 22 89 53Z"/>',
  Bolt: '<path d="M50 2H81L60 39H86L29 98 42 57H16Z"/>',
  None: '',
};

export function escapeText(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

// Measure with the same font as the SVG. Break long words only between
// graphemes so a family emoji or a letter plus accent stays together.
const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

function wrap(text, maxWidth, measure) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (measure(next) <= maxWidth) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    const chars = segmenter ? Array.from(segmenter.segment(word), s => s.segment) : Array.from(word);
    for (const ch of chars) {
      if (line && measure(line + ch) > maxWidth) {
        lines.push(line);
        line = '';
      }
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function fitCaption(text, measure, height) {
  // measure() returns a width at 100px. Use a smaller type size for many lines.
  for (let size = 100; size >= 10; size -= 2) {
    const lines = wrap(text, 300 * 100 / size, measure);
    if (lines.length * size <= height) return { lines, size };
  }
  throw new Error('Shorten the caption to fit the label.');
}

function plate({ caption, icon, ink }, measure) {
  const symbol = icons[icon];
  const fill = inks[ink];
  if (symbol === undefined || !fill) throw new Error('Choose a valid ink and icon.');
  const parts = [`<rect width="380" height="480" fill="${fill}"/>`];
  if (symbol) {
    const pos = caption ? 'translate(35 39) scale(1.22)' : 'translate(70 120) scale(2.4)';
    parts.push(`<g fill="#fff" color="#fff" transform="${pos}">${symbol}</g>`);
  }
  if (caption) {
    const { lines, size } = fitCaption(caption, measure, symbol ? 226 : 390);
    parts.push(`<g font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="${size}" fill="#fff">`);
    lines.forEach((line, i) => {
      // A fixed advance width keeps the caption within the plate if the viewer
      // needs a fallback font for a script unavailable on the generating device.
      const width = (measure(line) * size / 100).toFixed(2);
      const y = 424 - (lines.length - i - 1) * size;
      parts.push(`<text x="36" y="${y}" textLength="${width}" lengthAdjust="spacingAndGlyphs">${escapeText(line)}</text>`);
    });
    parts.push('</g>');
  }
  return parts.join('');
}

function code(symbol, ink, placement) {
  return `<svg ${placement} viewBox="0 0 ${symbol.size} ${symbol.size}"><rect width="100%" height="100%" fill="#fff"/><path fill="${inks[ink]}" shape-rendering="crispEdges" d="${symbol.path}"/></svg>`;
}

function svg(width, height, viewBox, contents) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${viewBox}">${contents}</svg>`;
}

export function codeSvg(symbol, ink) {
  return svg(44, 44, '440 440', code(symbol, ink, 'width="440" height="440"'));
}

export function labelBody(symbol, options, measure) {
  return plate(options, measure) + '<rect x="380" width="460" height="480" fill="#fff"/>'
    + code(symbol, options.ink, 'x="390" y="20" width="440" height="440"');
}

export function labelSvg(body) {
  return svg(84, 48, '840 480', body);
}

function cropMarks() {
  let d = '';
  for (const x of [0, 84]) {
    for (const y of [0, 48]) {
      const dx = x === 0 ? -1 : 1;
      const dy = y === 0 ? -1 : 1;
      d += `M${x + dx * 0.4} ${y}h${dx * 1.4}M${x} ${y + dy * 0.4}v${dy * 1.4}`;
    }
  }
  return `<path d="${d}" stroke="#333" stroke-width="0.14"/>`;
}

export function sheetSvg(bodies, paper, marks) {
  if (!bodies.length || bodies.length > PER_SHEET) throw new Error('A sheet holds 1 to 10 labels.');
  const [width, height] = PAPERS[paper];
  const startX = (width - 172) / 2; // 2 × 84 mm with a 4 mm gutter
  const startY = (height - 256) / 2; // 5 × 48 mm with 4 mm gutters
  const items = bodies.map((body, index) => {
    const x = startX + (index % 2) * 88;
    const y = startY + Math.floor(index / 2) * 52;
    return `<g transform="translate(${x} ${y})"><g transform="scale(0.1)">${body}</g>${marks ? cropMarks() : ''}</g>`;
  });
  return svg(width, height, `${width} ${height}`, items.join(''));
}
