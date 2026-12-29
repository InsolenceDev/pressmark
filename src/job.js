export const MAX_BYTES = 360;
export const MAX_CAPTION = 40;
export const MAX_LABELS = 100;
export const PER_SHEET = 10;
export const PAPERS = { A4: [210, 297], Letter: [215.9, 279.4] };

export const byteCount = value => new TextEncoder().encode(value).length;

export function parseEntries({ single, batch, caption, isBatch }) {
  const text = isBatch ? batch : single;
  if (text.length > 100_000) throw new Error('Paste a smaller batch of up to 100 labels.');
  const rows = isBatch ? text.split(/\r\n?|\n/) : [text];
  const entries = [];
  for (const [index, row] of rows.entries()) {
    if (!row.trim()) continue;
    const prefix = isBatch ? `Line ${index + 1}: ` : '';
    const [value, title = caption, extra] = isBatch ? row.split('\t') : [row];
    if (extra !== undefined) throw new Error(prefix + 'Use only one tab between the value and caption.');
    if (!value.trim()) throw new Error(prefix + 'Add a link or text before the tab.');
    if (byteCount(value) > MAX_BYTES) throw new Error(prefix + `Shorten the content to ${MAX_BYTES} bytes or fewer.`);
    if (Array.from(title).length > MAX_CAPTION) throw new Error(prefix + `Use up to ${MAX_CAPTION} characters in a caption.`);
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/u.test(title)) {
      throw new Error(prefix + 'Remove control characters from the caption.');
    }
    entries.push({ value, caption: title.trim() });
    if (entries.length > MAX_LABELS) throw new Error(`Use up to ${MAX_LABELS} lines per batch.`);
  }
  if (!entries.length) throw new Error(isBatch ? 'Enter one link or text value per line.' : 'Add a link or text to create a code.');
  return entries;
}

export function makeJob(entries, copies) {
  const limit = Math.floor(MAX_LABELS / entries.length);
  if (!Number.isInteger(copies) || copies < 1 || copies > limit) {
    throw new Error(`Choose 1 to ${limit} copies per item. Each job holds up to ${MAX_LABELS} labels.`);
  }
  const labels = entries.flatMap(entry => Array(copies).fill(entry));
  return { labels, pages: Math.ceil(labels.length / PER_SHEET) };
}
