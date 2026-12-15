// Render modul Behance (src/index.html) menjadi PNG 2x di ../out/.
//   node portfolio/behance/scripts/render.mjs
import { mkdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'out');
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1500, height: 1000 },
  deviceScaleFactor: 2,
});
await page.goto(pathToFileURL(path.join(ROOT, 'src/index.html')).href);
await page.evaluate(() => document.fonts.ready);
await page.waitForLoadState('networkidle');
const broken = await page.$$eval('img', (list) =>
  list.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute('src')),
);
if (broken.length) console.warn('Gambar tidak termuat:', broken);

const ids = await page.$$eval('section.module', (list) => list.map((s) => s.id));
let n = 0;
for (const id of ids) {
  const name = id === 'cover' ? '00-cover-808x632.png' : `${id.replace(/^m/, '')}.png`;
  const file = path.join(OUT, name);
  await page.locator(`#${id}`).screenshot({ path: file });
  const { size } = statSync(file);
  console.log(`${name}  ${(size / 1024 / 1024).toFixed(2)} MB`);
  n += 1;
}
await browser.close();
console.log(`${String(n)} gambar di ${OUT}`);
