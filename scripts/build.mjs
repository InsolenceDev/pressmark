import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import ts from 'typescript';

// Keep the original MIT source intact. Only the generated module adds an export.
const source = await readFile('vendor/qrcodegen.ts', 'utf8');
const pinnedHash = '239c01a99206650266402e8fe5dd34739e7d4e7190df215412fa0d3e2365afa2';
if (createHash('sha256').update(source).digest('hex') !== pinnedHash) {
  throw new Error('Expected the original Project Nayuki source. See THIRD_PARTY.md.');
}
const { outputText } = ts.transpileModule(source + '\nexport { qrcodegen };\n', {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ES2022,
    newLine: ts.NewLineKind.LineFeed,
  },
});

await mkdir('dist/vendor', { recursive: true });
await writeFile('dist/vendor/qrcodegen.js', outputText);
for (const item of ['src', 'index.html', 'assets', 'LICENSE', 'THIRD_PARTY.md']) {
  await cp(item, 'dist/' + item, { recursive: true });
}
const font = 'node_modules/@fontsource-variable/dm-sans/';
await cp(font + 'files/dm-sans-latin-wght-normal.woff2', 'dist/assets/dm-sans.woff2');
await cp(font + 'LICENSE', 'dist/assets/dm-sans-license.txt');
