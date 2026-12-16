// Penjaga instalasi sungguhan: server hanya diberi ADMIN_EMAIL/ADMIN_PASSWORD (tanpa data contoh,
// tanpa DEMO_*, tanpa FIRST_*). Admin dinas membuat kelompok → desa → petugas → peternak + akunnya,
// peternak menambah sapi dan meminta IB, admin menugaskan, petugas mencatat IB. Screenshot
// `hari-pertama-*.png` dipakai di docs/INSTALL.md bagian "Hari pertama setelah memasang".
import path from 'node:path';

import { expect, test, type Browser, type Page } from '@playwright/test';

import { checkTargets } from './checks';
import { FRESH_ADMIN } from './fresh-admin';
import { SHOTS } from './docs-output';

const GROUP = 'Kelompok Tani Maju';
const VILLAGE = 'Desa Sukamulya';
const INSEMINATOR = { name: 'Rudi Petugas', phone: '081399990001', password: 'petugas-pos-1' };
const FARMER = { name: 'Pak Wiryo', phone: '081399990002', password: 'peternak-pos-1' };
const COW = 'Si Putih';

test.describe.configure({ mode: 'serial' });

async function shot(page: Page, name: string) {
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOTS, `7-wilayah-${name}.png`) });
}

/** Screenshot untuk docs/INSTALL.md bagian "Hari pertama setelah memasang". */
async function day1(page: Page, name: string) {
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOTS, `hari-pertama-${name}.png`) });
}

async function login(page: Page, identifier: string, password: string, home: string) {
  await page.goto('/');
  await page.getByLabel('Email atau nomor HP').fill(identifier);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Masuk' }).click();
  await page.getByRole('button', { name: 'Lewati, pakai password saja' }).click();
  await expect(page.getByRole('heading', { level: 1, name: home })).toBeVisible();
}

async function phone(browser: Browser) {
  const context = await browser.newContext({
    viewport: { width: 360, height: 740 },
    isMobile: true,
    hasTouch: true,
  });
  return context.newPage();
}

async function allSent(page: Page) {
  await page.goto('/lainnya');
  await expect(page.getByText('Semua catatan sudah terkirim.')).toBeVisible({ timeout: 20_000 });
}

test('instalasi baru tanpa data contoh: wilayah sampai IB tercatat', async ({
  browser,
  playwright,
  baseURL,
}) => {
  test.setTimeout(180_000);
  const admin = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  // 1. Admin dinas masuk dan langsung mengganti password awal.
  await login(admin, FRESH_ADMIN.email, FRESH_ADMIN.password, 'Ringkasan');
  await admin.goto('/lainnya');
  await admin.getByRole('link', { name: 'Ganti password' }).click();
  await admin.getByLabel('Password lama').fill(FRESH_ADMIN.password);
  await admin.getByLabel(/^Password baru/).fill(FRESH_ADMIN.newPassword);
  await admin.getByLabel('Ulangi password baru').fill(FRESH_ADMIN.newPassword);
  await day1(admin, '01-ganti-password');
  await admin.getByRole('button', { name: 'Ganti password' }).click();
  await expect(admin.getByText('Password sudah diganti.')).toBeVisible();

  // Belum ada desa: Tambah peternak menjelaskan dan menunjuk ke Wilayah.
  await admin.goto('/peternak/baru');
  await expect(admin.getByRole('heading', { name: 'Belum ada desa' })).toBeVisible();
  await expect(admin.getByRole('button', { name: 'Simpan peternak' })).toHaveCount(0);
  await shot(admin, 'peternak-kosong');
  await admin.getByRole('link', { name: 'Buka Wilayah' }).click();
  await expect(admin.getByRole('heading', { level: 1, name: 'Wilayah' })).toBeVisible();
  await expect(admin.getByRole('heading', { name: 'Belum ada kelompok' })).toBeVisible();
  await shot(admin, 'kosong');

  // 2. Kelompok, lalu desa di kelompok itu.
  await admin.getByRole('button', { name: 'Tambah kelompok' }).first().click();
  await admin.getByLabel('Nama kelompok').fill(GROUP);
  await admin.getByLabel('Kode (boleh kosong)').fill('KTM-01');
  await admin.getByRole('button', { name: 'Simpan kelompok' }).click();
  await expect(admin.getByText(GROUP).first()).toBeVisible();

  await admin.getByRole('button', { name: `Tambah desa di ${GROUP}` }).click();
  await admin.getByLabel('Nama desa').fill(VILLAGE);
  await admin.getByRole('button', { name: 'Simpan desa' }).click();
  await expect(admin.getByText(VILLAGE).first()).toBeVisible();
  await day1(admin, '02-wilayah');
  await allSent(admin);

  // 3. Petugas di kelompok itu (manajemen pengguna online, wilayah sudah terkirim).
  await admin.goto('/pengguna/baru');
  await admin.getByLabel('Peran').selectOption('inseminator');
  await admin.getByLabel('Nama').fill(INSEMINATOR.name);
  await admin.getByLabel(/^Nomor HP/).fill(INSEMINATOR.phone);
  await admin.getByLabel('Wilayah kerja').selectOption({ label: `Kelompok: ${GROUP}` });
  await admin.getByLabel(/Password awal/).fill(INSEMINATOR.password);
  await day1(admin, '03-akun-petugas');
  await admin.getByRole('button', { name: 'Buat akun' }).click();
  await expect(admin.getByRole('cell', { name: INSEMINATOR.name, exact: true })).toBeVisible();

  // 4. Peternak di desa itu, lalu akun aplikasinya.
  await admin.goto('/peternak/baru');
  await admin.getByLabel('Nama peternak').fill(FARMER.name);
  await admin.getByLabel(/Nomor HP/).fill(FARMER.phone);
  await expect(admin.getByLabel('Desa')).toHaveValue(/.+/);
  await day1(admin, '04-peternak');
  await admin.getByRole('button', { name: 'Simpan peternak' }).click();
  await expect(admin.getByRole('cell', { name: FARMER.name, exact: true })).toBeVisible();
  await allSent(admin);

  await admin.goto('/peternak');
  await admin
    .getByRole('row')
    .filter({ hasText: FARMER.name })
    .getByRole('link', { name: /Ubah/ })
    .click();
  await admin.getByRole('link', { name: 'Buat akun aplikasi' }).click();
  await admin.getByLabel(/Password awal/).fill(FARMER.password);
  await day1(admin, '05-akun-peternak');
  await admin.getByRole('button', { name: 'Buat akun' }).click();
  await expect(admin.getByRole('cell', { name: FARMER.name, exact: true })).toBeVisible();

  // Desa yang dipakai peternak tidak bisa dihapus.
  await admin.goto('/wilayah');
  await expect(admin.getByText(/Masih dipakai 1 peternak/).first()).toBeVisible();
  await expect(
    admin.getByRole('button', { name: 'Hapus' }).filter({ hasNotText: GROUP }).last(),
  ).toBeDisabled();
  await shot(admin, 'daftar');

  // 5. Peternak di HP: tambah sapi, minta IB.
  const farmer = await phone(browser);
  await login(farmer, FARMER.phone, FARMER.password, 'Hari ini');
  await farmer.goto('/ternak');
  await farmer.getByRole('link', { name: 'Tambah sapi' }).first().click();
  await farmer.getByLabel('Nama panggilan (boleh kosong)').fill(COW);
  await farmer.getByRole('radio', { name: 'Betina' }).click();
  await day1(farmer, '06-tambah-sapi');
  await farmer.getByRole('button', { name: 'Simpan sapi' }).click();
  await expect(farmer.getByText(COW).first()).toBeVisible();

  await farmer.goto('/tugas');
  await farmer.getByRole('link', { name: 'Minta petugas IB atau PKB' }).click();
  await farmer.getByRole('button', { name: 'Ajukan IB' }).click();
  await expect(farmer.getByText('Menunggu verifikasi').first()).toBeVisible();
  await day1(farmer, '09-minta-ib');
  await allSent(farmer);

  // 6. Admin memverifikasi dan menugaskan ke petugas.
  await expect(async () => {
    await admin.goto('/permintaan');
    await expect(admin.getByRole('row').filter({ hasText: COW })).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  await admin
    .getByRole('row')
    .filter({ hasText: COW })
    .getByRole('link', { name: /Buka permintaan/ })
    .click();
  await admin
    .getByLabel('Tugaskan ke petugas')
    .selectOption({ label: `${INSEMINATOR.name}, ${INSEMINATOR.phone}` });
  await day1(admin, '10-tugaskan');
  await admin.getByRole('button', { name: 'Verifikasi dan tugaskan' }).click();
  await expect(admin.getByText(/Diverifikasi dan ditugaskan ke /)).toBeVisible();
  await allSent(admin);

  // Label QR untuk sapi yang sudah terdaftar, dan alamat + QR untuk memasang aplikasi di HP.
  await admin.goto('/label');
  await expect(admin.getByRole('heading', { level: 1, name: 'Cetak label' })).toBeVisible();
  await expect(admin.getByText(COW).first()).toBeVisible();
  await day1(admin, '07-label-qr');
  await admin.goto('/pos');
  await expect(admin.getByText('https://192.168.1.20', { exact: true })).toBeVisible();
  await expect(admin.getByRole('img', { name: /Kode QR alamat aplikasi/ })).toBeVisible();
  await day1(admin, '08-pasang-di-hp');

  // 7. Petugas di HP: terima tugas, catat IB.
  const vet = await phone(browser);
  await login(vet, INSEMINATOR.phone, INSEMINATOR.password, 'Hari ini');
  await expect(async () => {
    await vet.goto('/tugas');
    await expect(vet.getByRole('button', { name: 'Terima tugas' }).first()).toBeVisible({
      timeout: 3_000,
    });
  }).toPass({ timeout: 30_000 });
  await vet.getByRole('button', { name: 'Terima tugas' }).first().click();
  await vet
    .getByRole('link', { name: /Catat hasil IB|Kerjakan tugas IB/ })
    .first()
    .click();
  await expect(vet.getByRole('button', { name: 'Simpan IB' })).toBeVisible();
  await vet.getByLabel('Kode straw').fill('ST-001');
  await vet.getByLabel('ID pejantan').fill('PJ-77');
  await vet.getByLabel('Batch').fill('B-2026');
  await day1(vet, '11-catat-ib');
  await vet.getByRole('button', { name: 'Simpan IB' }).click();
  await expect(vet.getByText('IB tersimpan di HP ini.')).toBeVisible();
  await allSent(vet);

  // Admin melihat permintaan selesai.
  await expect(async () => {
    await admin.goto('/permintaan');
    await expect(admin.getByRole('row').filter({ hasText: COW })).toContainText('Selesai', {
      timeout: 3_000,
    });
  }).toPass({ timeout: 30_000 });
  await day1(admin, '12-selesai');

  const adminPhone = await phone(browser);
  await login(adminPhone, FRESH_ADMIN.email, FRESH_ADMIN.newPassword, 'Ringkasan');
  await adminPhone.goto('/wilayah');
  await expect(adminPhone.getByText(VILLAGE).first()).toBeVisible();
  await checkTargets(adminPhone, 'wilayah-hp');
  await shot(adminPhone, 'hp');

  // 8. Server: IB tercatat, permintaan selesai, status sapi menunggu PKB.
  const api = await playwright.request.newContext({ baseURL });
  const res = await api.post('/api/auth/login', {
    data: { identifier: FRESH_ADMIN.email, password: FRESH_ADMIN.newPassword },
  });
  expect(res.ok()).toBe(true);
  const animals = (await (await api.get('/api/animals')).json()) as {
    items: { id: string; name: string | null; status: { kind: string } }[];
  };
  const cow = animals.items.find((a) => a.name === COW);
  expect(cow?.status.kind).toBe('sudah_IB_menunggu_PKB');
  const requests = (await (await api.get('/api/service-requests')).json()) as {
    items: { animalId: string; status: string }[];
  };
  expect(requests.items.find((r) => r.animalId === cow?.id)?.status).toBe('done');
});
