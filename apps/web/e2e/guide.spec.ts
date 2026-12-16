// Gambar untuk panduan cetak (img/*.jpg) dan PDF A4 (*.pdf): peternak dan inseminator satu halaman,
// admin dua halaman. Memperbarui docs/panduan setelah tampilan berubah:
// UPDATE_DOCS=1 pnpm --filter @ib/web exec playwright test e2e/guide.spec.ts --project hp
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { expect, test, type Page } from '@playwright/test';

import { GUIDE_OUT, GUIDE_SRC } from './docs-output';

test.use({ viewport: { width: 360, height: 500 }, permissions: ['camera'] });

async function img(page: Page, name: string) {
  await page.waitForTimeout(400); // animasi masuk selesai
  await page.screenshot({
    path: path.join(GUIDE_OUT, 'img', `${name}.jpg`),
    type: 'jpeg',
    quality: 82,
  });
}

async function login(page: Page, identifier: string) {
  await page.getByLabel('Email atau nomor HP').fill(identifier);
  await page.getByLabel('Password', { exact: true }).fill('contoh123');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.getByRole('button', { name: /Lewati/ }).click();
  await expect(page.getByText('Semua data terkirim')).toBeVisible({ timeout: 15_000 });
}

const heading = (page: Page, name: string) =>
  expect(page.getByRole('heading', { level: 1, name })).toBeVisible();

/** Profil sapi pertama di daftar Ternak; kembalikan alamatnya. */
async function firstAnimal(page: Page) {
  await page.goto('/ternak');
  await page.locator('main article button, main ul a').first().click();
  await expect(page.getByRole('heading', { name: 'Riwayat' })).toBeVisible();
  return new URL(page.url()).pathname;
}

test('gambar panduan peternak', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByLabel('Email atau nomor HP')).toBeVisible();
  await img(page, 'p-01-masuk');
  await login(page, '081200000100');
  await img(page, 'p-02-hari-ini');

  const animal = await firstAnimal(page);
  await img(page, 'p-03-profil');
  await page.goto(`${animal}/catat?jenis=BH`);
  await heading(page, 'Catat kejadian');
  await img(page, 'p-04-catat-birahi');

  await page.goto('/tugas/ajukan');
  await heading(page, 'Minta IB atau PKB');
  await img(page, 'p-05-minta');

  await page.goto('/masukan');
  await heading(page, 'Beri masukan');
  await page.getByText('Mudah', { exact: true }).click();
  await img(page, 'p-06-masukan');
});

test('gambar panduan inseminator', async ({ page }) => {
  await page.goto('/');
  await login(page, '081200000201');
  await page.goto('/tugas');
  await heading(page, 'Tugas');
  await img(page, 'i-01-tugas');

  await page.goto('/scan');
  await heading(page, 'Scan');
  await page.waitForTimeout(1500); // kamera palsu menyala
  await img(page, 'i-02-scan');

  const animal = await firstAnimal(page);
  await page.goto(`${animal}?scan=1`);
  await expect(page.getByRole('region', { name: 'Tindakan cepat dari scan' })).toBeVisible();
  await img(page, 'i-03-profil-scan');

  await page.goto(`${animal}/catat?jenis=IB`);
  await expect(page.getByRole('button', { name: 'Simpan IB' })).toBeVisible();
  await img(page, 'i-04-catat-ib');
  await page.goto(`${animal}/catat?jenis=PKB`);
  await page.getByText('Bunting', { exact: true }).click();
  await img(page, 'i-05-catat-pkb');

  await page.goto('/data-belum-terkirim');
  await heading(page, 'Data belum terkirim');
  await img(page, 'i-06-data-terkirim');
});

test('gambar panduan admin', async ({ page, playwright, baseURL }) => {
  // Permintaan baru milik tes ini sendiri, agar tidak bergantung pada tes lain di database yang sama.
  const farmerApi = await playwright.request.newContext({ baseURL });
  await farmerApi.post('/api/auth/login', {
    data: { identifier: '081200000103', password: 'contoh123' },
  });
  const animals = (await (await farmerApi.get('/api/animals')).json()) as {
    items: { id: string; name: string | null; sex: string; status: { kind: string } }[];
  };
  const cow = animals.items.find(
    (a) =>
      a.sex === 'F' &&
      a.name !== null &&
      !['bunting', 'keluar', 'sudah_IB_menunggu_PKB'].includes(a.status.kind),
  );
  expect(cow).toBeDefined();
  const created = await farmerApi.post('/api/service-requests', {
    data: { animalId: cow?.id, type: 'IB', notes: 'Birahi sejak pagi' },
  });
  expect(created.ok()).toBe(true);

  await page.goto('/');
  await login(page, 'admin.dinas@contoh.test');
  await heading(page, 'Ringkasan');
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await img(page, 'a-01-ringkasan');

  await page.goto('/permintaan?status=submitted');
  await heading(page, 'Permintaan');
  const ours = page.locator('main ul a', { hasText: cow?.name ?? '' }).first();
  await expect(ours).toBeVisible();
  await img(page, 'a-02-permintaan');

  await ours.click();
  await page.getByLabel('Tugaskan ke petugas').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Verifikasi dan tugaskan' }).scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 120);
  await img(page, 'a-03-verifikasi');

  await page.getByRole('button', { name: 'Verifikasi dan tugaskan' }).click();
  await expect(page.getByText(/Diverifikasi dan ditugaskan ke /)).toBeVisible();
  await page.getByLabel('Petugas pengganti').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Ganti petugas' }).evaluate((el) => {
    el.scrollIntoView({ block: 'center' });
  });
  await img(page, 'a-04-ganti-petugas');

  await page.goto('/tindak-lanjut');
  await heading(page, 'Tindak lanjut');
  await img(page, 'a-05-tindak-lanjut');
  await page
    .getByRole('link', { name: /WA (peternak|petugas)/ })
    .first()
    .scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 140);
  await img(page, 'a-06-whatsapp');

  await page.goto('/laporan');
  await heading(page, 'Laporan');
  await expect(page.getByText('S/C', { exact: true }).first()).toBeVisible();
  await img(page, 'a-07-laporan');

  await page.goto('/isikhnas');
  await heading(page, 'Lapor iSIKHNAS');
  await img(page, 'a-08-isikhnas');

  await page.goto('/pos');
  await heading(page, 'Pos IB');
  await page.getByRole('button', { name: 'Cadangkan sekarang' }).scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 120);
  await img(page, 'a-09-cadangan');
});

const GUIDES = { peternak: 1, inseminator: 1, admin: 2 } as const;

for (const [name, sheets] of Object.entries(GUIDES)) {
  test(`PDF panduan ${name}: A4 ${String(sheets)} halaman`, async ({ page }) => {
    await page.goto(pathToFileURL(path.join(GUIDE_SRC, `${name}.html`)).href);
    // Semua gambar ada dan termuat.
    const broken = await page.$$eval('img', (list) =>
      list.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src),
    );
    expect(broken).toEqual([]);
    // Isi tiap lembar tidak terpotong saat dicetak.
    await page.emulateMedia({ media: 'print' });
    const clipped = await page.$$eval(
      '.sheet',
      (list) => list.filter((s) => s.scrollHeight > s.clientHeight + 1).length,
    );
    expect(clipped).toBe(0);
    const file = path.join(GUIDE_OUT, `${name}.pdf`);
    await page.pdf({ path: file, format: 'A4', printBackground: true, preferCSSPageSize: true });
    const pages = readFileSync(file, 'latin1').match(/\/Type\s*\/Page[^s]/g) ?? [];
    expect(pages).toHaveLength(sheets);
  });
}
