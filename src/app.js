import { byteCount, parseEntries, makeJob, MAX_BYTES, MAX_CAPTION, PAPERS, PER_SHEET } from './job.js';
import { inks, icons, codeSvg, labelBody, labelSvg, sheetSvg } from './artwork.js';
import { makeSymbol } from './qr.js';

const $ = id => document.getElementById(id);
const selected = name => document.querySelector(`input[name="${name}"]:checked`).value;
const preview = $('preview');
const art = document.querySelector('.art');
const pager = document.querySelector('.pager');
const canvas = document.createElement('canvas').getContext('2d');
canvas.font = 'bold 100px Arial, Helvetica, sans-serif';
const measure = text => canvas.measureText(text).width;
const symbols = new Map();
let job;
let item = 0;
let page = 0;

function choices(id, values) {
  for (const [index, [name, value]] of Object.entries(values).entries()) {
    const label = document.createElement('label');
    label.title = name;
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = id;
    input.value = name;
    input.setAttribute('aria-label', name);
    input.checked = index === 0;
    // Artwork and ink are constants defined in artwork.js.
    if (id === 'icons') {
      const shape = value || '<path stroke="currentColor" stroke-width="6" fill="none" d="M21 79 79 21"/><circle cx="50" cy="50" r="43" stroke="currentColor" stroke-width="6" fill="none"/>';
      label.innerHTML = `<svg class="glyph" viewBox="0 0 100 100" aria-hidden="true">${shape}</svg>`;
    } else {
      label.style.setProperty('--ink', value);
      label.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#tick"/></svg>';
    }
    label.prepend(input);
    $(id).append(label);
  }
}

choices('icons', icons);
choices('inks', inks);

function symbol(value) {
  if (!symbols.has(value)) symbols.set(value, makeSymbol(value));
  return symbols.get(value);
}

function drawLabel(entry) {
  return labelBody(symbol(entry.value), { caption: entry.caption, ink: job.ink, icon: job.icon }, measure);
}

function drawSheet(index) {
  const labels = job.labels.slice(index * PER_SHEET, (index + 1) * PER_SHEET);
  return sheetSvg(labels.map(drawLabel), job.paper, job.marks);
}

const plural = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;
const isSheet = () => selected('view') === 'sheet';
const svgBlob = svg => new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });

function render() {
  const isBatch = selected('mode') === 'batch';
  const single = $('value').value;
  const batch = $('values').value;
  const caption = $('caption').value;
  const copies = $('copies').valueAsNumber;
  const ink = selected('inks');
  const paper = $('paper').value;
  const sheet = isSheet();

  $('single-zone').hidden = isBatch;
  $('batch-zone').hidden = !isBatch;
  $('example').hidden = batch.length > 0;
  $('caption-label').textContent = isBatch ? 'Default caption' : 'Caption';
  $('copies-label').textContent = isBatch ? 'Copies per item' : 'Copies';
  $('bytes').textContent = `${byteCount(single)} / ${MAX_BYTES} bytes`;
  $('caption-count').textContent = `${Array.from(caption).length} / ${MAX_CAPTION}`;
  $('ink-name').textContent = ink;
  $('paper-size').textContent = `@page { size: ${paper} portrait; margin: 0; }`;
  $('decrement').disabled = copies <= 1;
  $('increment').disabled = copies >= 100;
  if (preview.src) URL.revokeObjectURL(preview.src);

  try {
    const entries = parseEntries({ single, batch, caption, isBatch });
    const maxCopies = Math.floor(100 / entries.length);
    $('copies').max = maxCopies;
    $('increment').disabled = copies >= maxCopies;
    job = {
      ...makeJob(entries, copies), entries, copies, paper, ink,
      marks: $('marks').checked, icon: selected('icons'),
    };
    for (const value of symbols.keys()) {
      if (!entries.some(entry => entry.value === value)) symbols.delete(value);
    }

    item = Math.min(item, entries.length - 1);
    page = Math.min(page, job.pages - 1);
    const where = sheet ? page : item;
    const total = sheet ? job.pages : entries.length;
    const [width, height] = sheet ? PAPERS[paper] : [84, 48];
    const svg = sheet ? drawSheet(page) : labelSvg(drawLabel(entries[item]));
    preview.src = URL.createObjectURL(svgBlob(svg));
    preview.alt = sheet ? `Sheet ${page + 1} of ${job.pages}` : `QR label ${item + 1}. ${entries[item].caption}`;
    art.classList.toggle('sheet', sheet);
    art.style.setProperty('--ratio', width / height);
    $('width').textContent = width + ' mm';
    $('height').textContent = height + ' mm';
    $('summary').textContent = `${plural(job.labels.length, 'label')} on ${plural(job.pages, 'sheet')}`;
    $('position').textContent = `${sheet ? 'Sheet' : 'Item'} ${where + 1} of ${total}`;
    $('back').disabled = where === 0;
    $('forward').disabled = where === total - 1;
    $('error').hidden = true;
    art.hidden = false;
    pager.hidden = total <= 1;
    $('download').disabled = $('print').disabled = false;
  } catch (error) {
    job = null;
    symbols.clear();
    preview.removeAttribute('src');
    $('error').textContent = error.message;
    $('error').hidden = false;
    $('summary').textContent = '';
    art.hidden = pager.hidden = true;
    $('download').disabled = $('print').disabled = true;
  }
}

function advance(direction) {
  if (isSheet()) {
    page += direction;
    item = Math.floor(page * PER_SHEET / job.copies);
  } else {
    item += direction;
    page = Math.floor(item * job.copies / PER_SHEET);
  }
  render();
}

function editCopies(by) {
  const count = $('copies').valueAsNumber;
  $('copies').value = Number.isFinite(count) ? Math.max(1, count + by) : 1;
  page = item = 0;
  render();
}

$('back').onclick = () => advance(-1);
$('forward').onclick = () => advance(1);
$('increment').onclick = () => editCopies(1);
$('decrement').onclick = () => editCopies(-1);
$('example').onclick = () => {
  const places = ['Garden', 'Orchard', 'Glasshouse', 'Lake', 'Meadow', 'Woodland', 'Trail', 'Café', 'Library', 'Studio'];
  $('values').value = places.map((place, i) => `https://example.com/${i + 1}\t${place}`).join('\n');
  document.querySelector('input[value="sheet"]').checked = true;
  render();
};
document.querySelector('main').addEventListener('input', event => {
  if (event.target.name === 'mode' || ['values', 'copies'].includes(event.target.id)) {
    page = item = 0;
  }
  render();
});
$('guide').onclick = () => $('guide-modal').showModal();
document.querySelectorAll('[data-close]').forEach(button => {
  button.onclick = () => button.closest('dialog').close();
});

function preparePrint() {
  const sheets = $('sheets');
  sheets.replaceChildren();
  if (!job) {
    sheets.textContent = 'Check the label settings before printing.';
    return;
  }
  for (let i = 0; i < job.pages; i++) {
    const document = new DOMParser().parseFromString(drawSheet(i), 'image/svg+xml');
    sheets.append(document.documentElement);
  }
}

$('print').onclick = () => window.print();
window.addEventListener('beforeprint', preparePrint);
window.addEventListener('afterprint', () => $('sheets').replaceChildren());

async function rasterize(svg, width, height) {
  const image = new Image();
  image.src = URL.createObjectURL(svgBlob(svg));
  try {
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d').drawImage(image, 0, 0, width, height);
    return await new Promise((resolve, reject) => {
      canvas.toBlob(result => result ? resolve(result) : reject(new Error('PNG failed')));
    });
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

async function save(format) {
  const entry = job.entries[item];
  const kind = selected('kind');
  const qr = symbol(entry.value);
  const full = kind === 'label';
  const svg = full ? labelSvg(drawLabel(entry)) : codeSvg(qr, job.ink);
  const filename = `pressmark-${kind}-${item + 1}.${format}`;
  const edge = qr.size * Math.ceil(1200 / qr.size);
  try {
    const blob = format === 'svg' ? svgBlob(svg) :
      await rasterize(svg, full ? 1680 : edge, full ? 960 : edge);
    const download = document.createElement('a');
    download.href = URL.createObjectURL(blob);
    download.download = filename;
    download.click();
    setTimeout(() => URL.revokeObjectURL(download.href), 5000);
    $('download-modal').close();
  } catch {
    $('download-error').textContent = 'Could not create the image. Try saving as SVG.';
    $('download-error').hidden = false;
  }
}

$('download').onclick = () => {
  const entry = job.entries[item];
  $('which').textContent = `Item ${item + 1} of ${job.entries.length}${entry.caption ? ' · ' + entry.caption : ''}`;
  $('download-error').hidden = true;
  $('download-modal').showModal();
};
$('svg').onclick = () => save('svg');
$('png').onclick = () => save('png');
render();
