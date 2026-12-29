import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from 'playwright-core';
import { checkDownload, checkPrint } from './verify-exports.mjs';

async function serve() {
  const mime = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
    '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
  };
  const server = createServer(async (req, res) => {
    const file = /^\/pressmark\/((?:(?:assets|vendor|src)\/)?[\w.-]*)$/.exec(req.url)?.[1];
    if (file !== undefined) {
      const name = file || 'index.html';
      const type = mime[extname(name)];
      if (type) {
        try {
          const data = await readFile(new URL('../dist/' + name, import.meta.url));
          res.writeHead(200, { 'Content-Type': type }).end(data);
          return;
        } catch { /* Missing build output should fail the test with a 404. */ }
      }
    }
    res.writeHead(404).end();
  });
  return new Promise((resolve, reject) =>
    server.once('error', reject).listen(0, '127.0.0.1', () => resolve(server)));
}

async function layout(page, width, height) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#preview[src]').evaluate(image => image.decode());
  const { overflow, gap } = await page.evaluate(() => {
    const pager = document.querySelector('.pager').getBoundingClientRect();
    const measure = document.querySelector('.horizontal').getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      gap: pager.width ? pager.top - measure.bottom : null,
    };
  });
  assert.equal(overflow, 0, 'Horizontal overflow at ' + width);
  if (gap !== null) assert.ok(gap >= 8, 'Page controls overlap at ' + width);
}

async function accessibility(page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  assert.deepEqual(violations.map(v => [v.id, v.nodes.map(n => [n.target, n.failureSummary])]), []);
}

async function downloads(page) {
  const example = 'https://example.com/field-guide';
  const unicode = 'Café ☕\nPressmark 🎨';
  await page.click('#download');
  await accessibility(page);
  await checkDownload(page, 'svg', example);
  await page.click('#download');
  await checkDownload(page, 'png', example);

  await page.fill('#value', unicode);
  await page.fill('#caption', 'Fête <camp> & rivière');
  await page.click('#inks label[title="Vermilion"]');
  await page.click('#icons label[title="Globe"]');
  await page.click('#download');
  await checkDownload(page, 'png', unicode);
  await page.click('#download');
  await page.click('dialog label:has([value="code"])');
  await checkDownload(page, 'png', unicode, 'code');
  await page.click('#download');
  await checkDownload(page, 'svg', unicode, 'code');

  await page.fill('#value', 'a'.repeat(360));
  await page.click('#download');
  await page.click('dialog label:has([value="label"])');
  await checkDownload(page, 'png', 'a'.repeat(360));
  await page.fill('#value', 'a'.repeat(361));
  assert.ok(await page.isDisabled('#print'));
  assert.ok(await page.isDisabled('#download'));
  console.log('SVG, PNG, Unicode, QR-only and 360-byte downloads decoded');
}

async function batches(page) {
  await page.click('label:has([value="batch"])');
  await page.click('#example');
  assert.equal(await page.textContent('#summary'), '10 labels on 1 sheet');
  await layout(page, 1360, 900);
  await page.fill('#copies', '2');
  for (const [w, h] of [[390, 844], [320, 568], [801, 600], [1000, 680], [1280, 720]]) {
    await layout(page, w, h);
  }
  await page.click('.view label:has([value="label"])');
  await layout(page, 325, 540);
  await layout(page, 390, 844);
  await page.click('.view label:has([value="sheet"])');
  await page.setViewportSize({ width: 1360, height: 900 });

  const urls = Array.from({ length: 11 }, (_, i) => 'https://example.org/' + (i + 1));
  await page.fill('#values', urls.map((url, i) => url + '\t' + (i + 1) + ' Garden').join('\n'));
  await page.fill('#copies', '1');
  await page.click('#forward');
  assert.equal(await page.textContent('#position'), 'Sheet 2 of 2');
  await page.click('.view label:has([value="label"])');
  assert.equal(await page.textContent('#position'), 'Item 11 of 11');
  await page.click('#download');
  await checkDownload(page, 'png', urls[10], 'label', 11);
  await page.click('#back');
  assert.equal(await page.textContent('#position'), 'Item 10 of 11');
  await page.click('.view label:has([value="sheet"])');
  assert.equal(await page.textContent('#position'), 'Sheet 1 of 2');
  await accessibility(page);

  for (const paper of ['Letter', 'A4']) {
    await page.selectOption('#paper', paper);
    await checkPrint(page, paper, urls);
  }
  await page.fill('#copies', '9');
  assert.equal(await page.textContent('#summary'), '99 labels on 10 sheets');
  const ten = urls.slice(0, 10);
  await page.fill('#values', ten.map(url => url + '\tLabel').join('\n'));
  await page.fill('#copies', '10');
  await checkPrint(page, 'A4', ten.flatMap(url => Array(10).fill(url)), false);
  await page.fill('#copies', '11');
  assert.ok(await page.isDisabled('#print'));
}

const server = process.env.BASE_URL ? null : await serve();
const url = process.env.BASE_URL || `http://127.0.0.1:${server.address().port}/pressmark/`;
let browser;
try {
  const channel = process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : 'chrome');
  browser = await chromium.launch({ channel });
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  page.on('request', r => {
    if (r.url().startsWith('http') && !r.url().startsWith(url)) errors.push('Unexpected request ' + r.url());
  });

  await page.goto(url, { timeout: 60000 });
  await page.locator('#preview[src]').waitFor();
  for (const [w, h] of [[1360, 900], [1280, 720], [1024, 768], [960, 768], [801, 600],
    [768, 1024], [390, 844], [320, 568]]) {
    await layout(page, w, h);
    if (w === 390 && process.argv.includes('--preview')) {
      await page.screenshot({ path: 'docs/mobile.png', fullPage: true });
    }
  }
  await accessibility(page);
  await page.setViewportSize({ width: 1360, height: 900 });
  await accessibility(page);
  await downloads(page);
  await batches(page);
  assert.deepEqual(errors, []);
  console.log('Layout, accessibility, validation, pagination and request checks passed');
} finally {
  await browser?.close();
  server?.close();
}
