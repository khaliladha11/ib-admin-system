// Screenshot versi skripsi (V1–V3.1) untuk portofolio Behance.
// Prasyarat (lihat ../README.md): backend V3.1 di http://localhost:5000 dengan data contoh fiktif
// (legacy/seed/seed.sql), dan frontend tiap versi berjalan di port masing-masing.
//   node portfolio/behance/scripts/legacy-shots.mjs v1=5181 v2=5182 v3=5183 v31=5184
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

// Playwright yang terpasang global (atau di apps/web): require mengikuti NODE_PATH.
const { chromium } = createRequire(import.meta.url)('playwright');

const OUT = path.resolve(import.meta.dirname, '../out/legacy');
mkdirSync(OUT, { recursive: true });

const versions = process.argv.slice(2).map((a) => {
  const [name, port] = a.split('=');
  return { name, url: `http://localhost:${port}` };
});

const ACCOUNTS = {
  admin: ['admin@ib.test', 'admin123'],
  petugas: ['petugas1@ib.test', 'petugas123'],
};

async function login(page, url, [email, password]) {
  await page.goto(url);
  await page
    .locator('input[type=email], input[name=email], input:not([type=password])')
    .first()
    .fill(email);
  await page.locator('input[type=password]').first().fill(password);
  await page.locator('button[type=submit], button').first().click();
  await page.waitForTimeout(800);
  // V3 ke atas: dialog SweetAlert "Login Berhasil" menunggu tombol OK.
  for (let i = 0; i < 3; i++) {
    const ok = page.locator('.swal2-confirm');
    if (!(await ok.isVisible().catch(() => false))) break;
    await ok.click();
    await page.waitForTimeout(600);
  }
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1200);
}

const browser = await chromium.launch();
for (const v of versions) {
  const shot = async (page, name, fullPage = false) => {
    await page.screenshot({ path: path.join(OUT, `${v.name}-${name}.png`), fullPage });
    console.log(`${v.name}-${name}.png`, page.url());
  };
  const context = async () =>
    browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 2,
      locale: 'id-ID',
    });

  // Login
  let ctx = await context();
  let page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => void d.dismiss());
  await page.goto(v.url);
  await page.waitForTimeout(800);
  await shot(page, '01-login');

  // Admin: dasbor lalu detail permintaan pertama yang punya tombol Detail
  await login(page, v.url, ACCOUNTS.admin);
  await shot(page, '02-admin');
  await shot(page, '02-admin-full', true);
  const detail = page
    .getByRole('button', { name: /detail/i })
    .or(page.getByRole('link', { name: /detail/i }));
  if ((await detail.count()) > 0) {
    await detail.first().click();
    await page.waitForTimeout(600);
    const ok = page.locator('.swal2-confirm');
    if (await ok.isVisible().catch(() => false)) await ok.click();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1200);
    await shot(page, '03-detail');
    await shot(page, '03-detail-full', true);
  } else console.log(`${v.name}: tidak ada tombol Detail`);
  await ctx.close();

  // Petugas
  ctx = await context();
  page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => void d.dismiss());
  await login(page, v.url, ACCOUNTS.petugas);
  await shot(page, '04-petugas');
  await shot(page, '04-petugas-full', true);
  await ctx.close();
  if (errors.length) console.log(`${v.name} error halaman:`, errors.slice(0, 3));
}
await browser.close();
